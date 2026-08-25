import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { slugify } from "../../shared/utils/slug.js";
import { Product } from "../products/product.model.js";
import {
  businessCategoryCatalog,
  businessVerticalSlugs,
  defaultCategoryNames,
  resetProductCategoriesForBusiness,
} from "./category.defaults.js";
import { Category } from "./category.model.js";

/**
 * Runtime safety-net filter.
 *
 * Even if the DB still contains business-vertical entries that were wrongly
 * seeded in older versions, we NEVER surface them to the merchant-facing
 * product-category UI. Merchants who created custom categories with those
 * exact same names as a business vertical SLUG are unaffected — name/slug
 * mismatches (e.g. a custom category "A Barber Shop" with slug
 * "a-barber-shop") are not in the known-bad set and are preserved.
 */
const BAD_SLUGS = Array.from(businessVerticalSlugs);

export const listCategories: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const rawSource = typeof req.query.source === "string" ? req.query.source : undefined;
    const sourceFilter = rawSource === "merchant" || rawSource === "system" ? rawSource : undefined;
    const systemSlugs = Array.from(defaultCategoryNames).map((n) => slugify(n));

    const baseQuery: Record<string, unknown> = {
      businessId: req.business!.id,
      status: "ACTIVE",
      slug: { $nin: BAD_SLUGS },
    };

    if (sourceFilter === "merchant") {
      baseQuery["source"] = "merchant";
    } else if (sourceFilter === "system") {
      baseQuery["$or"] = [
        { source: "system" },
        { source: { $exists: false }, slug: { $in: systemSlugs } },
      ];
    }

    const businessId = new Types.ObjectId(req.business!.id);
    const [categories, total, productCounts] = await Promise.all([
      Category.find(baseQuery)
        .sort({ sortOrder: 1, name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Category.countDocuments(baseQuery),
      Product.aggregate([
        {
          $match: {
            businessId,
            status: { $ne: "ARCHIVED" },
            categoryId: { $ne: null },
          },
        },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      ]),
    ]);
    const countMap = new Map(productCounts.map((item) => [String(item._id), item.count]));
    const items = categories.map((category) => ({
      ...category,
      productCount: countMap.get(String(category._id)) ?? 0,
    }));
    ok(res, { items, page, limit, total });
  } catch (error) {
    next(error);
  }
};

export const resetStarterCategories: RequestHandler = async (req, res, next) => {
  try {
    const result = await resetProductCategoriesForBusiness(req.business!.id);
    ok(res, result, "Product categories reset");
  } catch (error) {
    next(error);
  }
};

export const createCategory: RequestHandler = async (req, res, next) => {
  try {
    const slug = slugify(req.body.name);
    const existing = await Category.exists({
      businessId: req.business!.id,
      slug: { $in: [slug], $nin: BAD_SLUGS },
      status: "ACTIVE",
    });
    if (existing) throw new AppError("CONFLICT", "A category with this name already exists", 409);
    ok(
      res,
      await Category.create({ ...req.body, businessId: req.business!.id, slug }),
      "Category created",
      201,
    );
  } catch (error) {
    next(toCategoryError(error));
  }
};

export const updateCategory: RequestHandler = async (req, res, next) => {
  try {
    const update = { ...req.body };
    if (typeof update.name === "string") {
      update.slug = slugify(update.name);
      const existing = await Category.exists({
        businessId: req.business!.id,
        slug: { $in: [update.slug], $nin: BAD_SLUGS },
        status: "ACTIVE",
        _id: { $ne: req.params.id },
      });
      if (existing) throw new AppError("CONFLICT", "A category with this name already exists", 409);
    }
    const category = await Category.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business!.id },
      update,
      { new: true },
    );
    if (!category) throw new AppError("NOT_FOUND", "Category not found", 404);
    ok(res, category, "Category updated");
  } catch (error) {
    next(toCategoryError(error));
  }
};

export const archiveCategory: RequestHandler = async (req, res, next) => {
  try {
    const activeProducts = await Product.exists({
      businessId: req.business!.id,
      categoryId: req.params.id,
      status: "ACTIVE",
    });
    if (activeProducts)
      throw new AppError(
        "CONFLICT",
        "Reassign or archive active products before deleting this category",
        409,
      );
    const category = await Category.findOneAndDelete({
      _id: req.params.id,
      businessId: req.business!.id,
    });
    if (!category) throw new AppError("NOT_FOUND", "Category not found", 404);
    ok(res, category, "Category deleted");
  } catch (error) {
    next(error);
  }
};

