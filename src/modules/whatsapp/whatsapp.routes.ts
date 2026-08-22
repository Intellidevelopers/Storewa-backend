import { Router } from "express";
import { createOrderLink } from "./whatsapp.controller.js";

export const whatsappRoutes = Router();
whatsappRoutes.get("/order-link", createOrderLink);
