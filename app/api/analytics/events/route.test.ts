import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/analytics/events", () => ({
  isAnalyticsEventName: (value: unknown) =>
    ["landing_cta_clicked", "checkout_completed", "import_completed"].includes(
      String(value),
    ),
  sanitizeAnalyticsMetadata: (value: unknown) => value,
  trackEvent: vi.fn(),
}));

import { auth } from "@/auth";
import { trackEvent } from "@/lib/analytics/events";
import { POST } from "./route";

function request(body: unknown, cookie?: string) {
  return new Request("http://test/analytics", {
    method: "POST",
    headers: cookie ? { cookie } : undefined,
    body: JSON.stringify(body),
  });
}

describe("POST /api/analytics/events", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue(null as never);
    vi.mocked(trackEvent).mockReset();
  });

  it("rejects events outside the public catalog", async () => {
    const response = await POST(request({ name: "chat_text" }));
    expect(response.status).toBe(400);
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it.each(["checkout_completed", "import_completed"])(
    "reserves %s for the server",
    async (name) => {
      expect((await POST(request({ name }))).status).toBe(400);
      expect(trackEvent).not.toHaveBeenCalled();
    },
  );

  it("stores an anonymous event and issues a stable cookie", async () => {
    const response = await POST(
      request({
        name: "landing_cta_clicked",
        path: "/",
        metadata: { placement: "hero" },
      }),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toContain(
      "moldai_analytics_id=",
    );
    expect(trackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "landing_cta_clicked",
        anonymousId: expect.any(String),
        path: "/",
      }),
    );
  });

  it("associates a later event with the signed-in user and existing cookie", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    const response = await POST(
      request(
        { name: "landing_cta_clicked" },
        "moldai_analytics_id=visitor-123",
      ),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(trackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "u1", anonymousId: "visitor-123" }),
    );
  });
});
