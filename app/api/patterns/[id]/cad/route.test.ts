import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { loadPattern, lockPattern, savePattern } from "@/lib/db/pattern";
import { seedPatternState } from "@/lib/editor/state";
import { t } from "@/lib/i18n/test-translate";
import { rectanglePanel } from "@/cad/src/editor/pattern-model";
import { GET, PUT } from "./route";

vi.mock("@/lib/auth/guard", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({
  prisma: { $transaction: (fn: (tx: object) => unknown) => fn({}) },
}));
vi.mock("@/lib/db/pattern", () => ({
  loadPattern: vi.fn(),
  lockPattern: vi.fn(),
  savePattern: vi.fn(),
  TX_OPTS: {},
  patternNotFound: () => NextResponse.json({}, { status: 404 }),
}));

const ctx = { params: Promise.resolve({ id: "p1" }) };
const doc = {
  version: 2,
  panels: [],
  texts: [],
  lines: [
    {
      kind: "line",
      id: "a",
      points: [
        { x: 1, y: 1 },
        { x: 2, y: 4 },
      ],
      closed: false,
      smooth: false,
    },
  ],
  sizes: ["M"],
  sizeColors: [],
  baseSize: 0,
  measures: [],
};
const request = (revision = 0, document: unknown = doc) =>
  new Request("http://localhost/api/patterns/p1/cad", {
    method: "PUT",
    body: JSON.stringify({ revision, sourceVersion: 1, document }),
  });
describe("CAD workspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(requireUser).mockResolvedValue({
      id: "owner",
      email: "a@example.com",
      name: null,
    });
  });
  it("saves the drawing and projects the same geometry into the project", async () => {
    const state = seedPatternState(t);
    state.pattern.version = 1;
    vi.mocked(lockPattern).mockResolvedValue(state);
    vi.mocked(loadPattern).mockResolvedValue({ state, updatedAt: new Date() });
    expect(await (await GET(request(), ctx)).json()).toBeNull();
    expect(await (await PUT(request(), ctx)).json()).toMatchObject({
      revision: 1,
    });
    expect(lockPattern).toHaveBeenCalledWith({}, "p1", "owner");
    expect(savePattern).toHaveBeenCalledWith({}, "p1", "owner", state);
    expect(state.pattern.viewBox).toEqual({ w: 32, h: 32 });
    expect(await (await GET(request(), ctx)).json()).toEqual({
      revision: 1,
      sourceVersion: 1,
      document: doc,
    });
    expect(loadPattern).toHaveBeenCalledWith("p1", "owner");
    expect((await PUT(request(), ctx)).status).toBe(409);
    expect(savePattern).toHaveBeenCalledTimes(1);
    expect(await (await PUT(request(1), ctx)).json()).toMatchObject({
      revision: 2,
    });
  });
  it("rejects an invalid drawing before locking", async () => {
    expect((await PUT(request(0, { ...doc, panels: [{}] }), ctx)).status).toBe(
      400,
    );
    expect(lockPattern).not.toHaveBeenCalled();
  });
  it("round-trips linked sewing lines, notch identities and planned sleeve ease", async () => {
    const state = seedPatternState(t);
    state.pattern.version = 1;
    vi.mocked(lockPattern).mockResolvedValue(state);
    vi.mocked(loadPattern).mockResolvedValue({ state, updatedAt: new Date() });
    const panel = (id: string) => ({
      ...rectanglePanel(id, 20, 10, { x: 0, y: 0 }),
      id,
      pointIds: ["start", "end", null, null],
      notches: [{ id: "notch", edge: 0, t: 0.5 }],
    });
    const ref = (panelId: string) => ({
      panelId,
      startId: "start",
      endId: "end",
      direction: 1,
      notchIds: ["notch"],
    });
    const linked = {
      ...doc,
      panels: [panel("armhole"), panel("sleeve")],
      seamLinks: [
        {
          id: "link",
          armhole: ref("armhole"),
          sleeve: ref("sleeve"),
          easeMm: [5, 8],
        },
      ],
    };
    expect((await PUT(request(0, linked), ctx)).status).toBe(200);
    expect(await (await GET(request(), ctx)).json()).toMatchObject({
      document: linked,
    });
  });
  it("protects private patterns", async () => {
    vi.mocked(lockPattern).mockResolvedValue(null);
    expect((await PUT(request(), ctx)).status).toBe(404);
    vi.mocked(requireUser).mockResolvedValue(
      NextResponse.json({}, { status: 401 }),
    );
    expect((await PUT(request(), ctx)).status).toBe(401);
    expect((await GET(request(), ctx)).status).toBe(401);
    expect(savePattern).not.toHaveBeenCalled();
    expect(loadPattern).not.toHaveBeenCalled();
  });
});
