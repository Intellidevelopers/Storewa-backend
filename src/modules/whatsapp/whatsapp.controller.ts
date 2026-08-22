import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";

export const createOrderLink: RequestHandler = (req, res) => {
  const phone = String(req.query.phone || "").replace(/\D/g, "");
  const text = encodeURIComponent(String(req.query.text || "Hello, I want to place an order"));
  ok(res, { url: `https://wa.me/${phone}?text=${text}` });
};
