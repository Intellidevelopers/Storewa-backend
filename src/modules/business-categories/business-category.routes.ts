import { Router } from "express";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { validate } from "../../middleware/validation.js";
import { categorySchema, updateCategorySchema } from "../categories/category.validation.js";
import {
  archiveBusinessCategory,
  createBusinessCategory,
  listBusinessCategories,
  seedBusinessCategories,
  updateBusinessCategory,
} from "./business-category.controller.js";

export const businessCategoryRoutes = Router();
businessCategoryRoutes.use(resolveTenant);

businessCategoryRoutes.post("/_seed", requirePermission("store.update"), seedBusinessCategories);
businessCategoryRoutes.get("/", requirePermission("store.update"), listBusinessCategories);
businessCategoryRoutes.post("/", requirePermission("store.update"), validate(categorySchema), createBusinessCategory);
businessCategoryRoutes.patch("/:id", requirePermission("store.update"), validate(updateCategorySchema), updateBusinessCategory);
businessCategoryRoutes.delete("/:id", requirePermission("store.update"), archiveBusinessCategory);
