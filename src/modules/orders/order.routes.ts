import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { validate } from "../../middleware/validation.js";
import { listOrders, updateOrderStatus } from "./order.controller.js";
import { statusSchema } from "./order.validation.js";

export const orderRoutes = Router();
orderRoutes.use(requireAuth, resolveTenant);

orderRoutes.get("/", requirePermission("orders.read"), listOrders);
orderRoutes.patch("/:id/status", requirePermission("orders.update"), validate(statusSchema), updateOrderStatus);
