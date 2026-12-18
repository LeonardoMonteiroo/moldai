// Bainha on the table: press an edge, drag outward (the flap Largura x Dobras shows), double click
// to give that edge the hem. See cad-pointer-drag-confirm.ts for the gesture and tool-hem.ts for the maths.
import { updatePanel } from './pattern-operations';
import { type DragConfirmPlan, type DragConfirmTool, dragConfirmHandler } from './cad-pointer-drag-confirm';
import { findVisiblePanel } from './cad-pointer-context';
import { nearestEdgeIndex } from './tool-edge-hit';
import { applyHem } from './tool-hem';
import { hemFlapForPointer } from './tool-hem-gesture';

interface HemAnchor {
  panelId: string;
  edge: number;
}

const hemTool: DragConfirmTool<HemAnchor> = {
  begin(ctx, down) {
    const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
    if (!panel) {
      ctx.state.selection.set({ kind: 'none' });
      return null;
    }
    const onEdge = down.hit.kind === 'edge' || down.hit.kind === 'notch';
    if (!onEdge) {
      // The first click with the tool only selects the panel.
      ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
      return null;
    }
    const edge = nearestEdgeIndex(panel, down.world);
    ctx.state.selection.set({ kind: 'edge', panelId: panel.id, edge });
    return { panelId: panel.id, edge };
  },
  plan(ctx, anchor, world) {
    const panel = findVisiblePanel(ctx.state.doc(), anchor.panelId);
    if (!panel || panel.locked) return null;
    const { settings } = ctx.state;
    const options = { hemCm: settings.hemCm(), folds: settings.hemFolds(), notches: settings.hemNotches() };
    const flap = hemFlapForPointer(panel, anchor.edge, world, options);
    if (!flap) return null;
    const plan: DragConfirmPlan = {
      preview: {
        lines: [
          { points: flap.band, style: 'band', closed: true },
          ...flap.foldLines.map((points) => ({ points, style: 'guide' as const })),
        ],
        labels: [{ at: flap.band[flap.band.length - 1], text: `${flap.depthCm.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} cm` }],
      },
      commit: (doc) => {
        const target = doc.panels.find((p) => p.id === anchor.panelId);
        if (!target || target.locked || anchor.edge >= target.points.length) return null;
        return { doc: updatePanel(doc, target.id, (p) => applyHem(p, anchor.edge, options)) };
      },
    };
    return plan;
  },
};

export const downHemGestureTool = dragConfirmHandler(hemTool);
