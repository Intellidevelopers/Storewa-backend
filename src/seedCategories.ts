/**
 * Standalone one-off seeder / data-cleanse for category collections.
 *
 * Usage:
 *   # Purge wrongly-seeded business-vertical product categories, re-seed the
 *   # 8-item product starter set, and seed the 60+ business-category catalog
 *   # for ALL businesses (safe + idempotent, re-runnable)
 *   npx tsx src/seedCategories.ts
 *
 *   # Same, for a single business by its ObjectId
 *   npx tsx src/seedCategories.ts --businessId 67...abc
 *
 * What it does (per business):
 *   1. Finds all categories whose slugs are in the known bad set (business
 *      verticals like "barber-shop" / "logistics-delivery") inside
 *      productcategories
 *   2. Re-assigns any products currently attached to those bad categories to
 *      the "Other" starter category (no product data is lost)
 *   3. Deletes the bad category documents
 *   4. Inserts any of the 8 correct starter categories that are still missing
 *   5. Inserts any missing business-category catalog entries into
 *      businesscategories
 *
 * Uses the unique `(businessId, slug)` index so duplicates never insert.
 */
import { parseArgs } from "node:util";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { logger } from "./config/logger.js";
import { Business } from "./modules/businesses/business.model.js";
import {
  resetProductCategoriesForBusiness,
  seedBusinessCategoriesForBusiness,
} from "./modules/categories/category.defaults.js";

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: {
    businessId: { type: "string" },
  },
  strict: true,
});

async function main() {
  await connectDatabase();

  const businessIds: string[] = [];
  if (values.businessId) {
    businessIds.push(values.businessId);
  } else {
    const ids = await Business.find({}).select("_id").lean();
    for (const b of ids) businessIds.push(String(b._id));
  }

  if (businessIds.length === 0) {
    logger.info("No businesses found to seed.");
    await disconnectDatabase();
    return;
  }

  let totalRemoved = 0;
  let totalReassigned = 0;
  let totalProductInserted = 0;
  let totalBusinessInserted = 0;
  for (const id of businessIds) {
    try {
      const productResult = await resetProductCategoriesForBusiness(id);
      const businessResult = await seedBusinessCategoriesForBusiness(id);
      totalRemoved += productResult.removedBadCategories;
      totalReassigned += productResult.reassignedProducts;
      totalProductInserted += productResult.insertedStarters;
      totalBusinessInserted += businessResult.inserted;
      logger.info(
        { businessId: id, productCategories: productResult, businessCategories: businessResult },
        "Seeded product and business categories for business",
      );
    } catch (err) {
      logger.error({ businessId: id, err }, "Failed to seed categories for business");
    }
  }

  logger.info(
    {
      businesses: businessIds.length,
      removedBadCategories: totalRemoved,
      reassignedProducts: totalReassigned,
      insertedProductStarters: totalProductInserted,
      insertedBusinessCategories: totalBusinessInserted,
    },
    "Product and business category seeding completed",
  );

  await disconnectDatabase();
}

main().catch((err) => {
  logger.error({ err }, "seedCategories failed");
  process.exitCode = 1;
});
