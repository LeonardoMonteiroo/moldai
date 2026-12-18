// Estender Linha: the end of a straight edge slides along that edge, so only its length changes.
import { type Vec, add, distance, dot, normalize, scale, sub } from './pattern-geometry';
import type { PatternPanel } from './pattern-model';

/** Shortest an edge may get, so it never collapses onto its other end. */
const minimumEdgeCm = 0.1;

/**
 * Where point `index` goes when dragged towards `target` (both relative to the panel), kept on the
 * line of one of the two straight edges that meet at it: the one whose line passes closest to the
 * pointer. null when both edges are curved (there is no direction to keep).
 */
export function extendPointAlongStraightEdge(panel: PatternPanel, index: number, target: Vec): Vec | null {
  const n = panel.points.length;
  const point = panel.points[index];
  const before = (index - 1 + n) % n;
  const anchors: Vec[] = [];
  if (!panel.curves[before]) anchors.push(panel.points[before]);
  if (!panel.curves[index]) anchors.push(panel.points[(index + 1) % n]);
  let best: Vec | null = null;
  let bestDistance = Infinity;
  for (const anchor of anchors) {
    const direction = normalize(sub(point, anchor));
    if (direction.x === 0 && direction.y === 0) continue;
    const along = Math.max(dot(sub(target, anchor), direction), minimumEdgeCm);
    const candidate = add(anchor, scale(direction, along));
    const d = distance(candidate, target);
    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}
