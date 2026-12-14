import { describe, expect, it } from "vitest";
import { isAnalyticsEventName, sanitizeAnalyticsMetadata } from "./events";

describe("analytics events", () => {
  it("accepts only the product event catalog", () => {
    expect(isAnalyticsEventName("signup_completed")).toBe(true);
    expect(isAnalyticsEventName("chat_text")).toBe(false);
    expect(isAnalyticsEventName(42)).toBe(false);
  });

  it("keeps metadata scalar and bounded", () => {
    expect(
      sanitizeAnalyticsMetadata({
        flow: "create",
        count: 2,
        nested: { secret: "no" },
        text: "x".repeat(200),
      }),
    ).toEqual({ flow: "create", count: 2, text: "x".repeat(120) });
  });
});
