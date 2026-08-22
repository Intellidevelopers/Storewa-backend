import mongoose from "mongoose";
import { nanoid } from "nanoid";
import { AppError } from "../../shared/errors/AppError.js";
import { Business } from "../businesses/business.model.js";
import { Customer } from "../customers/customer.model.js";
import { calculateDiscount } from "../discounts/discount.service.js";
import { reserveInventory } from "../inventory/inventory.service.js";
import { Order } from "../orders/order.model.js";
import { Product } from "../products/product.model.js";
import { Transaction } from "../payments/transaction.model.js";
import { paystackProvider } from "../payments/paystack.provider.js";

function getDeliveryFee(settings: unknown) {
  const delivery = typeof settings === "object" && settings !== null && "delivery" in settings ? (settings as any).delivery : undefined;
  if (!delivery?.enabled) return 0;
  const fee = Number(delivery.fee);
  return Number.isFinite(fee) && fee > 0 ? fee : 0;
}

export async function checkoutStore(slug: string, input: any, idempotencyKey: string) {
  const business = await Business.findOne({ slug, status: "ACTIVE" }).lean();
  if (!business) throw new AppError("NOT_FOUND", "Store not found", 404);
  const existing = await Order.findOne({ businessId: business._id, idempotencyKey }).lean();
  if (existing) return { order: existing, transaction: await Transaction.findOne({ orderId: existing._id }).lean(), reused: true };

  const session = await mongoose.startSession();
  let order: any;
  let transaction: any;
  await session.withTransaction(async () => {
    const products = await Product.find({ businessId: business._id, _id: { $in: input.items.map((i: any) => i.productId) }, status: "ACTIVE", isVisible: true }).session(session);
    if (products.length !== input.items.length) throw new AppError("VALIDATION_ERROR", "One or more products are unavailable", 400);
    const snapshots = input.items.map((item: any) => {
      const product = products.find((p) => String(p._id) === item.productId)!;
      return { productId: product._id, productName: product.name, variant: item.variant, sku: product.sku, quantity: item.quantity, unitPrice: product.price, total: product.price * item.quantity, image: product.images[0] };
    });
    const subtotal = snapshots.reduce((sum: number, item: any) => sum + item.total, 0);
    const { discountAmount, discount } = await calculateDiscount(String(business._id), input.discountCode, subtotal, products.map((p) => String(p._id)), products.map((p) => String(p.categoryId)).filter(Boolean));
    const deliveryFee = getDeliveryFee(business.settings);
    const total = subtotal - discountAmount + deliveryFee;
    const shippingAddress = typeof input.shippingAddress === "object" && input.shippingAddress ? input.shippingAddress : {};
    const customerInput = {
      ...input.customer,
      city: shippingAddress.city,
      state: shippingAddress.state
    };
    const customer = await Customer.findOneAndUpdate(
      { businessId: business._id, $or: [{ email: input.customer.email || nanoid() }, { phone: input.customer.phone || nanoid() }] },
      { $setOnInsert: { businessId: business._id }, $set: customerInput },
      { upsert: true, new: true, session }
    );
    order = await Order.create(
      [
        {
          businessId: business._id,
          orderNumber: `STW-${Date.now()}`,
          customerId: customer._id,
          items: snapshots,
          subtotal,
          discount: discountAmount,
          deliveryFee,
          total,
          discountCode: input.discountCode,
          customerSnapshot: customerInput,
          shippingAddress: input.shippingAddress,
          customerNotes: input.notes,
          idempotencyKey,
          timeline: [{ status: "PENDING", changedAt: new Date(), note: "Order created" }]
        }
      ],
      { session }
    ).then((docs) => docs[0]);
    await reserveInventory(String(business._id), snapshots.map((i: any) => ({ productId: String(i.productId), quantity: i.quantity })), String(order._id), session);
    if (discount) await discount.updateOne({ $inc: { usageCount: 1 } }, { session });
    const reference = `stw_${nanoid(24)}`;
    const subaccountCode =
      business.kyc?.status === "VERIFIED" && business.paystackSubaccount?.active !== false
        ? business.paystackSubaccount?.code
        : undefined;
    transaction = await Transaction.create(
      [
        {
          businessId: business._id,
          customerId: customer._id,
          orderId: order._id,
          reference,
          type: "ORDER_PAYMENT",
          amount: total,
          currency: business.currency,
          status: "PENDING",
          subaccountCode,
        },
      ],
      { session }
    ).then((docs) => docs[0]);
    order.paymentReference = reference;
    await order.save({ session });
  });
  await session.endSession();
  const authorization = await paystackProvider.initializePayment({
    email: input.customer.email || `${input.customer.phone}@storewa.local`,
    amount: order.total,
    reference: transaction.reference,
    callbackUrl: input.callbackUrl,
    metadata: { orderId: String(order._id), businessId: String(business._id) },
    subaccountCode: transaction.subaccountCode,
  });
  return { order, transaction, authorization };
}
