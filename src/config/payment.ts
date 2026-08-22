import { env } from "./env.js";

/**
 * Paystack configuration.
 *
 * IMPORTANT: Paystack does NOT have a separate "webhook secret" in the dashboard.
 * Paystack signs all webhook payloads using your PAYSTACK_SECRET_KEY via HMAC-SHA512.
 * Both `paystackSecretKey` and `paystackWebhookSecret` reference the same key.
 */
export const paymentConfig = {
  paystackSecretKey: env.PAYSTACK_SECRET_KEY,
  paystackPublicKey: env.PAYSTACK_PUBLIC_KEY,
  /** Used to verify incoming Paystack webhook signatures (HMAC-SHA512). Same as the secret key. */
  paystackWebhookSecret: env.PAYSTACK_SECRET_KEY,
};

