import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { Product } from "./product.model.js";
import { createProduct, updateProduct } from "./product.service.js";

export const listProducts: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const query = { businessId: req.business!.id, status: { $ne: "ARCHIVED" }, ...(req.query.search ? { name: new RegExp(String(req.query.search), "i") } : {}) };
    const [items, total] = await Promise.all([
      Product.find(query).populate("categoryId", "name slug image").skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
      Product.countDocuments(query)
    ]);
    ok(res, { items, page, limit, total });
  } catch (error) {
    next(error);
  }
};

export const getProductHandler: RequestHandler = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, businessId: req.business!.id }).populate("categoryId", "name slug image").lean();
    if (!product) throw new AppError("NOT_FOUND", "Product not found", 404);
    ok(res, product);
  } catch (error) {
    next(error);
  }
};

export const createProductHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await createProduct(req.business!.id, req.body), "Product created", 201);
  } catch (error) {
    next(error);
  }
};

export const updateProductHandler: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await updateProduct(req.business!.id, req.params.id, req.body), "Product updated");
  } catch (error) {
    next(error);
  }
};

export const archiveProduct: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await updateProduct(req.business!.id, req.params.id, { status: "ARCHIVED", isVisible: false }), "Product archived");
  } catch (error) {
    next(error);
  }
};
