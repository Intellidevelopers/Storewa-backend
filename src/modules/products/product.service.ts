import { AppError } from "../../shared/errors/AppError.js";
import { slugify } from "../../shared/utils/slug.js";
import { Product } from "./product.model.js";

export async function createProduct(businessId: string, input: Record<string, unknown>) {
  const slug = await uniqueProductSlug(businessId, slugify(String(input.name)));
  const product = await Product.create({ ...input, businessId, slug });
  return Product.findById(product._id).populate("categoryId", "name slug image");
}

export async function updateProduct(businessId: string, id: string, input: Record<string, unknown>) {
  const patch = { ...input } as Record<string, unknown>;
  if (typeof patch.name === "string") patch.slug = await uniqueProductSlug(businessId, slugify(patch.name), id);
  const product = await Product.findOneAndUpdate({ _id: id, businessId }, patch, { new: true }).populate("categoryId", "name slug image");
  if (!product) throw new AppError("NOT_FOUND", "Product not found", 404);
  return product;
}

async function uniqueProductSlug(businessId: string, base: string, ignoreId?: string) {
  let slug = base;
  let i = 2;
  while (await Product.exists({ businessId, slug, ...(ignoreId ? { _id: { $ne: ignoreId } } : {}) })) slug = `${base}-${i++}`;
  return slug;
}
