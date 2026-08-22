import mongoose from "mongoose";
import { AppError } from "../../shared/errors/AppError.js";
import { deductReservedInventory } from "../inventory/inventory.service.js";
import { Order } from "../orders/order.model.js";
import { Transaction } from "./transaction.model.js";
import { WebhookEvent } from "./webhookEvent.model.js";
import { paystackProvider } from "./paystack.provider.js";

export async function markOrderPaymentSuccessful(reference: string, paidAt?: Date) {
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
    transaction.status = "SUCCESS";
    transaction.paidAt = paidAt || new Date();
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
  if (paystack.status === "success") await markOrderPaymentSuccessful(reference, paystack.paid_at ? new Date(paystack.paid_at) : undefined);
  return { provider: paystack, transaction: await Transaction.findOne({ reference }).lean() };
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
      await markOrderPaymentSuccessful(reference, verified.paid_at ? new Date(verified.paid_at) : undefined);
    } else if (event.event === "charge.failed") {
      await Transaction.findOneAndUpdate({ reference }, { status: "FAILED", metadata: { paystack: event.data } });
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
