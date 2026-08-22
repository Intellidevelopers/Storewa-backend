import { Router } from "express";
import { listCities, listStates } from "./locations.controller.js";

export const locationRoutes = Router();

locationRoutes.get("/states", listStates);
locationRoutes.get("/states/:state/cities", listCities);
