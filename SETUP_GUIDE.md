# Storewa Setup Guide

## Backend Environment

Create a backend `.env` with these values:

```env
NODE_ENV=development
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/storewa
JWT_ACCESS_SECRET=replace-with-a-long-secret
JWT_REFRESH_SECRET=replace-with-a-long-secret
PAYSTACK_SECRET_KEY=sk_test_xxx
PAYSTACK_PUBLIC_KEY=pk_test_xxx
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
FRONTEND_URL=https://storewa.vercel.app
```

Run backend:

```bash
npm install
npm run dev
```

Seed demo data and default database categories:

```bash
npm run seed
```

New businesses also receive default category records automatically when the business is created.

## Frontend Environment

Create a frontend `.env`:

```env
VITE_API_URL=http://localhost:4000/api/v1
VITE_STOREFRONT_BASE_URL=https://storewa.app
```

Run frontend:

```bash
npm install
npm run dev
```

## Paystack Setup

Payment is initiated from the backend through:

```text
POST /api/v1/public/stores/:slug/checkout
```

The backend creates the order, creates a pending transaction, calls Paystack `transaction/initialize`, and returns Paystack's authorization URL to the storefront checkout page.

You should configure the Paystack webhook. It is needed because callbacks can fail if the customer closes the browser or loses network after payment.

Webhook URL:

```text
https://YOUR_BACKEND_DOMAIN/api/v1/webhooks/paystack
```

For local testing, expose the backend with a tunnel such as ngrok:

```bash
ngrok http 4000
```

Then use:

```text
https://YOUR_NGROK_DOMAIN/api/v1/webhooks/paystack
```

## Deploying The Webhook On Render

Yes, you can deploy the backend on Render and use it for Paystack webhooks. Use a Render Web Service, not a private service, because Paystack must reach the endpoint from the public internet.

Render gives every Web Service a public HTTPS URL like:

```text
https://your-service-name.onrender.com
```

Your Paystack webhook URL on Render will be:

```text
https://your-service-name.onrender.com/api/v1/webhooks/paystack
```

If you add a custom backend domain on Render, use:

```text
https://api.storewa.app/api/v1/webhooks/paystack
```

Render setup notes:

1. Set the backend environment variables in Render.
2. Make sure the service runs the Express app and binds to `process.env.PORT`.
3. Use the public Render URL or custom domain in Paystack.
4. Keep `PAYSTACK_SECRET_KEY` only on the backend.
5. Use test Paystack keys while testing and live keys only in production.

In Paystack:

1. Open Paystack Dashboard.
2. Go to Settings.
3. Open API Keys & Webhooks.
4. Add the webhook URL above.
5. Use test keys while testing and live keys only when your Paystack business is activated.

The backend verifies Paystack webhooks with `x-paystack-signature` using `PAYSTACK_SECRET_KEY`, so keep the secret key server-side only.

Paystack events this backend uses:

```text
charge.success
transfer.success
transfer.failed
transfer.reversed
```

## Cloudinary Setup

Uploads are backend-owned now. The frontend sends the file to:

```text
POST /api/v1/uploads
```

The backend uploads to Cloudinary and returns the final Cloudinary URL. The frontend does not need upload signatures.

## Storefront URLs

Use `VITE_STOREFRONT_BASE_URL` to control the public store URL displayed in dashboard and onboarding.

Examples:

```env
VITE_STOREFRONT_BASE_URL=https://storewa.app
```

Do not hardcode storefront domains in components.

## Verification Checklist

1. Register a merchant account.
2. Complete onboarding.
3. Confirm default categories are fetched on first product setup.
4. Create a product with a backend category.
5. Publish storefront customization.
6. Open `/store/:slug` and confirm products/categories are real backend data.
7. Add product to cart and checkout.
8. Confirm Paystack authorization page opens.
9. Complete test payment.
10. Confirm Paystack webhook marks transaction/order as paid.
11. Open payment settings and confirm banks load from Paystack, not from a hardcoded list.
