import { describe, it, expect, vi } from "vitest";
import { POST } from "./route";
import { loadPattern, withPattern } from "@/lib/db/pattern";
import { toCad } from "@/lib/import/toCad";
import { parseDxf } from "@/lib/import/dxf";
import { t } from "@/lib/i18n/test-translate";
import { applyOperations } from "@/lib/cad/assistant";
import { documentSchema } from "@/lib/cad/document";
import type { PatternState } from "@/lib/types";

let data: PatternState;
vi.mock("next-intl/server", () => ({ getTranslations: async () => t }));
vi.mock("@/lib/auth/guard", () => ({
  requireUser: async () => ({ id: "owner" }),
}));
vi.mock("@/lib/rate-limit/consume", () => ({
  consume: async () => ({ allowed: true }),
}));
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    pattern: {
      create: async ({ data: row }: { data: { data: PatternState } }) => {
        data = JSON.parse(JSON.stringify(row.data));
        return { id: "p1" };
      },
      findUnique: async () => ({
        userId: "owner",
        updatedAt: new Date(),
        data,
      }),
    },
    $transaction: async (fn: (tx: unknown) => unknown) =>
      fn({
        $queryRaw: async () => [{ data }],
        $executeRaw: async (_: unknown, json: string) => {
          data = JSON.parse(json);
          return 1;
        },
      }),
  },
}));
const request = (document: unknown) =>
  new Request("http://localhost/api/patterns/import", {
    method: "POST",
    body: JSON.stringify({ name: "Molde", document }),
  });
describe("DXF to editable project", () => {
  it("imports one exact outline, edits and reloads it from one source", async () => {
    const parsed = parseDxf(
      [
        "0",
        "SECTION",
        "2",
        "ENTITIES",
        "0",
        "LWPOLYLINE",
        "8",
        "Corte",
        "70",
        1,
        10,
        10,
        20,
        0,
        10,
        210,
        20,
        0,
        10,
        210,
        20,
        400,
        10,
        10,
        20,
        400,
        0,
        "ENDSEC",
        0,
        "EOF",
      ].join("\n"),
    );
    const doc = toCad(parsed, { Corte: "cut" }, { "0": "Aba" }, 0.1);
    expect(await (await POST(request(doc))).json()).toEqual({ id: "p1" });
    expect(data.pattern.pieces).toEqual([]);
    expect(
      (await loadPattern("p1", "owner"))?.state.pattern.pieces[0].vertices?.[1]
        .x,
    ).toBe(96);
    expect(await loadPattern("p1", "other")).toBeNull();
    await withPattern("p1", "owner", (state) => {
      const next = applyOperations(
        documentSchema.parse(state.cad!.document),
        {
          message: "Feito",
          operations: [{ id: "dxf-0", action: "resize", x: 26 }],
        },
        "dxf-0",
      ).document!;
      state.cad = { revision: 2, sourceVersion: 2, document: next };
      state.pattern.version = 2;
    });
    const reloaded = await loadPattern("p1", "owner");
    expect(reloaded?.state.cad?.revision).toBe(2);
    expect(reloaded?.state.pattern.pieces[0].vertices?.[1].x).toBe(120);
    expect(data.pattern.pieces).toEqual([]);
  });
  it("rejects a blank or duplicate set of panels", async () => {
    const empty = {
      panels: [],
      lines: [],
      texts: [],
      version: 2,
      sizes: [],
      baseSize: 0,
      sizeColors: [],
      measures: [],
    };
    expect((await POST(request(empty))).status).toBe(400);
    const panel = {
      name: "A",
      id: "dxf",
      position: { x: 0, y: 0 },
      points: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 2 },
      ],
      curves: [null, null, null],
      allowances: [0, 0, 0],
      notches: [],
    };
    expect(
      (await POST(request({ ...empty, panels: [panel, panel] }))).status,
    ).toBe(400);
  });
});
