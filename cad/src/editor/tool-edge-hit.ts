// Which edge of a panel a table point is on, and where along it. Plain functions, no Angular.
import { type Vec, closestOnSegment } from './pattern-geometry';
import { type PatternPanel, edgeSamples, toTable } from './pattern-model';

/** Index of the panel edge closest to `world` (table coordinates). */
export function nearestEdgeIndex(panel: PatternPanel, world: Vec): number {
  return nearestEdgeWithDistance(panel, world).edge;
}

function nearestEdgeWithDistance(panel: PatternPanel, world: Vec): { edge: number; distance: number } {
  let edge = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < panel.points.length; i++) {
    const samples = toTable(panel, edgeSamples(panel, i));
    for (let s = 1; s < samples.length; s++) {
      const d = closestOnSegment(world, samples[s - 1], samples[s]).distance;
      if (d < bestDistance) {
        bestDistance = d;
        edge = i;
      }
    }
  }
  return { edge, distance: bestDistance };
}

/**
 * The edge of any visible panel within `radiusCm` of `world`, for tools whose edges the canvas
 * does not make clickable (Fita Métrica).
 */
export function findEdgeNear(panels: readonly PatternPanel[], world: Vec, radiusCm: number): { panel: PatternPanel; edge: number } | null {
  let best: { panel: PatternPanel; edge: number } | null = null;
  let bestDistance = radiusCm;
  for (const panel of panels) {
    if (panel.hidden) continue;
    const near = nearestEdgeWithDistance(panel, world);
    if (near.distance <= bestDistance) {
      best = { panel, edge: near.edge };
      bestDistance = near.distance;
    }
  }
  return best;
}

/**
 * How far along an edge (0..1) the point nearest to `world` is, measured by sample count.
 * Tools that snap to corners themselves can pass zero for the inset.
 */
export function edgeParameterAt(panel: PatternPanel, edge: number, world: Vec, endInset = 0.02): number {
  const samples = toTable(panel, edgeSamples(panel, edge));
  const segments = samples.length - 1;
  let bestT = 0.5;
  let bestDistance = Infinity;
  for (let i = 1; i < samples.length; i++) {
    const closest = closestOnSegment(world, samples[i - 1], samples[i]);
    if (closest.distance < bestDistance) {
      bestDistance = closest.distance;
      bestT = (i - 1 + closest.t) / segments;
    }
  }
  return Math.min(1 - endInset, Math.max(endInset, bestT));
}

/** Both ends of an edge, in table coordinates. */
export function edgeTableEnds(panel: PatternPanel, edge: number): { from: Vec; to: Vec } {
  const n = panel.points.length;
  const [from, to] = toTable(panel, [panel.points[edge % n], panel.points[(edge + 1) % n]]);
  return { from, to };
}
