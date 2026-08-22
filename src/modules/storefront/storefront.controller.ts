import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";
import { Storefront } from "./storefront.model.js";

export const getStorefront: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await Storefront.findOne({ businessId: req.business!.id }).lean());
  } catch (error) {
    next(error);
  }
};

export const saveStorefrontDraft: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await Storefront.findOneAndUpdate({ businessId: req.business!.id }, { draft: req.body, status: "DRAFT" }, { upsert: true, new: true }), "Storefront draft saved");
  } catch (error) {
    next(error);
  }
};

export const publishStorefront: RequestHandler = async (req, res, next) => {
  try {
    const current = await Storefront.findOne({ businessId: req.business!.id });
    ok(res, await Storefront.findOneAndUpdate({ businessId: req.business!.id }, { published: current?.draft || {}, status: "PUBLISHED", publishedAt: new Date() }, { upsert: true, new: true }), "Storefront published");
  } catch (error) {
    next(error);
  }
};
