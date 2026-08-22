import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import { listArchivedItems, permanentlyDeleteArchivedItem, restoreArchivedItem } from "./archive.controller.js";

export const archiveRoutes = Router();
archiveRoutes.use(requireAuth, resolveTenant);

archiveRoutes.get("/", requirePermission("products.read"), listArchivedItems);
archiveRoutes.patch("/:resource/:id/restore", requirePermission("products.update"), restoreArchivedItem);
archiveRoutes.delete("/:resource/:id", requirePermission("products.delete"), permanentlyDeleteArchivedItem);
