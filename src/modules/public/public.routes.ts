import { Router } from "express";
import { getPublicProduct, getPublicStore, listPublicCategories, listPublicProducts } from "./public.controller.js";

export const publicRoutes = Router();

publicRoutes.get("/stores/:slug", getPublicStore);
publicRoutes.get("/stores/:slug/products", listPublicProducts);
publicRoutes.get("/stores/:slug/products/:productSlug", getPublicProduct);
publicRoutes.get("/stores/:slug/categories", listPublicCategories);
