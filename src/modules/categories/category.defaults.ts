import { Types } from "mongoose";
import { slugify } from "../../shared/utils/slug.js";
import { BusinessCategory, Category, ProductCategory } from "./category.model.js";
import { Product } from "../products/product.model.js";

// ---------------------------------------------------------------------------
// Source-of-truth catalogs (these are the raw name lists we seed from)
// ---------------------------------------------------------------------------

/**
 * Starter list of PRODUCT categories — these describe product shelves/SKUs,
 * not the merchant's business vertical. Keep this list distinct from
 * `businessCategoryCatalog` so onboarding/business classification never leaks
 * into product grouping.
 *
 * -> stored in the `productcategories` Mongo collection
 */
export const defaultCategoryNames = [
  "Clothing",
  "Dresses",
  "Tops",
  "Shirts",
  "Trousers",
  "Jeans",
  "Skirts",
  "Activewear",
  "Underwear",
  "Shoes",
  "Sneakers",
  "Sandals",
  "Bags",
  "Wallets",
  "Watches",
  "Jewelry",
  "Sunglasses",
  "Hair Products",
  "Skin Care",
  "Makeup",
  "Perfumes",
  "Nail Products",
  "Bath & Body",
  "Packaged Food",
  "Snacks",
  "Beverages",
  "Baked Goods",
  "Fresh Produce",
  "Meat & Seafood",
  "Pantry Staples",
  "Phones",
  "Phone Accessories",
  "Laptops",
  "Computer Accessories",
  "TV & Video",
  "Audio Devices",
  "Gaming",
  "Small Appliances",
  "Furniture",
  "Home Decor",
  "Kitchenware",
  "Bedding",
  "Lighting",
  "Cleaning Supplies",
  "Books",
  "Stationery",
  "Office Supplies",
  "Toys",
  "Baby Products",
  "Pet Products",
  "Sports Gear",
  "Fitness Equipment",
  "Car Accessories",
  "Tools",
  "Hardware",
  "Health Products",
  "Supplements",
  "Medical Supplies",
  "Gift Items",
  "Party Supplies",
  "Art Supplies",
  "Digital Products",
  "Service Packages",
  "Other",
] as const;

/**
 * Extended catalog of BUSINESS verticals — describes what kind of store the
 * merchant runs. Values like "Barber Shop", "Logistics & Delivery", "Tailoring
 * & Fashion Design" are business types, NOT product groupings.
 *
 * -> stored in the `businesscategories` Mongo collection
 * -> also used in-memory for the onboarding autosuggest (public suggest endpoint)
 */
export const businessCategoryCatalog = [
  "Fashion & Apparel",
  "Clothing & Fashion",
  "Women's Fashion",
  "Men's Fashion",
  "Kids & Baby Wear",
  "Shoes & Footwear",
  "Bags & Accessories",
  "Watches & Jewelry",
  "Beauty & Cosmetics",
  "Skincare",
  "Makeup & Cosmetics",
  "Hair Care & Products",
  "Fragrance & Perfumes",
  "Nail Care & Spa",
  "Food & Snacks",
  "Restaurants & Meals",
  "Bakery & Pastries",
  "Drinks & Beverages",
  "Groceries & Provisions",
  "Fast Food & Confectionery",
  "Fruits & Vegetables",
  "Health & Wellness",
  "Pharmacy & Supplements",
  "Fitness & Gym Equipment",
  "Alternative Medicine",
  "Electronics",
  "Phones & Accessories",
  "Computers & Laptops",
  "Home Appliances",
  "Cameras & Photography",
  "Audio & Headphones",
  "Gaming & Consoles",
  "Home & Living",
  "Furniture & Decor",
  "Kitchen & Dining",
  "Bedding & Linens",
  "Home Cleaning",
  "Lighting & Interior",
  "Gifts & Accessories",
  "Stationery & Office",
  "Books & Stationery",
  "Toys & Games",
  "Art & Crafts Supplies",
  "Souvenirs & Party Supplies",
  "Sports & Outdoors",
  "Sportswear & Sneakers",
  "Outdoor & Camping Gear",
  "Automobile & Parts",
  "Automotive Accessories",
  "Baby & Kids",
  "Mother & Baby",
  "Toys for Kids",
  "Pet Supplies",
  "Agriculture & Farming",
  "Building Materials & Hardware",
  "Tools & Hardware",
  "Industrial Equipment",
  "Printing & Branding",
  "Photography & Video",
  "Event Planning & Catering",
  "Tailoring & Fashion Design",
  "Hair Styling / Salon",
  "Barber Shop",
  "Laundry & Dry Cleaning",
  "Cleaning Services",
  "Logistics & Delivery",
  "Other",
] as const;

