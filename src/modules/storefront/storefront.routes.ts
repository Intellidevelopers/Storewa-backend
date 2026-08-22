import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { getStorefront, publishStorefront, saveStorefrontDraft } from "./storefront.controller.js";

export const storefrontRoutes = Router();
storefrontRoutes.use(requireAuth, resolveTenant);

storefrontRoutes.get("/", requirePermission("store.update"), getStorefront);
storefrontRoutes.patch("/", requirePermission("store.update"), saveStorefrontDraft);
storefrontRoutes.post("/publish", requirePermission("store.update"), publishStorefront);
