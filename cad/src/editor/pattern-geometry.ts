// Plane geometry for pattern pieces. Every length is in centimetres; y grows downwards, as on screen.
// Plain functions with no Angular, so they can be tested on their own.
import { formatMeasure } from '../format-measure';

export interface Vec {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y;
export const length = (a: Vec): number => Math.hypot(a.x, a.y);
export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export function normalize(a: Vec): Vec {
  const len = length(a);
  return len === 0 ? { x: 0, y: 0 } : { x: a.x / len, y: a.y / len };
}

/** Point on a quadratic curve from `a` to `b` pulled towards `control`. */
export function quadraticPoint(a: Vec, control: Vec, b: Vec, t: number): Vec {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * control.x + t * t * b.x, y: u * u * a.y + 2 * u * t * control.y + t * t * b.y };
}

/** Splits a quadratic curve at `t` into two curves (de Casteljau); returns the two control points and the split point. */
export function splitQuadratic(a: Vec, control: Vec, b: Vec, t: number): { first: Vec; middle: Vec; second: Vec } {
  const first = lerp(a, control, t);
  const second = lerp(control, b, t);
  return { first, middle: lerp(first, second, t), second };
}

/** Samples an edge (straight when `control` is null) into `steps` + 1 points, ends included. */
export function sampleEdge(a: Vec, b: Vec, control: Vec | null, steps: number): Vec[] {
  if (!control) return [a, b];
  const points: Vec[] = [];
  for (let i = 0; i <= steps; i++) points.push(quadraticPoint(a, control, b, i / steps));
  return points;
}

export function polylineLength(points: readonly Vec[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

/** Shoelace area; positive when the points turn counter-clockwise in maths axes (y up). */
export function signedArea(points: readonly Vec[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return sum / 2;
}

export function bounds(points: readonly Vec[]): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

export function mergeBounds(all: readonly Bounds[]): Bounds | null {
  if (!all.length) return null;
  return {
    minX: Math.min(...all.map((b) => b.minX)),
    minY: Math.min(...all.map((b) => b.minY)),
    maxX: Math.max(...all.map((b) => b.maxX)),
    maxY: Math.max(...all.map((b) => b.maxY)),
  };
}

export function centroid(points: readonly Vec[]): Vec {
  const b = bounds(points);
  return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
}

export function pointInPolygon(p: Vec, polygon: readonly Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Closest point to `p` on segment a-b, with its position `t` (0..1) along the segment. */
export function closestOnSegment(p: Vec, a: Vec, b: Vec): { point: Vec; t: number; distance: number } {
  const ab = sub(b, a);
  const lengthSquared = dot(ab, ab);
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / lengthSquared));
  const point = lerp(a, b, t);
  return { point, t, distance: distance(p, point) };
}

/**
 * Grows a closed outline outwards by `amount` (the seam allowance). Corners are mitred, and very
 * sharp corners are clipped at three times the allowance so they don't shoot out.
 */
export function offsetOutline(points: readonly Vec[], amount: number): Vec[] {
  const n = points.length;
  if (n < 3 || amount === 0) return [...points];
  const outwardSign = signedArea(points) > 0 ? 1 : -1;
  const normals: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const edge = normalize(sub(points[(i + 1) % n], points[i]));
    normals.push({ x: edge.y * outwardSign, y: -edge.x * outwardSign });
  }
  const result: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const before = normals[(i - 1 + n) % n];
    const after = normals[i];
    const miter = normalize(add(before, after));
    const cosine = dot(miter, after);
    if (cosine < 1e-6 || (miter.x === 0 && miter.y === 0)) {
      result.push(add(points[i], scale(after, amount)));
      continue;
    }
    const miterLength = Math.min(amount / cosine, amount * 3);
    result.push(add(points[i], scale(miter, miterLength)));
  }
  return result;
}

/**
 * Like offsetOutline, but each segment moves by its own amount (segment i runs from point i to
 * point i + 1), so a hem can be deeper than the side seams. Corners meet where the moved lines cross.
 */
