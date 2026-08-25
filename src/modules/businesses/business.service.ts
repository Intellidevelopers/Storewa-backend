import { AppError } from "../../shared/errors/AppError.js";
import { slugify } from "../../shared/utils/slug.js";
import { Membership } from "../team/membership.model.js";
import { Storefront } from "../storefront/storefront.model.js";
import { Business } from "./business.model.js";
import { Kyc } from "./kyc.model.js";
import { seedDefaultBusinessCategories, seedDefaultCategories } from "../categories/category.defaults.js";
import { PLATFORM_COMMISSION_BPS } from "../../config/payment.js";
import { paystackProvider } from "../payments/paystack.provider.js";

const reservedSlugs = new Set(["admin", "api", "www", "store", "stores", "pay", "checkout", "support"]);

function splitLegalName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || "Merchant",
    lastName: parts.slice(1).join(" ") || parts[0] || "Merchant",
  };
}

function normalizeName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ");
}

function namesMatch(expected: string, actual: string) {
  const left = normalizeName(expected);
  const right = normalizeName(actual);
  return Boolean(left && right && (left === right || left.includes(right) || right.includes(left)));
}

function isPaystackBvnUnavailable(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return (
    message.includes("bvn is not available") ||
    message.includes("customer validation") ||
    message.includes("not available on this integration") ||
    message.includes("unavailable on this integration")
  );
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out as Partial<T>;
}

async function upsertBusinessKycRecord(business: any, patch: Record<string, unknown>) {
  const $set = stripUndefined({
    businessId: business._id,
    ownerId: business.ownerId,
    status: business.kyc?.status ?? "UNVERIFIED",
    registrationNumber: business.kyc?.registrationNumber,
    legalOwnerName: business.kyc?.legalOwnerName,
    bvn: business.kyc?.bvn,
    bvnResolvedName: business.kyc?.bvnResolvedName,
    paystackCustomerCode: business.kyc?.paystackCustomerCode,
    bvnVerifiedAt: business.kyc?.bvnVerifiedAt,
    bvnSnapshot: business.kyc?.bvnSnapshot,
    rejectionNotes: business.kyc?.rejectionNotes,
    verifiedAt: business.kyc?.verifiedAt,
    externalReference: business.kyc?.externalReference,
    paystackSubaccountCode: business.paystackSubaccount?.code,
    paystackSubaccountSnapshot: business.paystackSubaccount?.raw,
    ...stripUndefined(patch),
  });
  return Kyc.findOneAndUpdate(
    { businessId: business._id },
    { $set },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

export async function createBusiness(ownerId: string, input: { name: string; slug?: string; category?: string; whatsappNumber?: string; phone?: string; email?: string; city?: string; state?: string; address?: string; country?: string; currency?: string; timezone?: string; logo?: string }) {
  const { slug: requestedSlug, ...businessInput } = input;
  const baseSlug = slugify(requestedSlug || input.name);
  if (!baseSlug) throw new AppError("VALIDATION_ERROR", "Business name produced an empty slug", 400);
  await assertSlugAvailable(baseSlug, "");
  const slug = await uniqueBusinessSlug(baseSlug);
  const business = await Business.create({ ownerId, slug, ...businessInput });
  await Membership.create({ userId: ownerId, businessId: business._id, role: "OWNER", permissions: ["*"] });
  await seedDefaultCategories(business._id);
  await seedDefaultBusinessCategories(business._id);
  await Storefront.create({ businessId: business._id, draft: { name: business.name, whatsappCTA: business.whatsappNumber } });
  await upsertBusinessKycRecord(business, {});
  return business;
}

export async function updateOnboarding(businessId: string, input: Record<string, unknown>) {
  if (typeof input.slug === "string") {
    const normalized = slugify(input.slug);
    if (!normalized) throw new AppError("VALIDATION_ERROR", "Slug produced an empty value", 400);
    await assertSlugAvailable(normalized, businessId);
    input = { ...input, slug: normalized };
  }
  const business = await Business.findByIdAndUpdate(businessId, input, { new: true });
  if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);
  return business;
}

export async function resolveBusinessBvn(
  businessId: string,
  input: {
    legalOwnerName: string;
    bvn: string;
  }
) {
  const business = await Business.findById(businessId);
  if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);

  const { firstName, lastName } = splitLegalName(input.legalOwnerName);
  let customer;
  let identification;
  let bvnValidationAvailable = true;

  try {
    customer = await paystackProvider.createCustomer({
      email: business.email || `${business.slug}@storewa.com`,
      firstName,
      lastName,
      phone: business.phone || business.whatsappNumber || undefined,
      metadata: { businessId: String(business._id), source: "storewa_merchant_kyc" },
    });

    identification = await paystackProvider.validateCustomerIdentity({
      customerCode: customer.customer_code,
      bvn: input.bvn,
      firstName,
      lastName,
    });
  } catch (error) {
    if (!isPaystackBvnUnavailable(error)) throw error;
    bvnValidationAvailable = false;
  }

  business.kyc = {
    ...(business.kyc ?? {}),
    status: "PENDING_SUBMISSION",
    legalOwnerName: input.legalOwnerName,
    bvn: input.bvn,
    bvnResolvedName: input.legalOwnerName,
    paystackCustomerCode: customer?.customer_code,
    bvnVerifiedAt: new Date(),
    bvnSnapshot: {
      customer,
      identification,
      validationAvailable: bvnValidationAvailable,
      fallback: !bvnValidationAvailable,
      note: bvnValidationAvailable
        ? "BVN validation accepted by Paystack"
        : "Paystack BVN validation is not enabled on this integration; Storewa will enforce bank-account name matching.",
    },
  };
  await business.save();
  await upsertBusinessKycRecord(business, {});

  return {
    legalOwnerName: input.legalOwnerName,
    bvnVerified: bvnValidationAvailable,
    bvnValidationAvailable,
    paystackCustomerCode: customer?.customer_code,
  };
}

