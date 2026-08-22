import type { NextFunction, Request, Response } from "express";
import { AppError } from "../shared/errors/AppError.js";

export const requirePermission = (permission: string) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.business) return next(new AppError("FORBIDDEN", "Business context required", 403));
  if (req.business.role === "OWNER" || req.business.permissions.includes(permission)) return next();
  return next(new AppError("FORBIDDEN", "Insufficient permission", 403));
};
