import type { RequestHandler } from "express";
import { logger } from "../../config/logger.js";
import { ok } from "../../shared/utils/http.js";
import { Business } from "./business.model.js";
import { createBusiness, getBusinessKyc, refreshBusinessKycStatus, resolveBusinessBvn, submitBusinessKyc, updateOnboarding } from "./business.service.js";

export const createBusinessHandler: RequestHandler = async (req, res, next) => {
  try {
    // #region debug-point business-onboarding-500/create-business-handler
    logger.info(
      {
        debugSession: "business-onboarding-500",
        hook: "createBusinessHandler:start",
        bodyKeys: Object.keys(req.body || {}),
        hasSlug: typeof (req.body as any)?.slug === "string",
        slugValue: typeof (req.body as any)?.slug === "string" ? (req.body as any).slug : null,
        userId: req.user?.id
      },
      "[debug-business-onboarding-500] createBusinessHandler start"
    );
    // #endregion debug-point business-onboarding-500/create-business-handler
    ok(res, await createBusiness(req.user!.id, req.body), "Business created", 201);
  } catch (error) {
    // #region debug-point business-onboarding-500/create-business-handler-catch
    logger.error(
      {
        debugSession: "business-onboarding-500",
        hook: "createBusinessHandler:catch",
        errMessage: error instanceof Error ? error.message : String(error),
        errName: error instanceof Error ? error.name : "Unknown",
        errStack: error instanceof Error ? error.stack : null,
        errCode: (error as any)?.code ?? null
      },
      "[debug-business-onboarding-500] createBusinessHandler caught error"
    );
    // #endregion debug-point business-onboarding-500/create-business-handler-catch
    next(error);
  }
};

export const getCurrentBusiness: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await Business.findById(req.business!.id).lean());
  } catch (error) {
    next(error);
  }
};

export const updateBusinessOnboarding: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await updateOnboarding(req.business!.id, req.body), "Onboarding updated");
  } catch (error) {
    next(error);
  }
};

export const updateBusinessHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await updateOnboarding(req.business!.id, req.body), "Business updated");
  } catch (error) {
    next(error);
  }
};

export const submitBusinessKycHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await submitBusinessKyc(req.business!.id, req.body), "KYC verified and Paystack subaccount configured");
  } catch (error) {
    next(error);
  }
};

export const resolveBusinessBvnHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await resolveBusinessBvn(req.business!.id, req.body), "BVN resolved");
  } catch (error) {
    next(error);
  }
};

export const getBusinessKycHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await getBusinessKyc(req.business!.id), "KYC retrieved");
  } catch (error) {
    next(error);
  }
};

export const refreshBusinessKycStatusHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await refreshBusinessKycStatus(req.business!.id), "KYC status refreshed");
  } catch (error) {
    next(error);
  }
};
