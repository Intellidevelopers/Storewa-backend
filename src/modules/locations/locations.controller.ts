import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { ok } from "../../shared/utils/http.js";
import { nigeriaLocations } from "./locations.data.js";

export const listStates: RequestHandler = (_req, res) => {
  ok(res, nigeriaLocations.map((item) => item.state));
};

export const listCities: RequestHandler = (req, res, next) => {
  try {
    const state = nigeriaLocations.find((item) => item.state.toLowerCase() === String(req.params.state).toLowerCase());
    if (!state) throw new AppError("NOT_FOUND", "State not found", 404);
    ok(res, state.cities);
  } catch (error) {
    next(error);
  }
};
