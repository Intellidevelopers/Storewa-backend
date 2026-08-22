import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validation.js";
import { updatePassword, updateProfile } from "./user.controller.js";
import { updatePasswordSchema, updateUserSchema } from "./user.validation.js";

export const userRoutes = Router();

userRoutes.use(requireAuth);

userRoutes.patch("/me", validate(updateUserSchema), updateProfile);
userRoutes.patch("/me/password", validate(updatePasswordSchema), updatePassword);
