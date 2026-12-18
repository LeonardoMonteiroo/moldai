// Alinhar Pontos: two or more picked points, the first is the reference; "Aplicar" puts every other
// point on the reference's horizontal line (same y) or vertical line (same x). The points keep the
// other coordinate. Plain functions with no Angular.
import { type Vec, roundVec } from './pattern-geometry';
import type { PatternDocument } from './pattern-model';
import { updateLine } from './pattern-lines';
import { movePoint, updatePanel } from './pattern-operations';
import type { AlignDirection } from './cad-tool-settings';
import { type ControlPointRef, controlPointPosition, sameControlPoint } from './tool-align-pick';

/** "Aplicar" needs the reference and at least one more point. */
export const minimumAlignPoints = 2;

export const canApplyAlign = (picks: readonly unknown[]): boolean => picks.length >= minimumAlignPoints;

/**
 * New positions for `points`: the one at `referenceIndex` stays, the others copy its y (horizontal)
 * or its x (vertical). An invalid reference index leaves everything as it is.
 */
export function alignPoints(points: readonly Vec[], referenceIndex: number, direction: AlignDirection): Vec[] {
  const reference = points[referenceIndex];
  if (!reference) return points.map((p) => ({ ...p }));
  return points.map((p, i) => {
    if (i === referenceIndex) return { ...p };
    return direction === 'horizontal' ? { x: p.x, y: reference.y } : { x: reference.x, y: p.y };
  });
}

/** Adds a pick, or removes it when it is already picked (a second click on a point un-picks it). */
export function togglePick(picks: readonly ControlPointRef[], ref: ControlPointRef): ControlPointRef[] {
  return picks.some((p) => sameControlPoint(p, ref)) ? picks.filter((p) => !sameControlPoint(p, ref)) : [...picks, ref];
}

/**
 * The document with the picked points aligned to the first pick. Points of locked panels do not
 * move. Returns the same document when fewer than two points are still there.
 */
export function alignPickedPoints(doc: PatternDocument, picks: readonly ControlPointRef[], direction: AlignDirection): PatternDocument {
  const positions = picks.map((ref) => controlPointPosition(doc, ref));
  if (positions.some((p) => p === null) || picks.length < minimumAlignPoints) return doc;
  const aligned = alignPoints(positions as Vec[], 0, direction);
  let next = doc;
  picks.forEach((ref, i) => {
    if (i === 0) return;
    const to = roundVec(aligned[i]);
    if (ref.kind === 'line') {
      next = updateLine(next, ref.lineId, (line) => ({ ...line, points: line.points.map((p, k) => (k === ref.index ? to : p)) }));
      return;
    }
    const panel = next.panels.find((p) => p.id === ref.panelId);
    if (!panel || panel.locked) return;
    next = updatePanel(next, panel.id, (p) => movePoint(p, ref.index, { x: to.x - p.position.x, y: to.y - p.position.y }));
  });
  return next;
}
