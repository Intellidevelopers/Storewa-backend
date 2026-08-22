import mongoose from "mongoose";
import { MERCHANT_SHARE_RATE, PLATFORM_COMMISSION_RATE, splitBearer } from "../../config/payment.js";
import { AppError } from "../../shared/errors/AppError.js";
import { deductReservedInventory } from "../inventory/inventory.service.js";
import { Order } from "../orders/order.model.js";
import { Transaction } from "./transaction.model.js";
import { WebhookEvent } from "./webhookEvent.model.js";
import { paystackProvider } from "./paystack.provider.js";

function roundMoney(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function koboToNaira(amount?: number) {
  return roundMoney(Number(amount || 0) / 100);
}

function getProviderSubaccountCode(payload: any) {
  if (typeof payload?.subaccount === "string") return payload.subaccount;
  return payload?.subaccount?.subaccount_code || payload?.subaccount?.code;
}

export function buildPaymentLedger(providerPayload: any, fallbackAmount: number) {
  const gross = providerPayload?.amount ? koboToNaira(Number(providerPayload.amount)) : Number(fallbackAmount);
  const commissionAmount = roundMoney(gross * PLATFORM_COMMISSION_RATE);
  const merchantShare = roundMoney(gross * MERCHANT_SHARE_RATE);
  return {
    commissionRate: PLATFORM_COMMISSION_RATE,
    commissionAmount,
    merchantShare,
    paystackFee: koboToNaira(Number(providerPayload?.fees || 0)),
    feeBearer: providerPayload?.bearer || splitBearer,
    subaccountCode: getProviderSubaccountCode(providerPayload),
    providerSnapshot: providerPayload || {},
  };
}

export async function markOrderPaymentSuccessful(reference: string, providerPayload?: any, paidAt?: Date) {
  const session = await mongoose.startSession();
  let result;
  await session.withTransaction(async () => {
    const transaction = await Transaction.findOne({ reference }).session(session);
    if (!transaction) throw new AppError("NOT_FOUND", "Transaction not found", 404);
    if (transaction.status === "SUCCESS") {
      result = transaction;
      return;
    }
    const order = await Order.findById(transaction.orderId).session(session);
    if (!order) throw new AppError("NOT_FOUND", "Order not found", 404);
    if (Number(transaction.amount) !== Number(order.total)) throw new AppError("PAYMENT_ERROR", "Payment amount mismatch", 422);
    if (providerPayload?.amount && koboToNaira(Number(providerPayload.amount)) !== Number(transaction.amount)) {
      throw new AppError("PAYMENT_ERROR", "Verified Paystack amount does not match transaction amount", 422);
    }
    const ledger = buildPaymentLedger(providerPayload, Number(transaction.amount));
    transaction.status = "SUCCESS";
    transaction.paidAt = paidAt || (providerPayload?.paid_at ? new Date(providerPayload.paid_at) : new Date());
    transaction.commissionRate = ledger.commissionRate;
    transaction.commissionAmount = ledger.commissionAmount;
    transaction.merchantShare = ledger.merchantShare;
    transaction.paystackFee = ledger.paystackFee;
    transaction.feeBearer = ledger.feeBearer;
    transaction.subaccountCode = ledger.subaccountCode;
    transaction.providerSnapshot = ledger.providerSnapshot;
    await transaction.save({ session });
    order.paymentStatus = "PAID";
    if (order.orderStatus === "PENDING") order.orderStatus = "CONFIRMED";
    order.timeline.push({ status: order.orderStatus, changedAt: new Date(), note: "Payment confirmed by Paystack webhook" });
    await deductReservedInventory(String(order.businessId), order.items.map((i: any) => ({ productId: String(i.productId), quantity: i.quantity })), String(order._id), session);
    await order.save({ session });
    result = transaction;
  });
  await session.endSession();
  return result;
}

export async function verifyTransaction(reference: string) {
  const paystack = await paystackProvider.verify(reference);
  if (paystack.status === "success") await markOrderPaymentSuccessful(reference, paystack, paystack.paid_at ? new Date(paystack.paid_at) : undefined);
  return { provider: paystack, transaction: await Transaction.findOne({ reference }).lean() };
}

export async function markWithdrawalTransferSucceeded(reference: string, payload: any) {
  const transferCode = payload?.transfer_code || payload?.transferCode;
  const transaction = await Transaction.findOneAndUpdate(
    {
      type: "WITHDRAWAL",
      $or: [{ reference }, ...(transferCode ? [{ transferCode }] : [])],
    },
    {
      $set: {
        status: "SUCCESS",
        paidAt: payload?.transferred_at ? new Date(payload.transferred_at) : new Date(),
        transferCode,
        providerSnapshot: payload,
        "metadata.paystackTransfer": payload,
      },
    },
    { new: true }
  );
  if (!transaction) throw new AppError("NOT_FOUND", "Withdrawal transaction not found", 404);
  return transaction;
}

export async function markWithdrawalTransferFailed(reference: string, payload: any) {
  const transferCode = payload?.transfer_code || payload?.transferCode;
  const transaction = await Transaction.findOneAndUpdate(
    {
      type: "WITHDRAWAL",
      $or: [{ reference }, ...(transferCode ? [{ transferCode }] : [])],
    },
    {
      $set: {
        status: "FAILED",
        transferCode,
        providerSnapshot: payload,
        "metadata.paystackTransfer": payload,
        "metadata.failureReason": payload?.reason || payload?.failure_reason || payload?.status,
      },
    },
    { new: true }
  );
  if (!transaction) throw new AppError("NOT_FOUND", "Withdrawal transaction not found", 404);
  return transaction;
}

export async function processPaystackWebhook(event: any) {
  const reference = event?.data?.reference;
  const eventId = String(event?.id || `${event.event}:${reference}`);
  const receipt = await WebhookEvent.findOneAndUpdate(
    { provider: "PAYSTACK", eventId },
    { $setOnInsert: { provider: "PAYSTACK", eventId, eventType: event.event, reference, payload: event, status: "PROCESSING" } },
    { upsert: true, new: true }
  );
  if (receipt.status === "PROCESSED") return { duplicate: true };
  try {
    if (event.event === "charge.success") {
      const verified = await paystackProvider.verify(reference);
      if (verified.status !== "success") throw new AppError("PAYMENT_ERROR", "Paystack verification did not return success", 422);
      await markOrderPaymentSuccessful(reference, verified, verified.paid_at ? new Date(verified.paid_at) : undefined);
    } else if (event.event === "charge.failed") {
      await Transaction.findOneAndUpdate({ reference }, { status: "FAILED", metadata: { paystack: event.data } });
    } else if (event.event === "transfer.success") {
      await markWithdrawalTransferSucceeded(reference, event.data);
    } else if (event.event === "transfer.failed" || event.event === "transfer.reversed") {
      await markWithdrawalTransferFailed(reference, event.data);
    }
    receipt.status = "PROCESSED";
    receipt.processedAt = new Date();
    await receipt.save();
    return { processed: true };
  } catch (error) {
    receipt.status = "FAILED";
    receipt.error = error instanceof Error ? error.message : "Unknown webhook error";
    await receipt.save();
    throw error;
  }
}
