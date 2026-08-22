import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { authRateLimit } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validation.js";
import {
  login,
  refresh,
  register,
  googleLogin,
  logout,
  getProfile,
  requestVerification,
  verifyEmail,
  requestPasswordReset,
  handlePasswordReset,
} from "./auth.controller.js";
import {
  loginSchema,
  refreshSchema,
  registerSchema,
  googleLoginSchema,
  logoutSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "./auth.validation.js";

export const authRoutes = Router();

// Public routes (rate limited)
authRoutes.post("/register", authRateLimit, validate(registerSchema), register);
authRoutes.post("/login", authRateLimit, validate(loginSchema), login);
authRoutes.post("/google", authRateLimit, validate(googleLoginSchema), googleLogin);
authRoutes.post("/forgot-password", authRateLimit, validate(forgotPasswordSchema), requestPasswordReset);
authRoutes.post("/reset-password", authRateLimit, validate(resetPasswordSchema), handlePasswordReset);

// Session rotation (not rate limited)
authRoutes.post("/refresh", validate(refreshSchema), refresh);

// Protected routes (requireAuth)
authRoutes.post("/logout", requireAuth, validate(logoutSchema), logout);
authRoutes.get("/me", requireAuth, getProfile);
authRoutes.post("/verify-email/request", requireAuth, requestVerification);
authRoutes.post("/verify-email", requireAuth, validate(verifyEmailSchema), verifyEmail);

