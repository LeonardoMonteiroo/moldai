import { describe, it, expect, afterEach } from "vitest";
import { getPaymentProvider } from "./provider";

const ORIGINAL = process.env.PAYMENT_PROVIDER;
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;
const ENV = process.env as Record<string, string | undefined>;

describe("getPaymentProvider", () => {
  afterEach(() => {
    if (ORIGINAL === undefined) delete ENV.PAYMENT_PROVIDER;
    else ENV.PAYMENT_PROVIDER = ORIGINAL;
    if (ORIGINAL_NODE_ENV === undefined) delete ENV.NODE_ENV;
    else ENV.NODE_ENV = ORIGINAL_NODE_ENV;
  });

  it("defaults to mock when unset", () => {
    delete process.env.PAYMENT_PROVIDER;
    expect(getPaymentProvider()).toBe("mock");
  });

  it("is stripe only for the exact literal value", () => {
    process.env.PAYMENT_PROVIDER = "stripe";
    expect(getPaymentProvider()).toBe("stripe");
  });

  it("defaults to Stripe in production instead of silently simulating payment", () => {
    delete process.env.PAYMENT_PROVIDER;
    ENV.NODE_ENV = "production";
    expect(getPaymentProvider()).toBe("stripe");
  });

  // A misconfigured flag must fail towards mock, never towards real charges.
  it.each(["Stripe", "STRIPE", "stripee", "asaas", "", "true", "1"])(
    "falls back to mock for an unrecognised value: %s",
    (value) => {
      process.env.PAYMENT_PROVIDER = value;
      expect(getPaymentProvider()).toBe("mock");
    },
  );
});
