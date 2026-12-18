// Remover (button and Backspace/Delete): removes what is selected at once, with no confirmation.
// Plain function over the document, so it can be tested without the editor.
import type { CadSelection } from './editor-state.service';
import type { PatternDocument } from './pattern-model';
import { deletePoint, removePanel, removeText, setCurve, updatePanel } from './pattern-operations';
import { removeLine } from './pattern-lines';

export interface RemoveResult {
  doc: PatternDocument;
  selection: CadSelection;
}

/**
 * The document and selection after removing the selected object, or null when nothing can be removed
 * (nothing selected, a locked panel, an edge that is already straight). Removing a point keeps its
 * panel selected; a panel needs at least three points, so a triangle's corner stays.
 */
export function removeSelectedObject(doc: PatternDocument, selection: CadSelection): RemoveResult | null {
  switch (selection.kind) {
    case 'none':
      return null;
    case 'line':
      return { doc: removeLine(doc, selection.lineId), selection: { kind: 'none' } };
    case 'text':
      return { doc: removeText(doc, selection.textId), selection: { kind: 'none' } };
    case 'panel': {
      const panel = doc.panels.find((p) => p.id === selection.panelId);
      return panel && !panel.locked ? { doc: removePanel(doc, panel.id), selection: { kind: 'none' } } : null;
    }
    case 'point': {
      const panel = doc.panels.find((p) => p.id === selection.panelId);
      if (!panel || panel.locked || panel.points.length <= 3) return null;
      return { doc: updatePanel(doc, panel.id, (p) => deletePoint(p, selection.index)), selection: { kind: 'panel', panelId: panel.id } };
    }
    case 'edge': {
      const panel = doc.panels.find((p) => p.id === selection.panelId);
      if (!panel || panel.locked || !panel.curves[selection.edge]) return null;
      return { doc: updatePanel(doc, panel.id, (p) => setCurve(p, selection.edge, null)), selection };
    }
  }
}
