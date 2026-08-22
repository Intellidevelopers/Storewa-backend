import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validation.js";
import { createSignedUploadUrl, uploadImage } from "./upload.controller.js";
import { directUploadSchema, signedUploadUrlSchema } from "./upload.validation.js";

export const uploadRoutes = Router();
uploadRoutes.use(requireAuth);
uploadRoutes.post("/", validate(directUploadSchema), uploadImage);
uploadRoutes.post("/signed-url", validate(signedUploadUrlSchema), createSignedUploadUrl);
