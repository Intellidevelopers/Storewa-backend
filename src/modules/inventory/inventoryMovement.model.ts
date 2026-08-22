import { Schema, model, Types } from "mongoose";

const inventoryMovementSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", required: true, index: true },
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    quantityBefore: Number,
    quantityChange: Number,
    quantityAfter: Number,
    reason: { type: String, required: true },
    referenceType: String,
    referenceId: String,
    createdBy: { type: Types.ObjectId, ref: "User" }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const InventoryMovement = model("InventoryMovement", inventoryMovementSchema);
