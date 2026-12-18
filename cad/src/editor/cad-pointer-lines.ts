// Construção tools that draw by dragging: Retângulo, Elipse (Shift = circle) and Mão Livre. Each one
// creates ONE loose construction line, not a panel, and the tool stays active afterwards.
import { type Vec, distance } from './pattern-geometry';
import type { ConstructionLine } from './pattern-model';
import { addLine, circleCorner, createEllipseLine, createFreehandLine, createRectangleLine, lineLength } from './pattern-lines';
import type { CadPointerContext, CadPointerDown, CadPointerDrag } from './cad-pointer-context';

/** Freehand keeps a new raw point only after the pointer moved this many screen pixels. */
const freehandStepPx = 3;
/** A drag smaller than this (cm) in both directions is a click, not a shape. */
const minimumShapeCm = 0.1;

/** Adds a line as one undo step and selects it; the tool that drew it stays active. */
export function addLineAndSelect(ctx: CadPointerContext, line: ConstructionLine): void {
  ctx.state.commit(addLine(ctx.state.doc(), line));
  ctx.state.selection.set({ kind: 'line', lineId: line.id });
}

export function downRectangleTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  return shapeDrag(ctx, down, 'rectangle');
}

export function downEllipseTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  return shapeDrag(ctx, down, 'ellipse');
}

function shapeDrag(ctx: CadPointerContext, down: CadPointerDown, shape: 'rectangle' | 'ellipse'): CadPointerDrag {
  const from = ctx.snap(down.world);
  const cornerFor = (world: Vec): Vec => {
    const to = ctx.snap(world);
    return shape === 'ellipse' && ctx.shiftHeld() ? circleCorner(from, to) : to;
  };
  ctx.shapePreview.set({ shape, from, to: from });
  return {
    move: (world) => ctx.shapePreview.set({ shape, from, to: cornerFor(world) }),
    end: () => {
      const preview = ctx.shapePreview();
      ctx.shapePreview.set(null);
      if (!preview) return;
      if (Math.abs(preview.to.x - from.x) < minimumShapeCm && Math.abs(preview.to.y - from.y) < minimumShapeCm) return;
      addLineAndSelect(ctx, shape === 'rectangle' ? createRectangleLine(from, preview.to) : createEllipseLine(from, preview.to, { circle: false }));
    },
    cancel: () => ctx.shapePreview.set(null),
  };
}

/** Mão Livre: the pointer trail becomes a polyline with a point at each direction change. */
export function downFreehandTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  ctx.lineDraft.mode.set('freehand');
  ctx.lineDraft.reset();
  ctx.draft.set([down.world]);
  return {
    move: (world) => {
      const points = ctx.draft();
      const last = points[points.length - 1];
      if (!last || distance(last, world) * ctx.state.view().scale > freehandStepPx) ctx.draft.set([...points, world]);
    },
    end: () => {
      const trail = ctx.draft();
      ctx.draft.set([]);
      const line = createFreehandLine(trail);
      if (line.points.length >= 2 && lineLength(line) > minimumShapeCm) addLineAndSelect(ctx, line);
    },
    cancel: () => ctx.draft.set([]),
  };
}
