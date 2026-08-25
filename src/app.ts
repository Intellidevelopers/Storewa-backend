import compression from "compression";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env, isProduction } from "./config/env.js";
import { logger } from "./config/logger.js";
import { apiRateLimit } from "./middleware/rateLimit.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { analyticsRoutes } from "./modules/analytics/analytics.routes.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { businessRoutes } from "./modules/businesses/business.routes.js";
import { businessCategoryRoutes } from "./modules/business-categories/business-category.routes.js";
import { categoryRoutes } from "./modules/categories/category.routes.js";
import { checkoutRoutes } from "./modules/checkout/checkout.routes.js";
import { customerRoutes } from "./modules/customers/customer.routes.js";
import { discountRoutes } from "./modules/discounts/discount.routes.js";
import { healthRoutes } from "./modules/health/health.routes.js";
import { inventoryRoutes } from "./modules/inventory/inventory.routes.js";
import { locationRoutes } from "./modules/locations/locations.routes.js";
import { archiveRoutes } from "./modules/archive/archive.routes.js";
import { notificationRoutes } from "./modules/notifications/notification.routes.js";
import { orderRoutes } from "./modules/orders/order.routes.js";
import { paymentRoutes, webhookRoutes } from "./modules/payments/payment.routes.js";
import { productRoutes } from "./modules/products/product.routes.js";
import { publicRoutes } from "./modules/public/public.routes.js";
import { storefrontRoutes } from "./modules/storefront/storefront.routes.js";
import { subscriptionRoutes } from "./modules/subscriptions/subscription.routes.js";
import { uploadRoutes } from "./modules/uploads/upload.routes.js";
import { userRoutes } from "./modules/users/user.routes.js";
import { whatsappRoutes } from "./modules/whatsapp/whatsapp.routes.js";
import { requireVerifiedEmail } from "./middleware/verified.js";
import { requireAuth } from "./middleware/auth.js";
import { openApiDocument } from "./docs/openapi.js";

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(",").map((origin) => origin.trim()), credentials: true }));
  app.use(compression());
  app.use((pinoHttp as unknown as (options: unknown) => express.RequestHandler)({ logger }));
  app.use("/api/v1/webhooks", webhookRoutes);
  app.use(express.json({ limit: "10mb" }));
  app.use(apiRateLimit);
  app.use("/health", healthRoutes);
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/locations", locationRoutes);
  app.use("/api/v1/archive", archiveRoutes);

  // Public storefront & onboarding routes (mounted BEFORE their protected
  // prefix equivalents so specific paths like /categories/suggest are routed
  // here instead of being captured by the authenticated category router).
  app.use("/api/v1", publicRoutes);
  app.use("/api/v1", checkoutRoutes);

  // Protected Routes - require verified email
  app.use("/api/v1/users", requireAuth, requireVerifiedEmail, userRoutes);
  app.use("/api/v1/business", requireAuth, requireVerifiedEmail, businessRoutes);
  app.use("/api/v1/business-categories", requireAuth, requireVerifiedEmail, businessCategoryRoutes);
  app.use("/api/v1/storefront", requireAuth, requireVerifiedEmail, storefrontRoutes);
  app.use("/api/v1/products", requireAuth, requireVerifiedEmail, productRoutes);
  app.use("/api/v1/categories", requireAuth, requireVerifiedEmail, categoryRoutes);
  app.use("/api/v1/product-categories", requireAuth, requireVerifiedEmail, categoryRoutes);
  app.use("/api/v1/customers", requireAuth, requireVerifiedEmail, customerRoutes);
  app.use("/api/v1/orders", requireAuth, requireVerifiedEmail, orderRoutes);
  app.use("/api/v1/discounts", requireAuth, requireVerifiedEmail, discountRoutes);
  app.use("/api/v1/payments", requireAuth, requireVerifiedEmail, paymentRoutes);
  app.use("/api/v1/inventory", requireAuth, requireVerifiedEmail, inventoryRoutes);
  app.use("/api/v1/analytics", requireAuth, requireVerifiedEmail, analyticsRoutes);
  app.use("/api/v1/uploads", uploadRoutes);
  app.use("/api/v1/notifications", requireAuth, requireVerifiedEmail, notificationRoutes);
  app.use("/api/v1/subscriptions", requireAuth, requireVerifiedEmail, subscriptionRoutes);
  app.use("/api/v1/whatsapp", requireAuth, requireVerifiedEmail, whatsappRoutes);

  if (!isProduction) app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
  app.use(errorHandler);
  return app;
}
