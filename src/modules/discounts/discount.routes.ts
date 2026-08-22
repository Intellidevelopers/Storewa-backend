import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { validate } from "../../middleware/validation.js";
import { createDiscount, listDiscounts, updateDiscount, deleteDiscount } from "./discount.controller.js";
import { discountSchema, updateDiscountSchema } from "./discount.validation.js";

export const discountRoutes = Router();
discountRoutes.use(requireAuth, resolveTenant);

discountRoutes.get("/", requirePermission("products.read"), listDiscounts);
discountRoutes.post("/", requirePermission("products.create"), validate(discountSchema), createDiscount);
discountRoutes.patch("/:id", requirePermission("products.update"), validate(updateDiscountSchema), updateDiscount);
discountRoutes.delete("/:id", requirePermission("products.delete"), deleteDiscount);

