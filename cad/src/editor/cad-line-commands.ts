// Commands on the selected loose line (Remover, Duplicar, Inverter, Rotacionar). Each one returns
// whether the selection was a line, so cad-commands.service.ts can fall through to its panel code.
import type { EditorStateService } from './editor-state.service';
import { addLine, duplicateLine, flipLine, removeLine, rotateLine, updateLine } from './pattern-lines';

export function removeSelectedLine(state: EditorStateService): boolean {
  const line = state.selectedLine();
  if (!line) return false;
  state.commit(removeLine(state.doc(), line.id));
  state.selection.set({ kind: 'none' });
  return true;
}

export function duplicateSelectedLine(state: EditorStateService): boolean {
  const line = state.selectedLine();
  if (!line) return false;
  const copy = duplicateLine(line);
  state.commit(addLine(state.doc(), copy));
  state.selection.set({ kind: 'line', lineId: copy.id });
  return true;
}

export function flipSelectedLine(state: EditorStateService, direction: 'horizontal' | 'vertical'): boolean {
  const line = state.selectedLine();
  if (!line) return false;
  state.commit(updateLine(state.doc(), line.id, (l) => flipLine(l, direction)));
  return true;
}

export function rotateSelectedLine(state: EditorStateService, degrees: number): boolean {
  const line = state.selectedLine();
  if (!line) return false;
  state.commit(updateLine(state.doc(), line.id, (l) => rotateLine(l, degrees)));
  return true;
}
