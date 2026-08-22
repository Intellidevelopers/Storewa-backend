import { Schema, model, Types } from "mongoose";

const categorySchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true },
    slug: { type: String, required: true },
    description: String,
    image: String,
    sortOrder: { type: Number, default: 0 },
    status: { type: String, enum: ["ACTIVE", "ARCHIVED"], default: "ACTIVE" }
  },
  { timestamps: true }
);
categorySchema.index({ businessId: 1, slug: 1 }, { unique: true });

export const Category = model("Category", categorySchema);