export function offsetOutlineVariable(points: readonly Vec[], amounts: readonly number[]): Vec[] {
  const n = points.length;
  if (n < 3) return [...points];
  const outwardSign = signedArea(points) > 0 ? 1 : -1;
  const directions: Vec[] = [];
  const normals: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const direction = normalize(sub(points[(i + 1) % n], points[i]));
    directions.push(direction);
    normals.push({ x: direction.y * outwardSign, y: -direction.x * outwardSign });
  }
  const largest = Math.max(...amounts, 0);
  const result: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const previous = (i - 1 + n) % n;
    const startBefore = add(points[i], scale(normals[previous], amounts[previous] ?? 0));
    const startAfter = add(points[i], scale(normals[i], amounts[i] ?? 0));
    const crossing = intersectLines(startBefore, directions[previous], startAfter, directions[i]);
    if (!crossing || distance(crossing, points[i]) > Math.max(largest * 3, 0.01)) {
      result.push(startAfter);
    } else {
      result.push(crossing);
    }
  }
  return result;
}

/** Where line (p + s·d) meets line (q + u·e); null when they are parallel. */
export function intersectLines(p: Vec, d: Vec, q: Vec, e: Vec): Vec | null {
  const denominator = d.x * e.y - d.y * e.x;
  if (Math.abs(denominator) < 1e-9) return null;
  const s = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / denominator;
  return add(p, scale(d, s));
}

/** Removes loops introduced by an offset at a concave corner, retaining the larger region by area. */
export function removeOffsetLoops(outline: Vec[]): Vec[] {
  const epsilon = 1e-9;
  const opposite = (first: number, second: number) =>
    (first < -epsilon && second > epsilon) || (first > epsilon && second < -epsilon);
  const cross = (a: Vec, b: Vec) => a.x * b.y - a.y * b.x;
  let points = outline;
  for (let pass = 0; pass < outline.length; pass++) {
    const count = points.length;
    let trimmed = false;
    for (let i = 0; i < count - 2 && !trimmed; i++) {
      const a = points[i];
      const ab = sub(points[i + 1], a);
      for (let j = i + 2; j < count; j++) {
        if (i === 0 && j === count - 1) continue;
        const c = points[j], d = points[(j + 1) % count];
        if (!opposite(cross(ab, sub(c, a)), cross(ab, sub(d, a)))) continue;
        const cd = sub(d, c);
        if (!opposite(cross(cd, sub(a, c)), cross(cd, sub(points[i + 1], c)))) continue;
        const intersection = intersectLines(a, ab, c, cd);
        if (!intersection) continue;
        const inside = [intersection, ...points.slice(i + 1, j + 1)];
        const outside = [...points.slice(0, i + 1), intersection, ...points.slice(j + 1)];
        points = Math.abs(signedArea(inside)) > Math.abs(signedArea(outside)) ? inside : outside;
        trimmed = true;
        break;
      }
    }
    if (!trimmed) break;
  }
  return points;
}

/** Mirror image of `p` across the line through `a` and `b`. */
export function reflectAcross(p: Vec, a: Vec, b: Vec): Vec {
  const direction = normalize(sub(b, a));
  const fromA = sub(p, a);
  const along = scale(direction, dot(fromA, direction));
  const across = sub(fromA, along);
  return sub(add(a, along), across);
}

/** Drops points that add almost nothing to a hand-drawn line (Ramer–Douglas–Peucker). */
export function simplifyPolyline(points: readonly Vec[], tolerance: number): Vec[] {
  if (points.length < 3) return [...points];
  let farthest = 0;
  let farthestIndex = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = closestOnSegment(points[i], first, last).distance;
    if (d > farthest) {
      farthest = d;
      farthestIndex = i;
    }
  }
  if (farthest <= tolerance) return [first, last];
  const left = simplifyPolyline(points.slice(0, farthestIndex + 1), tolerance);
  const right = simplifyPolyline(points.slice(farthestIndex), tolerance);
  return [...left.slice(0, -1), ...right];
}

export function rotateAround(p: Vec, center: Vec, degrees: number): Vec {
  const r = (degrees * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const d = sub(p, center);
  return { x: center.x + d.x * cos - d.y * sin, y: center.y + d.x * sin + d.y * cos };
}

/** Rounds to a tenth of a millimetre, so stored numbers stay short and stable. */
export function roundCm(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function roundVec(p: Vec): Vec {
  return { x: roundCm(p.x), y: roundCm(p.y) };
}

/** "12,50 cm" in Brazilian notation, with the decimals chosen in Configurações Pessoais. */
export function formatCm(value: number): string {
  return `${formatMeasure(value)} cm`;
}
