import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { slugify } from "../../shared/utils/slug.js";
import { Product } from "../products/product.model.js";
import { Category } from "./category.model.js";

export const listCategories: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const query = { businessId: req.business!.id, status: "ACTIVE" };
    const businessId = new Types.ObjectId(req.business!.id);
    const [categories, total, productCounts] = await Promise.all([
      Category.find(query).sort({ sortOrder: 1 }).skip(skip).limit(limit).lean(),
      Category.countDocuments(query),
      Product.aggregate([
        { $match: { businessId, status: { $ne: "ARCHIVED" }, categoryId: { $ne: null } } },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } }
      ])
    ]);
    const countMap = new Map(productCounts.map((item) => [String(item._id), item.count]));
    const items = categories.map((category) => ({ ...category, productCount: countMap.get(String(category._id)) ?? 0 }));
    ok(res, { items, page, limit, total });
  } catch (error) {
    next(error);
  }
};

export const createCategory: RequestHandler = async (req, res, next) => {
  try {
    const slug = slugify(req.body.name);
    const existing = await Category.exists({ businessId: req.business!.id, slug, status: "ACTIVE" });
    if (existing) throw new AppError("CONFLICT", "A category with this name already exists", 409);
    ok(res, await Category.create({ ...req.body, businessId: req.business!.id, slug }), "Category created", 201);
  } catch (error) {
    next(toCategoryError(error));
  }
};

export const updateCategory: RequestHandler = async (req, res, next) => {
  try {
    const update = { ...req.body };
    if (typeof update.name === "string") {
      update.slug = slugify(update.name);
      const existing = await Category.exists({ businessId: req.business!.id, slug: update.slug, status: "ACTIVE", _id: { $ne: req.params.id } });
      if (existing) throw new AppError("CONFLICT", "A category with this name already exists", 409);
    }
    const category = await Category.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!.id },
      update,
      { new: true }
    );
    if (!category) throw new AppError("NOT_FOUND", "Category not found", 404);
    ok(res, category, "Category updated");
  } catch (error) {
    next(toCategoryError(error));
  }
};

export const archiveCategory: RequestHandler = async (req, res, next) => {
  try {
    const activeProducts = await Product.exists({ businessId: req.business!.id, categoryId: req.params.id, status: "ACTIVE" });
    if (activeProducts) throw new AppError("CONFLICT", "Reassign or archive active products before deleting this category", 409);
    const category = await Category.findOneAndDelete({ _id: req.params.id, businessId: req.business!.id });
    if (!category) throw new AppError("NOT_FOUND", "Category not found", 404);
    ok(res, category, "Category deleted");
  } catch (error) {
    next(error);
  }
};

function toCategoryError(error: unknown) {
  if (error instanceof AppError) return error;
  if (typeof error === "object" && error && "code" in error && (error as { code?: number }).code === 11000) {
    return new AppError("CONFLICT", "A category with this name already exists", 409);
  }
  return error;
}
