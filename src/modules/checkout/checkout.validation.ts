import { z } from "zod";

export const checkoutSchema = z.object({
  headers: z.object({ "idempotency-key": z.string().min(8) }),
  params: z.object({ slug: z.string().min(3) }),
  body: z.object({
    customer: z.object({ name: z.string().min(2), email: z.string().email().optional(), phone: z.string().optional(), whatsappNumber: z.string().optional() }),
    items: z.array(z.object({ productId: z.string(), variant: z.record(z.unknown()).optional(), quantity: z.number().int().positive() })).min(1),
    discountCode: z.string().optional(),
    shippingAddress: z.record(z.unknown()),
    deliveryFee: z.number().nonnegative().optional(),
    notes: z.string().optional(),
    callbackUrl: z.string().url().optional()
  })
});
