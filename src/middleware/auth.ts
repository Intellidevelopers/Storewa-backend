import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../shared/errors/AppError.js";
import { User } from "../modules/users/user.model.js";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string };
      business?: { id: string; role: string; permissions: string[] };
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw new AppError("UNAUTHORIZED", "Missing access token", 401);
    const payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET) as { sub: string; email: string };
    const user = await User.findById(payload.sub).select("_id email status").lean();
    if (!user || user.status !== "ACTIVE") throw new AppError("UNAUTHORIZED", "Invalid access token", 401);
    req.user = { id: String(user._id), email: user.email };
    next();
  } catch (error) {
    next(error instanceof AppError ? error : new AppError("UNAUTHORIZED", "Invalid access token", 401));
  }
}
