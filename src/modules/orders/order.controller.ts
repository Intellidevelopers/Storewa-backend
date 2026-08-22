import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors/AppError.js";
import { pagination } from "../../shared/pagination/pagination.js";
import { ok } from "../../shared/utils/http.js";
import { Order } from "./order.model.js";
import { assertOrderTransition } from "./statusMachine.js";

export const listOrders: RequestHandler = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req);
    const query = { businessId: req.business!.id, ...(req.query.status ? { orderStatus: req.query.status } : {}) };
    const [items, total] = await Promise.all([Order.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Order.countDocuments(query)]);
    ok(res, { items, page, limit, total });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatus: RequestHandler = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, businessId: req.business!.id });
    if (!order) throw new AppError("NOT_FOUND", "Order not found", 404);
    assertOrderTransition(order.orderStatus, req.body.status);
    order.orderStatus = req.body.status;
    order.timeline.push({ status: req.body.status, changedBy: req.user!.id, changedAt: new Date() });
    await order.save();
    ok(res, order, "Order status updated");
  } catch (error) {
    next(error);
  }
};
