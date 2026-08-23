import argon2 from "argon2";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { nanoid } from "nanoid";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors/AppError.js";
import { User, type IUser } from "../users/user.model.js";
import { Session } from "./session.model.js";
import { sendEmail } from "../../shared/utils/mailer.js";

// ---------------------------------------------------------------------------
// Token helpers
// ---------------------------------------------------------------------------

function signAccess(user: { id: string; email: string }) {
  return jwt.sign(
    { sub: user.id, email: user.email },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_TTL } as jwt.SignOptions
  );
}

async function createRefresh(userId: string, reqMeta: { ip?: string; userAgent?: string }) {
  const refreshToken = nanoid(64);
  const refreshTokenHash = await argon2.hash(refreshToken);
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
  await Session.create({ userId, refreshTokenHash, expiresAt, ip: reqMeta.ip, userAgent: reqMeta.userAgent });
  return refreshToken;
}

function buildAuthPayload(user: any, accessToken: string, refreshToken: string) {
  return {
    user: { id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email, avatar: user.avatar, emailVerified: user.emailVerified },
    accessToken,
    refreshToken,
  };
}

// ---------------------------------------------------------------------------
// Email + password auth
// ---------------------------------------------------------------------------

/**
 * Registers a new user account.
 * @throws {AppError} 409 if the email is already taken
 */
export async function registerUser(
  input: { firstName: string; lastName: string; email: string; phone?: string; password: string },
  meta: { ip?: string; userAgent?: string }
) {
  const existing = await User.findOne({ email: input.email.toLowerCase() }).lean();
  if (existing) throw new AppError("CONFLICT", "Email is already registered", 409);
  const user = await User.create({
    ...input,
    email: input.email.toLowerCase(),
    passwordHash: await argon2.hash(input.password),
  });
  const accessToken = signAccess({ id: String(user._id), email: user.email });
  const refreshToken = await createRefresh(String(user._id), meta);
  const authPayload = buildAuthPayload(user, accessToken, refreshToken);

  let verification: { message: string; devCode?: string } | undefined;
  try {
    // Generate + save code (fast, awaited so the code is persisted)
    const { code, email } = await generateAndSaveVerificationCode(String(user._id));
    // Dispatch email in background — never block signup on slow SMTP
    void dispatchVerificationEmail(email, code).catch((err) => {
      console.error("Failed to send auto-verification email on register:", err);
    });
    if (env.NODE_ENV !== "production") {
      verification = { message: "Verification code sent", devCode: code };
    } else {
      verification = { message: "Verification code sent to your email" };
    }
  } catch (err) {
    console.error("Failed to set up email verification on register:", err);
  }

  if (env.NODE_ENV !== "production") {
    return { ...authPayload, verification };
  }
  return authPayload;
}

/**
 * Authenticates a user with email and password.
 * @throws {AppError} 401 if credentials are invalid or the account is inactive
 */
export async function loginUser(email: string, password: string, meta: { ip?: string; userAgent?: string }) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await argon2.verify(user.passwordHash, password)))
    throw new AppError("UNAUTHORIZED", "Invalid email or password", 401);
  if (user.status !== "ACTIVE")
    throw new AppError("FORBIDDEN", "Account is suspended", 403);
  user.lastLoginAt = new Date();
  await user.save();
  const accessToken = signAccess({ id: String(user._id), email: user.email });
  const refreshToken = await createRefresh(String(user._id), meta);
  return buildAuthPayload(user, accessToken, refreshToken);
}

/**
 * Rotates a refresh token — invalidates the old one and issues a new pair.
 * @throws {AppError} 401 if the refresh token is invalid or expired
 */
export async function refreshSession(refreshToken: string, meta: { ip?: string; userAgent?: string }) {
  const sessions = await Session.find({ revokedAt: null, expiresAt: { $gt: new Date() } });
  for (const session of sessions) {
    if (await argon2.verify(session.refreshTokenHash, refreshToken)) {
      const user = await User.findById(session.userId);
      if (!user) throw new AppError("UNAUTHORIZED", "Invalid refresh token", 401);
      session.revokedAt = new Date();
      await session.save();
      const accessToken = signAccess({ id: String(user._id), email: user.email });
      const newRefreshToken = await createRefresh(String(user._id), meta);
      return buildAuthPayload(user, accessToken, newRefreshToken);
    }
  }
  throw new AppError("UNAUTHORIZED", "Invalid refresh token", 401);
}

