import mongoose from "mongoose";
import type { RequestHandler } from "express";
import { ok } from "../../shared/utils/http.js";
import { Customer } from "../customers/customer.model.js";
import { Order } from "../orders/order.model.js";
import { Transaction } from "../payments/transaction.model.js";
import { Product } from "../products/product.model.js";

export const getAnalyticsOverview: RequestHandler = async (req, res, next) => {
  try {
    const businessId = req.business!.id;
    const [orders, customers, products, revenue] = await Promise.all([
      Order.countDocuments({ businessId }),
      Customer.countDocuments({ businessId }),
      Product.countDocuments({ businessId, status: "ACTIVE" }),
      Transaction.aggregate([{ $match: { businessId: new mongoose.Types.ObjectId(businessId), status: "SUCCESS" } }, { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }])
    ]);
    ok(res, { orders, customers, products, revenue: revenue[0]?.total || 0, successfulTransactions: revenue[0]?.count || 0 });
  } catch (error) {
    next(error);
  }
};
