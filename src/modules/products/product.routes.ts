import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { validate } from "../../middleware/validation.js";
import { archiveProduct, createProductHandler, getProductHandler, listProducts, updateProductHandler } from "./product.controller.js";
import { productCreateSchema, productUpdateSchema } from "./product.validation.js";

export const productRoutes = Router();
productRoutes.use(requireAuth, resolveTenant);

productRoutes.get("/", requirePermission("products.read"), listProducts);
productRoutes.get("/:id", requirePermission("products.read"), getProductHandler);
productRoutes.post("/", requirePermission("products.create"), validate(productCreateSchema), createProductHandler);
productRoutes.patch("/:id", requirePermission("products.update"), validate(productUpdateSchema), updateProductHandler);
productRoutes.delete("/:id", requirePermission("products.delete"), archiveProduct);
