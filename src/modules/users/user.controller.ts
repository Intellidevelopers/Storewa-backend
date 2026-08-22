import type { RequestHandler } from "express";
import argon2 from "argon2";
import { AppError } from "../../shared/errors/AppError.js";
import { ok } from "../../shared/utils/http.js";
import { User } from "./user.model.js";

export const updateProfile: RequestHandler = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.user!.id, req.body, { new: true }).select("-passwordHash");
    if (!user) throw new AppError("NOT_FOUND", "User not found", 404);
    ok(res, user, "Profile updated successfully");
  } catch (error) {
    next(error);
  }
};

export const updatePassword: RequestHandler = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError("NOT_FOUND", "User not found", 404);

    if (!(await argon2.verify(user.passwordHash, currentPassword))) {
      throw new AppError("UNAUTHORIZED", "Invalid current password", 401);
    }

    user.passwordHash = await argon2.hash(newPassword);
    await user.save();

    ok(res, null, "Password updated successfully");
  } catch (error) {
    next(error);
  }
};
