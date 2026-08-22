import { z } from "zod";

export const signedUploadUrlSchema = z.object({
  body: z.object({
    fileName: z.string().optional(),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    purpose: z.enum(["logo", "cover", "product", "products", "category", "avatar"])
  })
});

export const directUploadSchema = z.object({
  body: z.object({
    fileName: z.string().optional(),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    purpose: z.enum(["logo", "cover", "product", "products", "category", "avatar"]),
    dataUrl: z.string().startsWith("data:image/")
  })
});
