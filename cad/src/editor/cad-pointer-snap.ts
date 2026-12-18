// Snapping (Imã): pointer positions jump to nearby corners and to the half-centimetre grid.
import { type Vec, distance, roundVec, sub } from './pattern-geometry';
import { type PatternDocument, toTable } from './pattern-model';
import type { CadLinePointRef, CadPointRef } from './cad-pointer-context';

/** How close (in screen pixels) the pointer must be to a corner to jump onto it. */
export const snapRadiusPx = 10;
const gridStepCm = 0.5;

/**
 * Snaps to nearby corners of visible panels and to the first point of the outline being drawn
 * and loose lines, and to the first point of the outline being drawn (always, when the Imã is on),
 * otherwise to the grid. `ignore` is the point being dragged.
 */
export function snapTablePoint(
  world: Vec,
  options: { snapOn: boolean; scale: number; doc: PatternDocument; draftStart: Vec | undefined; ignore?: CadPointRef | CadLinePointRef },
): Vec {
  if (!options.snapOn) return roundVec(world);
  let best: Vec | null = null;
  let bestDistance = snapRadiusPx / options.scale;
  for (const panel of options.doc.panels) {
    if (panel.hidden) continue;
    toTable(panel, panel.points).forEach((corner, index) => {
      if (options.ignore && 'panelId' in options.ignore && options.ignore.panelId === panel.id && options.ignore.index === index) return;
      const d = distance(corner, world);
      if (d < bestDistance) {
        best = corner;
        bestDistance = d;
      }
    });
  }
  for (const line of options.doc.lines) {
    line.points.forEach((point, index) => {
      if (options.ignore && 'lineId' in options.ignore && options.ignore.lineId === line.id && options.ignore.index === index) return;
      const d = distance(point, world);
      if (d < bestDistance) {
        best = point;
        bestDistance = d;
      }
    });
  }
  if (options.draftStart && distance(options.draftStart, world) < bestDistance) best = options.draftStart;
  if (best) return best;
  return { x: Math.round(world.x / gridStepCm) * gridStepCm, y: Math.round(world.y / gridStepCm) * gridStepCm };
}

/** A drag distance rounded to the grid when the Imã is on. */
export function snapTableDelta(world: Vec, start: Vec, snapOn: boolean): Vec {
  const delta = sub(world, start);
  if (!snapOn) return delta;
  return { x: Math.round(delta.x / gridStepCm) * gridStepCm, y: Math.round(delta.y / gridStepCm) * gridStepCm };
}

/** A point that already exists (of a panel or a loose line) within `radiusCm` of `world`, or null. */
export function findExistingPoint(doc: PatternDocument, world: Vec, radiusCm: number): Vec | null {
  let best: Vec | null = null;
  let bestDistance = radiusCm;
  const candidates = [
    ...doc.panels.filter((panel) => !panel.hidden).flatMap((panel) => toTable(panel, panel.points)),
    ...doc.lines.flatMap((line) => line.points),
  ];
  for (const point of candidates) {
    const d = distance(point, world);
    if (d <= bestDistance) {
      best = point;
      bestDistance = d;
    }
  }
  return best;
}
