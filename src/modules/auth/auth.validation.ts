import { z } from "zod";

export const registerSchema = z.object({
  body: z.object({
    firstName: z.string().min(2),
    lastName: z.string().min(2),
    email: z.string().email(),
    phone: z.string().optional(),
    password: z.string().min(8)
  })
});

export const loginSchema = z.object({
  body: z.object({ email: z.string().email(), password: z.string().min(1) })
});

export const refreshSchema = z.object({
  body: z.object({ refreshToken: z.string().min(20) })
});

export const googleLoginSchema = z.object({
  body: z.object({ idToken: z.string().min(10) })
});

export const logoutSchema = z.object({
  body: z.object({ refreshToken: z.string().min(20) })
});

export const verifyEmailSchema = z.object({
  body: z.object({ code: z.string().length(6) })
});

export const forgotPasswordSchema = z.object({
  body: z.object({ email: z.string().email() })
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1),
    password: z.string().min(8)
  })
});

