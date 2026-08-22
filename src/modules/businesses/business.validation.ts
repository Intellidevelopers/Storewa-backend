import { z } from "zod";

export const createBusinessSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    category: z.string().optional(),
    whatsappNumber: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
    city: z.string().optional(),
    state: z.string().optional()
  })
});

export const onboardingSchema = z.object({
  body: z.object({
    onboardingStep: z.number().int().min(1).max(8).optional(),
    onboardingCompleted: z.boolean().optional(),
    name: z.string().optional(),
    category: z.string().optional(),
    whatsappNumber: z.string().optional(),
    slug: z.string().regex(/^[a-z0-9][a-z0-9-]{2,29}$/).optional(),
    logo: z.string().url().optional(),
    settings: z.record(z.unknown()).optional()
  })
});

export const updateBusinessSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    description: z.string().optional(),
    category: z.string().optional(),
    logo: z.string().url().optional(),
    coverImage: z.string().url().optional(),
    phone: z.string().optional(),
    whatsappNumber: z.string().optional(),
    email: z.string().email().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    currency: z.string().optional(),
    timezone: z.string().optional(),
    slug: z.string().regex(/^[a-z0-9][a-z0-9-]{2,29}$/).optional(),
    settings: z.record(z.unknown()).optional()
  })
});

