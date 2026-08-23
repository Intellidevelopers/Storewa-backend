import { Schema, model, Types } from "mongoose";

const kycSchema = new Schema(
  {
    businessId: { type: Types.ObjectId, ref: "Business", required: true, unique: true, index: true },
    ownerId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    status: {
      type: String,
      enum: ["UNVERIFIED", "PENDING_SUBMISSION", "VERIFIED", "FAILED", "REVOKED"],
      default: "UNVERIFIED",
      required: true,
      index: true,
    },
    registrationNumber: String,
    legalOwnerName: String,
    bvn: String,
    bvnResolvedName: String,
    paystackCustomerCode: String,
    bvnVerifiedAt: Date,
    bvnSnapshot: Schema.Types.Mixed,
    rejectionNotes: String,
    verifiedAt: Date,
    externalReference: String,
    settlementBank: String,
    bankName: String,
    accountNumber: String,
    accountName: String,
    paystackSubaccountCode: String,
    paystackSubaccountSnapshot: Schema.Types.Mixed,
  },
  { timestamps: true }
);

kycSchema.index({ ownerId: 1, status: 1 });

export const Kyc = model("Kyc", kycSchema);
