// Drawing and picking loose lines: the SVG path of a line and which line or point is under a position.
import { type Vec, closestOnSegment, distance } from './pattern-geometry';
import type { ConstructionLine } from './pattern-model';

/** "M x y L x y ..." for straight lines; smooth lines pass through every point (Catmull-Rom as Béziers). */
export function linePath(line: Pick<ConstructionLine, 'points' | 'closed' | 'smooth'>): string {
  const { points, closed, smooth } = line;
  if (!points.length) return '';
  const start = `M${points[0].x} ${points[0].y}`;
  if (!smooth || points.length < 3) return `${start}${points.slice(1).map((p) => `L${p.x} ${p.y}`).join('')}${closed ? 'Z' : ''}`;
  let path = start;
  for (const { c1, c2, to } of curveSegments(points, closed)) {
    path += `C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${to.x} ${to.y}`;
  }
  return closed ? `${path}Z` : path;
}

function* curveSegments(points: readonly Vec[], closed: boolean) {
  const count = points.length;
  const at = (i: number): Vec => (closed ? points[(i + count) % count] : points[Math.min(Math.max(i, 0), count - 1)]);
  const segments = closed ? count : count - 1;
  for (let i = 0; i < segments; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    yield { from: p1, c1, c2, to: p2 };
  }
}

/** Approximate the drawn path for distance and length calculations. */
export function sampleLine({ points, closed, smooth }: ConstructionLine): readonly Vec[] {
  if (!points.length) return points;
  if (!smooth || points.length < 3) return closed ? [...points, points[0]] : points;
  const samples = [points[0]];
  const steps = 24;
  for (const { from, c1, c2, to } of curveSegments(points, closed)) {
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const u = 1 - t;
      samples.push({
        x: u ** 3 * from.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * to.x,
        y: u ** 3 * from.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * to.y,
      });
    }
  }
  return samples;
}

export interface LineHit {
  lineId: string;
  /** Index of the point under the position, or null when only the line body is. */
  pointIndex: number | null;
}

/** Distance from `world` to the nearest segment of a line, in cm. */
export function distanceToLine(line: ConstructionLine, world: Vec): number {
  const points = sampleLine(line);
  let best = Infinity;
  for (let i = 1; i < points.length; i++) best = Math.min(best, closestOnSegment(world, points[i - 1], points[i]).distance);
  return best;
}

/**
 * The loose line (or one of its points) within `toleranceCm` of `world`. Points win over the body;
 * the line drawn last (on top) wins among lines.
 */
export function hitLines(lines: readonly ConstructionLine[], world: Vec, toleranceCm: number): LineHit | null {
  for (let l = lines.length - 1; l >= 0; l--) {
    const index = lines[l].points.findIndex((p) => distance(p, world) <= toleranceCm);
    if (index >= 0) return { lineId: lines[l].id, pointIndex: index };
  }
  for (let l = lines.length - 1; l >= 0; l--) {
    if (distanceToLine(lines[l], world) <= toleranceCm) return { lineId: lines[l].id, pointIndex: null };
  }
  return null;
}
