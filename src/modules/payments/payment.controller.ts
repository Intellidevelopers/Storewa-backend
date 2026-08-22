import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { nanoid } from "nanoid";
import { MERCHANT_SHARE_RATE, PLATFORM_COMMISSION_RATE, paymentConfig } from "../../config/payment.js";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { paystackProvider } from "./paystack.provider.js";
import { processPaystackWebhook, verifyTransaction } from "./payment.service.js";
import { Transaction } from "./transaction.model.js";
import { Business } from "../businesses/business.model.js";

export const listTransactions: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const query = { businessId: req.business!.id, ...(req.query.status ? { status: req.query.status } : {}) };
    const [items, total] = await Promise.all([
      Transaction.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Transaction.countDocuments(query)
    ]);
    ok(res, { items, page, limit, total });
  } catch (error) {
    next(error);
  }
};

export const getTransaction: RequestHandler = async (req, res, next) => {
  try {
    const tx = await Transaction.findOne({ businessId: req.business!.id, reference: req.params.reference }).lean();
    if (!tx) throw new AppError("NOT_FOUND", "Transaction not found", 404);
    ok(res, tx);
  } catch (error) {
    next(error);
  }
};

export const verifyPayment: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await verifyTransaction(req.params.reference), "Transaction verified");
  } catch (error) {
    next(error);
  }
};

export const paystackWebhook: RequestHandler = async (req, res, next) => {
  try {
    paystackProvider.verifyWebhook(req.body, req.get("x-paystack-signature"));
    ok(res, await processPaystackWebhook(JSON.parse(req.body.toString("utf8"))), "Webhook processed");
  } catch (error) {
    next(error);
  }
};

export const getBanks: RequestHandler = async (req, res, next) => {
  try {
    const banks = await paystackProvider.listBanks();
    ok(res, banks);
  } catch (error) {
    next(error);
  }
};

export const resolveBank: RequestHandler = async (req, res, next) => {
  try {
    const { accountNumber, bankCode } = req.query;
    if (!accountNumber || !bankCode) {
      throw new AppError("VALIDATION_ERROR", "Account number and bank code are required", 400);
    }
    const result = await paystackProvider.resolveAccountNumber(String(accountNumber), String(bankCode));
    ok(res, result);
  } catch (error) {
    next(error);
  }
};

export const setupSettlementAccount: RequestHandler = async (req, res, next) => {
  try {
    const { accountNumber, bankCode, bankName } = req.body;
    if (!accountNumber || !bankCode || !bankName) {
      throw new AppError("VALIDATION_ERROR", "Account number, bank code, and bank name are required", 400);
    }

    const resolved = await paystackProvider.resolveAccountNumber(accountNumber, bankCode);

    const business = await Business.findById(req.business!.id);
    if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);

    const currentSettings = business.settings || {};
    currentSettings.bankAccount = {
      accountNumber,
      bankCode,
      bankName,
      accountName: resolved.account_name,
    };

    business.settings = currentSettings;
    business.markModified("settings");
    await business.save();

    ok(res, currentSettings.bankAccount, "Settlement bank account configured successfully");
  } catch (error) {
    next(error);
  }
};

