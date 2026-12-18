// Tools that act on a panel's points: Estender Linha, Alinhar Pontos, Gradação and Copiar
// Gradação. Points are clickable once their panel is selected, so a click inside a panel selects it.
import { distance, sub } from './pattern-geometry';
import type { PatternPanel } from './pattern-model';
import { movePoint, updatePanel } from './pattern-operations';
import { copyPointGrade, setPointGrade } from './pattern-grading';
import {
  type CadPointerContext,
  type CadPointerDown,
  type CadPointerDrag,
  commitPanelChange,
  findVisiblePanel,
  gestureDrag,
  pendingPointPick,
} from './cad-pointer-context';
import { alignPointTo } from './tool-align';
import { extendPointAlongStraightEdge } from './tool-extend';
import { gradeStepFromDrag } from './tool-grade-drag';

/** A press on a point becomes a drag once the pointer moves this many screen pixels. */
const pointDragStartPx = 4;

interface PointTarget {
  panel: PatternPanel;
  /** null when the click was inside the panel, not on a point. */
  index: number | null;
}

function selectPointTarget(ctx: CadPointerContext, down: CadPointerDown): PointTarget | null {
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  if (!panel) {
    ctx.state.selection.set({ kind: 'none' });
    ctx.picks.point = null;
    return null;
  }
  if (down.hit.kind === 'point' && down.hit.index !== undefined && down.hit.index < panel.points.length) {
    ctx.state.selection.set({ kind: 'point', panelId: panel.id, index: down.hit.index });
    return { panel, index: down.hit.index };
  }
  ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
  return { panel, index: null };
}

/** Estender Linha: the dragged point slides along its straight edge, so only the length changes. */
export function downExtendTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectPointTarget(ctx, down);
  if (!target || target.index === null || target.panel.locked) return null;
  const original = target.panel;
  const index = target.index;
  return gestureDrag(ctx, (world) => {
    // Always from the panel as it was at the press, so rounding never bends the edge's direction.
    const to = extendPointAlongStraightEdge(original, index, sub(world, original.position));
    if (!to) return;
    ctx.state.updateGesture(updatePanel(ctx.state.doc(), original.id, (p) => movePoint(p, index, to)));
  });
}

/**
 * Alinhar Pontos: the first click picks the reference point, the second (same panel) moves onto
 * its horizontal or vertical line. The moved point becomes the next reference, so a row of points
 * can be lined up click after click.
 */
export function downAlignTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  return pickPointPair(ctx, down, (panel, from, to) =>
    commitPanelChange(ctx, panel, (p) => alignPointTo(p, from, to, ctx.state.settings.alignDirection())),
  );
}

/** Copiar Gradação: first click the source point, then the point that receives its grade. */
export function downCopyGradeTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const { settings } = ctx.state;
  return pickPointPair(ctx, down, (panel, from, to) =>
    commitPanelChange(ctx, panel, (p) => copyPointGrade(p, from, to, { x: settings.copyGradeX(), y: settings.copyGradeY() })),
  );
}

function pickPointPair(ctx: CadPointerContext, down: CadPointerDown, apply: (panel: PatternPanel, from: number, to: number) => void): null {
  const first = pendingPointPick(ctx);
  const target = selectPointTarget(ctx, down);
  if (!target || target.index === null) {
    ctx.picks.point = null;
    return null;
  }
  if (first && first.panelId === target.panel.id && first.index !== target.index && first.index < target.panel.points.length) {
    apply(target.panel, first.index, target.index);
  }
  ctx.picks.point = { panelId: target.panel.id, index: target.index };
  return null;
}

/**
 * Gradação: a click selects the point (the sidebar edits its steps). Dragging it sets the step:
 * the point is dragged to where it should be in the largest size.
 */
export function downGradeTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectPointTarget(ctx, down);
  if (!target || target.index === null || target.panel.locked) return null;
  const panelId = target.panel.id;
  const index = target.index;
  let dragging = false;
  return gestureDrag(ctx, (world, screen) => {
    if (!dragging && distance(screen, down.screen) < pointDragStartPx) return;
    dragging = true;
    const doc = ctx.state.doc();
    const step = gradeStepFromDrag(ctx.snapDelta(world, down.world), doc.sizes.length, doc.baseSize);
    if (step) ctx.state.updateGesture(updatePanel(doc, panelId, (p) => setPointGrade(p, index, step)));
  });
}
