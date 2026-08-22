import { Schema, model } from "mongoose";

const webhookEventSchema = new Schema(
  {
    provider: { type: String, required: true },
    eventId: { type: String, required: true },
    eventType: { type: String, required: true },
    reference: String,
    status: { type: String, enum: ["PROCESSING", "PROCESSED", "FAILED"], default: "PROCESSING" },
    payload: { type: Schema.Types.Mixed, required: true },
    error: String,
    processedAt: Date
  },
  { timestamps: true }
);
webhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

export const WebhookEvent = model("WebhookEvent", webhookEventSchema);
