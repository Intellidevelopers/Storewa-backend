import type { NextFunction, Request, Response } from "express";
import { Membership } from "../modules/team/membership.model.js";
import { Business } from "../modules/businesses/business.model.js";
import { AppError } from "../shared/errors/AppError.js";

export async function resolveTenant(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
    const requested = req.headers["x-business-id"];
    const membership = await Membership.findOne({
      userId: req.user.id,
      ...(requested ? { businessId: requested } : {}),
      status: "ACTIVE"
    }).lean();
    if (!membership) throw new AppError("FORBIDDEN", "No active business membership", 403);

    // Check if onboarding is completed, except for the onboarding update route itself
    const isOnboardingRoute = req.baseUrl === "/api/v1/business" && req.path === "/onboarding";
    if (!isOnboardingRoute) {
      const business = await Business.findById(membership.businessId).select("onboardingCompleted").lean();
      if (!business || !business.onboardingCompleted) {
        throw new AppError("FORBIDDEN", "Onboarding setup required", 403);
      }
    }

    req.business = {
      id: String(membership.businessId),
      role: membership.role,
      permissions: membership.permissions
    };
    next();
  } catch (error) {
    next(error);
  }
}
