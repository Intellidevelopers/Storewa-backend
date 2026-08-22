import crypto from "node:crypto";
import { describe, expect, it } from "vitest";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/storewa-test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-with-enough-length";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-with-enough-length";
// Paystack uses PAYSTACK_SECRET_KEY for webhook HMAC signing — no separate webhook secret
process.env.PAYSTACK_SECRET_KEY = "sk_test_paystack-webhook-secret";

describe("PaystackProvider", async () => {
  const { paystackProvider } = await import("./paystack.provider.js");

  it("accepts a valid webhook signature", () => {
    const body = Buffer.from(JSON.stringify({ event: "charge.success", data: { reference: "ref" } }));
    const signature = crypto
      .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY!)
      .update(body)
      .digest("hex");
    expect(() => paystackProvider.verifyWebhook(body, signature)).not.toThrow();
  });

  it("rejects an invalid webhook signature", () => {
    const body = Buffer.from("{}");
    expect(() => paystackProvider.verifyWebhook(body, "bad-signature")).toThrow("Invalid Paystack signature");
  });

  it("rejects a missing signature", () => {
    const body = Buffer.from("{}");
    expect(() => paystackProvider.verifyWebhook(body, undefined)).toThrow("Missing Paystack signature");
  });
});

