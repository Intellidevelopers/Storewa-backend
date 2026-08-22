import type { RequestHandler } from "express";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { Product } from "../products/product.model.js";
import { adjustInventory } from "./inventory.service.js";

export const getInventory: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const query = { businessId: req.business!.id, trackInventory: true };
    const [items, total] = await Promise.all([
      Product.find(query).skip(skip).limit(limit).lean(),
      Product.countDocuments(query)
    ]);
    ok(res, { items, page, limit, total });
  } catch (error) {
    next(error);
  }
};

export const adjustProductStock: RequestHandler = async (req, res, next) => {
  try {
    const { quantity, reason } = req.body;
    const { product, movement } = await adjustInventory(
      req.business!.id,
      req.params.productId,
      quantity,
      reason || "Manual adjustment",
      req.user!.id
    );
    ok(res, { product, movement }, "Inventory adjusted");
  } catch (error) {
    next(error);
  }
};
