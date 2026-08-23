import crypto from "node:crypto";
import { paymentConfig, PLATFORM_COMMISSION_BPS, splitBearer } from "../../config/payment.js";
import { AppError } from "../../shared/errors/AppError.js";

const PAYSTACK_BASE_URL = "https://api.paystack.co";

export interface PaystackSubaccount {
  subaccount_code: string;
  business_name: string;
  account_number: string;
  bank_code: string;
  bank_name: string;
  percentage_charge?: number;
  settlement_bank?: string;
  settlement_schedule?: string;
  active?: boolean;
  managed_by_subaccount?: boolean;
}

export interface PaystackSplitInfo {
  subaccount_code?: string;
  transaction_charge?: number;
  transaction_charge_type?: string;
  bearer?: string;
  integration?: number;
  domain?: string;
  split_code?: string;
}

export interface PaystackCustomer {
  customer_code: string;
  email?: string;
  first_name?: string;
  last_name?: string;
}

export interface PaystackCustomerIdentification {
  status?: string;
  customer_code?: string;
  identification?: {
    type?: string;
    value?: string;
    country?: string;
  };
  [key: string]: unknown;
}

/**
 * Low-level Paystack API provider.
 *
 * Covers:
 *  - Transaction initialize / verify
 *  - Subaccount CRUD (KYC onboarding per merchant)
 *  - Transaction recipient + Transfer (withdrawal to merchant bank)
 *  - Bank list / account-number resolution
 *  - Webhook HMAC-SHA512 signature validation
 *
 * Commission split note
 * ---------------------
 * We use Paystack subaccounts. Every `initializePayment` call that targets a
 * verified merchant sends:
 *    subaccount            = merchant subaccount code
 *    bearer                = splitBearer ("account")
 *
 * The subaccount itself is configured with `percentage_charge = 20`, so
 * Paystack records the platform commission on the transaction while our DB
 * stores the immutable accounting snapshot for audits and withdrawals.
 */
export class PaystackProvider {
  /** Throws if PAYSTACK_SECRET_KEY is missing from env. */
  ensureConfigured() {
    if (!paymentConfig.paystackSecretKey)
      throw new AppError("PAYMENT_ERROR", "Paystack secret key is not configured", 500);
  }

  // ---- generic helpers ----------------------------------------------------