// ---------------------------------------------------------------------------
// Derived helper sets
// ---------------------------------------------------------------------------

/**
 * Slugs of entries in `businessCategoryCatalog`. These are business verticals,
 * not product shelves, so they should not be seeded into or surfaced from
 * productcategories.
 *
 * This is the "known bad" set — slugs like `barber-shop`, `logistics-delivery`,
 * `tailoring-fashion-design` should never appear as product-grouping labels.
 *
 * NOTE: "Other" is deliberately allowed as a generic fallback/reassignment
 * product category.
 */
export const businessVerticalSlugs = (() => {
  const allowed = new Set([slugify("Other")]);
  const set = new Set<string>();
  for (const name of businessCategoryCatalog) {
    const s = slugify(name);
    if (!allowed.has(s)) set.add(s);
  }
  return set;
})();

// ---------------------------------------------------------------------------
// PRODUCT-category seeding (collection: `productcategories`)
// ---------------------------------------------------------------------------

/**
 * Seeds the product `defaultCategoryNames` starter list into the
 * `productcategories` collection for a new business.
 *
 * Safe to call multiple times: if ANY product category already exists for the
 * business we skip insertion entirely, so re-running never duplicates.
 */
export async function seedDefaultCategories(businessId: unknown) {
  const existing = await ProductCategory.countDocuments({ businessId });
  if (existing > 0) return;

  const id = toObjectId(businessId);
  await ProductCategory.insertMany(
    defaultCategoryNames.map((name, index) => ({
      businessId: id,
      name,
      slug: slugify(name),
      sortOrder: index + 1,
      status: "ACTIVE",
      source: "system",
    })),
    { ordered: false },
  );
}

/**
 * Standalone idempotent seeder for the PRODUCT-category starter set.
 *
 * - Creates any missing `defaultCategoryNames` entries (unique `(businessId, slug)`
 *   index guards against duplicates)
 * - Does NOT delete or modify any custom product categories the merchant added
 * - Useful for back-filling older businesses seeded with a wrong / incomplete set
 */
export async function seedProductCategoriesForBusiness(businessId: unknown) {
  const id = toObjectId(businessId);

  const existingDocs = await ProductCategory.find({ businessId: id }).select("slug").lean();
  const existingSlugs = new Set(existingDocs.map((c) => c.slug));

  const toInsert = defaultCategoryNames
    .filter((name) => !existingSlugs.has(slugify(name)))
    .map((name, index) => ({
      businessId: id,
      name,
      slug: slugify(name),
      sortOrder: (existingDocs.length || 0) + index + 1,
      status: "ACTIVE" as const,
      source: "system" as const,
    }));

  if (toInsert.length === 0) return { inserted: 0, total: defaultCategoryNames.length };

  const result = await ProductCategory.insertMany(toInsert, { ordered: false });
  return { inserted: result.length, total: defaultCategoryNames.length };
}

/**
 * Data-cleansing migration for existing businesses whose `productcategories`
 * collection was polluted by the old seeder that copied the 60+ entry
 * business-vertical catalog into product categories.
 *
 * What it does (per business):
 *   1. Finds any ProductCategory docs whose slugs are in the `businessVerticalSlugs`
 *      known-bad set
 *   2. Ensures the "Other" starter category exists
 *   3. Re-assigns any Products currently attached to bad categories -> "Other"
 *      (prevents data loss)
 *   4. Deletes the bad ProductCategory documents
 *   5. Inserts any correct starter product categories still missing
 */
