import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { getCurrentSubscription } from "./subscription.controller.js";

export const subscriptionRoutes = Router();
subscriptionRoutes.use(requireAuth, resolveTenant);
subscriptionRoutes.get("/current", getCurrentSubscription);
