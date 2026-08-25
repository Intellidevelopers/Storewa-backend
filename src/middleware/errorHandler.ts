import type { ErrorRequestHandler } from "express";
import { isProduction } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../shared/errors/AppError.js";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // #region debug-point business-onboarding-500/error-handler
  logger.error(
    {
      debugSession: "business-onboarding-500",
      hook: "errorHandler",
      path: req.path,
      method: req.method,
      errMessage: err?.message,
      errCode: err instanceof AppError ? err.code : err?.code,
      errName: err?.name,
      errStack: err?.stack,
      appErr: Boolean(err instanceof AppError),
      userId: (req as any).user?.id,
      businessId: (req as any).business?.id
    },
    "[debug-business-onboarding-500] errorHandler caught error"
  );
  // #endregion debug-point business-onboarding-500/error-handler
  if (!(err instanceof AppError)) logger.error({ err }, "Unhandled error");
  const appErr = err instanceof AppError ? err : new AppError("INTERNAL_ERROR", "Internal server error", 500);
  res.status(appErr.statusCode).json({
    success: false,
    message: appErr.message,
    error: {
      code: appErr.code,
      message: appErr.message,
      details: appErr.details,
      ...(isProduction ? {} : { stack: err.stack })
    }
  });
};
