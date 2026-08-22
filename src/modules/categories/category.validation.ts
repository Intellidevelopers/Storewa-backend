import { z } from "zod";

export const categorySchema = z.object({
  body: z.object({
    name: z.string().min(2),
    description: z.string().optional(),
    image: z.string().url().optional(),
    sortOrder: z.number().optional()
  })
});

export const updateCategorySchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    description: z.string().optional(),
    image: z.string().url().optional(),
    sortOrder: z.number().optional()
  })
});
