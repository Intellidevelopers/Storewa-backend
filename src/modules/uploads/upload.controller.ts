import { v2 as cloudinary } from "cloudinary";
import type { RequestHandler } from "express";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ok } from "../../shared/utils/http.js";

export const createSignedUploadUrl: RequestHandler = async (req, res, next) => {
  try {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError("INTERNAL_ERROR", "Cloudinary storage is not configured", 500);
    }

    const timestamp = Math.round(new Date().getTime() / 1000);
    const folder = `storewa/${req.business?.id ?? `users/${req.user!.id}`}/${req.body.purpose}`;

    // Parameters to sign (must be ordered alphabetically in signature calculation, which Cloudinary's SDK handles)
    const paramsToSign = {
      timestamp,
      folder,
    };

    const signature = cloudinary.utils.api_sign_request(paramsToSign, env.CLOUDINARY_API_SECRET);

    ok(res, {
      uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
      signature,
      timestamp,
      folder,
      apiKey: env.CLOUDINARY_API_KEY,
      cloudName: env.CLOUDINARY_CLOUD_NAME,
    });
  } catch (error) {
    next(error);
  }
};

export const uploadImage: RequestHandler = async (req, res, next) => {
  try {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError("INTERNAL_ERROR", "Cloudinary storage is not configured", 500);
    }

    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET
    });

    const purpose = req.body.purpose === "products" ? "product" : req.body.purpose;
    const result = await cloudinary.uploader.upload(req.body.dataUrl, {
      folder: `storewa/${req.business?.id ?? `users/${req.user!.id}`}/${purpose}`,
      resource_type: "image",
      use_filename: true,
      unique_filename: true,
      overwrite: false
    });

    ok(
      res,
      {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes
      },
      "Image uploaded",
      201
    );
  } catch (error) {
    next(error);
  }
};
