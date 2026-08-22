import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";
import { Business } from "../businesses/business.model.js";
import { Category } from "../categories/category.model.js";
import { Product } from "../products/product.model.js";
import { Storefront } from "../storefront/storefront.model.js";

export const getPublicStore: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.slug, status: "ACTIVE" }).select("name slug description logo currency country category whatsappNumber city state").lean();
    const storefront = business ? await Storefront.findOne({ businessId: business._id, status: "PUBLISHED" }).select("published status publishedAt").lean() : null;
    ok(res, business && storefront ? { business, storefront: storefront.published } : null);
  } catch (error) {
    next(error);
  }
};

export const listPublicProducts: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.slug, status: "ACTIVE" }).lean();
    const items = business ? await Product.find({ businessId: business._id, status: "ACTIVE", isVisible: true }).select("name slug description images price currency categoryId isFeatured variants options").lean() : [];
    ok(res, items);
  } catch (error) {
    next(error);
  }
};

export const getPublicProduct: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.slug, status: "ACTIVE" }).lean();
    const product = business ? await Product.findOne({ businessId: business._id, slug: req.params.productSlug, status: "ACTIVE", isVisible: true }).lean() : null;
    ok(res, product);
  } catch (error) {
    next(error);
  }
};

export const listPublicCategories: RequestHandler = async (req, res, next) => {
  try {
    const business = await Business.findOne({ slug: req.params.slug, status: "ACTIVE" }).lean();
    const items = business ? await Category.find({ businessId: business._id, status: "ACTIVE" }).sort({ sortOrder: 1 }).lean() : [];
    ok(res, items);
  } catch (error) {
    next(error);
  }
};
