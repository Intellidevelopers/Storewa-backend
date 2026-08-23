import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { validate } from "../../middleware/validation.js";
import {
  createBusinessHandler,
  getBusinessKycHandler,
  getCurrentBusiness,
  refreshBusinessKycStatusHandler,
  resolveBusinessBvnHandler,
  submitBusinessKycHandler,
  updateBusinessOnboarding,
  updateBusinessHandler,
} from "./business.controller.js";
import { createBusinessSchema, kycSchema, onboardingSchema, resolveBvnSchema, updateBusinessSchema } from "./business.validation.js";

export const businessRoutes = Router();

businessRoutes.use(requireAuth);

businessRoutes.post("/", validate(createBusinessSchema), createBusinessHandler);
businessRoutes.get("/me", resolveTenant, getCurrentBusiness);
businessRoutes.patch("/me", resolveTenant, validate(updateBusinessSchema), updateBusinessHandler);
businessRoutes.get("/me/kyc", resolveTenant, getBusinessKycHandler);
businessRoutes.post("/me/kyc/resolve-bvn", resolveTenant, validate(resolveBvnSchema), resolveBusinessBvnHandler);
businessRoutes.post("/me/kyc", resolveTenant, validate(kycSchema), submitBusinessKycHandler);
businessRoutes.post("/me/kyc/refresh", resolveTenant, refreshBusinessKycStatusHandler);
businessRoutes.patch("/onboarding", resolveTenant, validate(onboardingSchema), updateBusinessOnboarding);
