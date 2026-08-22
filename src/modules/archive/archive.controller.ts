import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { Category } from "../categories/category.model.js";
import { Product } from "../products/product.model.js";

type ArchiveResource = "products" | "categories";

function getArchiveResource(value: unknown): ArchiveResource {
  if (value === "products" || value === "categories") return value;
  throw new AppError("VALIDATION_ERROR", "Archive resource must be products or categories", 400);
}

export const listArchivedItems: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const resource = req.query.resource ? getArchiveResource(req.query.resource) : null;
    const search = req.query.search ? { name: new RegExp(String(req.query.search), "i") } : {};
    const resources: ArchiveResource[] = resource ? [resource] : ["products", "categories"];

    const [products, categories] = await Promise.all([
      resources.includes("products")
        ? Product.find({ businessId: req.business!.id, status: "ARCHIVED", ...search }).skip(resource === "products" ? skip : 0).limit(resource === "products" ? limit : 50).sort({ updatedAt: -1 }).lean()
        : [],
      resources.includes("categories")
        ? Category.find({ businessId: req.business!.id, status: "ARCHIVED", ...search }).skip(resource === "categories" ? skip : 0).limit(resource === "categories" ? limit : 50).sort({ updatedAt: -1 }).lean()
        : []
    ]);

    const [productTotal, categoryTotal] = await Promise.all([
      resources.includes("products") ? Product.countDocuments({ businessId: req.business!.id, status: "ARCHIVED", ...search }) : 0,
      resources.includes("categories") ? Category.countDocuments({ businessId: req.business!.id, status: "ARCHIVED", ...search }) : 0
    ]);

    const items = [
      ...products.map((item) => ({ ...item, resource: "products" })),
      ...categories.map((item) => ({ ...item, resource: "categories" }))
    ].sort((a, b) => new Date(b.updatedAt as Date).getTime() - new Date(a.updatedAt as Date).getTime());

    ok(res, {
      items: resource ? items : items.slice(skip, skip + limit),
      totals: { products: productTotal, categories: categoryTotal, all: productTotal + categoryTotal },
      page,
      limit,
      total: resource === "products" ? productTotal : resource === "categories" ? categoryTotal : productTotal + categoryTotal
    });
  } catch (error) {
    next(error);
  }
};

export const restoreArchivedItem: RequestHandler = async (req, res, next) => {
  try {
    const resource = getArchiveResource(req.params.resource);
    const item =
      resource === "products"
        ? await Product.findOneAndUpdate({ _id: req.params.id, businessId: req.business!.id, status: "ARCHIVED" }, { status: "ACTIVE", isVisible: true }, { new: true })
        : await Category.findOneAndUpdate({ _id: req.params.id, businessId: req.business!.id, status: "ARCHIVED" }, { status: "ACTIVE" }, { new: true });
    if (!item) throw new AppError("NOT_FOUND", "Archived item not found", 404);
    ok(res, { ...item.toObject(), resource }, "Item restored");
  } catch (error) {
    next(error);
  }
};

export const permanentlyDeleteArchivedItem: RequestHandler = async (req, res, next) => {
  try {
    const resource = getArchiveResource(req.params.resource);
    const item =
      resource === "products"
        ? await Product.findOneAndDelete({ _id: req.params.id, businessId: req.business!.id, status: "ARCHIVED" })
        : await Category.findOneAndDelete({ _id: req.params.id, businessId: req.business!.id, status: "ARCHIVED" });
    if (!item) throw new AppError("NOT_FOUND", "Archived item not found", 404);
    ok(res, null, "Item permanently deleted");
  } catch (error) {
    next(error);
  }
};
