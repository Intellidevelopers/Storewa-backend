export const openApiDocument = {
  openapi: "3.0.3",
  info: { title: "Storewa API", version: "1.0.0" },
  servers: [{ url: "/api/v1" }],
  paths: {
    "/auth/register": { post: { summary: "Register merchant", tags: ["Auth"] } },
    "/auth/login": { post: { summary: "Login merchant", tags: ["Auth"] } },
    "/business": { post: { summary: "Create tenant business", tags: ["Business"] } },
    "/business/onboarding": { patch: { summary: "Update onboarding state", tags: ["Business"] } },
    "/products": { get: { summary: "List products", tags: ["Products"] }, post: { summary: "Create product", tags: ["Products"] } },
    "/categories": { get: { summary: "List categories", tags: ["Categories"] }, post: { summary: "Create category", tags: ["Categories"] } },
    "/orders": { get: { summary: "List orders", tags: ["Orders"] } },
    "/orders/{id}/status": { patch: { summary: "Transition order status", tags: ["Orders"] } },
    "/public/stores/{slug}": { get: { summary: "Public storefront", tags: ["Public"] } },
    "/public/stores/{slug}/checkout": { post: { summary: "Create order and initialize Paystack", tags: ["Checkout"] } },
    "/payments": { get: { summary: "Transaction history", tags: ["Payments"] } },
    "/payments/{reference}/verify": { post: { summary: "Server-side Paystack verification", tags: ["Payments"] } },
    "/webhooks/paystack": { post: { summary: "Paystack webhook endpoint", tags: ["Webhooks"] } },
    "/analytics/overview": { get: { summary: "Merchant dashboard metrics", tags: ["Analytics"] } },
    "/uploads": { post: { summary: "Upload image to Cloudinary and return URL", tags: ["Uploads"] } },
    "/uploads/signed-url": { post: { summary: "Legacy signed Cloudinary upload parameters", tags: ["Uploads"] } },
    "/subscriptions/current": { get: { summary: "Current plan and limits", tags: ["Subscriptions"] } }
  }
};
