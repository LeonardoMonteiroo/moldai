import { expect, it } from "vitest";
import { cohorts } from "./cohorts";

const day = 86_400_000;
function event(name: string, age: number, userId = "a") {
  return {
    name,
    userId,
    anonymousId: "visitor",
    createdAt: new Date(-age * day),
  };
}

it("counts unique visitors, applied drafts and purchases instead of repeated events", () => {
  const report = cohorts(
    [
      event("landing_viewed", 4),
      event("landing_viewed", 3),
      event("signup_completed", 2),
      event("signup_completed", 2, "b"),
      event("generation_response", 1, "b"),
      event("pattern_created", 1, "b"),
      event("import_completed", 1),
      event("draft_created", 1),
      event("checkout_completed", 1),
      event("checkout_completed", 0),
    ],
    -5 * day,
    0,
  );
  expect(report.visitorToSignup).toEqual({
    eligible: 1,
    converted: 1,
    rate: 1,
  });
  expect(report.signupToDraft.rate).toBe(0.5);
  expect(report.signupToPaid.rate).toBe(0.5);
  expect(report.retention.d7.rate).toBeNull();
});

it("uses mature signup cohorts and half-open 24 hour return windows", () => {
  const report = cohorts(
    [
      event("signup_completed", 32),
      event("signup_completed", 9, "b"),
      event("signup_completed", 8, "c"),
      event("signup_completed", 7.9, "d"),
      event("adjustment_applied", 2),
      event("export_completed", 2, "b"),
      event("draft_created", 0, "c"),
      event("draft_created", 0, "d"),
    ],
    -2 * day,
    0,
  );
  expect(report.retention.d7).toEqual({ eligible: 2, converted: 1, rate: 0.5 });
  expect(report.retention.d30).toEqual({ eligible: 1, converted: 1, rate: 1 });
});
