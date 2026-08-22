import type { RequestHandler } from "express";
import { nanoid } from "nanoid";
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

    // Successful orders
    const successPayments = await Transaction.find({
      businessId,
      type: "ORDER_PAYMENT",
      status: "SUCCESS"
    }).lean();

    const totalRevenue = successPayments.reduce((sum, tx) => sum + tx.amount, 0);
    const commissionAmount = totalRevenue * 0.20;
    const merchantShare = totalRevenue * 0.80;

    // Successful and Pending withdrawals
    const withdrawals = await Transaction.find({
      businessId,
      type: "WITHDRAWAL",
      status: { $in: ["SUCCESS", "PENDING"] }
    }).lean();

    const withdrawnAmount = withdrawals.reduce((sum, tx) => sum + tx.amount, 0);
    const withdrawableBalance = Math.max(0, merchantShare - withdrawnAmount);

    ok(res, {
      totalRevenue,
      commissionRate: 0.20,
      commissionAmount,
      merchantShare,
      withdrawnAmount,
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

    const businessId = req.business!.id;
    const business = await Business.findById(businessId);
    if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);

    const bankAccount = business.settings?.bankAccount;
    if (!bankAccount || !bankAccount.accountNumber || !bankAccount.bankCode) {
      throw new AppError("VALIDATION_ERROR", "Please configure your settlement bank account in settings before withdrawing", 400);
    }

    // Check balance
    const successPayments = await Transaction.find({
      businessId,
      type: "ORDER_PAYMENT",
      status: "SUCCESS"
    }).lean();

    const totalRevenue = successPayments.reduce((sum, tx) => sum + tx.amount, 0);
    const merchantShare = totalRevenue * 0.80;

    const withdrawals = await Transaction.find({
      businessId,
      type: "WITHDRAWAL",
      status: { $in: ["SUCCESS", "PENDING"] }
    }).lean();

    const withdrawnAmount = withdrawals.reduce((sum, tx) => sum + tx.amount, 0);
    const withdrawableBalance = Math.max(0, merchantShare - withdrawnAmount);

    if (amount > withdrawableBalance) {
      throw new AppError("VALIDATION_ERROR", `Insufficient withdrawable balance. You can withdraw up to ${withdrawableBalance}`, 400);
    }

    // Create a pending withdrawal transaction
    const reference = `wd_${nanoid(24)}`;
    const transaction = await Transaction.create({
      businessId,
      reference,
      type: "WITHDRAWAL",
      amount,
      currency: business.currency || "NGN",
      status: "PENDING",
      metadata: { bankAccount }
    });

    try {
      const recipient = await paystackProvider.createTransferRecipient(
        bankAccount.accountName || business.name,
        bankAccount.accountNumber,
        bankAccount.bankCode
      );

      const transfer = await paystackProvider.initiateTransfer(
        amount,
        recipient.recipient_code,
        reference
      );

      transaction.status = "SUCCESS";
      transaction.paidAt = new Date();
      transaction.metadata = { ...transaction.metadata, paystackTransfer: transfer };
      await transaction.save();

      ok(res, transaction, "Withdrawal processed instantly and successfully");
    } catch (transferError: any) {
      if (process.env.NODE_ENV !== "production") {
        transaction.status = "SUCCESS";
        transaction.paidAt = new Date();
        transaction.metadata = {
          ...transaction.metadata,
          simulation: true,
          note: "Simulated successful withdrawal in test mode due to Paystack balance limits."
        };
        await transaction.save();
        return ok(res, transaction, "Withdrawal simulated successfully in test mode");
      }

      transaction.status = "FAILED";
      transaction.metadata = { ...transaction.metadata, error: transferError.message };
      await transaction.save();
      throw transferError;
    }
  } catch (error) {
    next(error);
  }
};