  private async requestJson<T = any>(
    path: string,
    opts: { method?: "GET" | "POST" | "PUT"; body?: unknown } = {}
  ): Promise<T> {
    this.ensureConfigured();
    const response = await fetch(`${PAYSTACK_BASE_URL}${path}`, {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      headers: {
        Authorization: `Bearer ${paymentConfig.paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const json = (await response.json()) as { status: boolean; data?: T; message?: string };
    if (!response.ok || !json.status)
      throw new AppError("PAYMENT_ERROR", json.message || `Paystack request failed: ${path}`, 502);
    return json.data as T;
  }

  // ---- transaction lifecycle ----------------------------------------------

  /**
   * Initialise a standard Paystack checkout transaction.
   *
   * When `subaccountCode` is supplied (business has completed KYC) the
   * request is routed as a split transaction:
   *    PLATFORM_COMMISSION_BPS % -> main (platform) balance
   *    remainder                -> merchant subaccount balance
   *
   * If the merchant has not finished KYC yet (`subaccountCode` missing) the
   * transaction still initialises into the platform balance (so the shop
   * never blocks checkout) but the commission fields are still populated
   * from Paystack's verify response so the ledger remains consistent.
   */
  async initializePayment(input: {
    email: string;
    amount: number;
    reference: string;
    callbackUrl?: string;
    metadata: Record<string, unknown>;
    subaccountCode?: string;
  }) {
    this.ensureConfigured();
    const body: Record<string, unknown> = {
      ...input,
      amount: Math.round(input.amount * 100),
    };
    if (input.subaccountCode) {
      body.subaccount = input.subaccountCode;
      body.bearer = splitBearer;
    }
    return this.requestJson<any>("/transaction/initialize", { method: "POST", body });
  }

  /**
   * Verify a transaction by reference.
   *
   * Returns the full Paystack `data` payload which includes the split
   * breakdown: `subaccount`, `fees`, `amount`, `paid_at` etc.  We typecast
   * the returned object so callers can rely on `fees` (Paystack processing
   * fee in kobo) and `split` (when applicable).
   */
  async verify(reference: string) {
    this.ensureConfigured();
    const data = await this.requestJson<any>(
      `/transaction/verify/${encodeURIComponent(reference)}`
    );
    // Normalise fees to kobo number (some versions return it as a string).
    if (typeof data.fees === "string") data.fees = Number(data.fees);
    return data as {
      status: string;
      amount: number;
      currency: string;
      reference: string;
      paid_at?: string;
      created_at?: string;
      fees?: number;
      subaccount?: string;
      transaction_charge_type?: string;
      transaction_charge?: number;
      bearer?: string;
      metadata?: any;
      channel?: string;
      ip_address?: string;
      log?: any;
    };
  }

  // ---- webhook validation -------------------------------------------------

  verifyWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!paymentConfig.paystackWebhookSecret)
      throw new AppError("PAYMENT_ERROR", "Paystack webhook secret is not configured", 500);
    if (!signature)
      throw new AppError("UNAUTHORIZED", "Missing Paystack signature", 401);

    const expected = crypto
      .createHmac("sha512", paymentConfig.paystackWebhookSecret)
      .update(rawBody)
      .digest("hex");

    const expectedBuf = Buffer.from(expected, "utf8");
    const signatureBuf = Buffer.from(signature, "utf8");
    if (
      signatureBuf.byteLength !== expectedBuf.byteLength ||
      !crypto.timingSafeEqual(expectedBuf, signatureBuf)
    ) {
      throw new AppError("UNAUTHORIZED", "Invalid Paystack signature", 401);
    }
  }

  // ---- banks / account resolution ----------------------------------------

  listBanks(country = "nigeria") {
    return this.requestJson<any[]>(`/bank?country=${encodeURIComponent(country)}`);
  }

  resolveAccountNumber(accountNumber: string, bankCode: string) {
    return this.requestJson<{ account_number: string; account_name: string }>(
      `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`
    );
  }

  createCustomer(input: {
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    metadata?: Record<string, unknown>;
  }): Promise<PaystackCustomer> {
    return this.requestJson<any>("/customer", {
      method: "POST",
      body: {
        email: input.email,
        first_name: input.firstName,
        last_name: input.lastName,
        phone: input.phone,
        metadata: input.metadata,
      },
    });
  }

  validateCustomerIdentity(input: {
    customerCode: string;
    bvn: string;
    firstName: string;
    lastName: string;
    bankCode?: string;
    accountNumber?: string;
  }): Promise<PaystackCustomerIdentification> {
    return this.requestJson<any>(`/customer/${encodeURIComponent(input.customerCode)}/identification`, {
      method: "POST",
      body: {
        type: "bvn",
        country: "NG",
        value: input.bvn,
        bvn: input.bvn,
        first_name: input.firstName,
        last_name: input.lastName,
        bank_code: input.bankCode,
        account_number: input.accountNumber,
      },
    });
  }

  // ---- subaccounts (KYC) --------------------------------------------------

  /**
   * Create a managed subaccount for a merchant.
   *
   * Prerequisites (returned from the frontend /settings KYC form):
   *   - `businessName`    – legal name of the merchant (appears on settlements)
   *   - `settlementBank`  – numeric Paystack bank code (from /banks list)
   *   - `accountNumber`   – merchant DMB account number (10 digits)
   *   - `percentageCharge` – platform commission %. We always pass 20 so the
   *                          merchant receives the remaining 80%.
   *   - `settlementSchedule` – "auto" | "weekly" | "monthly" etc.  We default
   *                           to "manual" so no funds sweep to the merchant
   *                           bank unless they hit the "Withdraw" button in
   *                           the dashboard and we run POST /transfer.
   */
  async createSubaccount(input: {
    businessName: string;
    settlementBank: string;
    accountNumber: string;
    percentageCharge?: number;
    settlementSchedule?: string;
    description?: string;
  }): Promise<PaystackSubaccount> {
    return this.requestJson<any>("/subaccount", {
      method: "POST",
      body: {
        business_name: input.businessName,
        settlement_bank: input.settlementBank,
        account_number: input.accountNumber,
        percentage_charge: input.percentageCharge ?? PLATFORM_COMMISSION_BPS,
        settlement_schedule: input.settlementSchedule ?? "manual",
        description: input.description,
        primary_contact_name: input.businessName,
        primary_contact_email: undefined,
        primary_contact_phone: undefined,
        metadata: input.description
          ? { source: "storewa_kyc", note: input.description }
          : undefined,
      },
    });
  }

  async updateSubaccount(
    subaccountCode: string,
    patch: Partial<{
      business_name: string;
      settlement_bank: string;
      account_number: string;
      percentage_charge: number;
      settlement_schedule: string;
      description: string;
      active: boolean;
    }>
  ): Promise<PaystackSubaccount> {
    return this.requestJson<any>(`/subaccount/${encodeURIComponent(subaccountCode)}`, {
      method: "PUT",
      body: patch,
    });
  }

  async fetchSubaccount(subaccountCode: string): Promise<PaystackSubaccount> {
    return this.requestJson<any>(`/subaccount/${encodeURIComponent(subaccountCode)}`);
  }

  listSubaccounts(params?: { perPage?: number; page?: number; from?: string; to?: string }) {
    const q = new URLSearchParams();
    if (params?.perPage) q.set("perPage", String(params.perPage));
    if (params?.page) q.set("page", String(params.page));
    if (params?.from) q.set("from", params.from);
    if (params?.to) q.set("to", params.to);
    const suffix = q.toString() ? `?${q.toString()}` : "";
    return this.requestJson<any[]>(`/subaccount${suffix}`);
  }

  // ---- transfer recipients + transfers (WITHDRAWALS) ----------------------

  /**
   * Register a bank account as a reusable Transfer recipient.
   * Required before we can call `initiateTransfer` to a merchant's bank.
   */
  async createTransferRecipient(
    name: string,
    accountNumber: string,
    bankCode: string,
    currency = "NGN"
  ) {
    return this.requestJson<{ recipient_code: string; details?: any }>("/transferrecipient", {
      method: "POST",
      body: {
        type: "nuban",
        name,
        account_number: accountNumber,
        bank_code: bankCode,
        currency,
      },
    });
  }

  /**
   * Kick off a withdrawal transfer from the PLATFORM Paystack balance to the
   * merchant's bank.  We always source from "balance" (the main balance)
   * because the merchant share of each split is paid into the main balance
   * before being reserved on the ledger.  This makes the accounting
   * transparent — `merchantShare Σ − withdrawal Σ = withdrawable`.
   */
  async initiateTransfer(
    amountNaira: number,
    recipientCode: string,
    reference: string,
    reason = "Storewa Merchant Withdrawal"
  ) {
    return this.requestJson<{
      transfer_code: string;
      status: string;
      reference?: string;
      amount?: number;
      currency?: string;
      source?: string;
      source_details?: any;
      recipient?: any;
      reason?: string;
      created_at?: string;
    }>("/transfer", {
      method: "POST",
      body: {
        source: "balance",
        amount: Math.round(amountNaira * 100),
        recipient: recipientCode,
        reason,
        reference,
      },
    });
  }

  /**
   * Fetch final status of a transfer by code.
   * Used for reconciliation when a webhook `transfer.success` / `transfer.failed`
   * is received out-of-band or for admin dashboard inspection.
   */
  async fetchTransfer(transferCode: string) {
    return this.requestJson<any>(`/transfer/${encodeURIComponent(transferCode)}`);
  }
}

export const paystackProvider = new PaystackProvider();
