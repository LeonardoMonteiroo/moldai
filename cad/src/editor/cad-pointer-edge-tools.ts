// Tools that act on one edge of a panel (or the whole panel when clicked inside): Bainha, Marcar
// Pique, Pence, Marcar Pontos, Dobrar, Desdobrar, Redefinir Perímetro and Marcar Ponto de Corte.
// Each click is one undo step; locked panels are only selected.
import { type PatternPanel, edgeLength } from './pattern-model';
import { addNotch, insertDart, insertPoint, removeNotch, toggleFold, unfoldPanel } from './pattern-operations';
import { type CadPointerContext, type CadPointerDown, type CadPointerDrag, commitPanelChange, findVisiblePanel } from './cad-pointer-context';
import { edgeParameterAt, nearestEdgeIndex } from './tool-edge-hit';
import { applyHem } from './tool-hem';

interface EdgeTarget {
  panel: PatternPanel;
  /** null when the click was inside the panel, not on an edge. */
  edge: number | null;
  /** Where along the edge (0..1) the click was. */
  t: number;
}

/** Finds the clicked panel and edge and selects it; clicking the empty table clears the selection. */
function selectEdgeTarget(ctx: CadPointerContext, down: CadPointerDown): EdgeTarget | null {
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  if (!panel) {
    ctx.state.selection.set({ kind: 'none' });
    return null;
  }
  const onEdge = down.hit.kind === 'edge' || down.hit.kind === 'notch';
  const edge = onEdge ? nearestEdgeIndex(panel, down.world) : null;
  const t = edge === null ? 0 : edgeParameterAt(panel, edge, down.world);
  ctx.state.selection.set(edge === null ? { kind: 'panel', panelId: panel.id } : { kind: 'edge', panelId: panel.id, edge });
  return { panel, edge, t };
}

export function downHemTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectEdgeTarget(ctx, down);
  if (target?.edge == null) return null;
  const { settings } = ctx.state;
  const options = { hemCm: settings.hemCm(), folds: settings.hemFolds(), notches: settings.hemNotches() };
  commitPanelChange(ctx, target.panel, (p) => applyHem(p, target.edge!, options));
  return null;
}

export function downNotchTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectEdgeTarget(ctx, down);
  if (!target) return null;
  const notchIndex = down.hit.kind === 'notch' ? down.hit.index : undefined;
  if (notchIndex !== undefined) commitPanelChange(ctx, target.panel, (p) => removeNotch(p, notchIndex));
  else if (target.edge !== null) commitPanelChange(ctx, target.panel, (p) => addNotch(p, target.edge!, target.t));
  return null;
}

/** Marcar Ponto de Corte: a notch where the cutting starts on the outline. */
export function downCutPointTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectEdgeTarget(ctx, down);
  if (target?.edge != null) commitPanelChange(ctx, target.panel, (p) => addNotch(p, target.edge!, target.t));
  return null;
}

export function downDartTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectEdgeTarget(ctx, down);
  if (target?.edge == null) return null;
  const { settings } = ctx.state;
  const { baseSize } = ctx.state.doc();
  commitPanelChange(ctx, target.panel, (p) => insertDart(p, target.edge!, target.t, settings.dartWidthCm(), settings.dartDepthCm(), baseSize));
  return null;
}

export function downPointsTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectEdgeTarget(ctx, down);
  const { baseSize } = ctx.state.doc();
  if (target?.edge != null) commitPanelChange(ctx, target.panel, (p) => insertPoint(p, target.edge!, target.t, baseSize));
  return null;
}

export function downFoldTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectEdgeTarget(ctx, down);
  if (target?.edge != null) commitPanelChange(ctx, target.panel, (p) => toggleFold(p, target.edge!));
  return null;
}

/** Desdobrar: mirrors across the clicked straight edge, or across the fold when clicked inside. */
export function downUnfoldTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectEdgeTarget(ctx, down);
  if (!target) return null;
  const axis = target.edge ?? target.panel.foldEdge;
  if (axis === null || target.panel.curves[axis]) return null;
  if (commitPanelChange(ctx, target.panel, (p) => unfoldPanel(p, axis))) {
    ctx.state.selection.set({ kind: 'panel', panelId: target.panel.id });
  }
  return null;
}

/**
 * Redefinir Perímetro: only selects the edge; the sidebar applies the new length. The length field
 * starts at the edge's current length so the user edits from there.
 */
export function downPerimeterTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = selectEdgeTarget(ctx, down);
  if (target?.edge != null) ctx.state.settings.perimeterLengthCm.set(Math.round(edgeLength(target.panel, target.edge) * 10) / 10);
  return null;
}
