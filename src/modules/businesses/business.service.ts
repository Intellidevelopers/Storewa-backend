import { AppError } from "../../shared/errors/AppError.js";
import { slugify } from "../../shared/utils/slug.js";
import { Membership } from "../team/membership.model.js";
import { Storefront } from "../storefront/storefront.model.js";
import { Business } from "./business.model.js";
import { seedDefaultCategories } from "../categories/category.defaults.js";

const reservedSlugs = new Set(["admin", "api", "www", "store", "stores", "pay", "checkout", "support"]);

export async function createBusiness(ownerId: string, input: { name: string; slug?: string; category?: string; whatsappNumber?: string; phone?: string; email?: string; city?: string; state?: string }) {
  const { slug: requestedSlug, ...businessInput } = input;
  const baseSlug = slugify(requestedSlug || input.name);
  await assertSlugAvailable(baseSlug, "");
  const slug = await uniqueBusinessSlug(baseSlug);
  const business = await Business.create({ ownerId, slug, ...businessInput });
  await Membership.create({ userId: ownerId, businessId: business._id, role: "OWNER", permissions: ["*"] });
  await seedDefaultCategories(business._id);
  await Storefront.create({ businessId: business._id, draft: { name: business.name, whatsappCTA: business.whatsappNumber } });
  return business;
}

export async function updateOnboarding(businessId: string, input: Record<string, unknown>) {
  if (typeof input.slug === "string") await assertSlugAvailable(input.slug, businessId);
  const business = await Business.findByIdAndUpdate(businessId, input, { new: true });
  if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);
  return business;
}

async function uniqueBusinessSlug(base: string) {
  let slug = base;
  let i = 2;
  while (await Business.exists({ slug })) slug = `${base}-${i++}`;
  return slug;
}

async function assertSlugAvailable(slug: string, businessId: string) {
  if (reservedSlugs.has(slug)) throw new AppError("CONFLICT", "Store username is reserved", 409);
  const exists = await Business.exists({ slug, _id: { $ne: businessId } });
  if (exists) throw new AppError("CONFLICT", "Store username is already taken", 409);
}
