import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const { groupBy } = vi.hoisted(() => ({ groupBy: vi.fn() }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { analyticsEvent: { groupBy, findMany: async () => [] } },
}));

import { GET } from "./route";

const TOKEN = "a".repeat(32);
const originalToken = process.env.ANALYTICS_ADMIN_TOKEN;

function request(token?: string) {
  return new Request("http://test/api/analytics/summary?days=14", {
    headers: token ? { "x-analytics-token": token } : undefined,
  });
}

describe("GET /api/analytics/summary", () => {
  beforeEach(() => {
    process.env.ANALYTICS_ADMIN_TOKEN = TOKEN;
    groupBy.mockReset();
  });

  afterEach(() => {
    if (originalToken === undefined) delete process.env.ANALYTICS_ADMIN_TOKEN;
    else process.env.ANALYTICS_ADMIN_TOKEN = originalToken;
  });

  it("stays unavailable without the operator token", async () => {
    const response = await GET(request("wrong-token"));
    expect(response.status).toBe(404);
    expect(groupBy).not.toHaveBeenCalled();
  });

  it("returns aggregate funnel counts without exposing event rows", async () => {
    groupBy.mockResolvedValue([
      { name: "signup_completed", _count: { _all: 3 } },
      { name: "generation_succeeded", _count: { _all: 2 } },
    ]);

    const response = await GET(request(TOKEN));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.window.days).toBe(14);
    expect(body.funnel.signup_completed).toBe(3);
    expect(body.funnel.generation_succeeded).toBe(2);
    expect(body.funnel.checkout_completed).toBe(0);
    expect(body.cohorts.retention.d30.rate).toBeNull();
    expect(body).not.toHaveProperty("rows");
    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ["name"],
        where: { createdAt: { gte: expect.any(Date) } },
      }),
    );
  });
});
