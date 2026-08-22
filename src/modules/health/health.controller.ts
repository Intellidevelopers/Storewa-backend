import mongoose from "mongoose";
import type { RequestHandler } from "express";
import { getRedis } from "../../config/redis.js";
import { ok } from "../../shared/utils/http.js";

export const health: RequestHandler = (_req, res) => ok(res, { status: "ok" });
export const live: RequestHandler = (_req, res) => ok(res, { status: "live" });
export const ready: RequestHandler = async (_req, res, next) => {
  try {
    const redis = getRedis();
    ok(res, { mongo: mongoose.connection.readyState === 1, redis: redis ? (await redis.ping()) === "PONG" : "disabled" });
  } catch (error) {
    next(error);
  }
};
