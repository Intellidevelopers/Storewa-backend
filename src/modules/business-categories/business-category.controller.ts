import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { slugify } from "../../shared/utils/slug.js";
import { BusinessCategory } from "../categories/category.model.js";
import { seedBusinessCategoriesForBusiness } from "../categories/category.defaults.js";

export const listBusinessCategories: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const query = { businessId: req.business!.id, status: "ACTIVE" };
    const [items, total] = await Promise.all([
      BusinessCategory.find(query).sort({ sortOrder: 1 }).skip(skip).limit(limit).lean(),
      BusinessCategory.countDocuments(query),
    ]);
    ok(res, { items, page, limit, total });
  } catch (error) {
    next(error);
  }
};

export const seedBusinessCategories: RequestHandler = async (req, res, next) => {
  try {
    const result = await seedBusinessCategoriesForBusiness(req.business!.id);
    ok(res, result, "Business categories seeded");
  } catch (error) {
    next(error);
  }
};

export const createBusinessCategory: RequestHandler = async (req, res, next) => {
  try {
    const slug = slugify(req.body.name);
    const existing = await BusinessCategory.exists({
      businessId: req.business!.id,
      slug,
      status: "ACTIVE",
    });
    if (existing) throw new AppError("CONFLICT", "A business category with this name already exists", 409);

    ok(
      res,
      await BusinessCategory.create({ ...req.body, businessId: req.business!.id, slug }),
      "Business category created",
      201,
    );
  } catch (error) {
    next(toBusinessCategoryError(error));
  }
};

export const updateBusinessCategory: RequestHandler = async (req, res, next) => {
  try {
    const update = { ...req.body };
    if (typeof update.name === "string") {
      update.slug = slugify(update.name);
      const existing = await BusinessCategory.exists({
        businessId: req.business!.id,
        slug: update.slug,
        status: "ACTIVE",
        _id: { $ne: req.params.id },
      });
      if (existing) throw new AppError("CONFLICT", "A business category with this name already exists", 409);
    }

    const category = await BusinessCategory.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!.id },
      update,
      { new: true },
    );
    if (!category) throw new AppError("NOT_FOUND", "Business category not found", 404);
    ok(res, category, "Business category updated");
  } catch (error) {
    next(toBusinessCategoryError(error));
  }
};

export const archiveBusinessCategory: RequestHandler = async (req, res, next) => {
  try {
    const category = await BusinessCategory.findOneAndDelete({
      _id: req.params.id,
      businessId: req.business!.id,
    });
    if (!category) throw new AppError("NOT_FOUND", "Business category not found", 404);
    ok(res, category, "Business category deleted");
  } catch (error) {
    next(error);
  }
};

function toBusinessCategoryError(error: unknown) {
  if (error instanceof AppError) return error;
  if (
    typeof error === "object" &&
    error &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  ) {
    return new AppError("CONFLICT", "A business category with this name already exists", 409);
  }
  return error;
}
