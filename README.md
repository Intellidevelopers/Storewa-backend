# Storewa Backend

Production-oriented modular monolith for Storewa, a WhatsApp-first storefront and order-management SaaS.

## Quick Start

1. Copy `.env.example` to `.env` and fill MongoDB, JWT, Redis, Paystack, and R2 values.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open Swagger at `http://localhost:5000/docs` in development.

## Paystack Webhook

Configure Paystack to send webhooks to:

`POST https://api.storewa.com/api/v1/webhooks/paystack`

The webhook uses Paystack's `x-paystack-signature` HMAC SHA-512 verification against `PAYSTACK_WEBHOOK_SECRET` or `PAYSTACK_SECRET_KEY`, stores webhook receipts, verifies `charge.success` with Paystack, updates transactions/orders idempotently, and deducts reserved inventory only once.


