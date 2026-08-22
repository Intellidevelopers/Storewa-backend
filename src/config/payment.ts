import { env } from "./env.js";

/**
 * Storewa payment configuration (single source of truth for commission rates,
 * Paystack credentials, and split / transfer behaviour).
 *
 * ---
 * Important notes on Paystack split mechanics used by this backend:
 *  - Every customer-facing `initializePayment` call for a verified merchant is
 *    routed through the merchant's unique `subaccount_code`.
 *  - Each Paystack subaccount is created with
 *    `percentage_charge = PLATFORM_COMMISSION_RATE * 100`; Paystack treats this
 *    as the platform's percentage commission, leaving the remainder for the
 *    merchant subaccount.
 *  - `splitBearer` decides who absorbs Paystack's own ~1.5% processing fee.
 *    "account"  → platform (main balance) absorbs paystack fees (merchant
 *                 always sees clean 80 % of gross).
 *    "subaccount" → merchant absorbs paystack fees out of their 80 %.
 *    Keep this pinned to "account" unless you want the merchant dashboard to
 *    display a per-order fee deduction.
 * ---
 */
export const PLATFORM_COMMISSION_RATE = 0.2;
export const MERCHANT_SHARE_RATE = 1 - PLATFORM_COMMISSION_RATE;
export const PLATFORM_COMMISSION_BPS = PLATFORM_COMMISSION_RATE * 100;
export const splitBearer: "account" | "subaccount" = "account";

export const paymentConfig = {
  paystackSecretKey: env.PAYSTACK_SECRET_KEY,
  paystackPublicKey: env.PAYSTACK_PUBLIC_KEY,
  /** Used to verify incoming Paystack webhook signatures (HMAC-SHA512). Same as the secret key. */
  paystackWebhookSecret: env.PAYSTACK_SECRET_KEY,
  /**
   * Minimum amount a merchant can request in a single withdrawal (NGN).
   * Aligned with typical Paystack Transfer minimum (₦100).
   */
  minWithdrawalAmount: 100,
  /** How long (ms) a withdrawal keeps funds "reserved" before it's confirmed via webhook. */
  pendingWithdrawalTtlMs: 1000 * 60 * 60 * 24 * 7,
};
