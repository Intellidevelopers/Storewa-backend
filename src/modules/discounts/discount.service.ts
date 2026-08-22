import { AppError } from "../../shared/errors/AppError.js";
import { Discount } from "./discount.model.js";

export async function calculateDiscount(businessId: string, code: string | undefined, subtotal: number, productIds: string[], categoryIds: string[]) {
  if (!code) return { discountAmount: 0 };
  const now = new Date();
  const discount = await Discount.findOne({ businessId, code: code.toUpperCase(), status: "ACTIVE" });
  if (!discount) throw new AppError("VALIDATION_ERROR", "Invalid discount code", 400);
  if (discount.startDate && discount.startDate > now) throw new AppError("VALIDATION_ERROR", "Discount is not active yet", 400);
  if (discount.endDate && discount.endDate < now) throw new AppError("VALIDATION_ERROR", "Discount has expired", 400);
  const usageCount = Number(discount.usageCount || 0);
  const minimumOrderAmount = Number(discount.minimumOrderAmount || 0);
  const value = Number(discount.value);
  const maximumDiscount = discount.maximumDiscount == null ? undefined : Number(discount.maximumDiscount);
  if (discount.usageLimit && usageCount >= Number(discount.usageLimit)) throw new AppError("VALIDATION_ERROR", "Discount usage limit reached", 400);
  if (subtotal < minimumOrderAmount) throw new AppError("VALIDATION_ERROR", "Order does not meet minimum discount amount", 400);
  if (discount.applicableProducts.length && !discount.applicableProducts.some((id) => productIds.includes(String(id)))) throw new AppError("VALIDATION_ERROR", "Discount does not apply to these products", 400);
  if (discount.applicableCategories.length && !discount.applicableCategories.some((id) => categoryIds.includes(String(id)))) throw new AppError("VALIDATION_ERROR", "Discount does not apply to these categories", 400);
  const raw = discount.type === "PERCENTAGE" ? subtotal * (value / 100) : value;
  const discountAmount = Math.min(raw, maximumDiscount ?? raw, subtotal);
  return { discount, discountAmount };
}
