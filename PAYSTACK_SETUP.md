# Paystack & Google OAuth Integration Guide

This guide documents how Paystack payment processing, webhooks, and Google Sign-In are implemented, configured, and tested in the Storewa Backend.

---

## 💳 Paystack Integration

### 1. Webhook Signing Mechanics
When Paystack fires a webhook event (e.g. `charge.success`), it computes an HMAC signature of the raw request payload using SHA512 and sends it in the `x-paystack-signature` header.

> [!IMPORTANT]
> **There is NO separate "Webhook Secret" on the Paystack Developer Dashboard.**
> Paystack signs the payload using your regular **`PAYSTACK_SECRET_KEY`** (the `sk_test_...` or `sk_live_...` API key).
> The backend verifies this signature using the same key before executing any business logic.

---

### 2. Required Environment Variables
Add the following keys to your `.env` file (see `.env.example` for details):

```ini
PAYSTACK_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
PAYSTACK_PUBLIC_KEY=pk_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

*Note: You do NOT need a `PAYSTACK_WEBHOOK_SECRET` variable anymore, as the backend dynamically uses `PAYSTACK_SECRET_KEY` for verification.*

---

### 3. Local Webhook Testing (with ngrok)
Since Paystack cannot send webhook events to `localhost`, you must expose your local server using a tunneling service like [ngrok](https://ngrok.com/).

1. Start your local backend server:
   ```bash
   npm run dev
   ```
   *(Running on port `5000` by default)*

2. Start ngrok tunnel on the same port:
   ```bash
   ngrok http 5000
   ```

3. Copy the secure Forwarding URL (e.g., `https://a1b2-34-56-78.ngrok-free.app`).

4. Add `/api/v1/webhooks/paystack` to the forwarding URL to form your Webhook URL:
   `https://a1b2-34-56-78.ngrok-free.app/api/v1/webhooks/paystack`

5. Go to your [Paystack Dashboard Settings → API Keys & Webhooks](https://dashboard.paystack.com/#/settings/developer), paste this URL into the **Webhook URL** field, and click **Save**.

---

### 4. Supported Webhook Events
The backend currently listens to and processes the following webhook events:

| Event Name | Description | Backend Action |
| :--- | :--- | :--- |
| `charge.success` | Triggered when a customer completes payment | Verifies with Paystack API, updates order payment status to `PAID`, updates order status to `CONFIRMED`, and deducts reserved inventory. |
| `charge.failed` | Triggered when a payment attempt fails | Updates the transaction status to `FAILED`. |

---

## 🔑 Google Sign-In Setup

Storewa uses Google Sign-In to allow merchants to log in or register seamlessly ("Continue with Google").

### 1. Credentials Configuration
To configure Google Sign-In:
1. Go to the [Google Cloud Console](https://console.cloud.google.com).
2. Create or select a project.
3. Go to **APIs & Services → Credentials**.
4. Configure the **OAuth Consent Screen** (specify application name, user support email, etc.).
5. Create a new **OAuth client ID** of type **Web application**.
6. Set the **Authorized redirect URIs** (for example: `http://localhost:5000/api/v1/auth/google/callback`).

### 2. Environment Variables
Add the credentials to your backend `.env` configuration:

```ini
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/v1/auth/google/callback
```
