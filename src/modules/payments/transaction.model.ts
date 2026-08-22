import { Schema, model, Types } from "mongoose";

const transactionSchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    customerId: { type: Types.ObjectId, ref: "Customer" },
    orderId: { type: Types.ObjectId, ref: "Order" },
    userId: { type: Types.ObjectId, ref: "User" },
    reference: { type: String, required: true, unique: true },
    provider: { type: String, enum: ["PAYSTACK"], default: "PAYSTACK" },
    type: { type: String, enum: ["ORDER_PAYMENT", "SUBSCRIPTION_PAYMENT", "REFUND", "ADJUSTMENT", "WITHDRAWAL"], required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "NGN" },
    status: { type: String, enum: ["PENDING", "SUCCESS", "FAILED", "REFUNDED"], default: "PENDING", index: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    paidAt: Date
  },
  { timestamps: true }
);
transactionSchema.index({ businessId: 1, createdAt: -1 });

export const Transaction = model("Transaction", transactionSchema);
