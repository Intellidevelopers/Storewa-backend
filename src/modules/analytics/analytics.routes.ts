import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { getAnalyticsOverview } from "./analytics.controller.js";

export const analyticsRoutes = Router();
analyticsRoutes.use(requireAuth, resolveTenant, requirePermission("analytics.read"));
analyticsRoutes.get("/overview", getAnalyticsOverview);