/**
 * Revokes the session associated with the given refresh token (logout).
 * Silently succeeds even if the token is already revoked.
 */
export async function logoutUser(refreshToken: string) {
  const sessions = await Session.find({ revokedAt: null, expiresAt: { $gt: new Date() } });
  for (const session of sessions) {
    if (await argon2.verify(session.refreshTokenHash, refreshToken)) {
      session.revokedAt = new Date();
      await session.save();
      return;
    }
  }
}

/**
 * Returns the currently authenticated user's profile.
 * @throws {AppError} 404 if the user no longer exists
 */
export async function getCurrentUser(userId: string) {
  const user = await User.findById(userId).select("-passwordHash").lean();
  if (!user) throw new AppError("NOT_FOUND", "User not found", 404);
  return user;
}

// ---------------------------------------------------------------------------
// Google Sign-In (OAuth ID Token verification)
// ---------------------------------------------------------------------------

/**
 * Signs in or registers a user via a Google ID token.
 *
 * The frontend obtains the `idToken` from the Google Sign-In SDK / button,
 * sends it to this endpoint, and the backend verifies it with Google's servers.
 *
 * Required env vars: GOOGLE_CLIENT_ID
 *
 * @param idToken - Google ID token from the frontend
 * @throws {AppError} 401 if the token is invalid or not issued for this app
 */
export async function googleSignIn(idToken: string, meta: { ip?: string; userAgent?: string }) {
  if (!env.GOOGLE_CLIENT_ID)
    throw new AppError("PAYMENT_ERROR", "Google Sign-In is not configured on this server", 500);

  // Dynamically import so the package is optional at runtime when not configured
  const { OAuth2Client } = await import("google-auth-library");
  const client = new OAuth2Client(env.GOOGLE_CLIENT_ID);

  let payload: any;
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError("UNAUTHORIZED", "Invalid Google ID token", 401);
  }

  if (!payload?.email) throw new AppError("UNAUTHORIZED", "Google account has no email", 401);

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ email });

  if (!user) {
    // Auto-register the Google user
    const nameParts = (payload.name || "").split(" ");
    user = await User.create({
      firstName: nameParts[0] || payload.given_name || "Google",
      lastName: nameParts.slice(1).join(" ") || payload.family_name || "User",
      email,
      passwordHash: await argon2.hash(nanoid(32)), // random, unusable password
      avatar: payload.picture,
      emailVerified: payload.email_verified ?? false,
    });
  } else {
    // Update avatar if the user signed in via password before
    if (payload.picture && !user.avatar) {
      user.avatar = payload.picture;
      if (payload.email_verified) user.emailVerified = true;
      user.lastLoginAt = new Date();
      await user.save();
    }
  }

  const accessToken = signAccess({ id: String(user._id), email: user.email });
  const refreshToken = await createRefresh(String(user._id), meta);
  return buildAuthPayload(user, accessToken, refreshToken);
}

// ---------------------------------------------------------------------------
// Email Verification (6-digit OTP stored as hashed token on the User doc)
// ---------------------------------------------------------------------------

/**
 * Generates a 6-digit verification code, hashes it, and persists it on the user.
 * Returns the plaintext code (for response in dev) and the user's email.
 */
async function generateAndSaveVerificationCode(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new AppError("NOT_FOUND", "User not found", 404);
  if (user.emailVerified) throw new AppError("CONFLICT", "Email is already verified", 409);

  const code = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
  const codeHash = await argon2.hash(code);
  const codeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

  user.emailVerificationCode = codeHash;
  user.emailVerificationExpiresAt = codeExpiresAt;
  await user.save();

  return { code, email: user.email };
}

/**
 * Sends the verification email with the given code.
 */
async function dispatchVerificationEmail(to: string, code: string) {
  await sendEmail({
    to,
    subject: "Verify your email - Storewa",
    text: `Your email verification code is: ${code}. This code expires in 15 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e1e8ed; border-radius: 8px;">
        <h2 style="color: #2563eb; margin-top: 0;">Verify Your Email Address</h2>
        <p>Thank you for signing up for Storewa. Use the verification code below to verify your account:</p>
        <div style="background-color: #f3f4f6; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 4px; color: #111827; margin: 20px 0; border-radius: 6px;">
          ${code}
        </div>
        <p style="color: #4b5563; font-size: 14px;">This code will expire in 15 minutes. If you did not request this, please ignore this email.</p>
        <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">&copy; 2026 Storewa. All rights reserved.</p>
      </div>
    `
  });
}

