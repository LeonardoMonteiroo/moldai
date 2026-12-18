// Texto: a click on the empty table opens a text box there (a real <input>, drawn by
// mc-cad-canvas-lines); a click on a text opens it for editing. Tab, Enter, Escape or a click outside
// ends it (the controller swallows that click), and the tool stays active.
import type { CadPointerContext, CadPointerDown, CadPointerDrag } from './cad-pointer-context';

export function downTextTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  if (down.hit.kind === 'text' && down.hit.textId) ctx.textEdit.startExisting(down.hit.textId);
  else ctx.textEdit.startNew(ctx.snap(down.world));
  return null;
}
