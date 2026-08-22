import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { Order } from "../orders/order.model.js";
import { Customer } from "./customer.model.js";
import { Types } from "mongoose";

async function customerStats(businessId: string, customerIds: string[]) {
  const ids = customerIds.filter(Types.ObjectId.isValid).map((id) => new Types.ObjectId(id));
  const stats = await Order.aggregate([
    { $match: { businessId: new Types.ObjectId(businessId), customerId: { $in: ids }, paymentStatus: "PAID" } },
    { $group: { _id: "$customerId", orders: { $sum: 1 }, totalSpent: { $sum: "$total" }, lastOrderAt: { $max: "$createdAt" } } }
  ]);
  return new Map(stats.map((item) => [String(item._id), item]));
}

export const listCustomers: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const query = { businessId: req.business!.id, ...(req.query.search ? { name: new RegExp(String(req.query.search), "i") } : {}) };
    const customers = await Customer.find(query).skip(skip).limit(limit).lean();
    const stats = await customerStats(req.business!.id, customers.map((customer) => String(customer._id)));
    ok(res, {
      items: customers.map((customer) => {
        const stat = stats.get(String(customer._id));
        return { ...customer, orders: stat?.orders ?? 0, totalSpent: stat?.totalSpent ?? 0, lastOrderAt: stat?.lastOrderAt };
      }),
      page,
      limit
    });
  } catch (error) {
    next(error);
  }
};

export const listCustomerOrders: RequestHandler = async (req, res, next) => {
  try {
    ok(res, await Order.find({ businessId: req.business!.id, customerId: req.params.id }).sort({ createdAt: -1 }).lean());
  } catch (error) {
    next(error);
  }
};

export const getCustomer: RequestHandler = async (req, res, next) => {
  try {
    const customer = await Customer.findOne({ businessId: req.business!.id, _id: req.params.id }).lean();
    if (!customer) throw new AppError("NOT_FOUND", "Customer not found", 404);
    const stats = await customerStats(req.business!.id, [String(customer._id)]);
    const stat = stats.get(String(customer._id));
    ok(res, { ...customer, orders: stat?.orders ?? 0, totalSpent: stat?.totalSpent ?? 0, lastOrderAt: stat?.lastOrderAt });
  } catch (error) {
    next(error);
  }
};
