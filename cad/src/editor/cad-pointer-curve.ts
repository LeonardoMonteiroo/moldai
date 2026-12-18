// Curva: dragging an edge's middle handle bends it; a double click on the handle straightens it.
import { sub } from './pattern-geometry';
import { setCurve, updatePanel } from './pattern-operations';
import {
  type CadPointerContext,
  type CadPointerDown,
  type CadPointerDrag,
  commitPanelChange,
  deselectAndPan,
  findVisiblePanel,
  gestureDrag,
} from './cad-pointer-context';

export function downCurveTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const { hit } = down;
  const panel = findVisiblePanel(ctx.state.doc(), hit.panelId);
  if ((hit.kind === 'midpoint' || hit.kind === 'control') && panel && hit.index !== undefined) {
    const edge = hit.index;
    if (down.clicks >= 2) {
      commitPanelChange(ctx, panel, (p) => setCurve(p, edge, null));
      return null;
    }
    ctx.state.selection.set({ kind: 'edge', panelId: panel.id, edge });
    return panel.locked ? null : curveDrag(ctx, panel.id, edge);
  }
  if ((hit.kind === 'panel' || hit.kind === 'edge' || hit.kind === 'point') && panel) {
    ctx.state.selection.set(
      hit.kind === 'edge' && hit.index !== undefined ? { kind: 'edge', panelId: panel.id, edge: hit.index } : { kind: 'panel', panelId: panel.id },
    );
    return null;
  }
  return deselectAndPan(ctx, down);
}

function curveDrag(ctx: CadPointerContext, panelId: string, edge: number): CadPointerDrag {
  return gestureDrag(ctx, (world) => {
    const doc = ctx.state.doc();
    const panel = doc.panels.find((p) => p.id === panelId);
    if (!panel) return;
    const a = panel.points[edge];
    const b = panel.points[(edge + 1) % panel.points.length];
    const local = sub(world, panel.position);
    // The control point that makes the curve's middle pass under the pointer.
    const control = { x: 2 * local.x - (a.x + b.x) / 2, y: 2 * local.y - (a.y + b.y) / 2 };
    ctx.state.updateGesture(updatePanel(doc, panelId, (p) => setCurve(p, edge, control)));
  });
}