function toCategoryError(error: unknown) {
  if (error instanceof AppError) return error;
  if (
    typeof error === "object" &&
    error &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  ) {
    return new AppError("CONFLICT", "A category with this name already exists", 409);
  }
  return error;
}

/**
 * Autosuggest endpoint for PRODUCT categories.
 *
 * Pool composition depends on context:
 *
 *   Protected (req.business set — product-category use):
 *     - User's own saved product categories FIRST (excluding business-vertical slugs
 *       via BAD_SLUGS filter, so old wrongly-seeded entries never leak into UI)
 *     - Fallback to `defaultCategoryNames` (8 sensible product starter names)
 *     - The 60+ item business-vertical catalog is NOT included here, so it
 *       never pollutes product-category dropdowns with unrelated verticals.
 *
 *   Public (no business — onboarding business-category use):
 *     - Searches `businessCategoryCatalog` (60+ verticals) only.
 *     This is a legacy code path — the public endpoint actually lives in
 *     public.controller.ts (`suggestBusinessCategories`) and the
 *     CategoryAutocompleteInput already routes there via `/categories/suggest`
 *     mounted on the public router. Still, defensive behavior is preserved.
 */
export const suggestCategories: RequestHandler = async (req, res, next) => {
  try {
    const rawQ = typeof req.query.q === "string" ? req.query.q : "";
    const q = rawQ.trim();
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 25) : 10;

    interface Candidate {
      name: string;
      slug: string;
      isOwn?: boolean;
    }
    const candidates: Candidate[] = [];
    const fallbackPool: readonly string[] = req.business?.id
      ? defaultCategoryNames
      : businessCategoryCatalog;

    // 1. User's own product categories (only available in the protected context)
    if (req.business?.id) {
      const businessId = new Types.ObjectId(req.business.id);
      const ownQuery: {
        businessId: Types.ObjectId;
        status: string;
        slug: { $nin: string[] };
        name?: unknown;
      } = {
        businessId,
        status: "ACTIVE",
        slug: { $nin: BAD_SLUGS },
      };
      if (q) {
        ownQuery.name = {
          $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
          $options: "i",
        };
      }
      const own = await Category.find(ownQuery)
        .sort({ sortOrder: 1 })
        .limit(limit)
        .lean();
      for (const c of own) candidates.push({ name: c.name, slug: c.slug, isOwn: true });
    }

    // 2. Context-appropriate fallback — skip duplicates of user's own data
    const seenSlugs = new Set(candidates.map((c) => c.slug));
    const catalogSlice = q ? fallbackPool : fallbackPool.slice(0, limit);
    for (const name of catalogSlice) {
      const slug = slugify(name);
      if (seenSlugs.has(slug)) continue;
      candidates.push({ name, slug, isOwn: false });
      seenSlugs.add(slug);
    }

    // Empty query: return the trimmed/default list we built (no scoring needed)
    if (!q) {
      const items = candidates.slice(0, limit).map(({ name, slug }) => ({ name, slug }));
      ok(res, items);
      return;
    }

    // --- Scoring pass over the combined candidate pool ---
    const qLower = q.toLowerCase();
    const scored: { name: string; slug: string; score: number; isOwn: boolean }[] = [];
    for (const c of candidates) {
      const nameLower = c.name.toLowerCase();
      let score = 0;
      if (nameLower === qLower) score += 300;
      else if (nameLower.startsWith(qLower)) score += 180;
      else if (nameLower.includes(qLower)) score += 80;
      else {
        const words = nameLower.split(/[^a-z0-9]+/).filter(Boolean);
        if (words.some((w) => w.startsWith(qLower))) score += 40;
        else if (words.some((w) => w.includes(qLower))) score += 20;
      }
      if (c.isOwn) score += 10;
      if (score > 0) scored.push({ name: c.name, slug: c.slug, score, isOwn: !!c.isOwn });
    }

    scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    const items = scored.slice(0, limit).map(({ name, slug }) => ({ name, slug }));

    const exactExists = items.some((i) => i.name.toLowerCase() === qLower);
    if (!exactExists) {
      const customName = q.charAt(0).toUpperCase() + q.slice(1);
      items.push({ name: customName, slug: slugify(customName) });
    }

    ok(res, items);
  } catch (error) {
    next(error);
  }
};