export async function submitBusinessKyc(
  businessId: string,
  input: {
    legalOwnerName: string;
    bvn: string;
    settlementBank: string;
    bankName?: string;
    accountNumber: string;
  }
) {
  const business = await Business.findById(businessId);
  if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);
  if (
    business.paystackSubaccount?.code &&
    business.paystackSubaccount?.account_number &&
    business.paystackSubaccount.account_number !== input.accountNumber
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Settlement account cannot be changed after setup. Please contact Storewa support.",
      400
    );
  }

  const resolved = await paystackProvider.resolveAccountNumber(input.accountNumber, input.settlementBank);
  const kycName = business.kyc?.bvnResolvedName || business.kyc?.legalOwnerName || input.legalOwnerName;
  if (!business.kyc?.bvnVerifiedAt || business.kyc?.bvn !== input.bvn || !namesMatch(kycName, input.legalOwnerName)) {
    throw new AppError("VALIDATION_ERROR", "Resolve and verify BVN before submitting bank details", 400);
  }
  if (!namesMatch(kycName, resolved.account_name)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Settlement bank account name must match the verified BVN name",
      400
    );
  }

  const businessName = business.name;
  const description = `Storewa merchant ${business.slug} verified KYC`;
  const subaccountPayload = {
    businessName,
    settlementBank: input.settlementBank,
    accountNumber: input.accountNumber,
    percentageCharge: PLATFORM_COMMISSION_BPS,
    settlementSchedule: "manual",
    description,
  };
  const subaccount = business.paystackSubaccount?.code
    ? await paystackProvider.updateSubaccount(business.paystackSubaccount.code, {
        business_name: subaccountPayload.businessName,
        settlement_bank: subaccountPayload.settlementBank,
        account_number: subaccountPayload.accountNumber,
        percentage_charge: subaccountPayload.percentageCharge,
        settlement_schedule: subaccountPayload.settlementSchedule,
        description: subaccountPayload.description,
        active: true,
      })
    : await paystackProvider.createSubaccount(subaccountPayload);
  const verified = subaccount.active !== false;

  business.kyc = {
    status: verified ? "VERIFIED" : "PENDING_SUBMISSION",
    legalOwnerName: input.legalOwnerName,
    bvn: input.bvn,
    bvnResolvedName: kycName,
    paystackCustomerCode: business.kyc?.paystackCustomerCode,
    bvnVerifiedAt: business.kyc?.bvnVerifiedAt,
    bvnSnapshot: business.kyc?.bvnSnapshot,
    verifiedAt: verified ? new Date() : undefined,
    externalReference: subaccount.subaccount_code,
  };
  business.paystackSubaccount = {
    code: subaccount.subaccount_code,
    business_name: subaccount.business_name,
    settlement_bank: subaccount.settlement_bank || input.settlementBank,
    bank_name: subaccount.bank_name || input.bankName,
    account_number: subaccount.account_number || input.accountNumber,
    percentage_charge: subaccount.percentage_charge ?? PLATFORM_COMMISSION_BPS,
    settlement_schedule: subaccount.settlement_schedule || "manual",
    managed_by_subaccount: subaccount.managed_by_subaccount,
    active: subaccount.active !== false,
    raw: subaccount,
  };
  business.settings = {
    ...(business.settings || {}),
    bankAccount: {
      accountNumber: input.accountNumber,
      bankCode: input.settlementBank,
      bankName: subaccount.bank_name || input.bankName,
      accountName: resolved.account_name,
    },
  };
  business.markModified("settings");
  await business.save();
  await upsertBusinessKycRecord(business, {
    settlementBank: input.settlementBank,
    bankName: subaccount.bank_name || input.bankName,
    accountNumber: input.accountNumber,
    accountName: resolved.account_name,
  });
  return business;
}

