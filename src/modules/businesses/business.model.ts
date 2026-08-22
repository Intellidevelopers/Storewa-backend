import { Schema, model, Types } from "mongoose";

const businessSchema = new Schema(
  {
    ownerId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: String,
    category: String,
    logo: String,
    coverImage: String,
    phone: String,
    whatsappNumber: String,
    email: String,
    address: String,
    city: String,
    state: String,
    country: { type: String, default: "Nigeria" },
    currency: { type: String, default: "NGN" },
    timezone: { type: String, default: "Africa/Lagos" },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" },
    plan: { type: String, enum: ["STARTER", "GROWTH", "BUSINESS"], default: "STARTER" },
    subscriptionStatus: { type: String, enum: ["ACTIVE", "TRIALING", "PAST_DUE", "CANCELLED"], default: "ACTIVE" },
    onboardingStep: { type: Number, default: 1 },
    onboardingCompleted: { type: Boolean, default: false },
    settings: { type: Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

export const Business = model("Business", businessSchema);
