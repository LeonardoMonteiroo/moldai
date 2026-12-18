import { describe, expect, it, vi } from "vitest";
import {
  seedWallet,
  type LedgerEntry,
  type Wallet,
} from "@/lib/billing/wallet";
import { POST } from "./route";

const { propose, entries } = vi.hoisted(() => ({
  propose: vi.fn(),
  entries: vi.fn(),
}));
vi.mock("@/lib/ai/provider/registry", () => ({
  getProvider: () => ({ propose }),
}));
vi.mock("@/lib/auth/guard", () => ({
  requireUser: async () => ({ id: "test-user" }),
}));
vi.mock("@/lib/db/pattern", () => ({
  loadPattern: async () => ({
    state: {
      pattern: { name: "Camiseta", pieces: [{ name: "Frente", qty: 1 }] },
    },
  }),
  patternNotFound: () => new Response(null, { status: 404 }),
}));
vi.mock("@/lib/rate-limit/consume", () => ({
  consume: async () => ({ allowed: true }),
}));
vi.mock("@/lib/db/wallet", () => ({
  withWallet: async (
    _userId: string,
    action: (
      wallet: Wallet,
    ) => Promise<{ result: Response; entries: LedgerEntry[] }>,
  ) => {
    const result = await action(seedWallet(new Date()));
    entries(result.entries);
    return result.result;
  },
}));
vi.mock("@/lib/observability/report", () => ({ reportError: vi.fn() }));

function request(body: unknown) {
  return POST(
    new Request("http://localhost/api/patterns/test/production/assist", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "test" }) },
  );
}

describe("production assistance", () => {
  it("sends a photo to the vision provider and returns structured editable fields", async () => {
    const value = {
      garment: "Camiseta",
      silhouette: "Reta",
      neckline: "Redondo",
      sleeves: "Curtas",
      length: "Quadril",
      details: "Bolso no peito",
      uncertainties: "Costas fora da foto",
    };
    propose.mockResolvedValueOnce({ toolInput: value });
    const response = await request({
      action: "briefing",
      image: { mediaType: "image/jpeg", base64: "/9j/AA==" },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ value });
    expect(propose.mock.lastCall?.[0]).toMatchObject({
      toolChoice: "describe_garment_reference",
      images: [{ mediaType: "image/jpeg", base64: "/9j/AA==" }],
    });
    expect(entries.mock.lastCall?.[0]).toEqual([
      expect.objectContaining({ type: "debit", amount: 1, balanceAfter: 29 }),
    ]);
  });

  it("accepts two technical views, then rejects malformed provider output before debiting", async () => {
    const front = {
      lines: [
        [
          { x: 20, y: 20 },
          { x: 100, y: 100 },
        ],
      ],
      callouts: [{ x: 30, y: 30, label: "Gola" }],
    };
    const value = { front, back: { ...front, callouts: [] } };
    const body = {
      action: "flats",
      briefing: null,
      notes: "Camiseta com gola redonda",
    };
    propose
      .mockResolvedValueOnce({ toolInput: value })
      .mockResolvedValueOnce({ toolInput: { front } });
    const result = await request(body);
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ value });
    const previousDebits = entries.mock.calls.length;
    expect((await request(body)).status).toBe(503);
    expect(entries.mock.calls).toHaveLength(previousDebits);
  });
});
