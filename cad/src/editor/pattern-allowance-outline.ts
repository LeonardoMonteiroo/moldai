// The cutting line of a panel: the sewing line grown by a seam allowance that can taper along an
// edge and can be finished in four ways at the corners. Plain functions, lengths in centimetres.
import { type Vec, add, distance, dot, intersectLines, normalize, removeOffsetLoops, scale, signedArea, sub } from './pattern-geometry';

/** "Acabamento" at a corner: Reto (mitre), Chanfrado (cut across), Sem acabamento, Redondo. */
export type AllowanceFinish = 'straight' | 'chamfer' | 'none' | 'round';

/**
 * The allowance of one edge. `start` is the amount at the edge's first point and `end` at its last
 * point, following the order of the points. Panels are drawn clockwise on screen (like a
 * rectangle: left to right along the top), so that order is the clockwise direction of the original.
 */
export interface EdgeAllowance {
  start: number;
  end: number;
  finish: AllowanceFinish;
}

/** A corner rounded with this many degrees per segment. */
const roundCornerStepDegrees = 22.5;
const sameSpot = 1e-9;

/**
 * Grows a closed outline outwards. Segment i runs from point i to point i + 1 and belongs to the
 * edge `segmentEdges[i]`, whose allowance tapers linearly (by length) from `start` to `end`.
 * Corners between two edges follow the finish of the edge with the larger allowance there
 * (the edge arriving at the corner when both are equal):
 * - straight: the offset lines meet in a point (mitre);
 * - chamfer: the two offset ends are joined by a straight cut;
 * - none: each edge's allowance ends square at the sewing corner (edges just end, nothing closes them);
 * - round: an arc around the sewing corner joins the two offset ends.
 * Corners that turn inwards always take the point where the offset lines cross.
 */
export function offsetOutlineWithFinish(points: readonly Vec[], segmentEdges: readonly number[], edges: readonly EdgeAllowance[]): Vec[] {
  const n = points.length;
  if (n < 3) return [...points];
  const outwardSign = signedArea(points) > 0 ? 1 : -1;
  const directions = points.map((p, i) => normalize(sub(points[(i + 1) % n], p)));
  const normals = directions.map((d) => ({ x: d.y * outwardSign, y: -d.x * outwardSign }));
  const { starts, ends } = segmentAmounts(points, segmentEdges, edges);
  const largest = Math.max(...edges.flatMap((edge) => [edge.start, edge.end]), 0);
  const result: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const previous = (i - 1 + n) % n;
    if (segmentEdges[previous] === segmentEdges[i]) {
      result.push(mitrePoint(points[i], normals[previous], normals[i], ends[previous]));
      continue;
    }
    const corner = {
      point: points[i],
      before: { direction: directions[previous], normal: normals[previous], amount: ends[previous], edge: edges[segmentEdges[previous]] },
      after: { direction: directions[i], normal: normals[i], amount: starts[i], edge: edges[segmentEdges[i]] },
      largest,
    };
    result.push(...cornerPoints(corner));
  }
  return removeOffsetLoops(dropRepeats(result));
}

interface CornerSide {
  direction: Vec;
  normal: Vec;
  amount: number;
  edge: EdgeAllowance;
}

interface Corner {
  point: Vec;
  before: CornerSide;
  after: CornerSide;
  largest: number;
}

/** Allowance at the start and at the end of every segment, by how far along its edge it lies. */
function segmentAmounts(points: readonly Vec[], segmentEdges: readonly number[], edges: readonly EdgeAllowance[]) {
  const n = points.length;
  const lengths = points.map((p, i) => distance(p, points[(i + 1) % n]));
  const edgeTotals = new Map<number, number>();
  lengths.forEach((length, i) => edgeTotals.set(segmentEdges[i], (edgeTotals.get(segmentEdges[i]) ?? 0) + length));
  const walked = new Map<number, number>();
  const starts: number[] = [];
  const ends: number[] = [];
  lengths.forEach((length, i) => {
    const edge = segmentEdges[i];
    const total = edgeTotals.get(edge) || 1;
    const from = (walked.get(edge) ?? 0) / total;
    const to = from + length / total;
    walked.set(edge, (walked.get(edge) ?? 0) + length);
    const { start, end } = edges[edge];
    starts.push(start + (end - start) * from);
    ends.push(start + (end - start) * to);
  });
  return { starts, ends };
}

/** Where the offset of two joined segments of one edge meets; mitre length clipped at three times the amount. */
function mitrePoint(point: Vec, before: Vec, after: Vec, amount: number): Vec {
  const mitre = normalize(add(before, after));
  const cosine = dot(mitre, after);
  if (amount === 0) return point;
  if (cosine < 1e-6 || (mitre.x === 0 && mitre.y === 0)) return add(point, scale(after, amount));
  return add(point, scale(mitre, Math.min(amount / cosine, amount * 3)));
}

function cornerPoints(corner: Corner): Vec[] {
  const { point, before, after, largest } = corner;
  if (before.amount === 0 && after.amount === 0) return [point];
  const arrival = add(point, scale(before.normal, before.amount));
  const departure = add(point, scale(after.normal, after.amount));
  const crossing = intersectLines(arrival, before.direction, departure, after.direction);
  if (!crossing) return [arrival, departure];
  if (dot(sub(crossing, arrival), before.direction) < -sameSpot) return [crossing];
  const finish = (after.amount > before.amount ? after.edge : before.edge).finish;
  if (finish === 'straight') {
    return distance(crossing, point) <= Math.max(largest * 3, 0.01) ? [crossing] : [arrival, departure];
  }
  if (finish === 'chamfer') return [arrival, departure];
  if (finish === 'none') return [arrival, point, departure];
  return roundedCorner(corner, arrival, departure);
}

/** An arc around the sewing corner from the end of one offset line to the start of the next. */
function roundedCorner(corner: Corner, arrival: Vec, departure: Vec): Vec[] {
  const { point, before, after } = corner;
  const sweep = Math.atan2(before.normal.x * after.normal.y - before.normal.y * after.normal.x, dot(before.normal, after.normal));
  const steps = Math.max(2, Math.ceil(Math.abs(sweep) / ((roundCornerStepDegrees * Math.PI) / 180)));
  const arc: Vec[] = [arrival];
  for (let k = 1; k < steps; k++) {
    const share = k / steps;
    const angle = sweep * share;
    const radius = before.amount + (after.amount - before.amount) * share;
    const turned = {
      x: before.normal.x * Math.cos(angle) - before.normal.y * Math.sin(angle),
      y: before.normal.x * Math.sin(angle) + before.normal.y * Math.cos(angle),
    };
    arc.push(add(point, scale(turned, radius)));
  }
  arc.push(departure);
  return arc;
}

function dropRepeats(points: Vec[]): Vec[] {
  const kept = points.filter((p, i) => distance(p, points[(i - 1 + points.length) % points.length]) > sameSpot);
  return kept.length >= 3 ? kept : points;
}
