import { Router } from "express";
import {
  getPublicProduct,
  getPublicStore,
  listDefaultProductCategories,
  listPublicCategories,
  listPublicProducts,
  suggestBusinessCategories,
} from "./public.controller.js";

export const publicRoutes = Router();

publicRoutes.get("/categories/suggest", suggestBusinessCategories);
publicRoutes.get("/product-categories/defaults", listDefaultProductCategories);
publicRoutes.get("/stores/:slug", getPublicStore);
publicRoutes.get("/stores/:slug/products", listPublicProducts);
publicRoutes.get("/stores/:slug/products/:productSlug", getPublicProduct);
publicRoutes.get("/stores/:slug/categories", listPublicCategories);
