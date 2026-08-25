import { Router } from "express";
import { listCities, listStates, suggestCities, suggestStates } from "./locations.controller.js";

export const locationRoutes = Router();

locationRoutes.get("/states/suggest", suggestStates);
locationRoutes.get("/states", listStates);
locationRoutes.get("/states/:state/cities", listCities);
locationRoutes.get("/cities/suggest", suggestCities);
