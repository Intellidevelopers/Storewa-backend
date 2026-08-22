import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { listNotifications } from "./notification.controller.js";

export const notificationRoutes = Router();
notificationRoutes.use(requireAuth, resolveTenant);
notificationRoutes.get("/", listNotifications);
