import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { ok } from "../../shared/utils/http.js";
import { slugify } from "../../shared/utils/slug.js";
import { Business } from "../businesses/business.model.js";
import { businessCategoryCatalog, defaultCategoryNames } from "../categories/category.defaults.js";
import { Category } from "../categories/category.model.js";
import { Product } from "../products/product.model.js";
import { Storefront } from "../storefront/storefront.model.js";

export const getPublicStore: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.slug, status: "ACTIVE" }).select("name slug description logo currency country category whatsappNumber city state settings").lean();
    const storefront = business ? await Storefront.findOne({ businessId: business._id, status: "PUBLISHED" }).select("published status publishedAt").lean() : null;
    if (!business || !storefront) {
      ok(res, null);
      return;
    }
    const delivery = typeof business.settings === "object" && business.settings ? (business.settings as any).delivery : undefined;
    ok(res, {
      business: {
        ...business,
        settings: {
          delivery: {
            enabled: Boolean(delivery?.enabled),
            fee: Number.isFinite(Number(delivery?.fee)) ? Number(delivery.fee) : 0
          }
        }
      },
      storefront: storefront.published
    });
  } catch (error) {
    next(error);
  }
};

export const listPublicProducts: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.slug, status: "ACTIVE" }).lean();
    const items = business ? await Product.find({ businessId: business._id, status: "ACTIVE", isVisible: true }).select("name slug description images price compareAtPrice currency categoryId stockQuantity reservedQuantity isFeatured variants options").populate("categoryId", "name slug image").lean() : [];
    ok(res, items);
  } catch (error) {
    next(error);
  }
};

export const getPublicProduct: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.slug, status: "ACTIVE" }).lean();
    const product = business ? await Product.findOne({ businessId: business._id, slug: req.params.productSlug, status: "ACTIVE", isVisible: true }).populate("categoryId", "name slug image").lean() : null;
    ok(res, product);
  } catch (error) {
    next(error);
  }
};

export const listPublicCategories: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.slug, status: "ACTIVE" }).lean();
    if (!business) {
      ok(res, []);
      return;
    }
    const businessId = new Types.ObjectId(String(business._id));
    const [categories, productCounts] = await Promise.all([
      Category.find({ businessId: business._id, status: "ACTIVE" }).sort({ sortOrder: 1 }).lean(),
      Product.aggregate([
        { $match: { businessId, status: "ACTIVE", isVisible: true, categoryId: { $ne: null } } },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } }
      ])
    ]);
    const countMap = new Map(productCounts.map((item) => [String(item._id), item.count]));
    const items = categories.map((category) => ({ ...category, productCount: countMap.get(String(category._id)) ?? 0 }));
    ok(res, items);
  } catch (error) {
    next(error);
  }
};

export const listDefaultProductCategories: RequestHandler = async (_req, res, next) => {
  try {
    const items = defaultCategoryNames.map((name) => ({
      _id: slugify(name),
      name,
      slug: slugify(name),
    }));
    ok(res, items);
  } catch (error) {
    next(error);
  }
};

/**
 * Public autosuggest endpoint used during onboarding. Searches the shared
 * business-category catalog (no business or auth required) and returns ranked
 * suggestions, including a free-text option when nothing else matches.
 */
export const suggestBusinessCategories: RequestHandler = async (req, res, next) => {
  try {
    const rawQ = typeof req.query.q === "string" ? req.query.q : "";
    const q = rawQ.trim();
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 25) : 10;

    if (!q) {
      const items = businessCategoryCatalog.slice(0, limit).map((name) => ({
        name,
        slug: slugify(name),
      }));
      ok(res, items);
      return;
    }

    const qLower = q.toLowerCase();
    const scored: { name: string; slug: string; score: number }[] = [];
    for (const name of businessCategoryCatalog) {
      const nameLower = name.toLowerCase();
      let score = 0;
      if (nameLower === qLower) score += 200;
      else if (nameLower.startsWith(qLower)) score += 120;
      else if (nameLower.includes(qLower)) score += 60;
      else {
        const words = nameLower.split(/[^a-z0-9]+/).filter(Boolean);
        if (words.some((w) => w.startsWith(qLower))) score += 30;
        else if (words.some((w) => w.includes(qLower))) score += 15;
      }
      if (score > 0) scored.push({ name, slug: slugify(name), score });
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
