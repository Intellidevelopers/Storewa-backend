import { Schema, model, Types } from "mongoose";

const sessionSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    refreshTokenHash: { type: String, required: true },
    userAgent: String,
    ip: String,
    revokedAt: Date,
    expiresAt: { type: Date, required: true, index: true }
  },
  { timestamps: true }
);

export const Session = model("Session", sessionSchema);
