import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { validate } from "../../middleware/validation.js";
import {
  archiveCategory,
  createCategory,
  listCategories,
  resetStarterCategories,
  suggestCategories,
  updateCategory,
} from "./category.controller.js";
import { categorySchema, updateCategorySchema } from "./category.validation.js";

export const categoryRoutes = Router();
categoryRoutes.use(requireAuth, resolveTenant);

categoryRoutes.get("/suggest", suggestCategories);
categoryRoutes.post("/_reset-starter", requirePermission("products.update"), resetStarterCategories);
categoryRoutes.get("/", requirePermission("products.read"), listCategories);
categoryRoutes.post("/", requirePermission("products.create"), validate(categorySchema), createCategory);
categoryRoutes.patch("/:id", requirePermission("products.update"), validate(updateCategorySchema), updateCategory);
categoryRoutes.delete("/:id", requirePermission("products.delete"), archiveCategory);
