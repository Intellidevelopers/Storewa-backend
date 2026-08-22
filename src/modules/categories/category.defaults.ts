import { slugify } from "../../shared/utils/slug.js";
import { Category } from "./category.model.js";

export const defaultCategoryNames = [
  "Fashion & Apparel",
  "Beauty & Cosmetics",
  "Food & Snacks",
  "Electronics",
  "Gifts & Accessories",
  "Home & Living",
  "Health & Wellness",
  "Other"
];

export async function seedDefaultCategories(businessId: unknown) {
  const existing = await Category.countDocuments({ businessId });
  if (existing > 0) return;

  await Category.insertMany(
    defaultCategoryNames.map((name, index) => ({
      businessId,
      name,
      slug: slugify(name),
      sortOrder: index + 1,
      status: "ACTIVE"
    })),
    { ordered: false }
  );
}
