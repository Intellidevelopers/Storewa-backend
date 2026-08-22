import { z } from "zod";

export const productCreateSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    description: z.string().min(10),
    images: z.array(z.string().url()).default([]),
    price: z.number().nonnegative(),
    compareAtPrice: z.number().nonnegative().optional(),
    sku: z.string().optional(),
    categoryId: z.string().optional(),
    trackInventory: z.boolean().default(true),
    stockQuantity: z.number().int().nonnegative().default(0),
    lowStockThreshold: z.number().int().nonnegative().default(5),
    variants: z.array(z.record(z.unknown())).default([]),
    options: z.array(z.record(z.unknown())).default([]),
    isVisible: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    whatsappOrderingEnabled: z.boolean().default(true),
    status: z.enum(["ACTIVE", "ARCHIVED", "DRAFT"]).optional()
  })
});

export const productUpdateSchema = productCreateSchema.partial().extend({ params: z.object({ id: z.string() }) });
