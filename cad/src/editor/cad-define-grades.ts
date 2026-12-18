// "Definir grades": the button the original shows in the side panel after "Separar todos os Tam.". It
// stays while the molde has separated size panels (NOME-PP, NOME-P...) and takes the person to the
// Agrupar Gradação step, where they Shift + click those panels and double click one to join them again.
// It is derived from the document, not stored, so undo, redo and a joined set hide it by themselves.
import type { PatternDocument } from './pattern-model';
import type { CadToolId } from './cad-tools';
import { separatedSetIds } from './pattern-sizes-separate';

/** True while at least two panels are sizes of the same NAME (the result of Separar todos os Tam.). */
export function hasSeparatedGrades(doc: PatternDocument): boolean {
  return doc.panels.some((panel) => separatedSetIds(doc, panel.id).length > 0);
}

/** What the button does: opens the Agrupar Gradação tool, whose options panel shows its hint. */
export function defineGrades(editor: { tool: { set(tool: CadToolId): void } }): void {
  editor.tool.set('groupGrade');
}
