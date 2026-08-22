import { Schema, model, Types } from "mongoose";

export const orderStatuses = ["PENDING", "CONFIRMED", "PROCESSING", "READY", "COMPLETED", "CANCELLED"] as const;
export const paymentStatuses = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;

const orderSchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    orderNumber: { type: String, required: true },
    customerId: { type: Types.ObjectId, ref: "Customer", required: true, index: true },
    items: { type: [Schema.Types.Mixed], required: true },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    deliveryFee: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: "NGN" },
    discountCode: String,
    paymentStatus: { type: String, enum: paymentStatuses, default: "PENDING", index: true },
    orderStatus: { type: String, enum: orderStatuses, default: "PENDING", index: true },
    customerSnapshot: { type: Schema.Types.Mixed, required: true },
    shippingAddress: { type: Schema.Types.Mixed, required: true },
    customerNotes: String,
    paymentReference: { type: String, index: true },
    idempotencyKey: { type: String, index: true },
    timeline: { type: [Schema.Types.Mixed], default: [] }
  },
  { timestamps: true }
);
orderSchema.index({ businessId: 1, orderNumber: 1 }, { unique: true });
orderSchema.index({ businessId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
orderSchema.index({ businessId: 1, createdAt: -1 });

export const Order = model("Order", orderSchema);
