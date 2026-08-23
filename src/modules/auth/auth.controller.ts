import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";
import {
  loginUser,
  refreshSession,
  registerUser,
  googleSignIn,
  logoutUser,
  sendEmailVerification,
  verifyEmailCode, 
  forgotPassword,
  resetPassword,
  getCurrentUser,
} from "./auth.service.js";

export const register: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await registerUser(req.body, { ip: req.ip, userAgent: req.get("user-agent") }), "Registered", 201);
  } catch (error) {
    next(error);
  }
};

export const login: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await loginUser(req.body.email, req.body.password, { ip: req.ip, userAgent: req.get("user-agent") }), "Logged in");
  } catch (error) {
    next(error);
  }
};

export const refresh: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await refreshSession(req.body.refreshToken, { ip: req.ip, userAgent: req.get("user-agent") }), "Token refreshed");
  } catch (error) {
    next(error);
  }
};

export const googleLogin: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await googleSignIn(req.body.idToken, { ip: req.ip, userAgent: req.get("user-agent") }), "Logged in with Google");
  } catch (error) {
    next(error);
  }
};

export const logout: RequestHandler = async (req, res, next) => {
  try {
    await logoutUser(req.body.refreshToken);
    ok(res, null, "Logged out successfully");
  } catch (error) {
    next(error);
  }
};

export const getProfile: RequestHandler = async (req, res, next) => {
  try {
    // req.user has been attached by requireAuth middleware
    ok(res, await getCurrentUser(req.user!.id), "Profile retrieved");
  } catch (error) {
    next(error);
  }
};

export const requestVerification: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await sendEmailVerification(req.user!.id), "Verification code sent");
  } catch (error) {
    next(error);
  }
};

export const verifyEmail: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await verifyEmailCode(req.user!.id, req.body.code), "Email verified");
  } catch (error) {
    next(error);
  }
};

export const requestPasswordReset: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await forgotPassword(req.body.email), "Password reset request processed");
  } catch (error) {
    next(error);
  }
};

export const handlePasswordReset: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await resetPassword(req.body.token, req.body.password), "Password reset successful");
  } catch (error) {
    next(error);
  }
};
