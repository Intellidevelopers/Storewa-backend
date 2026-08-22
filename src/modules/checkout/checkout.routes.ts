import { Router } from "express";
import { validate } from "../../middleware/validation.js";
import { initializeCheckout } from "./checkout.controller.js";
import { checkoutSchema } from "./checkout.validation.js";

export const checkoutRoutes = Router();

checkoutRoutes.post("/public/stores/:slug/checkout", validate(checkoutSchema), initializeCheckout);
