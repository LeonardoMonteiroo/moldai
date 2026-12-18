// Pence: click a reference control point, slide the pointer along one of the two edges that meet there
// and the dart follows it; a click confirms. These are the maths of that gesture, with no Angular:
// where on the edge the pointer is, and the dart's wedge (two legs and the apex) at that place.
import { type Vec, add, closestOnSegment, distance, roundVec } from './pattern-geometry';
import { type PatternDocument, type PatternPanel, edgeEnds, edgeLength, edgeSamples, outwardNormal, pointOnEdge } from './pattern-model';
import { addLine, createLine } from './pattern-lines';
import { addNotch, updatePanel } from './pattern-operations';

/** insertDart never lets a leg go further than this share of the way from the centre to a corner. */
const legReach = 0.9;

/** Where a dart sits on an edge, and the wedge it cuts, relative to the panel. */
export interface DartWedge {
  edge: number;
  /** Centre of the opening, 0..1 along the edge. */
  t: number;
  /** The two legs meet the edge at `left` and `right`; `apex` is the tip inside the panel. */
  left: Vec;
  apex: Vec;
  right: Vec;
  /** Edge parameter of each leg (what insertDart uses). */
  leftT: number;
  rightT: number;
}

/**
 * The wedge a dart `width` cm across at the edge and `depth` cm deep makes at `t` on `edge`. It is
 * exactly what insertDart (pattern-operations.ts) puts in the outline, so the preview matches the result.
 * null when the edge is too short to hold the opening.
 */
export function dartWedgeAt(panel: PatternPanel, edge: number, t: number, width: number, depth: number): DartWedge | null {
  const halfT = halfOpeningT(panel, edge, width);
  if (halfT === null) return null;
  const centre = clampDartCentre(t, halfT);
  const middle = pointOnEdge(panel, edge, centre);
  const normal = outwardNormal(panel, edge, centre);
  return {
    edge,
    t: centre,
    left: roundVec(pointOnEdge(panel, edge, centre - halfT)),
    apex: roundVec({ x: middle.x - normal.x * depth, y: middle.y - normal.y * depth }),
    right: roundVec(pointOnEdge(panel, edge, centre + halfT)),
    leftT: centre - halfT,
    rightT: centre + halfT,
  };
}

/** Half of the opening as a share of the edge (insertDart measures it against the chord). */
function halfOpeningT(panel: PatternPanel, edge: number, width: number): number | null {
  const { a, b } = edgeEnds(panel, edge);
  const chord = Math.max(distance(a, b), 0.1);
  const halfT = width / 2 / chord;
  // The centre needs halfT / legReach of room on each side, so the two margins must fit in the edge.
  return halfT / legReach >= 0.5 ? null : halfT;
}

/** The centre kept far enough from both corners that the whole opening stays on the edge. */
function clampDartCentre(t: number, halfT: number): number {
  const margin = halfT / legReach + 1e-6;
  return Math.min(Math.max(t, margin), 1 - margin);
}

/**
 * Where the pointer (relative to the panel) is on the two edges that meet at the reference point:
 * the edge it is closer to, and how far along it. null when both edges are too short for the dart.
 */
export function dartPlacementFromPointer(panel: PatternPanel, referenceIndex: number, pointer: Vec, width: number, depth: number): DartWedge | null {
  const n = panel.points.length;
  const candidates = [referenceIndex, (referenceIndex - 1 + n) % n];
  let best: { edge: number; t: number; gap: number } | null = null;
  for (const edge of candidates) {
    const near = nearestOnEdge(panel, edge, pointer);
    if (!best || near.gap < best.gap) best = { edge, t: near.t, gap: near.gap };
  }
  return best ? dartWedgeAt(panel, best.edge, best.t, width, depth) : null;
}

/** The closest place on an edge to `pointer`: its parameter (0..1) and how far away it is. */
function nearestOnEdge(panel: PatternPanel, edge: number, pointer: Vec): { t: number; gap: number } {
  const samples = edgeSamples(panel, edge);
  const segments = samples.length - 1;
  let result = { t: 0.5, gap: Infinity };
  for (let i = 1; i < samples.length; i++) {
    const closest = closestOnSegment(pointer, samples[i - 1], samples[i]);
    if (closest.distance < result.gap) result = { t: (i - 1 + closest.t) / segments, gap: closest.distance };
  }
  return result;
}

/** How far along the edge from the reference point the dart centre is, in cm (for the preview label). */
export function distanceFromReference(panel: PatternPanel, referenceIndex: number, wedge: DartWedge): number {
  const length = edgeLength(panel, wedge.edge);
  return wedge.edge === referenceIndex ? wedge.t * length : (1 - wedge.t) * length;
}

/**
 * "Abrir painel" off: the outline stays whole and only the dart is marked, as a notch on each leg's end
 * on the edge and a loose V line (left, apex, right) the person can keep tracing from.
 */
export function markDartLegs(doc: PatternDocument, panelId: string, wedge: DartWedge): PatternDocument {
  const panel = doc.panels.find((p) => p.id === panelId);
  if (!panel) return doc;
  const toTable = (p: Vec) => add(p, panel.position);
  const marked = updatePanel(doc, panelId, (p) => addNotch(addNotch(p, wedge.edge, wedge.leftT), wedge.edge, wedge.rightT));
  return addLine(marked, createLine([toTable(wedge.left), toTable(wedge.apex), toTable(wedge.right)]));
}
