import { Schema, model, Types } from "mongoose";

const config = {
  logo: String,
  coverImage: String,
  name: String,
  description: String,
  accentColor: { type: String, default: "#16a34a" },
  theme: { type: String, default: "light" },
  fontFamily: { type: String, default: "Inter" },
  productCardStyle: { type: String, default: "standard" },
  layout: { type: String, default: "grid" },
  featuredProducts: [{ type: Types.ObjectId, ref: "Product" }],
  socialLinks: { type: Schema.Types.Mixed, default: {} },
  whatsappCTA: String,
  contactInformation: { type: Schema.Types.Mixed, default: {} }
};

const storefrontSchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, unique: true, index: true },
    draft: { type: config, default: {} },
    published: { type: config, default: {} },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "UNPUBLISHED"], default: "DRAFT" },
    publishedAt: Date
  },
  { timestamps: true }
);

export const Storefront = model("Storefront", storefrontSchema);
