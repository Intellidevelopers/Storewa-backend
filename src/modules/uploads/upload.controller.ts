import { v2 as cloudinary } from "cloudinary";
import type { RequestHandler } from "express";
import { logger } from "../../config/logger.js";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ok } from "../../shared/utils/http.js";

export const createSignedUploadUrl: RequestHandler = async (req, res, next) => {
  try {
    // #region debug-point business-onboarding-500/signed-upload-start
    logger.info(
      {
        debugSession: "business-onboarding-500",
        hook: "createSignedUploadUrl:start",
        hasAuth: Boolean(req.headers.authorization),
        userId: req.user?.id,
        businessId: req.business?.id,
        purpose: req.body?.purpose ?? null
      },
      "[debug-business-onboarding-500] createSignedUploadUrl start"
    );
    // #endregion debug-point business-onboarding-500/signed-upload-start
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
    // #region debug-point business-onboarding-500/signed-upload-catch
    logger.error(
      {
        debugSession: "business-onboarding-500",
        hook: "createSignedUploadUrl:catch",
        errMessage: error instanceof Error ? error.message : String(error),
        errStack: error instanceof Error ? error.stack : null,
        errCode: (error as any)?.code ?? null
      },
      "[debug-business-onboarding-500] createSignedUploadUrl caught error"
    );
    // #endregion debug-point business-onboarding-500/signed-upload-catch
    next(error);
  }
};

export const uploadImage: RequestHandler = async (req, res, next) => {
  try {
    // #region debug-point business-onboarding-500/upload-image-start
    logger.info(
      {
        debugSession: "business-onboarding-500",
        hook: "uploadImage:start",
        hasAuth: Boolean(req.headers.authorization),
        userId: req.user?.id,
        businessId: req.business?.id,
        purpose: req.body?.purpose ?? null,
        bodyKeys: Object.keys(req.body || {}),
        hasDataUrl: typeof (req.body as any)?.dataUrl === "string",
        env: {
          hasCloudName: Boolean(env.CLOUDINARY_CLOUD_NAME),
          hasApiKey: Boolean(env.CLOUDINARY_API_KEY),
          hasApiSecret: Boolean(env.CLOUDINARY_API_SECRET)
        }
      },
      "[debug-business-onboarding-500] uploadImage start"
    );
    // #endregion debug-point business-onboarding-500/upload-image-start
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
    // #region debug-point business-onboarding-500/upload-image-catch
    logger.error(
      {
        debugSession: "business-onboarding-500",
        hook: "uploadImage:catch",
        errMessage: error instanceof Error ? error.message : String(error),
        errStack: error instanceof Error ? error.stack : null,
        errCode: (error as any)?.code ?? null
      },
      "[debug-business-onboarding-500] uploadImage caught error"
    );
    // #endregion debug-point business-onboarding-500/upload-image-catch
    next(error);
  }
};
