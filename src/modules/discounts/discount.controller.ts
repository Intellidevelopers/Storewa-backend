import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { Discount } from "./discount.model.js";

export const listDiscounts: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    ok(res, { items: await Discount.find({ businessId: req.business!.id }).skip(skip).limit(limit).lean(), page, limit });
  } catch (error) {
    next(error);
  }
};

export const createDiscount: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await Discount.create({ ...req.body, businessId: req.business!.id, code: req.body.code.toUpperCase() }), "Discount created", 201);
  } catch (error) {
    next(error);
  }
};

export const updateDiscount: RequestHandler = async (req, res, next) => {
  try {
    const updateData = { ...req.body };
    if (updateData.code) updateData.code = updateData.code.toUpperCase();
    const discount = await Discount.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!.id },
      updateData,
      { new: true }
    );
    if (!discount) throw new AppError("NOT_FOUND", "Discount not found", 404);
    ok(res, discount, "Discount updated");
  } catch (error) {
    next(error);
  }
};

export const deleteDiscount: RequestHandler = async (req, res, next) => {
  try {
    const discount = await Discount.findOneAndDelete({ _id: req.params.id, businessId: req.business!.id });
    if (!discount) throw new AppError("NOT_FOUND", "Discount not found", 404);
    ok(res, null, "Discount deleted");
  } catch (error) {
    next(error);
  }
};