export const getBalance: RequestHandler = async (req, res, next) => {
  try {
    const businessId = req.business!.id;
    const businessObjectId = new Types.ObjectId(businessId);

    const [paymentTotals, withdrawalTotals] = await Promise.all([
      Transaction.aggregate([
        { $match: { businessId: businessObjectId, type: "ORDER_PAYMENT", status: "SUCCESS" } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$amount" },
            commissionAmount: { $sum: "$commissionAmount" },
            merchantShare: { $sum: "$merchantShare" },
            paystackFees: { $sum: "$paystackFee" },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { businessId: businessObjectId, type: "WITHDRAWAL", status: { $in: ["SUCCESS", "PENDING"] } } },
        {
          $group: {
            _id: "$status",
            amount: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    const payments = paymentTotals[0] || {};
    const pendingWithdrawalAmount = withdrawalTotals.find((row) => row._id === "PENDING")?.amount || 0;
    const withdrawnAmount = withdrawalTotals.find((row) => row._id === "SUCCESS")?.amount || 0;
    const merchantShare = payments.merchantShare || 0;
    const withdrawableBalance = Math.max(0, merchantShare - withdrawnAmount - pendingWithdrawalAmount);

    ok(res, {
      totalRevenue: payments.totalRevenue || 0,
      commissionRate: PLATFORM_COMMISSION_RATE,
      commissionAmount: payments.commissionAmount || 0,
      merchantShare,
      paystackFees: payments.paystackFees || 0,
      withdrawnAmount,
      pendingWithdrawalAmount,
      withdrawableBalance,
      currency: "NGN"
    });
  } catch (error) {
    next(error);
  }
};

export const withdrawFunds: RequestHandler = async (req, res, next) => {
  try {
    const { amount } = req.body;
    if (!amount || Number(amount) <= 0) {
      throw new AppError("VALIDATION_ERROR", "Withdrawal amount must be greater than zero", 400);
    }
    if (Number(amount) < paymentConfig.minWithdrawalAmount) {
      throw new AppError("VALIDATION_ERROR", `Minimum withdrawal amount is ${paymentConfig.minWithdrawalAmount}`, 400);
    }

    const businessId = req.business!.id;
    const businessObjectId = new Types.ObjectId(businessId);
    const business = await Business.findById(businessId);
    if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);

    const bankAccount = business.settings?.bankAccount || {
      accountNumber: business.paystackSubaccount?.account_number,
      bankCode: business.paystackSubaccount?.settlement_bank,
      bankName: business.paystackSubaccount?.bank_name,
      accountName: business.kyc?.legalOwnerName || business.name,
    };
    if (!bankAccount || !bankAccount.accountNumber || !bankAccount.bankCode) {
      throw new AppError("VALIDATION_ERROR", "Please configure your settlement bank account in settings before withdrawing", 400);
    }

    const [paymentTotals, withdrawalTotals] = await Promise.all([
      Transaction.aggregate([
        { $match: { businessId: businessObjectId, type: "ORDER_PAYMENT", status: "SUCCESS" } },
        { $group: { _id: null, merchantShare: { $sum: "$merchantShare" } } },
      ]),
      Transaction.aggregate([
        { $match: { businessId: businessObjectId, type: "WITHDRAWAL", status: { $in: ["SUCCESS", "PENDING"] } } },
        { $group: { _id: null, amount: { $sum: "$amount" } } },
      ]),
    ]);

    const merchantShare = paymentTotals[0]?.merchantShare || 0;
    const withdrawnAmount = withdrawalTotals[0]?.amount || 0;
    const withdrawableBalance = Math.max(0, merchantShare - withdrawnAmount);

    if (Number(amount) > withdrawableBalance) {
      throw new AppError("VALIDATION_ERROR", `Insufficient withdrawable balance. You can withdraw up to ${withdrawableBalance}`, 400);
    }

    // Create a pending withdrawal transaction
    const reference = `wd_${nanoid(24)}`;
    const transaction = await Transaction.create({
      businessId,
      reference,
      type: "WITHDRAWAL",
      amount: Number(amount),
      currency: business.currency || "NGN",
      status: "PENDING",
      metadata: { bankAccount, commissionRate: PLATFORM_COMMISSION_RATE, merchantShareRate: MERCHANT_SHARE_RATE }
    });

    const recipient = await paystackProvider.createTransferRecipient(
      bankAccount.accountName || business.name,
      bankAccount.accountNumber,
      bankAccount.bankCode
    );

    const transfer = await paystackProvider.initiateTransfer(
      Number(amount),
      recipient.recipient_code,
      reference
    );

    transaction.recipientCode = recipient.recipient_code;
    transaction.transferCode = transfer.transfer_code;
    transaction.providerSnapshot = transfer;
    transaction.metadata = { ...transaction.metadata, paystackRecipient: recipient, paystackTransfer: transfer };
    if (transfer.status === "success") {
      transaction.status = "SUCCESS";
      transaction.paidAt = new Date();
    }
    await transaction.save();

    ok(res, transaction, "Withdrawal submitted to Paystack; final status will be confirmed by webhook", 202);
  } catch (error) {
    next(error);
  }
};
