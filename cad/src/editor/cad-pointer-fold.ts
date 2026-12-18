// Dobrar Painel and Desdobrar Painel on the table: press inside a panel and drag. Dobrar shows the
// axis and the "shadow" of the part folded over it, and the double click cuts the panel there, the
// new edge being its fold. Desdobrar mirrors the panel across the edge the drag heads for.
// See cad-pointer-drag-confirm.ts for the gesture and tool-fold-gesture*.ts for the maths.
import type { Vec } from './pattern-geometry';
import { updatePanel, unfoldPanel } from './pattern-operations';
import { type DragConfirmPlan, type DragConfirmTool, dragConfirmHandler } from './cad-pointer-drag-confirm';
import { type CadPointerContext, type CadPointerDown, findVisiblePanel } from './cad-pointer-context';
import { edgeTableEnds } from './tool-edge-hit';
import { findUnfoldEdge, foldAxisFromDrag, foldGuideLine, foldKeptOutline, foldShadow, unfoldShadow } from './tool-fold-gesture';
import { foldPanelAtAxis } from './tool-fold-gesture-clip';

interface FoldAnchor {
  panelId: string;
  start: Vec;
}

/** The press selects the panel under the pointer; a locked panel is selected but nothing is dragged. */
function beginOnPanel(ctx: CadPointerContext, down: CadPointerDown): FoldAnchor | null {
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  ctx.state.selection.set(panel ? { kind: 'panel', panelId: panel.id } : { kind: 'none' });
  return panel && !panel.locked ? { panelId: panel.id, start: down.world } : null;
}

const foldTool: DragConfirmTool<FoldAnchor> = {
  begin: beginOnPanel,
  plan(ctx, anchor, world) {
    const panel = findVisiblePanel(ctx.state.doc(), anchor.panelId);
    const axis = foldAxisFromDrag(anchor.start, world);
    if (!panel || !axis) return null;
    const shadow = foldShadow(panel, axis);
    const kept = foldKeptOutline(panel, axis);
    if (!shadow || !kept || !foldPanelAtAxis(panel, axis)) return null;
    const plan: DragConfirmPlan = {
      preview: {
        lines: [
          { points: kept, style: 'result', closed: true },
          { points: shadow, style: 'shadow', closed: true },
          { points: foldGuideLine(panel, axis), style: 'guide' },
        ],
      },
      commit: (doc) => {
        const target = doc.panels.find((p) => p.id === anchor.panelId);
        const folded = target && !target.locked ? foldPanelAtAxis(target, axis, doc.baseSize) : null;
        if (!target || !folded) return null;
        return { doc: updatePanel(doc, target.id, () => folded), select: { kind: 'panel', panelId: target.id } };
      },
    };
    return plan;
  },
};

const unfoldTool: DragConfirmTool<FoldAnchor> = {
  begin: beginOnPanel,
  plan(ctx, anchor, world) {
    const panel = findVisiblePanel(ctx.state.doc(), anchor.panelId);
    const axis = foldAxisFromDrag(anchor.start, world);
    if (!panel || !axis) return null;
    const edge = findUnfoldEdge(panel, axis, anchor.start);
    if (edge === null) return null;
    const { from } = edgeTableEnds(panel, edge);
    const edgeAxis = { ...axis, at: axis.orientation === 'horizontal' ? from.y : from.x };
    return {
      preview: {
        lines: [
          { points: unfoldShadow(panel, edge), style: 'shadow', closed: true },
          { points: foldGuideLine(panel, edgeAxis), style: 'guide' },
        ],
      },
      commit: (doc) => {
        const target = doc.panels.find((p) => p.id === anchor.panelId);
        if (!target || target.locked || edge >= target.points.length || target.curves[edge]) return null;
        return { doc: updatePanel(doc, target.id, (p) => unfoldPanel(p, edge)), select: { kind: 'panel', panelId: target.id } };
      },
    };
  },
};

export const downFoldGestureTool = dragConfirmHandler(foldTool);
export const downUnfoldGestureTool = dragConfirmHandler(unfoldTool);
