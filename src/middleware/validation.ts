import type { NextFunction, Request, Response } from "express";
import type { AnyZodObject } from "zod";
import { AppError } from "../shared/errors/AppError.js";

export const validate = (schema: AnyZodObject) => (req: Request, _res: Response, next: NextFunction) => {
  const parsed = schema.safeParse({ body: req.body, query: req.query, params: req.params, headers: req.headers });
  if (!parsed.success) return next(new AppError("VALIDATION_ERROR", "Invalid request", 400, parsed.error.flatten()));
  Object.assign(req, parsed.data);
  next();
};
