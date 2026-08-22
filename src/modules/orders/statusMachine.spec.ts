import { describe, expect, it } from "vitest";
import { assertOrderTransition } from "./statusMachine.js";

describe("order status machine", () => {
  it("allows the normal fulfillment flow", () => {
    expect(() => assertOrderTransition("PENDING", "CONFIRMED")).not.toThrow();
    expect(() => assertOrderTransition("CONFIRMED", "PROCESSING")).not.toThrow();
    expect(() => assertOrderTransition("PROCESSING", "READY")).not.toThrow();
    expect(() => assertOrderTransition("READY", "COMPLETED")).not.toThrow();
  });

  it("blocks invalid transitions", () => {
    expect(() => assertOrderTransition("PENDING", "COMPLETED")).toThrow("Invalid order status transition");
    expect(() => assertOrderTransition("COMPLETED", "CANCELLED")).toThrow("Invalid order status transition");
  });
});
