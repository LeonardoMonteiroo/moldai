// Linhas Paralelas: press a straight line (a panel edge or a loose line), drag to one side, and a new
// loose line appears Distância cm away on that side, with its own two points at the ends.
// Pure maths, table coordinates in cm.
import { type Vec, add, closestOnSegment, dot, normalize, scale, sub } from './pattern-geometry';
import type { PatternDocument } from './pattern-model';
import { edgeTableEnds } from './tool-edge-hit';

export interface StraightSegment {
  from: Vec;
  to: Vec;
}

/** The pointer must be this far (cm) off the line before a side is chosen. */
export const parallelSideThresholdCm = 0.05;

/**
 * The parallel of `source` at `distanceCm`, on the side of `towards`. Null when the source has no
 * length, the distance is not positive, or `towards` sits on the line (no side yet).
 */
export function parallelSegment(source: StraightSegment, distanceCm: number, towards: Vec): StraightSegment | null {
  const direction = normalize(sub(source.to, source.from));
  if (!(distanceCm > 0) || (direction.x === 0 && direction.y === 0)) return null;
  const normal = { x: -direction.y, y: direction.x };
  const side = dot(sub(towards, source.from), normal);
  if (Math.abs(side) < parallelSideThresholdCm) return null;
  const shift = scale(normal, side > 0 ? distanceCm : -distanceCm);
  return { from: add(source.from, shift), to: add(source.to, shift) };
}

/**
 * The straight line within `toleranceCm` of `world`: a straight edge of a visible panel or one
 * segment of a loose line (smooth curves are not straight, so they are skipped). Nearest wins.
 */
export function findStraightSegmentNear(doc: PatternDocument, world: Vec, toleranceCm: number): StraightSegment | null {
  let best: StraightSegment | null = null;
  let bestDistance = toleranceCm;
  const consider = (segment: StraightSegment) => {
    const d = closestOnSegment(world, segment.from, segment.to).distance;
    if (d <= bestDistance) {
      best = segment;
      bestDistance = d;
    }
  };
  for (const panel of doc.panels) {
    if (panel.hidden) continue;
    panel.points.forEach((_, edge) => {
      if (!panel.curves[edge]) consider(edgeTableEnds(panel, edge));
    });
  }
  for (const line of doc.lines) {
    if (line.smooth && line.points.length >= 3) continue;
    const count = line.closed ? line.points.length : line.points.length - 1;
    for (let i = 0; i < count; i++) consider({ from: line.points[i], to: line.points[(i + 1) % line.points.length] });
  }
  return best;
}
