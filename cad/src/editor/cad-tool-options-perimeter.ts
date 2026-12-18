// Redefinir Perímetro: gives one edge of a panel a new length. Three ways, as the options panel offers:
// - Manter extremos: both ends stay where they are and the edge bends (a curve) until it is that long;
// - Unidirecional: the panel stretches along the edge, away from its first point;
// - Bidirecional: the panel stretches along the edge to both sides of its middle.
// Lengths are the real edge length (along the curve), the number the tape measure shows.
import { type Vec, add, distance, dot, normalize, roundVec, scale, sub } from './pattern-geometry';
import { type PatternPanel, edgeEnds, edgeLength, outwardNormal } from './pattern-model';
import type { PerimeterMode } from './cad-tool-settings';
import { formatMeasure } from '../format-measure';

export type PerimeterResult = { ok: true; panel: PatternPanel } | { ok: false; reason: string };

const searchSteps = 60;

/** Smallest value in [low, high] whose `length` reaches `target` (length must grow with the value). */
function solveIncreasing(length: (value: number) => number, target: number, low: number, high: number): number {
  for (let i = 0; i < searchSteps; i++) {
    const middle = (low + high) / 2;
    if (length(middle) < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function withCurve(panel: PatternPanel, edge: number, control: Vec | null): PatternPanel {
  return { ...panel, curves: panel.curves.map((c, i) => (i === edge ? (control ? roundVec(control) : null) : c)) };
}

/** Keeps both ends and bends the edge: the control point moves away from the straight line until the length fits. */
function bendEdge(panel: PatternPanel, edge: number, target: number): PerimeterResult {
  const { a, b, control } = edgeEnds(panel, edge);
  const chord = distance(a, b);
  if (target < chord - 0.005) {
    return { ok: false, reason: `Com os extremos fixos a linha não fica menor que ${formatMeasure(chord)} cm.` };
  }
  const middle = scale(add(a, b), 0.5);
  // Bend the way it already bends; a straight edge bulges outwards.
  const away = control && distance(control, middle) > 1e-6 ? sub(control, middle) : outwardNormal(panel, edge, 0.5);
  const direction = normalize(away);
  const curveAt = (h: number) => withCurve(panel, edge, h < 1e-6 ? null : add(middle, scale(direction, h)));
  const h = solveIncreasing((value) => edgeLength(curveAt(value), edge), target, 0, Math.max(target, 1) * 4);
  return { ok: true, panel: curveAt(h) };
}

/**
 * Stretches the outline along the edge's direction by `factor`. Each point moves by how far along the
 * edge it lies, clamped to the stretched stretch [from, to]: points behind `from` stay, points beyond
 * `to` move as much as the edge's far end.
 */
function stretchAlong(panel: PatternPanel, edge: number, factor: number, anchor: 'start' | 'middle'): PatternPanel {
  const { a, b } = edgeEnds(panel, edge);
  const along = normalize(sub(b, a));
  const span = distance(a, b);
  const [from, to] = anchor === 'start' ? [0, span] : [-span / 2, span / 2];
  const origin = anchor === 'start' ? a : scale(add(a, b), 0.5);
  const move = (p: Vec): Vec => {
    const position = Math.min(Math.max(dot(sub(p, origin), along), from), to);
    return roundVec(add(p, scale(along, position * (factor - 1))));
  };
  return { ...panel, points: panel.points.map(move), curves: panel.curves.map((c) => (c ? move(c) : null)) };
}

function stretchEdge(panel: PatternPanel, edge: number, target: number, anchor: 'start' | 'middle'): PerimeterResult {
  const current = edgeLength(panel, edge);
  if (current < 1e-6) return { ok: false, reason: 'A linha escolhida não tem comprimento.' };
  // A straight edge grows exactly by the factor; a curved one is searched for.
  const guess = target / current;
  if (!panel.curves[edge]) return { ok: true, panel: stretchAlong(panel, edge, guess, anchor) };
  const factor = solveIncreasing((k) => edgeLength(stretchAlong(panel, edge, k, anchor), edge), target, 0.01, Math.max(guess * 4, 4));
  return { ok: true, panel: stretchAlong(panel, edge, factor, anchor) };
}

export function redefineEdgeLength(panel: PatternPanel, edge: number, target: number, mode: PerimeterMode): PerimeterResult {
  if (!(target > 0)) return { ok: false, reason: 'Informe um comprimento maior que zero.' };
  if (edge < 0 || edge >= panel.points.length) return { ok: false, reason: 'Selecione uma linha do painel.' };
  if (mode === 'keepEnds') return bendEdge(panel, edge, target);
  return stretchEdge(panel, edge, target, mode === 'oneWay' ? 'start' : 'middle');
}
