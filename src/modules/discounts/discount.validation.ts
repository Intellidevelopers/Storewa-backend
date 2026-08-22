import { z } from "zod";

export const discountSchema = z.object({
  body: z.object({
    code: z.string().min(2),
    type: z.enum(["PERCENTAGE", "FIXED"]),
    value: z.number().positive(),
    minimumOrderAmount: z.number().default(0),
    maximumDiscount: z.number().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    usageLimit: z.number().int().optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE")
  })
});

export const updateDiscountSchema = z.object({
  body: z.object({
    code: z.string().min(2).optional(),
    type: z.enum(["PERCENTAGE", "FIXED"]).optional(),
    value: z.number().positive().optional(),
    minimumOrderAmount: z.number().optional(),
    maximumDiscount: z.number().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    usageLimit: z.number().int().optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional()
  })
});

