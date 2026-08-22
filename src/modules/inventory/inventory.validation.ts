import { z } from "zod";

export const adjustStockSchema = z.object({
  body: z.object({
    quantity: z.number().int(),
    reason: z.string().optional()
  })
});
