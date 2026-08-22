import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { validate } from "../../middleware/validation.js";
import { adjustProductStock, getInventory } from "./inventory.controller.js";
import { adjustStockSchema } from "./inventory.validation.js";

export const inventoryRoutes = Router();

inventoryRoutes.use(requireAuth, resolveTenant);

inventoryRoutes.get("/", requirePermission("products.read"), getInventory);
inventoryRoutes.patch("/:productId/adjust", requirePermission("products.update"), validate(adjustStockSchema), adjustProductStock);
