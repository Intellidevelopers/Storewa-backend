import { AppError } from "../../shared/errors/AppError.js";
import { slugify } from "../../shared/utils/slug.js";
import { Membership } from "../team/membership.model.js";
import { Storefront } from "../storefront/storefront.model.js";
import { Business } from "./business.model.js";
import { seedDefaultCategories } from "../categories/category.defaults.js";
import { PLATFORM_COMMISSION_BPS } from "../../config/payment.js";
import { paystackProvider } from "../payments/paystack.provider.js";

const reservedSlugs = new Set(["admin", "api", "www", "store", "stores", "pay", "checkout", "support"]);

export async function createBusiness(ownerId: string, input: { name: string; slug?: string; category?: string; whatsappNumber?: string; phone?: string; email?: string; city?: string; state?: string }) {
  const { slug: requestedSlug, ...businessInput } = input;
  const baseSlug = slugify(requestedSlug || input.name);
  await assertSlugAvailable(baseSlug, "");
  const slug = await uniqueBusinessSlug(baseSlug);
  const business = await Business.create({ ownerId, slug, ...businessInput });
  await Membership.create({ userId: ownerId, businessId: business._id, role: "OWNER", permissions: ["*"] });
  await seedDefaultCategories(business._id);
  await Storefront.create({ businessId: business._id, draft: { name: business.name, whatsappCTA: business.whatsappNumber } });
  return business;
}

export async function updateOnboarding(businessId: string, input: Record<string, unknown>) {
  if (typeof input.slug === "string") await assertSlugAvailable(input.slug, businessId);
  const business = await Business.findByIdAndUpdate(businessId, input, { new: true });
  if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);
  return business;
}

export async function submitBusinessKyc(
  businessId: string,
  input: {
    registrationNumber?: string;
    legalOwnerName: string;
    bvn: string;
    dateOfBirth: string;
    idDocumentUrl?: string;
    addressDocumentUrl?: string;
    settlementBank: string;
    bankName?: string;
    accountNumber: string;
  }
) {
  const business = await Business.findById(businessId);
  if (!business) throw new AppError("NOT_FOUND", "Business not found", 404);

  const resolved = await paystackProvider.resolveAccountNumber(input.accountNumber, input.settlementBank);
  const businessName = business.name;
  const description = `Storewa merchant ${business.slug} KYC ${input.registrationNumber || "unregistered"}`;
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
    registrationNumber: input.registrationNumber,
    legalOwnerName: input.legalOwnerName,
    bvn: input.bvn,
    dateOfBirth: input.dateOfBirth,
    idDocumentUrl: input.idDocumentUrl,
    addressDocumentUrl: input.addressDocumentUrl,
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
  return business;
}

async function uniqueBusinessSlug(base: string) {
  let slug = base;
  let i = 2;
  while (await Business.exists({ slug })) slug = `${base}-${i++}`;
  return slug;
}

async function assertSlugAvailable(slug: string, businessId: string) {
  if (reservedSlugs.has(slug)) throw new AppError("CONFLICT", "Store username is reserved", 409);
  const exists = await Business.exists({ slug, _id: { $ne: businessId } });
  if (exists) throw new AppError("CONFLICT", "Store username is already taken", 409);
}
