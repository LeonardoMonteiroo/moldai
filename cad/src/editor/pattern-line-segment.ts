// The segment being drawn by Linha and Marcar Pontos: its measures (L, A, C, P) and where its far
// end lands when some of them are locked. Plain functions with no Angular.
import { type Vec, roundCm } from './pattern-geometry';

/** A locked measure fixes it; null leaves it to the mouse. */
export interface SegmentLocks {
  /** L: horizontal extent. */
  width: number | null;
  /** A: vertical extent. */
  height: number | null;
  /** C: distance from the reference point. */
  length: number | null;
  /** P: angle in degrees, 0 to the right and growing counter-clockwise on screen. */
  angle: number | null;
}

export const noSegmentLocks: SegmentLocks = { width: null, height: null, length: null, angle: null };

export interface SegmentMeasures {
  width: number;
  height: number;
  length: number;
  angle: number;
}

export function segmentMeasures(from: Vec, to: Vec): SegmentMeasures {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const degrees = (Math.atan2(-dy, dx) * 180) / Math.PI;
  return { width: Math.abs(dx), height: Math.abs(dy), length: Math.hypot(dx, dy), angle: (degrees + 360) % 360 };
}

export const hasSegmentLock = (locks: SegmentLocks): boolean => Object.values(locks).some((value) => value !== null);

/**
 * Where the new point lands: from `reference`, in the direction of `mouse`, with every locked
 * measure forced. With L = 10 and the mouse to the right, the point is exactly 10 cm to the right
 * of the reference: the lock decides the distance, the mouse only gives the direction.
 */
export function markPoint(reference: Vec, mouse: Vec, locks: SegmentLocks): Vec {
  const dx = mouse.x - reference.x;
  const dy = mouse.y - reference.y;
  const signX = dx < 0 ? -1 : 1;
  const signY = dy < 0 ? -1 : 1;
  const width = locks.width === null ? null : Math.abs(locks.width);
  const height = locks.height === null ? null : Math.abs(locks.height);
  const length = locks.length === null ? null : Math.abs(locks.length);
  const at = (x: number, y: number): Vec => ({ x: roundCm(reference.x + x), y: roundCm(reference.y + y) });

  if (locks.angle !== null) {
    const radians = (locks.angle * Math.PI) / 180;
    const ux = Math.cos(radians);
    const uy = -Math.sin(radians);
    let along = Math.max(0, dx * ux + dy * uy);
    if (length !== null) along = length;
    else if (width !== null && Math.abs(ux) > 1e-9) along = width / Math.abs(ux);
    else if (height !== null && Math.abs(uy) > 1e-9) along = height / Math.abs(uy);
    return at(ux * along, uy * along);
  }
  if (width !== null && height !== null) return at(signX * width, signY * height);
  if (length !== null && width !== null) return at(signX * width, signY * Math.sqrt(Math.max(length * length - width * width, 0)));
  if (length !== null && height !== null) return at(signX * Math.sqrt(Math.max(length * length - height * height, 0)), signY * height);
  if (length !== null) {
    const distance = Math.hypot(dx, dy);
    return distance === 0 ? at(length, 0) : at((dx / distance) * length, (dy / distance) * length);
  }
  return at(width !== null ? signX * width : dx, height !== null ? signY * height : dy);
}
