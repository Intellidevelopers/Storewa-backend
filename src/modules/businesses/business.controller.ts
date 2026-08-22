import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";
import { Business } from "./business.model.js";
import { createBusiness, refreshBusinessKycStatus, submitBusinessKyc, updateOnboarding } from "./business.service.js";

export const createBusinessHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await createBusiness(req.user!.id, req.body), "Business created", 201);
  } catch (error) {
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

export const refreshBusinessKycStatusHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await refreshBusinessKycStatus(req.business!.id), "KYC status refreshed");
  } catch (error) {
    next(error);
  }
};
