import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { validate } from "../../middleware/validation.js";
import { createBusinessHandler, getCurrentBusiness, updateBusinessOnboarding, updateBusinessHandler } from "./business.controller.js";
import { createBusinessSchema, onboardingSchema, updateBusinessSchema } from "./business.validation.js";

export const businessRoutes = Router();

businessRoutes.use(requireAuth);

businessRoutes.post("/", validate(createBusinessSchema), createBusinessHandler);
businessRoutes.get("/me", resolveTenant, getCurrentBusiness);
businessRoutes.patch("/me", resolveTenant, validate(updateBusinessSchema), updateBusinessHandler);
businessRoutes.patch("/onboarding", resolveTenant, validate(onboardingSchema), updateBusinessOnboarding);

