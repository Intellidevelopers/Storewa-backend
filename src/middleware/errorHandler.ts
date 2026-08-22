import type { ErrorRequestHandler } from "express";
import { isProduction } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../shared/errors/AppError.js";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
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
