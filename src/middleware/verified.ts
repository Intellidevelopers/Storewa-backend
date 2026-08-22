import type { NextFunction, Request, Response } from "express";
import { AppError } from "../shared/errors/AppError.js";
import { User } from "../modules/users/user.model.js";

/**
 * Middleware that blocks request if the user's email is not verified yet.
 */
export async function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
    
    const user = await User.findById(req.user.id).select("emailVerified").lean();
    if (!user) throw new AppError("UNAUTHORIZED", "User not found", 401);
    
    if (!user.emailVerified) {
      throw new AppError("FORBIDDEN", "Email verification required", 403);
    }
    
    next();
  } catch (error) {
    next(error);
  }
}
