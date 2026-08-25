import { Schema, model, Types } from "mongoose";

/**
 * Shared base schema used by BOTH ProductCategory and BusinessCategory.
 * Both are per-business (businessId) with name/slug uniqueness constraints
 * and the same soft-archive via status field.
 */
function createCategorySchema(collection: string) {
  return new Schema(
    {
      businessId: {
        type: Types.ObjectId,
        ref: "Business",
        required: true,
        index: true,
      },
      name: { type: String, required: true },
      slug: { type: String, required: true },
      description: String,
      image: String,
      sortOrder: { type: Number, default: 0 },
      status: { type: String, enum: ["ACTIVE", "ARCHIVED"], default: "ACTIVE" },
      source: { type: String, enum: ["system", "merchant"], default: "merchant" },
    },
    { timestamps: true, collection },
  );
}

// -----------------------------------------------------------------------------
// ProductCategory — collection: productcategories
//
// The merchant's product-grouping labels (e.g. "Dresses", "Skincare",
// "Electronics"). Referenced by Product.categoryId and surfaced:
//   - throughout the dashboard (Categories page, Add/Edit Product, filters)
//   - storefront sidebar
//   - discount.applicableCategories
//
// Backward-compat alias: `Category` === `ProductCategory` so existing 60+
// references (`Category.find`, `populate("categoryId")`) keep working.
// -----------------------------------------------------------------------------
const productCategorySchema = createCategorySchema("productcategories");
productCategorySchema.index({ businessId: 1, slug: 1 }, { unique: true });

export const ProductCategory = model("ProductCategory", productCategorySchema);

// Legacy alias — `import { Category }` → still works for product-category use.
export const Category = ProductCategory;

// -----------------------------------------------------------------------------
// BusinessCategory — collection: businesscategories
//
// Per-business copy of the 60+ business vertical catalog ("Barber Shop",
// "Fashion & Apparel", "Logistics & Delivery", etc.).
//
// While the core autosuggest during onboarding uses the in-memory
// `businessCategoryCatalog` for zero-auth speed, this collection exists so:
//   - each merchant can customize their business-vertical list
//   - the data is properly normalized into a dedicated collection (NOT mixed
//     into productcategories)
//   - future admin/reporting surfaces can query business verticals per store
// -----------------------------------------------------------------------------
const businessCategorySchema = createCategorySchema("businesscategories");
businessCategorySchema.index({ businessId: 1, slug: 1 }, { unique: true });

export const BusinessCategory = model("BusinessCategory", businessCategorySchema);
