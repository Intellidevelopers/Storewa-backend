import { Schema, model, Types } from "mongoose";

export const roles = ["OWNER", "ADMIN", "MANAGER", "STAFF", "ACCOUNTANT", "SUPPORT"] as const;

const membershipSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    role: { type: String, enum: roles, required: true },
    permissions: { type: [String], default: [] },
    status: { type: String, enum: ["ACTIVE", "INVITED", "REMOVED"], default: "ACTIVE" }
  },
  { timestamps: true }
);
membershipSchema.index({ userId: 1, businessId: 1 }, { unique: true });

export const Membership = model("Membership", membershipSchema);
