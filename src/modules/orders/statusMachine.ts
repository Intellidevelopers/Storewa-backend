import { AppError } from "../../shared/errors/AppError.js";

export const allowedOrderTransitions: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY", "CANCELLED"],
  READY: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: []
};

export function assertOrderTransition(current: string, next: string) {
  if (!allowedOrderTransitions[current]?.includes(next)) {
    throw new AppError("VALIDATION_ERROR", "Invalid order status transition", 400);
  }
}
