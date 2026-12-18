// Estender Linha: "prolonga uma reta até o primeiro elemento na direção dela". The end of a straight
// line (a loose line or a straight panel edge) slides along its own direction until it meets the first
// other element: an edge of any panel or a segment of any loose line. Nothing in the way = no change.
import { type Vec, add, distance, normalize, roundVec, scale, sub } from './pattern-geometry';
import { type PatternDocument, edgeSamples, toTable } from './pattern-model';
import type { ControlPointRef } from './tool-align-pick';

export interface TargetSegment {
  from: Vec;
  to: Vec;
}

/** A hit closer than this to the end counts as "already touching" and is skipped (cm). */
const touchingCm = 1e-4;

/**
 * Where the ray from `origin` towards `direction` first meets one of `segments`; null when it
 * meets none. Segments parallel to the ray are ignored (they never cross it at one point).
 */
export function firstHitAlongRay(origin: Vec, direction: Vec, segments: readonly TargetSegment[]): { point: Vec; distance: number } | null {
  const unit = normalize(direction);
  if (unit.x === 0 && unit.y === 0) return null;
  let best: { point: Vec; distance: number } | null = null;
  for (const segment of segments) {
    const edge = sub(segment.to, segment.from);
    const denominator = unit.x * edge.y - unit.y * edge.x;
    if (Math.abs(denominator) < 1e-9) continue;
    const toStart = sub(segment.from, origin);
    const along = (toStart.x * edge.y - toStart.y * edge.x) / denominator;
    const across = (toStart.x * unit.y - toStart.y * unit.x) / denominator;
    if (along <= touchingCm || across < -1e-9 || across > 1 + 1e-9) continue;
    if (!best || along < best.distance) best = { point: add(origin, scale(unit, along)), distance: along };
  }
  return best;
}

/**
 * The new place of the end `end` of a line that runs `from` -> `end`: on the same line, at the first
 * hit beyond `end`. null when nothing is in the way.
 */
export function extendEndToFirstHit(from: Vec, end: Vec, segments: readonly TargetSegment[]): Vec | null {
  const hit = firstHitAlongRay(end, sub(end, from), segments);
  return hit ? roundVec(hit.point) : null;
}

/** Every straight piece of every visible panel edge and every loose line, in table coordinates. */
export function collectTargetSegments(doc: PatternDocument): TargetSegment[] {
  const segments: TargetSegment[] = [];
  for (const panel of doc.panels) {
    if (panel.hidden) continue;
    panel.points.forEach((_, edge) => {
      const samples = toTable(panel, edgeSamples(panel, edge));
      for (let i = 1; i < samples.length; i++) segments.push({ from: samples[i - 1], to: samples[i] });
    });
  }
  for (const line of doc.lines) {
    const last = line.closed ? line.points.length : line.points.length - 1;
    for (let i = 0; i < last; i++) segments.push({ from: line.points[i], to: line.points[(i + 1) % line.points.length] });
  }
  return segments;
}

/** True when two segments are the same piece (either way round), within rounding. */
const sameSegment = (a: TargetSegment, b: TargetSegment): boolean =>
  (distance(a.from, b.from) < touchingCm && distance(a.to, b.to) < touchingCm) ||
  (distance(a.from, b.to) < touchingCm && distance(a.to, b.from) < touchingCm);

/**
 * Where the end of the line `from` -> `end` goes when extended, among the document's elements
 * (the line itself is left out, so it never "hits" itself).
 */
export function extendInDocument(doc: PatternDocument, from: Vec, end: Vec): Vec | null {
  const own: TargetSegment = { from, to: end };
  return extendEndToFirstHit(from, end, collectTargetSegments(doc).filter((s) => !sameSegment(s, own)));
}

/** A line end that can be extended: the point, the point it came from, and what it is. */
export interface ExtendableEnd {
  ref: ControlPointRef;
  from: Vec;
  end: Vec;
}

/** Ends of a loose line: a straight line (kind not smooth, not closed) extends from its first or last point. */
export function looseLineEnds(doc: PatternDocument): ExtendableEnd[] {
  const ends: ExtendableEnd[] = [];
  for (const line of doc.lines) {
    if (line.closed || line.smooth || line.points.length < 2) continue;
    const last = line.points.length - 1;
    ends.push({ ref: { kind: 'line', lineId: line.id, index: 0 }, from: line.points[1], end: line.points[0] });
    ends.push({ ref: { kind: 'line', lineId: line.id, index: last }, from: line.points[last - 1], end: line.points[last] });
  }
  return ends;
}

/** Ends of the straight edges of a panel: each point can slide along either straight edge that meets there. */
export function panelEdgeEnds(doc: PatternDocument): ExtendableEnd[] {
  const ends: ExtendableEnd[] = [];
  for (const panel of doc.panels) {
    if (panel.hidden || panel.locked) continue;
    const n = panel.points.length;
    const points = toTable(panel, panel.points);
    for (let edge = 0; edge < n; edge++) {
      if (panel.curves[edge]) continue;
      const next = (edge + 1) % n;
      // Edge `edge` runs point `edge` -> point `next`: its end is `next`, and `edge` is the end seen backwards.
      ends.push({ ref: { kind: 'panel', panelId: panel.id, index: next }, from: points[edge], end: points[next] });
      ends.push({ ref: { kind: 'panel', panelId: panel.id, index: edge }, from: points[next], end: points[edge] });
    }
  }
  return ends;
}

/**
 * The end the click at `world` is asking to extend: the closest end within `radiusCm`; among ends on the
 * same point (a corner has two edges) the one whose line passes closest to the click.
 */
export function pickExtendableEnd(doc: PatternDocument, world: Vec, radiusCm: number): ExtendableEnd | null {
  let best: ExtendableEnd | null = null;
  let bestGap = Infinity;
  let bestOffAxis = Infinity;
  for (const candidate of [...looseLineEnds(doc), ...panelEdgeEnds(doc)]) {
    const gap = Math.round(distance(candidate.end, world) * 1000) / 1000;
    if (gap > radiusCm) continue;
    const direction = normalize(sub(candidate.end, candidate.from));
    const offAxis = Math.abs((world.x - candidate.end.x) * direction.y - (world.y - candidate.end.y) * direction.x);
    if (gap < bestGap || (gap === bestGap && offAxis < bestOffAxis)) {
      best = candidate;
      bestGap = gap;
      bestOffAxis = offAxis;
    }
  }
  return best;
}
