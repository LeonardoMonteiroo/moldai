import { describe, it, expect } from "vitest";
import { applyOperations } from "./assistant";
import { documentSchema, projectCad } from "./document";
import {
  createPanel,
  emptyPatternDocument,
} from "../../cad/src/editor/pattern-model";

function makeDoc() {
  const drawing = emptyPatternDocument();
  const a = createPanel(
    "Bolso",
    [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 15 },
      { x: 0, y: 15 },
    ],
    { x: -4, y: 2 },
  );
  a.curves[2] = { x: 5, y: 17 };
  a.notches = [{ edge: 2, t: 0.4 }];
  a.id = "manual";
  a.grades[1] = { dx: 1, dy: 0 };
  drawing.panels = [a, { ...a, id: "other", name: "Outro" }];
  return documentSchema.parse(drawing);
}
describe("CAD tool operations", () => {
  it("resizes a hand-made panel with its handles, notches, and grading as one change", () => {
    const doc = makeDoc();
    const result = applyOperations(
      doc,
      {
        message: "Pronto",
        operations: [
          { action: "resize", id: "manual", x: 20 },
          { action: "move", id: "manual", x: -7 },
          { action: "allowance", id: "manual", value: 1.5 },
        ],
      },
      "manual",
    ).document!;
    const p = result.panels[0];
    expect(p.position.x).toBe(-11);
    expect(p.curves[2]).toEqual({ x: 10, y: 17 });
    expect(p.grades?.[1]?.dx).toBe(2);
    expect(p.notches).toEqual(doc.panels[0].notches);
    expect(p.allowances).toEqual([1.5, 1.5, 1.5, 1.5]);
    expect(result.panels[1]).toEqual(doc.panels[1]);
    expect(doc.panels[0].points[1].x).toBe(10);
    expect(projectCad(result).pieces[0].outline).toMatchObject({
      kind: "path",
      d: expect.stringContaining(" C "),
    });
  });
  it("rejects an entire batch on a different target, invalid index, lock or invalid dimensions", () => {
    const doc = makeDoc();
    for (const operation of [
      { action: "move", id: "other", x: 4 },
      { action: "vertex", id: "manual", index: 10, x: 1 },
      { action: "resize", id: "manual", y: -2 },
    ]) {
      expect(() =>
        applyOperations(
          doc,
          {
            message: "Teste",
            operations: [
              { action: "rename", id: "manual", name: "X" },
              operation,
            ],
          },
          "manual",
        ),
      ).toThrow();
      expect(doc.panels[0].name).toBe("Bolso");
    }
    doc.panels[0].locked = true;
    expect(() =>
      applyOperations(
        doc,
        {
          message: "Teste",
          operations: [{ action: "move", id: "manual", x: 1 }],
        },
        "manual",
      ),
    ).toThrow();
  });
});
