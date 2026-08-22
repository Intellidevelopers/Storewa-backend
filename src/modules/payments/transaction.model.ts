import { Schema, model, Types } from "mongoose";

/**
 * Financial transaction ledger entry (source of truth for all money movement).
 *
 * ── Commission split policy ──────────────────────────────────────────────
 * For `ORDER_PAYMENT` rows we NEVER recompute commission from `amount` at
 * read time.  Instead the following fields are written IMMUTABLY inside the
 * same Mongo/Paystack session that marks the payment successful:
 *
 *   - `commissionRate`  – stored rate at capture time (e.g. 0.20).
 *   - `commissionAmount`– platform's gross revenue share in NGN (stored).
 *   - `merchantShare`   – merchant's net revenue share in NGN (stored).
 *   - `paystackFee`     – Paystack's ~1.5% + flat fee in NGN (from verify).
 *
 * This guarantees historical consistency even if `PLATFORM_COMMISSION_RATE`
 * is changed for new merchants or if Paystack revises their fees.
 *
 * ── Split flow ───────────────────────────────────────────────────────────
 * When a business has an active `paystackSubaccount.code` we initialise
 * every transaction with Paystack's `subaccount` (see paystack.provider.ts).
 * The subaccount's `percentage_charge` keeps the platform commission visible
 * in Paystack while the columns below remain our own auditable source of truth.
 * ─────────────────────────────────────────────────────────────────────────
 */
const transactionSchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, index: true },
    customerId: { type: Types.ObjectId, ref: "Customer" },
    orderId: { type: Types.ObjectId, ref: "Order" },
    userId: { type: Types.ObjectId, ref: "User" },
    reference: { type: String, required: true, unique: true },
    provider: { type: String, enum: ["PAYSTACK"], default: "PAYSTACK" },
    type: {
      type: String,
      enum: ["ORDER_PAYMENT", "SUBSCRIPTION_PAYMENT", "REFUND", "ADJUSTMENT", "WITHDRAWAL"],
      required: true,
    },
    amount: { type: Number, required: true },
    currency: { type: String, default: "NGN" },
    status: {
      type: String,
      enum: ["PENDING", "SUCCESS", "FAILED", "REFUNDED"],
      default: "PENDING",
      index: true,
    },

    /** ─── Split / commission ledger (written ONCE at payment success) ─── */
    /** Effective commission rate applied to this specific transaction (0–1). */
    commissionRate: { type: Number, min: 0, max: 1 },
    /** Platform's gross share in NGN.  Set only on SUCCESS. */
    commissionAmount: { type: Number, min: 0 },
    /** Merchant's net share in NGN after platform commission but BEFORE any Paystack fee allocation. */
    merchantShare: { type: Number, min: 0 },
    /** Paystack processing fee in NGN (from verify response). */
    paystackFee: { type: Number, min: 0 },
    /** Who absorbed the Paystack processing fee for this row: `account` = platform, `subaccount` = merchant. */
    feeBearer: { type: String, enum: ["account", "subaccount"] },

    /** ─── Paystack split / transfer provenance ────────────────────────── */
    /** Merchant subaccount code (ACCT_xxx) this transaction was split to, if any. */
    subaccountCode: String,
    /** Paystack transfer_code used for a WITHDRAWAL payout (on transfer.success). */
    transferCode: String,
    /** Reference from Paystack transfer-recipient (RCP_xxx) used for withdrawal. */
    recipientCode: String,
    /** Raw Paystack verify response snapshot (for audit / reconciliation). */
    providerSnapshot: { type: Schema.Types.Mixed, default: {} },

    metadata: { type: Schema.Types.Mixed, default: {} },
    paidAt: Date,
  },
  { timestamps: true }
);

transactionSchema.index({ businessId: 1, createdAt: -1 });
transactionSchema.index({ type: 1, status: 1, createdAt: -1 });
transactionSchema.index({ transferCode: 1 }, { sparse: true });
transactionSchema.index({ subaccountCode: 1 }, { sparse: true });

export const Transaction = model("Transaction", transactionSchema);
