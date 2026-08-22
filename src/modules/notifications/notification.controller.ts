import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";
import { Notification } from "./notification.model.js";

export const listNotifications: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await Notification.find({ businessId: req.business!.id }).sort({ createdAt: -1 }).lean());
  } catch (error) {
    next(error);
  }
};
