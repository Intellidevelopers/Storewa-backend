import { writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const auth = [{ key: "Authorization", value: "Bearer {{access_token}}" }];
const json = [{ key: "Content-Type", value: "application/json" }];

function url(path) {
  const [pathname, query] = path.split("?");
  const queryItems = query
    ? query.split("&").map((part) => {
        const [key, value = ""] = part.split("=");
        return { key, value };
      })
    : undefined;

  return {
    raw: `{{base_url}}${path}`,
    host: ["{{base_url}}"],
    path: pathname.replace(/^\//, "").split("/"),
    ...(queryItems ? { query: queryItems } : {}),
  };
}

function body(value) {
  return {
    mode: "raw",
    raw: JSON.stringify(value, null, 2),
    options: { raw: { language: "json" } },
  };
}

function req(name, method, path, { headers = [], body: rawBody, description = "", tests = [] } = {}) {
  return {
    name,
    event: tests.length ? [{ listen: "test", script: { type: "text/javascript", exec: tests } }] : [],
    request: {
      method,
      header: headers,
      ...(rawBody ? { body: body(rawBody) } : {}),
      url: url(path),
      description,
    },
    response: [],
  };
}

function folder(name, description, items) {
  return { name, description, item: items };
}

const captureAuth = [
  "const json = pm.response.json();",
  "pm.test('request succeeded', () => pm.response.code < 400);",
  "if (json?.data?.accessToken) pm.collectionVariables.set('access_token', json.data.accessToken);",
  "if (json?.data?.refreshToken) pm.collectionVariables.set('refresh_token', json.data.refreshToken);",
  "if (json?.data?.user?.email) pm.collectionVariables.set('merchant_email', json.data.user.email);",
];

const captureBusiness = [
  "const json = pm.response.json();",
  "pm.test('request succeeded', () => pm.response.code < 400);",
  "const business = json?.data;",
  "if (business?._id) pm.collectionVariables.set('business_id', business._id);",
  "if (business?.slug) pm.collectionVariables.set('store_slug', business.slug);",
];

const captureCategory = [
  "const json = pm.response.json();",
  "pm.test('request succeeded', () => pm.response.code < 400);",
  "const category = json?.data?.items?.[0] || json?.data?.categories?.[0] || json?.data?.[0] || json?.data;",
  "if (category?._id) pm.collectionVariables.set('category_id', category._id);",
];

const captureProduct = [
  "const json = pm.response.json();",
  "pm.test('request succeeded', () => pm.response.code < 400);",
  "const product = json?.data?.items?.[0] || json?.data?.products?.[0] || json?.data;",
  "if (product?._id) pm.collectionVariables.set('product_id', product._id);",
  "if (product?.slug) pm.collectionVariables.set('product_slug', product.slug);",
];

const captureCustomer = [
  "const json = pm.response.json();",
  "pm.test('request succeeded', () => pm.response.code < 400);",
  "const customer = json?.data?.items?.[0] || json?.data?.customers?.[0] || json?.data;",
  "if (customer?._id) pm.collectionVariables.set('customer_id', customer._id);",
];

const captureOrder = [
  "const json = pm.response.json();",
  "pm.test('request succeeded', () => pm.response.code < 400);",
  "const order = json?.data?.items?.[0] || json?.data?.orders?.[0] || json?.data?.order || json?.data;",
  "if (order?._id) pm.collectionVariables.set('order_id', order._id);",
  "if (json?.data?.transaction?.reference) pm.collectionVariables.set('transaction_reference', json.data.transaction.reference);",
  "if (json?.data?.authorization?.authorization_url) pm.collectionVariables.set('paystack_authorization_url', json.data.authorization.authorization_url);",
];

const captureDiscount = [
  "const json = pm.response.json();",
  "pm.test('request succeeded', () => pm.response.code < 400);",
  "const discount = json?.data?.items?.[0] || json?.data?.discounts?.[0] || json?.data?.[0] || json?.data;",
  "if (discount?._id) pm.collectionVariables.set('discount_id', discount._id);",
];

const captureTransaction = [
  "const json = pm.response.json();",
  "pm.test('request succeeded', () => pm.response.code < 400);",
  "const tx = json?.data?.items?.[0] || json?.data?.transactions?.[0] || json?.data;",
  "if (tx?.reference) pm.collectionVariables.set('transaction_reference', tx.reference);",
];

const collection = {
  info: {
    _postman_id: randomUUID(),
    name: "Storewa Backend API",
    description:
      "Feature-based Storewa backend collection. Folders map to backend modules under src/modules. Run Auth, verify email, create a business, complete onboarding, then use tenant-scoped dashboard modules. Public Store and Checkout are customer-facing; Payments includes Paystack settlement, balance, withdrawal, verification, and transaction history.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  item: [
    folder("Health", "Non-versioned health checks mounted at /health.", [
      req("Health", "GET", "/health"),
      req("Liveness", "GET", "/health/live"),
      req("Readiness", "GET", "/health/ready"),
    ]),
    folder("Auth", "Registration, login, Google auth, email verification, password reset, token refresh, and logout.", [
      req("Register Merchant", "POST", "/api/v1/auth/register", {
        headers: json,
        body: { firstName: "David", lastName: "Eze", email: "{{merchant_email}}", phone: "+2348030000001", password: "{{merchant_password}}" },
        tests: captureAuth,
      }),
      req("Login Merchant", "POST", "/api/v1/auth/login", {
        headers: json,
        body: { email: "{{merchant_email}}", password: "{{merchant_password}}" },
        tests: captureAuth,
      }),
      req("Google Sign-In", "POST", "/api/v1/auth/google", {
        headers: json,
        body: { idToken: "{{google_id_token}}" },
        tests: captureAuth,
      }),
      req("Forgot Password", "POST", "/api/v1/auth/forgot-password", { headers: json, body: { email: "{{merchant_email}}" } }),
      req("Reset Password", "POST", "/api/v1/auth/reset-password", {
        headers: json,
        body: { token: "{{password_reset_token}}", password: "{{merchant_password}}" },
      }),
      req("Refresh Session", "POST", "/api/v1/auth/refresh", {
        headers: json,
        body: { refreshToken: "{{refresh_token}}" },
        tests: captureAuth,
      }),
      req("Logout Session", "POST", "/api/v1/auth/logout", {
        headers: [...json, ...auth],
        body: { refreshToken: "{{refresh_token}}" },
      }),
      req("Get Current Auth Profile", "GET", "/api/v1/auth/me", { headers: auth }),
      req("Request Email OTP", "POST", "/api/v1/auth/verify-email/request", { headers: auth }),
      req("Verify Email OTP", "POST", "/api/v1/auth/verify-email", {
        headers: [...json, ...auth],
        body: { code: "{{email_otp}}" },
        tests: captureAuth,
      }),
    ]),
    folder("Users - Account Settings", "Profile and password settings for the signed-in user.", [
      req("Update My Profile", "PATCH", "/api/v1/users/me", {
        headers: [...json, ...auth],
        body: { firstName: "David", lastName: "Eze", phone: "+2348030000001", avatar: "https://res.cloudinary.com/demo/image/upload/sample.jpg" },
      }),
      req("Update My Password", "PATCH", "/api/v1/users/me/password", {
        headers: [...json, ...auth],
        body: { currentPassword: "{{merchant_password}}", newPassword: "{{new_password}}" },
      }),
    ]),
    folder("Businesses - Business Settings", "Tenant business creation, profile settings, and onboarding state.", [
      req("Create Business", "POST", "/api/v1/business", {
        headers: [...json, ...auth],
        body: { name: "Adaeze Boutique", category: "Fashion & Apparel", whatsappNumber: "+2348030000001", phone: "+2348030000001", email: "hello@adaezeboutique.test", city: "Ikeja", state: "Lagos State" },
        tests: captureBusiness,
      }),
      req("Get My Business", "GET", "/api/v1/business/me", { headers: auth, tests: captureBusiness }),
      req("Update My Business Settings", "PATCH", "/api/v1/business/me", {
        headers: [...json, ...auth],
        body: {
          name: "Adaeze Boutique",
          description: "Curated WhatsApp-first fashion store.",
          category: "Fashion & Apparel",
          logo: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
          coverImage: "https://res.cloudinary.com/demo/image/upload/w_1200,h_500,c_fill/sample.jpg",
          phone: "+2348030000001",
          whatsappNumber: "+2348030000001",
          email: "hello@adaezeboutique.test",
          address: "15 Allen Avenue",
          city: "Ikeja",
          state: "Lagos State",
          country: "Nigeria",
          currency: "NGN",
          timezone: "Africa/Lagos",
          slug: "{{store_slug}}",
          settings: { accent: "#138a5e", layout: "grid" },
        },
        tests: captureBusiness,
      }),
      req("Get Business KYC", "GET", "/api/v1/business/me/kyc", { headers: auth }),
      req("Resolve Business BVN", "POST", "/api/v1/business/me/kyc/resolve-bvn", {
        headers: [...json, ...auth],
        body: { legalOwnerName: "David Eze", bvn: "{{merchant_bvn}}" },
      }),
      req("Submit Business KYC", "POST", "/api/v1/business/me/kyc", {
        headers: [...json, ...auth],
        body: {
          legalOwnerName: "David Eze",
          bvn: "{{merchant_bvn}}",
          settlementBank: "{{settlement_bank_code}}",
          bankName: "{{settlement_bank_name}}",
          accountNumber: "{{settlement_account_number}}",
        },
        tests: captureBusiness,
      }),
      req("Refresh Business KYC Status", "POST", "/api/v1/business/me/kyc/refresh", { headers: auth, tests: captureBusiness }),
      req("Complete Onboarding", "PATCH", "/api/v1/business/onboarding", {
        headers: [...json, ...auth],
        body: { onboardingStep: 8, onboardingCompleted: true, category: "Fashion & Apparel", whatsappNumber: "+2348030000001", slug: "{{store_slug}}", logo: "https://res.cloudinary.com/demo/image/upload/sample.jpg", settings: { accent: "#138a5e" } },
        tests: captureBusiness,
      }),
    ]),
    folder("Storefront Builder", "Authenticated storefront draft, save, and publish operations.", [
      req("Get Storefront Draft", "GET", "/api/v1/storefront", { headers: auth }),
      req("Save Storefront Draft", "PATCH", "/api/v1/storefront", {
        headers: [...json, ...auth],
        body: { theme: "light", layout: "grid", heroTitle: "New arrivals for every week", heroSubtitle: "Shop curated styles on WhatsApp.", sections: [{ type: "featured-products", title: "Best sellers" }] },
      }),
      req("Publish Storefront", "POST", "/api/v1/storefront/publish", { headers: auth }),
    ]),
    folder("Products", "Merchant catalog product management.", [
      req("List Products", "GET", "/api/v1/products?page=1&limit=20&search=&category=", { headers: auth, tests: captureProduct }),
      req("Create Product", "POST", "/api/v1/products", {
        headers: [...json, ...auth],
        body: { name: "Ankara Wrap Dress", description: "A comfortable wrap dress with premium Ankara fabric.", price: 18500, compareAtPrice: 22000, sku: "ANK-WRAP-001", images: ["https://res.cloudinary.com/demo/image/upload/sample.jpg"], categoryId: "{{category_id}}", trackInventory: true, stockQuantity: 25, status: "active" },
        tests: captureProduct,
      }),
      req("Update Product", "PATCH", "/api/v1/products/{{product_id}}", {
        headers: [...json, ...auth],
        body: { price: 19500, compareAtPrice: 23000, stockQuantity: 30, status: "active" },
        tests: captureProduct,
      }),
      req("Archive Product", "DELETE", "/api/v1/products/{{product_id}}", { headers: auth }),
    ]),
    folder("Categories", "Product category management.", [
      req("List Categories", "GET", "/api/v1/categories", { headers: auth, tests: captureCategory }),
      req("Create Category", "POST", "/api/v1/categories", {
        headers: [...json, ...auth],
        body: { name: "Dresses", description: "Ready-to-wear dresses", image: "https://res.cloudinary.com/demo/image/upload/sample.jpg" },
        tests: captureCategory,
      }),
      req("Archive Category", "DELETE", "/api/v1/categories/{{category_id}}", { headers: auth }),
    ]),
    folder("Inventory", "Stock visibility and manual stock adjustments.", [
      req("Get Inventory", "GET", "/api/v1/inventory", { headers: auth }),
      req("Adjust Inventory", "PATCH", "/api/v1/inventory/{{product_id}}/adjust", {
        headers: [...json, ...auth],
        body: { quantity: 5, reason: "Manual stock correction" },
      }),
    ]),
    folder("Orders", "Merchant order listing and status transitions.", [
      req("List Orders", "GET", "/api/v1/orders?page=1&limit=20&status=", { headers: auth, tests: captureOrder }),
      req("Update Order Status", "PATCH", "/api/v1/orders/{{order_id}}/status", {
        headers: [...json, ...auth],
        body: { status: "confirmed", note: "Confirmed by merchant" },
        tests: captureOrder,
      }),
    ]),
    folder("Customers", "Customer list, detail, and customer order history.", [
      req("List Customers", "GET", "/api/v1/customers?page=1&limit=20&search=", { headers: auth, tests: captureCustomer }),
      req("Get Customer", "GET", "/api/v1/customers/{{customer_id}}", { headers: auth, tests: captureCustomer }),
      req("Get Customer Orders", "GET", "/api/v1/customers/{{customer_id}}/orders", { headers: auth }),
    ]),
    folder("Discounts", "Discount code CRUD and campaign controls.", [
      req("List Discounts", "GET", "/api/v1/discounts", { headers: auth, tests: captureDiscount }),
      req("Create Discount", "POST", "/api/v1/discounts", {
        headers: [...json, ...auth],
        body: { code: "WELCOME10", type: "PERCENTAGE", value: 10, minimumOrderAmount: 5000, maximumDiscount: 3000, usageLimit: 100, status: "active" },
        tests: captureDiscount,
      }),
      req("Update Discount", "PATCH", "/api/v1/discounts/{{discount_id}}", {
        headers: [...json, ...auth],
        body: { value: 15, usageLimit: 150, status: "active" },
        tests: captureDiscount,
      }),
      req("Delete Discount", "DELETE", "/api/v1/discounts/{{discount_id}}", { headers: auth }),
    ]),
    folder("Payments - Settlement & Transactions", "Paystack banks, settlement account settings, balances, withdrawals, transactions, and verification.", [
      req("Get Banks", "GET", "/api/v1/payments/banks", { headers: auth }),
      req("Resolve Bank Account", "GET", "/api/v1/payments/resolve-bank?accountNumber={{settlement_account_number}}&bankCode={{settlement_bank_code}}", { headers: auth }),
      req("Set Settlement Account", "PATCH", "/api/v1/payments/settlement-account", {
        headers: [...json, ...auth],
        body: { accountNumber: "{{settlement_account_number}}", bankCode: "{{settlement_bank_code}}", bankName: "{{settlement_bank_name}}" },
      }),
      req("Get Balance", "GET", "/api/v1/payments/balance", { headers: auth }),
      req("Withdraw Funds", "POST", "/api/v1/payments/withdraw", { headers: [...json, ...auth], body: { amount: 5000 }, tests: captureTransaction }),
      req("List Transactions", "GET", "/api/v1/payments?page=1&limit=20&status=", { headers: auth, tests: captureTransaction }),
      req("Get Transaction", "GET", "/api/v1/payments/{{transaction_reference}}", { headers: auth, tests: captureTransaction }),
      req("Verify Payment", "POST", "/api/v1/payments/{{transaction_reference}}/verify", { headers: auth, tests: captureTransaction }),
    ]),
    folder("Checkout", "Public customer checkout that creates an order and initializes Paystack.", [
      req("Public Checkout - Initialize Paystack", "POST", "/api/v1/public/stores/{{store_slug}}/checkout", {
        headers: [...json, { key: "Idempotency-Key", value: "{{checkout_idempotency_key}}" }],
        body: { customer: { name: "Chioma Okoro", email: "chioma@example.com", phone: "+2348030000002", whatsappNumber: "+2348030000002" }, items: [{ productId: "{{product_id}}", quantity: 1 }], discountCode: "{{discount_code}}", shippingAddress: { address: "12 Admiralty Way", city: "Lekki", state: "Lagos State" }, deliveryFee: 2500, notes: "Call on arrival", callbackUrl: "{{checkout_callback_url}}" },
        tests: captureOrder,
      }),
    ]),
    folder("Public Store", "Customer-facing storefront, product, and category reads.", [
      req("Get Public Store", "GET", "/api/v1/stores/{{store_slug}}"),
      req("List Public Products", "GET", "/api/v1/stores/{{store_slug}}/products?page=1&limit=20&category={{category_id}}&search="),
      req("Get Public Product", "GET", "/api/v1/stores/{{store_slug}}/products/{{product_slug}}"),
      req("List Public Categories", "GET", "/api/v1/stores/{{store_slug}}/categories"),
    ]),
    folder("Analytics", "Dashboard analytics and overview metrics.", [
      req("Analytics Overview", "GET", "/api/v1/analytics/overview", { headers: auth }),
    ]),
    folder("Uploads", "Signed upload URL generation for media assets.", [
      req("Upload Image To Cloudinary", "POST", "/api/v1/uploads", {
        headers: [...json, ...auth],
        body: {
          fileName: "sample.jpg",
          mimeType: "image/jpeg",
          purpose: "products",
          dataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD..."
        },
      }),
      req("Create Signed Upload URL (Legacy)", "POST", "/api/v1/uploads/signed-url", {
        headers: [...json, ...auth],
        body: { fileName: "sample.jpg", purpose: "products", mimeType: "image/jpeg" },
      }),
    ]),
    folder("Notifications", "Merchant notifications.", [
      req("List Notifications", "GET", "/api/v1/notifications", { headers: auth }),
    ]),
    folder("Subscriptions", "Current plan, subscription status, and limits.", [
      req("Current Subscription", "GET", "/api/v1/subscriptions/current", { headers: auth }),
    ]),
    folder("WhatsApp", "WhatsApp utility endpoints.", [
      req("Create WhatsApp Order Link", "GET", "/api/v1/whatsapp/order-link?orderId={{order_id}}", { headers: auth }),
    ]),
    folder("Webhooks", "External provider webhook endpoints.", [
      req("Paystack Webhook - charge.success", "POST", "/api/v1/webhooks/paystack", {
        headers: [{ key: "x-paystack-signature", value: "{{paystack_signature}}" }],
        body: { event: "charge.success", data: { reference: "{{transaction_reference}}", status: "success", amount: 2100000, currency: "NGN", channel: "card", paid_at: "2026-08-21T10:00:00.000Z" } },
      }),
    ]),
  ],
  variable: [
    { key: "base_url", value: "http://localhost:5000", type: "string" },
    { key: "access_token", value: "", type: "string" },
    { key: "refresh_token", value: "", type: "string" },
    { key: "merchant_email", value: "merchant@storewa.local", type: "string" },
    { key: "merchant_password", value: "password123", type: "string" },
    { key: "new_password", value: "password1234", type: "string" },
    { key: "email_otp", value: "123456", type: "string" },
    { key: "merchant_bvn", value: "22222222222", type: "string" },
    { key: "google_id_token", value: "paste-google-id-token", type: "string" },
    { key: "password_reset_token", value: "paste-reset-token", type: "string" },
    { key: "business_id", value: "", type: "string" },
    { key: "store_slug", value: "adaeze-boutique", type: "string" },
    { key: "product_id", value: "", type: "string" },
    { key: "product_slug", value: "", type: "string" },
    { key: "category_id", value: "", type: "string" },
    { key: "customer_id", value: "", type: "string" },
    { key: "order_id", value: "", type: "string" },
    { key: "discount_id", value: "", type: "string" },
    { key: "discount_code", value: "WELCOME10", type: "string" },
    { key: "transaction_reference", value: "", type: "string" },
    { key: "paystack_authorization_url", value: "", type: "string" },
    { key: "checkout_idempotency_key", value: "checkout-demo-0001", type: "string" },
    { key: "checkout_callback_url", value: "http://localhost:5173/payment/callback", type: "string" },
    { key: "settlement_bank_code", value: "044", type: "string" },
    { key: "settlement_bank_name", value: "Access Bank", type: "string" },
    { key: "settlement_account_number", value: "0123456789", type: "string" },
    { key: "paystack_signature", value: "computed-by-paystack-or-test-helper", type: "string" },
  ],
};

writeFileSync("storewa-postman-collection.json", `${JSON.stringify(collection, null, 2)}\n`);
console.log(`Wrote ${collection.item.length} folders and ${collection.item.reduce((sum, group) => sum + group.item.length, 0)} requests`);
