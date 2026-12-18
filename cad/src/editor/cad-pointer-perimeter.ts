// Redefinir Perímetro on the table: a click on a straight line (a panel edge or a loose line) selects
// it and fills "Comprimento" with its current length; the options panel does the rest ("Redefinir").
import { edgeLength } from './pattern-model';
import { hitLines } from './pattern-line-path';
import type { CadPointerContext, CadPointerDown, CadPointerDrag } from './cad-pointer-context';
import { findVisiblePanel } from './cad-pointer-context';
import { nearestEdgeIndex } from './tool-edge-hit';
import { drawnLineLength, isRedefinableLine } from './cad-tool-options-perimeter-line';

/** How close (screen pixels) a click must be to a loose line to pick it. */
const lineReachPx = 6;

const roundToHundredth = (value: number): number => Math.round(value * 100) / 100;

export function downPerimeterPickTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const doc = ctx.state.doc();
  const panel = findVisiblePanel(doc, down.hit.panelId);
  if (panel && (down.hit.kind === 'edge' || down.hit.kind === 'notch')) {
    const edge = nearestEdgeIndex(panel, down.world);
    ctx.state.selection.set({ kind: 'edge', panelId: panel.id, edge });
    ctx.state.settings.perimeterLengthCm.set(roundToHundredth(edgeLength(panel, edge)));
    return null;
  }
  const hit = hitLines(doc.lines.filter(isRedefinableLine), down.world, lineReachPx / ctx.state.view().scale);
  const line = hit ? doc.lines.find((l) => l.id === hit.lineId) : undefined;
  if (line) {
    ctx.state.selection.set({ kind: 'line', lineId: line.id });
    ctx.state.settings.perimeterLengthCm.set(roundToHundredth(drawnLineLength(line)));
    return null;
  }
  ctx.state.selection.set(panel ? { kind: 'panel', panelId: panel.id } : { kind: 'none' });
  return null;
}
