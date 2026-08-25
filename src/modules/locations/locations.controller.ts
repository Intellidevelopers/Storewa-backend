import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { ok } from "../../shared/utils/http.js";
import { nigeriaLocations } from "./locations.data.js";

/**
 * Returns all Nigerian states. Supports optional `?q=` prefix/contains search
 * with simple scoring so the UI can autosuggest while typing.
 */
export const listStates: RequestHandler = (req, res) => {
  const rawQ = typeof req.query.q === "string" ? req.query.q : "";
  const q = rawQ.trim();
  const all = nigeriaLocations.map((item) => item.state);
  if (!q) {
    ok(res, all);
    return;
  }
  const qLower = q.toLowerCase();
  const scored: { name: string; score: number }[] = [];
  for (const name of all) {
    const nameLower = name.toLowerCase();
    let score = 0;
    if (nameLower === qLower) score += 200;
    else if (nameLower.startsWith(qLower)) score += 120;
    else if (nameLower.includes(qLower)) score += 60;
    else {
      const words = nameLower.split(/[^a-z0-9]+/).filter(Boolean);
      if (words.some((w) => w.startsWith(qLower))) score += 30;
      else if (words.some((w) => w.includes(qLower))) score += 15;
    }
    if (score > 0) scored.push({ name, score });
  }
  scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  ok(res, scored.map((s) => s.name));
};

/**
 * Autosuggest helper for states — returns the full catalog on empty input and
 * ranked matches otherwise, identical logic to listStates above.
 */
export const suggestStates: RequestHandler = (req, res) => {
  listStates(req, res, () => {});
};

/**
 * Returns all cities for a given state. Supports optional `?q=` search for
 * in-state city autosuggest.
 */
export const listCities: RequestHandler = (req, res, next) => {
  try {
    const state = nigeriaLocations.find(
      (item) => item.state.toLowerCase() === String(req.params.state).toLowerCase()
    );
    if (!state) throw new AppError("NOT_FOUND", "State not found", 404);

    const rawQ = typeof req.query.q === "string" ? req.query.q : "";
    const q = rawQ.trim();
    if (!q) {
      ok(res, state.cities);
      return;
    }
    const qLower = q.toLowerCase();
    const scored: { name: string; score: number }[] = [];
    for (const name of state.cities) {
      const nameLower = name.toLowerCase();
      let score = 0;
      if (nameLower === qLower) score += 200;
      else if (nameLower.startsWith(qLower)) score += 120;
      else if (nameLower.includes(qLower)) score += 60;
      else {
        const words = nameLower.split(/[^a-z0-9]+/).filter(Boolean);
        if (words.some((w) => w.startsWith(qLower))) score += 30;
        else if (words.some((w) => w.includes(qLower))) score += 15;
      }
      if (score > 0) scored.push({ name, score });
    }
    scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    ok(res, scored.map((s) => s.name));
  } catch (error) {
    next(error);
  }
};

/**
 * Autosuggest endpoint for cities — requires a `?state=` query parameter and
 * returns ranked city matches for `?q=` inside that state.
 */
export const suggestCities: RequestHandler = (req, res, next) => {
  try {
    const stateName = typeof req.query.state === "string" ? String(req.query.state).trim() : "";
    if (!stateName) {
      ok(res, []);
      return;
    }
    const state = nigeriaLocations.find(
      (item) => item.state.toLowerCase() === stateName.toLowerCase()
    );
    if (!state) throw new AppError("NOT_FOUND", "State not found", 404);

    const rawQ = typeof req.query.q === "string" ? req.query.q : "";
    const q = rawQ.trim();
    if (!q) {
      ok(res, state.cities);
      return;
    }
    const qLower = q.toLowerCase();
    const scored: { name: string; score: number }[] = [];
    for (const name of state.cities) {
      const nameLower = name.toLowerCase();
      let score = 0;
      if (nameLower === qLower) score += 200;
      else if (nameLower.startsWith(qLower)) score += 120;
      else if (nameLower.includes(qLower)) score += 60;
      else {
        const words = nameLower.split(/[^a-z0-9]+/).filter(Boolean);
        if (words.some((w) => w.startsWith(qLower))) score += 30;
        else if (words.some((w) => w.includes(qLower))) score += 15;
      }
      if (score > 0) scored.push({ name, score });
    }
    scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    ok(res, scored.map((s) => s.name));
  } catch (error) {
    next(error);
  }
};
