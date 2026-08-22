import { z } from "zod";

const deliverySettingsSchema = z.object({
  enabled: z.boolean().optional(),
  fee: z.number().nonnegative().optional()
});

const businessSettingsSchema = z
  .record(z.unknown())
  .and(z.object({ delivery: deliverySettingsSchema.optional() }));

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
    settings: businessSettingsSchema.optional()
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
    settings: businessSettingsSchema.optional()
  })
});

export const kycSchema = z.object({
  body: z.object({
    registrationNumber: z.string().trim().min(2).optional(),
    legalOwnerName: z.string().trim().min(2),
    bvn: z.string().regex(/^\d{11}$/, "BVN must be 11 digits"),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be YYYY-MM-DD"),
    idDocumentUrl: z.string().url().optional(),
    addressDocumentUrl: z.string().url().optional(),
    settlementBank: z.string().trim().min(2),
    bankName: z.string().trim().min(2).optional(),
    accountNumber: z.string().regex(/^\d{10}$/, "Account number must be 10 digits")
  })
});
