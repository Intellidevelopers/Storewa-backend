import { Schema, model, Types } from "mongoose";

const productSchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true },
    description: { type: String, required: true },
    images: { type: [String], default: [] },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: Number,
    currency: { type: String, default: "NGN" },
    sku: String,
    categoryId: { type: Types.ObjectId, ref: "ProductCategory", index: true },
    productType: { type: String, default: "PHYSICAL" },
    trackInventory: { type: Boolean, default: true },
    stockQuantity: { type: Number, default: 0, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    variants: { type: [Schema.Types.Mixed], default: [] },
    options: { type: [Schema.Types.Mixed], default: [] },
    isVisible: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    whatsappOrderingEnabled: { type: Boolean, default: true },
    status: { type: String, enum: ["ACTIVE", "ARCHIVED", "DRAFT"], default: "ACTIVE" }
  },
  { timestamps: true }
);
productSchema.index({ businessId: 1, slug: 1 }, { unique: true });
productSchema.index({ businessId: 1, sku: 1 }, { sparse: true });
productSchema.index({ businessId: 1, status: 1 });

export const Product = model("Product", productSchema);
