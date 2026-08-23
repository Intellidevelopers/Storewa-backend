import { Schema, model, Types } from "mongoose";

/**
 * Business / merchant account.
 *
 * ── KYC + subaccount lifecycle ───────────────────────────────────────────
 *
 *   kyc.status = UNVERIFIED ─────────────────► merchant opens dashboard
 *        │                                     and submits KYC details:
 *        ▼
 *   PENDING_SUBMISSION ───────► create/update Paystack Subaccount
 *        │                    ( business_name, settlement_bank,
 *        │                      account_number, percentage_charge,
 *        │                      settlement_schedule = "manual")
 *        │
 *        ├─ Paystack approves  ──► VERIFIED + paystackSubaccount.{active,code,...}
 *        │                                split active on all checkouts.
 *        │
 *        └─ Paystack rejects   ──► FAILED + kyc.rejectionNotes
 *                                       (merchant must re-submit).
 *
 * When `paystackSubaccount.code` is non-null AND `kyc.status = VERIFIED`
 * every checkout Payment Initialization automatically includes Paystack
 * split params so the transaction is routed 20 % platform / 80 % merchant
 * AT CAPTURE TIME (see checkout.service.ts + paystack.provider.ts).
 * ─────────────────────────────────────────────────────────────────────────
 */
const businessSchema = new Schema(
  {
    ownerId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: String,
    category: String,
    logo: String,
    coverImage: String,
    phone: String,
    whatsappNumber: String,
    email: String,
    address: String,
    city: String,
    state: String,
    country: { type: String, default: "Nigeria" },
    currency: { type: String, default: "NGN" },
    timezone: { type: String, default: "Africa/Lagos" },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" },
    plan: { type: String, enum: ["STARTER", "GROWTH", "BUSINESS"], default: "STARTER" },
    subscriptionStatus: {
      type: String,
      enum: ["ACTIVE", "TRIALING", "PAST_DUE", "CANCELLED"],
      default: "ACTIVE",
    },
    onboardingStep: { type: Number, default: 1 },
    onboardingCompleted: { type: Boolean, default: false },

    /** KYC status of the merchant account. */
    kyc: {
      type: new Schema(
        {
          status: {
            type: String,
            enum: ["UNVERIFIED", "PENDING_SUBMISSION", "VERIFIED", "FAILED", "REVOKED"],
            default: "UNVERIFIED",
            required: true,
          },
          /** Business / legal registration number (e.g. CAC number in Nigeria). */
          registrationNumber: String,
          /** Free-form display name for the beneficial owner. */
          legalOwnerName: String,
          /** BVN of the beneficial owner (11 digits, Nigeria). */
          bvn: String,
          /** Name accepted during BVN validation. */
          bvnResolvedName: String,
          /** Paystack customer used for identity validation. */
          paystackCustomerCode: String,
          /** Timestamp when BVN validation completed. */
          bvnVerifiedAt: Date,
          /** Most recent Paystack BVN validation snapshot. */
          bvnSnapshot: Schema.Types.Mixed,
          /** Paystack / compliance rejection notes visible to merchant. */
          rejectionNotes: String,
          /** Timestamp when KYC became VERIFIED. */
          verifiedAt: Date,
          /** Paystack internal ID / audit note if verification was manual. */
          externalReference: String,
        },
        { _id: false }
      ),
      default: () => ({}),
    },

    /**
     * Paystack subaccount snapshot.
     * Written after a successful `POST /subaccount` to Paystack, plus any
     * subsequent `PUT` updates.  `active = true` means we route checkouts
     * through the subaccount with the percentage split; when `false` the
     * platform temporarily accepts all money on behalf of the merchant.
     */
    paystackSubaccount: {
      type: new Schema(
        {
          code: { type: String, index: { unique: true, sparse: true } },
          business_name: String,
          settlement_bank: String,
          bank_name: String,
          account_number: String,
          percentage_charge: Number,
          settlement_schedule: { type: String, default: "manual" },
          managed_by_subaccount: Boolean,
          active: { type: Boolean, default: true },
          /** Most recent Paystack /subaccount response payload snapshot. */
          raw: Schema.Types.Mixed,
        },
        { _id: false }
      ),
      default: () => ({}),
    },

    /**
     * @deprecated legacy bank-account fields migrated into the typed schemas
     * above.  Still populated so older reads don't break; new writes should
     * use `kyc` + `paystackSubaccount` fields and let settings.bankAccount
     * fall out of use.
     */
    settings: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

businessSchema.index({ ownerId: 1, status: 1 });
businessSchema.index({ "paystackSubaccount.code": 1 }, { sparse: true });

export const Business = model("Business", businessSchema);
