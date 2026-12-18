// Pointer side of the Gradação tools: Gradação Automática (double click on the panel), Copiar Gradação
// (per-size values included) and Agrupar Gradação (double click on one of the separated panels).
import { autoGradeInDocument, canGrade, copyPointGrade } from './pattern-grading';
import { groupSizes, separatedSetIds } from './pattern-sizes-separate';
import {
  type CadPointerContext,
  type CadPointerDown,
  type CadPointerDrag,
  commitPanelChange,
  findVisiblePanel,
  pendingPointPick,
} from './cad-pointer-context';
import { cadMultiSelectionFor } from './cad-multi-selection';
import { cadGradeNoticeFor, needsGradeSetupMessage } from './cad-grade-notice';
import { selectOnly } from './cad-pointer-panel-tools';

/**
 * Gradação Automática: a click selects the panel; a double click makes one outline per size, concentric
 * with the panel, growing by Horizontal and Vertical cm per size step. With no grade it only says so.
 */
export function downAutoGradeAtCenterTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  if (!panel) return selectOnly(ctx, down);
  ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
  if (down.clicks < 2) return null;
  if (!canGrade(ctx.state.doc())) {
    cadGradeNoticeFor(ctx.state).show(needsGradeSetupMessage, 'error');
    return null;
  }
  const { settings } = ctx.state;
  commitPanelChange(ctx, panel, (p) => autoGradeInDocument(ctx.state.doc(), p, settings.autoGradeHorizontalCm(), settings.autoGradeVerticalCm()));
  return null;
}

/** Copiar Gradação: first click the source point, then the point that receives its grade (all sizes). */
export function downCopyGradeBySizeTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const doc = ctx.state.doc();
  const first = pendingPointPick(ctx);
  const panel = findVisiblePanel(doc, down.hit.panelId);
  const index = down.hit.index;
  if (!panel || down.hit.kind !== 'point' || index === undefined || index >= panel.points.length) {
    ctx.state.selection.set(panel ? { kind: 'panel', panelId: panel.id } : { kind: 'none' });
    ctx.picks.point = null;
    return null;
  }
  ctx.state.selection.set({ kind: 'point', panelId: panel.id, index });
  if (first && first.panelId === panel.id && first.index !== index && first.index < panel.points.length) {
    const axes = { x: ctx.state.settings.copyGradeX(), y: ctx.state.settings.copyGradeY() };
    commitPanelChange(ctx, panel, (p) => copyPointGrade(p, first.index, index, axes, doc.baseSize));
  }
  ctx.picks.point = { panelId: panel.id, index };
  return null;
}

/**
 * Agrupar Gradação: with the separated panels selected (Shift + click), a double click on one of them
 * joins all of them into one graded panel. With nothing picked together, the panels named like the one
 * clicked (NAME-PP, NAME-P...) are used.
 */
export function downGroupGradeTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const doc = ctx.state.doc();
  const multi = cadMultiSelectionFor(ctx.state);
  const panel = findVisiblePanel(doc, down.hit.panelId);
  if (!panel) return selectOnly(ctx, down);
  if (ctx.shiftHeld()) {
    multi.toggle(panel.id);
    return null;
  }
  const together = multi.panelIds();
  if (down.clicks < 2) {
    ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
    return null;
  }
  const ids = together.includes(panel.id) ? together : separatedSetIds(doc, panel.id);
  const notice = cadGradeNoticeFor(ctx.state);
  const result = groupSizes(doc, ids);
  if (!result.ok) {
    notice.show(result.message, 'error');
    return null;
  }
  multi.clear();
  ctx.state.commit(result.doc);
  ctx.state.selection.set({ kind: 'panel', panelId: result.panelId });
  notice.show('Gradação agrupada com sucesso.');
  return null;
}
