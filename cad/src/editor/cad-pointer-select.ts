// Selecionar: picks panels, points, texts and loose lines, and drags them. Locked panels are only selected.
import { type Vec, roundVec, sub } from './pattern-geometry';
import { insertPoint, movePanel, movePoint, updatePanel, updateText } from './pattern-operations';
import {
  type CadPointerContext,
  type CadPointerDown,
  type CadPointerDrag,
  commitPanelChange,
  deselectAndPan,
  findVisiblePanel,
  gestureDrag,
} from './cad-pointer-context';
import { edgeParameterAt } from './tool-edge-hit';
import { downOnLine } from './cad-pointer-line-select';
import { cadMultiSelectionFor } from './cad-multi-selection';

export function downSelectTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const { hit, world } = down;
  const doc = ctx.state.doc();
  const multi = cadMultiSelectionFor(ctx.state);
  // Anything but Shift + click on a panel ends a multiple selection.
  if (!ctx.shiftHeld()) multi.clear();
  if (hit.kind === 'point' && hit.index !== undefined) {
    const panel = findVisiblePanel(doc, hit.panelId);
    if (!panel) return null;
    ctx.state.selection.set({ kind: 'point', panelId: panel.id, index: hit.index });
    return panel.locked ? null : pointDrag(ctx, panel.id, hit.index);
  }
  if (hit.kind === 'text' && hit.textId) {
    const text = doc.texts.find((t) => t.id === hit.textId);
    if (!text) return null;
    ctx.state.selection.set({ kind: 'text', textId: text.id });
    return textDrag(ctx, text.id, world, text.position);
  }
  const onLine = downOnLine(ctx, down);
  if (onLine) return onLine.drag;
  const panel = hit.kind === 'panel' || hit.kind === 'edge' ? findVisiblePanel(doc, hit.panelId) : undefined;
  if (!panel) return deselectAndPan(ctx, down);
  if (ctx.shiftHeld()) {
    multi.toggle(panel.id);
    return null;
  }
  if (down.clicks >= 2 && hit.kind === 'edge' && hit.index !== undefined) {
    const edge = hit.index;
    commitPanelChange(ctx, panel, (p) => insertPoint(p, edge, edgeParameterAt(p, edge, world), doc.baseSize));
    return null;
  }
  ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
  return panel.locked ? null : panelDrag(ctx, panel.id, world, panel.position);
}

/** Drags one corner of a panel; it snaps to other corners but not to itself. */
export function pointDrag(ctx: CadPointerContext, panelId: string, index: number): CadPointerDrag {
  return gestureDrag(ctx, (world) => {
    const doc = ctx.state.doc();
    const panel = doc.panels.find((p) => p.id === panelId);
    if (!panel) return;
    const snapped = ctx.snap(world, { panelId, index });
    ctx.state.updateGesture(updatePanel(doc, panelId, (p) => movePoint(p, index, sub(snapped, p.position))));
  });
}

function panelDrag(ctx: CadPointerContext, panelId: string, startWorld: Vec, startPosition: Vec): CadPointerDrag {
  return gestureDrag(ctx, (world) => {
    const delta = ctx.snapDelta(world, startWorld);
    const target = { x: startPosition.x + delta.x, y: startPosition.y + delta.y };
    const doc = ctx.state.doc();
    ctx.state.updateGesture(updatePanel(doc, panelId, (p) => movePanel(p, sub(target, p.position))));
  });
}

function textDrag(ctx: CadPointerContext, textId: string, startWorld: Vec, startPosition: Vec): CadPointerDrag {
  return gestureDrag(ctx, (world) => {
    const delta = ctx.snapDelta(world, startWorld);
    const position = roundVec({ x: startPosition.x + delta.x, y: startPosition.y + delta.y });
    ctx.state.updateGesture(updateText(ctx.state.doc(), textId, (t) => ({ ...t, position })));
  });
}
