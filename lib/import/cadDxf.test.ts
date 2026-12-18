import { expect, it } from "vitest";
import {
  rectanglePanel,
  emptyPatternDocument,
} from "../../cad/src/editor/pattern-model";
import { patternToDxf } from "../../cad/src/editor/pattern-dxf";
import { parseDxf } from "./dxf";
import { analyzeDxf } from "./analyze";
import { toCad } from "./toCad";

it("reopens a CAD export at real scale with the sewing and cut layers", () => {
  const document = emptyPatternDocument();
  const panel = rectanglePanel("Bolso", 25, 18, { x: 5, y: 6 });
  panel.allowances = [1, 1, 1, 1];
  document.panels.push(panel);
  const encoded = patternToDxf(document);
  const source = parseDxf(encoded);
  const analysis = analyzeDxf(source, "bolso.dxf", encoded.length);
  expect(analysis.unitScaleToCm).toBe(0.1);
  expect(analysis.suggestedRoles).toMatchObject({
    CONTORNO: "cut",
    COSTURA: "seam",
    GRAINLINE: "grain",
  });
  const reopened = toCad(
    source,
    analysis.suggestedRoles,
    {},
    analysis.unitScaleToCm!,
  );
  expect(reopened.panels).toHaveLength(1);
  const width = Math.max(...reopened.panels[0].points.map((point) => point.x));
  expect(width).toBeCloseTo(27);
  expect(reopened.lines).toHaveLength(1);
});
