import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { Order } from "../orders/order.model.js";
import { Customer } from "./customer.model.js";

export const listCustomers: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const query = { businessId: req.business!.id, ...(req.query.search ? { name: new RegExp(String(req.query.search), "i") } : {}) };
    ok(res, { items: await Customer.find(query).skip(skip).limit(limit).lean(), page, limit });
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
    ok(res, customer);
  } catch (error) {
    next(error);
  }
};
