import { Router } from "express";
import { health, live, ready } from "./health.controller.js";

export const healthRoutes = Router();
healthRoutes.get("/", health);
healthRoutes.get("/live", live);
healthRoutes.get("/ready", ready);
