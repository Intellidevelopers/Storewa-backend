import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { ok } from "../../shared/utils/http.js";
import { Business } from "../businesses/business.model.js";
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
