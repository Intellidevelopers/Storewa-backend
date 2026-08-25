import { Schema, model, Types } from "mongoose";

const discountSchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    code: { type: String, required: true, uppercase: true },
    type: { type: String, enum: ["PERCENTAGE", "FIXED"], required: true },
    value: { type: Number, required: true, min: 0 },
    minimumOrderAmount: { type: Number, default: 0 },
    maximumDiscount: Number,
    startDate: Date,
    endDate: Date,
    usageLimit: Number,
    usageCount: { type: Number, default: 0 },
    perCustomerLimit: Number,
    applicableProducts: [{ type: Types.ObjectId, ref: "Product" }],
    applicableCategories: [{ type: Types.ObjectId, ref: "ProductCategory" }],
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" }
  },
  { timestamps: true }
);
discountSchema.index({ businessId: 1, code: 1 }, { unique: true });

export const Discount = model("Discount", discountSchema);
