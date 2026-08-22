import type { ClientSession } from "mongoose";
import { AppError } from "../../shared/errors/AppError.js";
import { Product } from "../products/product.model.js";
import { InventoryMovement } from "./inventoryMovement.model.js";

export async function reserveInventory(businessId: string, items: Array<{ productId: string; quantity: number }>, referenceId: string, session?: ClientSession) {
  for (const item of items) {
    const product = await Product.findOneAndUpdate(
      { _id: item.productId, businessId, trackInventory: true, $expr: { $gte: [{ $subtract: ["$stockQuantity", "$reservedQuantity"] }, item.quantity] } },
      { $inc: { reservedQuantity: item.quantity } },
      { new: false, session }
    );
    if (!product) throw new AppError("CONFLICT", "Insufficient inventory", 409, { productId: item.productId });
    await InventoryMovement.create(
      [
        {
          productId: item.productId,
          businessId,
          quantityBefore: product.reservedQuantity,
          quantityChange: item.quantity,
          quantityAfter: product.reservedQuantity + item.quantity,
          reason: "ORDER_RESERVED",
          referenceType: "ORDER",
          referenceId
        }
      ],
      { session }
    );
  }
}

export async function deductReservedInventory(businessId: string, items: Array<{ productId: string; quantity: number }>, referenceId: string, session?: ClientSession) {
  for (const item of items) {
    const product = await Product.findOneAndUpdate(
      { _id: item.productId, businessId, reservedQuantity: { $gte: item.quantity }, stockQuantity: { $gte: item.quantity } },
      { $inc: { stockQuantity: -item.quantity, reservedQuantity: -item.quantity } },
      { new: false, session }
    );
    if (!product) throw new AppError("CONFLICT", "Reserved inventory is no longer available", 409, { productId: item.productId });
    await InventoryMovement.create(
      [
        {
          productId: item.productId,
          businessId,
          quantityBefore: product.stockQuantity,
          quantityChange: -item.quantity,
          quantityAfter: product.stockQuantity - item.quantity,
          reason: "ORDER_COMPLETED",
          referenceType: "ORDER",
          referenceId
        }
      ],
      { session }
    );
  }
}

export async function adjustInventory(businessId: string, productId: string, change: number, reason: string, userId: string) {
  const product = await Product.findOne({ _id: productId, businessId });
  if (!product) throw new AppError("NOT_FOUND", "Product not found", 404);

  const before = product.stockQuantity;
  const after = before + change;
  if (after < 0) throw new AppError("VALIDATION_ERROR", "Stock quantity cannot be negative", 400);

  product.stockQuantity = after;
  await product.save();

  const movement = await InventoryMovement.create({
    productId,
    businessId,
    quantityBefore: before,
    quantityChange: change,
    quantityAfter: after,
    reason,
    createdBy: userId
  });

  return { product, movement };
}

