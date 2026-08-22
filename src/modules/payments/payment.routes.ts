import express, { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requirePermission } from "../../middleware/permissions.js";
import { resolveTenant } from "../../middleware/tenant.js";
import {
  getTransaction,
  listTransactions,
  paystackWebhook,
  verifyPayment,
  getBanks,
  resolveBank,
  setupSettlementAccount,
  getBalance,
  withdrawFunds,
} from "./payment.controller.js";

export const paymentRoutes = Router();
export const webhookRoutes = Router();

paymentRoutes.use(requireAuth, resolveTenant);

paymentRoutes.get("/banks", getBanks);
paymentRoutes.get("/resolve-bank", resolveBank);
paymentRoutes.patch("/settlement-account", setupSettlementAccount);
paymentRoutes.get("/balance", getBalance);
paymentRoutes.post("/withdraw", withdrawFunds);

paymentRoutes.get("/", requirePermission("payments.read"), listTransactions);
paymentRoutes.get("/:reference", requirePermission("payments.read"), getTransaction);
paymentRoutes.post("/:reference/verify", requirePermission("payments.read"), verifyPayment);
webhookRoutes.post("/paystack", express.raw({ type: "application/json" }), paystackWebhook);

