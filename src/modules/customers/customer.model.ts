import { Schema, model, Types } from "mongoose";

const customerSchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true },
    phone: String,
    email: String,
    whatsappNumber: String,
    address: String,
    city: String,
    state: String,
    totalOrders: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    averageOrderValue: { type: Number, default: 0 },
    lastOrderAt: Date,
    status: { type: String, enum: ["ACTIVE", "BLOCKED"], default: "ACTIVE" },
    notes: String
  },
  { timestamps: true }
);
customerSchema.index({ businessId: 1, phone: 1 }, { sparse: true });
customerSchema.index({ businessId: 1, email: 1 }, { sparse: true });

export const Customer = model("Customer", customerSchema);
