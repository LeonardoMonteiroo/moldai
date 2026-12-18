// Selecionar on a loose construction line: a press on it selects it and drags the whole line; a
// press on one of its points drags that point, with the length of the stretched segment shown live.
import { type Vec, distance } from './pattern-geometry';
import { moveLine, moveLinePoint, updateLine } from './pattern-lines';
import { formatMeasure } from '../format-measure';
import { hitLines } from './pattern-line-path';
import { type CadPointerContext, type CadPointerDown, type CadPointerDrag, gestureDrag } from './cad-pointer-context';

/** How close (screen pixels) a press must be to a loose line to pick it. */
const lineToleranceScreenPx = 6;

/** A press that landed on a loose line; `drag` is what follows the press, if anything. */
export interface CadLineDown {
  drag: CadPointerDrag | null;
}

export function downOnLine(ctx: CadPointerContext, down: CadPointerDown): CadLineDown | null {
  const hit = hitLines(ctx.state.doc().lines, down.world, lineToleranceScreenPx / ctx.state.view().scale);
  if (!hit) return null;
  ctx.state.selection.set({ kind: 'line', lineId: hit.lineId });
  if (hit.pointIndex !== null) return { drag: linePointDrag(ctx, hit.lineId, hit.pointIndex) };
  return { drag: lineDrag(ctx, hit.lineId, down.world) };
}

function lineDrag(ctx: CadPointerContext, lineId: string, startWorld: Vec): CadPointerDrag {
  const start = ctx.state.doc().lines.find((l) => l.id === lineId);
  return gestureDrag(ctx, (world) => {
    if (!start) return;
    const delta = ctx.snapDelta(world, startWorld);
    ctx.state.updateGesture(updateLine(ctx.state.doc(), lineId, () => moveLine(start, delta)));
  });
}

/** Drags one point of a line; it snaps to other points but not to itself. */
function linePointDrag(ctx: CadPointerContext, lineId: string, index: number): CadPointerDrag {
  const drag = gestureDrag(ctx, (world) => {
    const snapped = ctx.snap(world, { lineId, index });
    ctx.state.updateGesture(updateLine(ctx.state.doc(), lineId, (line) => moveLinePoint(line, index, snapped)));
    const line = ctx.state.doc().lines.find((l) => l.id === lineId);
    if (!line) return;
    const neighbour = line.points[index > 0 ? index - 1 : index + 1] ?? line.points[index];
    const label = `${formatMeasure(distance(neighbour, snapped))} cm`;
    ctx.measure.set({ from: neighbour, to: snapped, label });
  });
  return {
    move: drag.move,
    end: () => {
      ctx.measure.set(null);
      drag.end();
    },
    cancel: () => {
      ctx.measure.set(null);
      drag.cancel();
    },
  };
}
