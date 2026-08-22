import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";
import { checkoutStore } from "./checkout.service.js";

export const initializeCheckout: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await checkoutStore(req.params.slug, req.body, String(req.headers["idempotency-key"])), "Checkout initialized", 201);
  } catch (error) {
    next(error);
  }
};