export async function resetProductCategoriesForBusiness(businessId: unknown) {
  const id = toObjectId(businessId);

  const badDocs = await ProductCategory.find({
    businessId: id,
    slug: { $in: Array.from(businessVerticalSlugs) },
  }).lean();
  const badIds = badDocs.map((c) => c._id as Types.ObjectId);

  let otherCategoryId: Types.ObjectId;
  const existingOther = await ProductCategory.findOne({
    businessId: id,
    slug: slugify("Other"),
  }).lean();
  if (existingOther) {
    otherCategoryId = existingOther._id as Types.ObjectId;
  } else {
    const created = await ProductCategory.create({
      businessId: id,
      name: "Other",
      slug: slugify("Other"),
      sortOrder: defaultCategoryNames.length,
      status: "ACTIVE",
      source: "system",
    });
    otherCategoryId = created._id as Types.ObjectId;
  }

  let reassignedProducts = 0;
  if (badIds.length > 0) {
    const updateResult = await Product.updateMany(
      { businessId: id, categoryId: { $in: badIds } },
      { $set: { categoryId: otherCategoryId } },
    );
    reassignedProducts = Number(updateResult.modifiedCount || 0);
    await ProductCategory.deleteMany({ _id: { $in: badIds } });
  }

  const { inserted, total } = await seedProductCategoriesForBusiness(id);

  return {
    removedBadCategories: badIds.length,
    reassignedProducts,
    insertedStarters: inserted,
    totalStarters: total,
  };
}

// ---------------------------------------------------------------------------
// BUSINESS-category seeding (collection: `businesscategories`)
// ---------------------------------------------------------------------------

/**
 * Seeds the full 60+ entry `businessCategoryCatalog` into the
 * `businesscategories` collection for a new business.
 *
 * Safe to call multiple times: if ANY business category already exists for
 * the business we skip insertion entirely.
 */
export async function seedDefaultBusinessCategories(businessId: unknown) {
  const existing = await BusinessCategory.countDocuments({ businessId });
  if (existing > 0) return;

  const id = toObjectId(businessId);
  await BusinessCategory.insertMany(
    businessCategoryCatalog.map((name, index) => ({
      businessId: id,
      name,
      slug: slugify(name),
      sortOrder: index + 1,
      status: "ACTIVE",
    })),
    { ordered: false },
  );
}

/**
 * Idempotent seeder for the BUSINESS-category catalog.
 *
 * - Creates missing entries from `businessCategoryCatalog`
 * - Does NOT delete or modify entries the merchant customized
 */
export async function seedBusinessCategoriesForBusiness(businessId: unknown) {
  const id = toObjectId(businessId);

  const existingDocs = await BusinessCategory.find({ businessId: id }).select("slug").lean();
  const existingSlugs = new Set(existingDocs.map((c) => c.slug));

  const toInsert = businessCategoryCatalog
    .filter((name) => !existingSlugs.has(slugify(name)))
    .map((name, index) => ({
      businessId: id,
      name,
      slug: slugify(name),
      sortOrder: (existingDocs.length || 0) + index + 1,
      status: "ACTIVE" as const,
    }));

  if (toInsert.length === 0) return { inserted: 0, total: businessCategoryCatalog.length };

  const result = await BusinessCategory.insertMany(toInsert, { ordered: false });
  return { inserted: result.length, total: businessCategoryCatalog.length };
}

// ---------------------------------------------------------------------------
// Legacy name shim
// ---------------------------------------------------------------------------

/**
 * @deprecated Use `seedDefaultCategories` (product) +
 * `seedDefaultBusinessCategories` (business) instead.
 *
 * Kept as a no-op alias so old callers (business.service.ts, seed.ts) still
 * compile — the actual seeding happens via the two dedicated functions above.
 */
export async function seedBusinessCatalogForBusiness(_businessId: unknown) {
  return { inserted: 0, total: businessCategoryCatalog.length };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toObjectId(businessId: unknown): Types.ObjectId {
  const raw = businessId instanceof Types.ObjectId ? String(businessId) : String(businessId ?? "");
  if (!raw) throw new Error("toObjectId received empty businessId");
  return new Types.ObjectId(raw);
}

// Re-export `Category` alias so `import { Category } from "./category.defaults.js"`
// continues to resolve to ProductCategory (used indirectly in controller defaults).
export { Category } from "./category.model.js";
