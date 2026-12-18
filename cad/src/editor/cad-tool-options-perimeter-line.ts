// Redefinir Perímetro on a loose straight line (the panel edges are in cad-tool-options-perimeter.ts).
// Same three ways: Bidirecional stretches both ends equally, Unidirecional moves only the end after the
// first point, Manter extremos keeps both ends and bends the line into a curve of that arc length.
// A "straight line" is a line of two points; the curve Manter extremos makes (three points, smooth)
// can be redefined again. Lengths are what the drawing measures along the line, in cm.
import { type Vec, add, distance, normalize, polylineLength, roundVec, scale, sub } from './pattern-geometry';
import type { ConstructionLine } from './pattern-model';
import { sampleLine } from './pattern-line-path';
import type { PerimeterMode } from './cad-tool-settings';
import { formatMeasure } from '../format-measure';

export type LinePerimeterResult = { ok: true; line: ConstructionLine } | { ok: false; reason: string };

const bendSearchSteps = 60;
/** Chord and target this close (cm) are the same length: the line stays straight. */
const sameLengthCm = 0.005;

/** An open line of two points, or the three-point smooth curve Manter extremos makes. */
export function isRedefinableLine(line: ConstructionLine): boolean {
  return !line.closed && (line.points.length === 2 || (line.smooth && line.points.length === 3));
}

/** The length of the line as drawn: straight pieces, or the curve through its points when it is smooth. */
export function drawnLineLength(line: ConstructionLine): number {
  return polylineLength(sampleLine(line));
}

const scaleAbout = (line: ConstructionLine, anchor: Vec, factor: number): ConstructionLine => ({
  ...line,
  points: line.points.map((p) => roundVec(add(anchor, scale(sub(p, anchor), factor)))),
});

/** Keeps both ends; the middle point moves away from the chord until the curve is `target` long. */
function bendLine(line: ConstructionLine, target: number): LinePerimeterResult {
  const first = line.points[0];
  const last = line.points[line.points.length - 1];
  const chord = distance(first, last);
  if (target < chord - sameLengthCm) {
    return { ok: false, reason: `Com os extremos fixos a linha não fica menor que ${formatMeasure(chord)} cm.` };
  }
  if (target - chord <= sameLengthCm) return { ok: true, line: { ...line, kind: 'line', smooth: false, points: [first, last] } };
  const middle = scale(add(first, last), 0.5);
  const along = normalize(sub(last, first));
  // Bend the way a three-point curve already bends; a straight line bulges to its left on screen.
  const bent = line.points.length === 3 ? sub(line.points[1], middle) : { x: 0, y: 0 };
  const side = normalize(Math.abs(bent.x) + Math.abs(bent.y) > 1e-6 ? bent : { x: along.y, y: -along.x });
  const curveAt = (h: number): ConstructionLine => ({ ...line, kind: 'curve', smooth: true, points: [first, roundVec(add(middle, scale(side, h))), last] });
  let [low, high] = [0, Math.max(target, 1) * 2];
  for (let i = 0; i < bendSearchSteps; i++) {
    const h = (low + high) / 2;
    if (drawnLineLength(curveAt(h)) < target) low = h;
    else high = h;
  }
  return { ok: true, line: curveAt((low + high) / 2) };
}

export function redefineLineLength(line: ConstructionLine, target: number, mode: PerimeterMode): LinePerimeterResult {
  if (!(target > 0)) return { ok: false, reason: 'Informe um comprimento maior que zero.' };
  if (!isRedefinableLine(line)) return { ok: false, reason: 'Selecione uma linha reta.' };
  if (mode === 'keepEnds') return bendLine(line, target);
  const current = drawnLineLength(line);
  if (current < 1e-6) return { ok: false, reason: 'A linha escolhida não tem comprimento.' };
  const first = line.points[0];
  const last = line.points[line.points.length - 1];
  const anchor = mode === 'oneWay' ? first : scale(add(first, last), 0.5);
  return { ok: true, line: scaleAbout(line, anchor, target / current) };
}
