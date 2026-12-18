// Construção tools that draw point by point: Linha (click, move, click; the first point again or
// Enter ends it), Curva (clicks, a double click ends it) and Marcar Pontos (a reference point, then
// where the new point goes). The points are the controller's `draft`; L, A, C and P typed in the
// sidebar are in `lineDraft.locks`.
import { type Vec, distance } from './pattern-geometry';
import { createCurveLine, createLine } from './pattern-lines';
import { hasSegmentLock, markPoint } from './pattern-line-segment';
import type { CadLineDraftMode } from './cad-line-draft';
import type { CadPointerContext, CadPointerDown, CadPointerDrag } from './cad-pointer-context';
import { downCurveTool } from './cad-pointer-curve';
import { addLineAndSelect } from './cad-pointer-lines';
import { findExistingPoint, snapRadiusPx } from './cad-pointer-snap';

/** A drawing in progress of another tool is dropped when this one starts. */
function startDraft(ctx: CadPointerContext, mode: CadLineDraftMode): void {
  if (ctx.lineDraft.mode() === mode) return;
  ctx.lineDraft.mode.set(mode);
  ctx.lineDraft.reset();
}

/** The next point: at the pointer (after the Imã), or forced by the measures locked in the sidebar. */
function nextPoint(ctx: CadPointerContext, world: Vec): Vec {
  const points = ctx.draft();
  const locks = ctx.lineDraft.locks();
  return points.length && hasSegmentLock(locks) ? markPoint(points[points.length - 1], world, locks) : ctx.snap(world);
}

/** Enter or a double click: the points so far become a loose line (Linha, Curva), or nothing if too few. */
export function finishLineDraft(ctx: CadPointerContext, closed = false): void {
  const points = ctx.draft();
  const mode = ctx.lineDraft.mode();
  ctx.lineDraft.reset();
  if ((mode !== 'line' && mode !== 'curve') || points.length < 2) return;
  addLineAndSelect(ctx, mode === 'curve' ? createCurveLine(points) : createLine(points, closed));
}

export function downLineTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  startDraft(ctx, 'line');
  const points = ctx.draft();
  if (!points.length) {
    // The second press of a double click that just ended or closed a line must not start another.
    if (down.clicks < 2) ctx.draft.set([ctx.snap(down.world)]);
    return null;
  }
  if (down.clicks >= 2) {
    finishLineDraft(ctx);
    return null;
  }
  if (points.length >= 3 && distance(points[0], down.world) * ctx.state.view().scale < snapRadiusPx) {
    finishLineDraft(ctx, true);
    return null;
  }
  const point = nextPoint(ctx, down.world);
  if (distance(point, points[points.length - 1]) < 0.01) return null;
  ctx.draft.set([...points, point]);
  // The typed measures belong to the segment just placed.
  ctx.lineDraft.locks.set({ width: null, height: null, length: null, angle: null });
  return null;
}

/** Curva clicks points; on a selected panel's bend handle it still bends the panel's edge. */
export function downCurveLineTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const bendsPanel = down.hit.kind === 'midpoint' || down.hit.kind === 'control';
  if (bendsPanel && !ctx.draft().length) return downCurveTool(ctx, down);
  startDraft(ctx, 'curve');
  const points = ctx.draft();
  if (down.clicks >= 2) {
    // The first click of the double click already placed this point.
    finishLineDraft(ctx);
    return null;
  }
  const point = ctx.snap(down.world);
  if (!points.length || distance(point, points[points.length - 1]) >= 0.01) ctx.draft.set([...points, point]);
  return null;
}

/** Marcar Pontos: click an existing point, then click where the new point goes (or type L, A, C or P first). */
export function downMarkPointsTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  startDraft(ctx, 'points');
  const points = ctx.draft();
  if (!points.length) {
    const reference = findExistingPoint(ctx.state.doc(), down.world, (snapRadiusPx * 1.5) / ctx.state.view().scale);
    if (reference) ctx.draft.set([reference]);
    return null;
  }
  const reference = points[0];
  const point = nextPoint(ctx, down.world);
  if (distance(point, reference) < 0.01) return null;
  ctx.lineDraft.reset();
  addLineAndSelect(ctx, createLine([reference, point]));
  return null;
}
