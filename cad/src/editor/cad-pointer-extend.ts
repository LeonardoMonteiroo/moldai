// Estender Linha on the table: click near the END of a straight loose line or of a straight panel edge
// and that end slides along the line's direction to the first other element it meets (see
// tool-extend-to-hit.ts). Nothing in the way, nothing happens. Replaces the old drag-to-extend.
import { updateLine, moveLinePoint } from './pattern-lines';
import { movePoint, updatePanel } from './pattern-operations';
import type { CadPointerContext, CadPointerDown, CadPointerDrag } from './cad-pointer-context';
import { extendInDocument, pickExtendableEnd } from './tool-extend-to-hit';

/** How close (screen pixels) the click must be to the tip of a line. */
const tipReachPx = 10;

export function downExtendToHitTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const doc = ctx.state.doc();
  const end = pickExtendableEnd(doc, down.world, tipReachPx / ctx.state.view().scale);
  if (!end) {
    ctx.state.selection.set({ kind: 'none' });
    return null;
  }
  const { ref } = end;
  ctx.state.selection.set(
    ref.kind === 'line' ? { kind: 'line', lineId: ref.lineId } : { kind: 'point', panelId: ref.panelId, index: ref.index },
  );
  const to = extendInDocument(doc, end.from, end.end);
  if (!to) return null;
  if (ref.kind === 'line') {
    ctx.state.commit(updateLine(doc, ref.lineId, (line) => moveLinePoint(line, ref.index, to)));
  } else {
    ctx.state.commit(updatePanel(doc, ref.panelId, (panel) => movePoint(panel, ref.index, { x: to.x - panel.position.x, y: to.y - panel.position.y })));
  }
  return null;
}