/**
 * Sends a 6-digit email verification code to the authenticated user.
 * The code expires in 15 minutes. In development, the code is returned in the
 * response so you can test without a real SMTP server.
 */
export async function sendEmailVerification(userId: string) {
  const { code, email } = await generateAndSaveVerificationCode(userId);
  await dispatchVerificationEmail(email, code);
  if (env.NODE_ENV !== "production") return { message: "Verification code sent", devCode: code };
  return { message: "Verification code sent to your email" };
}

/**
 * Verifies the 6-digit email OTP.
 * @throws {AppError} 400 if the code is invalid or expired
 */
export async function verifyEmailCode(userId: string, code: string) {
  const user = await User.findById(userId).select('+emailVerificationCode +emailVerificationExpiresAt');
  if (!user) throw new AppError("NOT_FOUND", "User not found", 404);
  if (user.emailVerified) throw new AppError("CONFLICT", "Email is already verified", 409);

  const storedHash = user.emailVerificationCode;
  const expiresAt = user.emailVerificationExpiresAt;

  if (!storedHash || !expiresAt || new Date() > expiresAt)
    throw new AppError("VALIDATION_ERROR", "Code has expired. Please request a new one.", 400);

  if (!(await argon2.verify(storedHash, code)))
    throw new AppError("UNAUTHORIZED", "Invalid verification code", 401);

  user.emailVerified = true;
  user.emailVerificationCode = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();

  return { message: "Email verified successfully" };
}

// ---------------------------------------------------------------------------
// Password Reset
// ---------------------------------------------------------------------------

/**
 * Generates a secure password reset token and (in production) emails it to the user.
 * In development the token is returned in the response body for easy testing.
 * Always returns a success message to prevent user enumeration.
 */
export async function forgotPassword(email: string) {
  const user = await User.findOne({ email: email.toLowerCase() });
  // Always respond with success to prevent user enumeration
  if (!user) return { message: "If that email exists, a reset link has been sent." };

  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = await argon2.hash(token);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  user.passwordResetToken = tokenHash;
  user.passwordResetExpiresAt = expiresAt;
  await user.save();

  const frontendUrl = env.CORS_ORIGINS.split(",")[0].trim() || "http://localhost:3000";
  const resetLink = `${frontendUrl}/reset-password?token=${token}`;

  await sendEmail({
    to: user.email,
    subject: "Reset your password - Storewa",
    text: `You requested a password reset. Reset your password by visiting this link: ${resetLink}. This link expires in 1 hour.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e1e8ed; border-radius: 8px;">
        <h2 style="color: #2563eb; margin-top: 0;">Reset Your Password</h2>
        <p>You requested to reset your password. Click the button below to choose a new password:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetLink}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; font-weight: bold; border-radius: 6px; display: inline-block;">
            Reset Password
          </a>
        </div>
        <p style="color: #4b5563; font-size: 14px;">Or copy and paste this link in your browser:</p>
        <p style="word-break: break-all; color: #2563eb; font-size: 13px;">${resetLink}</p>
        <p style="color: #4b5563; font-size: 14px;">This link will expire in 1 hour. If you did not request this, you can safely ignore this email.</p>
        <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">&copy; 2026 Storewa. All rights reserved.</p>
      </div>
    `
  });

  if (env.NODE_ENV !== "production") return { message: "If that email exists, a reset link has been sent.", devToken: token };
  return { message: "If that email exists, a reset link has been sent." };
}

/**
 * Resets the user's password using a valid reset token.
 * @param token    - The plain-text reset token from the reset link
 * @param password - The new password (min 8 chars)
 * @throws {AppError} 400 if the token is invalid or expired
 */
export async function resetPassword(token: string, password: string) {
  // Find users with unexpired reset tokens (must explicitly select the hidden fields)
  const users = await User.find({ passwordResetExpiresAt: { $gt: new Date() } })
    .select('+passwordResetToken +passwordResetExpiresAt');
  for (const user of users) {
    const stored = user.passwordResetToken;
    if (stored && (await argon2.verify(stored, token))) {
      user.passwordHash = await argon2.hash(password);
      user.passwordResetToken = undefined;
      user.passwordResetExpiresAt = undefined;
      await user.save();
      // Revoke all sessions for this user for security
      await Session.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
      return { message: "Password has been reset. Please sign in with your new password." };
    }
  }
  throw new AppError("VALIDATION_ERROR", "Invalid or expired reset token", 400);
}
