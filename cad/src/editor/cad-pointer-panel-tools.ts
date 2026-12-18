// Tools that make or place whole panels: Linhas Paralelas, Unir Painéis and
// Gradação Automática, plus the tools whose work happens in the sidebar (they only select).
import { autoGradeInDocument } from './pattern-grading';
import { addPanel } from './pattern-operations';
import {
  type CadPointerContext,
  type CadPointerDown,
  type CadPointerDrag,
  commitPanelChange,
  findVisiblePanel,
  pendingEdgePick,
} from './cad-pointer-context';
import { nearestEdgeIndex } from './tool-edge-hit';
import { joinPanelToEdge } from './tool-join';
import { parallelStripPanel } from './tool-parallel';

/** Linhas Paralelas: a click on an edge adds a strip panel along it; the tool stays on for more. */
export function downParallelTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  if (!panel || (down.hit.kind !== 'edge' && down.hit.kind !== 'notch')) return selectOnly(ctx, down);
  const strip = parallelStripPanel(panel, nearestEdgeIndex(panel, down.world), ctx.state.settings.parallelDistanceCm());
  if (!strip) return null;
  ctx.state.commit(addPanel(ctx.state.doc(), strip));
  ctx.state.selection.set({ kind: 'panel', panelId: strip.id });
  return null;
}

/**
 * Unir Painéis: the first click picks an edge of the panel that stays put, the second an edge of
 * another panel, which is turned and moved so both edges meet as they will be sewn.
 */
export function downJoinTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const doc = ctx.state.doc();
  const first = pendingEdgePick(ctx);
  const panel = findVisiblePanel(doc, down.hit.panelId);
  if (!panel || (down.hit.kind !== 'edge' && down.hit.kind !== 'notch')) {
    ctx.picks.edge = null;
    return selectOnly(ctx, down);
  }
  const edge = nearestEdgeIndex(panel, down.world);
  const fixed = first ? findVisiblePanel(doc, first.panelId) : undefined;
  if (!first || !fixed || fixed.id === panel.id || first.edge >= fixed.points.length) {
    ctx.picks.edge = { panelId: panel.id, edge };
    ctx.state.selection.set({ kind: 'edge', panelId: panel.id, edge });
    return null;
  }
  ctx.picks.edge = null;
  ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
  commitPanelChange(ctx, panel, (moving) => joinPanelToEdge(fixed, first.edge, moving, edge));
  return null;
}

/** Gradação Automática: grades every point of the clicked panel with the sidebar's values. */
export function downAutoGradeTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  if (!panel) return selectOnly(ctx, down);
  ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
  const { settings } = ctx.state;
  commitPanelChange(ctx, panel, (p) => autoGradeInDocument(ctx.state.doc(), p, settings.autoGradeHorizontalCm(), settings.autoGradeVerticalCm()));
  return null;
}

/**
 * Tabela de Medidas, Agrupar Painéis and Margem de Segurança work in the sidebar; on the table a
 * click only selects the panel under the pointer.
 */
export function selectOnly(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  ctx.state.selection.set(panel ? { kind: 'panel', panelId: panel.id } : { kind: 'none' });
  return null;
}
