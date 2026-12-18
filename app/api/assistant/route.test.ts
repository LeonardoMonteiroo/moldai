import { beforeEach, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { COSTS } from "@/lib/types";
import { seedWallet } from "@/lib/billing/wallet";
import { POST } from "./route";

const { guard, propose, withWallet } = vi.hoisted(() => ({
  guard: vi.fn(),
  propose: vi.fn(),
  withWallet: vi.fn(),
}));
vi.mock("@/lib/auth/guard", () => ({ requireUser: guard }));
vi.mock("@/lib/db/wallet", () => ({ withWallet }));
vi.mock("@/lib/ai/provider/registry", () => ({
  getProvider: () => ({ propose }),
}));
vi.mock("@/lib/rate-limit/consume", () => ({
  consume: async () => ({ allowed: true }),
}));
vi.mock("@/lib/observability/report", () => ({ reportError: vi.fn() }));

function request() {
  return new Request("http://localhost/api/assistant", {
    method: "POST",
    body: JSON.stringify({
      messages: [{ role: "user", content: "Como medir a cava?" }],
    }),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  guard.mockResolvedValue({
    id: "u1",
    email: "editor@example.test",
    name: null,
  });
});

it("charges only after a valid reply and refuses to call the provider with no credits", async () => {
  const wallet = seedWallet(new Date());
  const initial = wallet.balance;
  withWallet.mockImplementation(async (_, work) => (await work(wallet)).result);
  propose.mockResolvedValueOnce({ toolInput: { invalid: true } });
  expect((await POST(request())).status).toBe(503);
  expect(wallet.balance).toBe(initial);

  propose.mockResolvedValueOnce({ toolInput: { reply: "Meça pela curva." } });
  expect(await (await POST(request())).json()).toEqual({
    reply: "Meça pela curva.",
    balance: initial - COSTS.adjust,
  });

  wallet.balance = 0;
  expect((await POST(request())).status).toBe(402);
  expect(propose).toHaveBeenCalledTimes(2);
});

it("requires a session before reading the wallet", async () => {
  guard.mockResolvedValue(NextResponse.json({}, { status: 401 }));
  expect((await POST(request())).status).toBe(401);
  expect(withWallet).not.toHaveBeenCalled();
});
