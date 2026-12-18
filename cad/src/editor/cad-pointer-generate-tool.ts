// Gerar Painel on the table: a click selects the closed line under the pointer (its outline, or
// anywhere inside it while "Selecionar forma" is on); the sidebar's "Gerar painel" button does the rest.
import { type CadPointerContext, type CadPointerDown, type CadPointerDrag } from './cad-pointer-context';
import { selectOnly } from './cad-pointer-panel-tools';
import { findClosedLineAt } from './tool-generate-from-lines';

/** How close to a line's outline a click counts as on it, in screen pixels. */
const lineHitRadiusPx = 6;

export function downGenerateTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const radiusCm = lineHitRadiusPx / ctx.state.view().scale;
  const line = findClosedLineAt(ctx.state.doc().lines, down.world, radiusCm, ctx.state.settings.generateSelectShape());
  if (line) {
    ctx.state.selection.set({ kind: 'line', lineId: line.id });
    return null;
  }
  return selectOnly(ctx, down);
}
