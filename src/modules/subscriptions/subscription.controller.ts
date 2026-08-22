import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";
import { Business } from "../businesses/business.model.js";
import { planLimits } from "./subscription.constants.js";

export const getCurrentSubscription: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findById(req.business!.id).select("plan subscriptionStatus").lean();
    ok(res, { ...business, limits: business ? planLimits[business.plan as keyof typeof planLimits] : null });
  } catch (error) {
    next(error);
  }
};
