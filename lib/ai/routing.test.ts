import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PatternState } from "@/lib/types";
import { proposeGarment } from "./index";

const state = {
  pattern: { pieces: [] },
  chat: [{ author: "user", text: "Quero uma jaqueta" }],
} as unknown as PatternState;

const post = vi.fn<typeof fetch>();
const success = () =>
  Response.json({
    choices: [
      {
        finish_reason: "tool_calls",
        message: {
          tool_calls: [
            {
              id: "call",
              function: {
                name: "propose_garment",
                arguments: JSON.stringify({
                  decision: "decline",
                  assistantMessage: "Fora do catálogo",
                }),
              },
            },
          ],
        },
      },
    ],
  });

beforeEach(() => {
  vi.stubEnv("LLM_PROVIDER", "openai");
  vi.stubEnv("OPENAI_BASE_URL", "https://api.openai.com/v1");
  vi.stubEnv("OPENAI_API_KEY", "test-only");
  vi.stubEnv("OPENAI_MODEL", "gpt-5.4-mini");
  vi.stubEnv("OPENAI_DRAFT_MODEL", "gpt-5.2");
  vi.stubEnv("OPENAI_FALLBACK_MODEL", "gpt-5.4-mini");
  vi.stubGlobal("fetch", post.mockReset());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("uses the draft model once and reports the same-endpoint fallback", async () => {
  const telemetry = vi.fn();
  post
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(success());
  await proposeGarment(state, { answering: false, telemetry });
  expect(
    post.mock.calls.map(([url, init]) => [
      url,
      JSON.parse(String(init?.body)).model,
    ]),
  ).toEqual([
    ["https://api.openai.com/v1/chat/completions", "gpt-5.2"],
    ["https://api.openai.com/v1/chat/completions", "gpt-5.4-mini"],
  ]);
  expect(telemetry).toHaveBeenCalledWith(
    expect.objectContaining({
      model: "gpt-5.4-mini",
      fallbackFrom: "gpt-5.2",
      repaired: false,
    }),
  );
});

it.each([400, 401, 403, 429])("does not retry HTTP %i", async (status) => {
  post.mockResolvedValueOnce(new Response(null, { status }));
  await expect(proposeGarment(state, { answering: false })).rejects.toThrow(
    String(status),
  );
  expect(post).toHaveBeenCalledTimes(1);
});

it("keeps benchmarks on the requested model even on service failure", async () => {
  post.mockResolvedValueOnce(new Response(null, { status: 500 }));
  await expect(
    proposeGarment(state, { answering: false, evalRun: true }),
  ).rejects.toThrow("500");
  expect(post).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(post.mock.calls[0][1]?.body)).model).toBe(
    "gpt-5.4-mini",
  );
});

it("aborts a stalled primary within the wallet transaction budget", async () => {
  vi.useFakeTimers();
  post.mockImplementationOnce(
    (_, init) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new Error("aborted")),
        );
      }),
  );
  const check = expect(
    proposeGarment(state, { answering: false }),
  ).rejects.toThrow("aborted");
  await vi.advanceTimersByTimeAsync(16000);
  await check;
  expect(post).toHaveBeenCalledTimes(1);
});
