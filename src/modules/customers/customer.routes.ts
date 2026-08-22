import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { listCustomerOrders, listCustomers, getCustomer } from "./customer.controller.js";

export const customerRoutes = Router();
customerRoutes.use(requireAuth, resolveTenant);
customerRoutes.get("/", requirePermission("customers.read"), listCustomers);
customerRoutes.get("/:id", requirePermission("customers.read"), getCustomer);
customerRoutes.get("/:id/orders", requirePermission("customers.read"), listCustomerOrders);

