import { Schema, model, Types } from "mongoose";

const notificationSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", index: true },
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    type: String,
    title: String,
    message: String,
    data: { type: Schema.Types.Mixed, default: {} },
    readAt: Date
  },
  { timestamps: true }
);
export const Notification = model("Notification", notificationSchema);