export async function refreshBusinessKycStatus(businessId: string) {
  const business = await Business.findById(businessId);
  if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);
  const subaccountCode = business.paystackSubaccount?.code;
  if (!subaccountCode) return business;

  const subaccount = await paystackProvider.fetchSubaccount(subaccountCode);
  const active = subaccount.active !== false;
  business.kyc = {
    ...(business.kyc ?? {}),
    status: active ? "VERIFIED" : "PENDING_SUBMISSION",
    verifiedAt: active ? business.kyc?.verifiedAt || new Date() : undefined,
    externalReference: subaccount.subaccount_code,
  };
  business.paystackSubaccount = {
    ...(business.paystackSubaccount ?? {}),
    code: subaccount.subaccount_code,
    business_name: subaccount.business_name,
    settlement_bank: subaccount.settlement_bank || business.paystackSubaccount?.settlement_bank,
    bank_name: subaccount.bank_name || business.paystackSubaccount?.bank_name,
    account_number: subaccount.account_number || business.paystackSubaccount?.account_number,
    percentage_charge: subaccount.percentage_charge ?? business.paystackSubaccount?.percentage_charge,
    settlement_schedule: subaccount.settlement_schedule || business.paystackSubaccount?.settlement_schedule || "manual",
    managed_by_subaccount: subaccount.managed_by_subaccount,
    active,
    raw: subaccount,
  };
  await business.save();
  await upsertBusinessKycRecord(business, {});
  return business;
}

export async function getBusinessKyc(businessId: string) {
  const business = await Business.findById(businessId).lean();
  if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);

  const kyc = await Kyc.findOne({ businessId }).lean();
  return {
    status: business.kyc?.status ?? "UNVERIFIED",
    businessKyc: business.kyc ?? { status: "UNVERIFIED" },
    kycRecord: kyc,
    paystackSubaccount: business.paystackSubaccount ?? {},
  };
}

async function uniqueBusinessSlug(base: string) {
  let slug = base;
  let i = 2;
  while (await Business.exists({ slug })) slug = `${base}-${i++}`;
  return slug;
}

async function assertSlugAvailable(slug: string, businessId: string) {
  if (!slug) throw new AppError("VALIDATION_ERROR", "Slug cannot be empty", 400);
  if (reservedSlugs.has(slug)) throw new AppError("CONFLICT", "Store username is reserved", 409);
  const exists = await Business.exists({ slug, ...(businessId ? { _id: { $ne: businessId } } : {}) });
  if (exists) throw new AppError("CONFLICT", "Store username is already taken", 409);
}
