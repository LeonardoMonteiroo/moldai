// "Nova Medida" of the Tabela de Medidas: a named measure with a value per size. It is either typed
// by hand, or taken from the outline of panels ("Utilizar o contorno do Painel") with a "+" to add
// more panels or single segments, which are summed. Saved rows live in doc.measures (so undo and
// saving work like any other edit); the value of each size is always computed from the panels, so
// it follows later changes of the drawing or of the grade.
import { type MeasureRow, type PatternDocument, newId } from './pattern-model';
import { edgeLengthInSize, perimeterInSize, sizeSlotCount } from './cad-measure-math';

/** A panel's whole outline (`edge` null) or one segment of it. */
export interface MeasureSource {
  panelId: string;
  edge: number | null;
}

export interface MeasureDraft {
  name: string;
  useOutline: boolean;
  sources: MeasureSource[];
  /** Typed values per size index, used when "Utilizar o contorno do Painel" is off. */
  manual: (number | null)[];
}

export function emptyMeasureDraft(doc: Pick<PatternDocument, 'sizes'>): MeasureDraft {
  return { name: '', useOutline: false, sources: [], manual: Array.from({ length: sizeSlotCount(doc) }, () => null) };
}

/** Salvar needs a name. */
export function canSaveMeasure(draft: MeasureDraft): boolean {
  return draft.name.trim().length > 0;
}

function sourceValue(source: MeasureSource, sizeIndex: number, doc: PatternDocument): number {
  const panel = doc.panels.find((candidate) => candidate.id === source.panelId);
  if (!panel) return 0;
  return source.edge === null ? perimeterInSize(panel, sizeIndex, doc) : edgeLengthInSize(panel, source.edge, sizeIndex, doc);
}

/** What the form shows for a size: the sum of the sources with the outline on, the typed value otherwise. */
export function draftValue(draft: MeasureDraft, sizeIndex: number, doc: PatternDocument): number {
  if (!draft.useOutline) return draft.manual[sizeIndex] ?? 0;
  return draft.sources.reduce((sum, source) => sum + sourceValue(source, sizeIndex, doc), 0);
}

/** The "+" button: another panel (the first free one, or the selected one) joins the sum. */
export function addMeasureSource(draft: MeasureDraft, doc: PatternDocument, preferredPanelId?: string): MeasureDraft {
  const panelId = (preferredPanelId && doc.panels.some((p) => p.id === preferredPanelId) ? preferredPanelId : doc.panels[0]?.id) ?? null;
  if (panelId === null) return { ...draft, useOutline: true };
  return { ...draft, useOutline: true, sources: [...draft.sources, { panelId, edge: null }] };
}

export function removeMeasureSource(draft: MeasureDraft, index: number): MeasureDraft {
  return { ...draft, sources: draft.sources.filter((_, i) => i !== index) };
}

export function updateMeasureSource(draft: MeasureDraft, index: number, source: MeasureSource): MeasureDraft {
  return { ...draft, sources: draft.sources.map((current, i) => (i === index ? source : current)) };
}

export function setDraftManualValue(draft: MeasureDraft, sizeIndex: number, value: number | null): MeasureDraft {
  const manual = [...draft.manual];
  while (manual.length <= sizeIndex) manual.push(null);
  manual[sizeIndex] = value;
  return { ...draft, manual };
}

/** The row to save in doc.measures; a whole-outline source becomes one reference per edge. */
export function draftToMeasureRow(draft: MeasureDraft, doc: PatternDocument, id: string = newId('measure')): MeasureRow {
  const refs: MeasureRow['refs'] = [];
  if (draft.useOutline) {
    for (const source of draft.sources) {
      const panel = doc.panels.find((candidate) => candidate.id === source.panelId);
      if (!panel) continue;
      if (source.edge !== null) refs.push({ panelId: panel.id, edge: source.edge });
      else panel.points.forEach((_, edge) => refs.push({ panelId: panel.id, edge }));
    }
  }
  return { id, name: draft.name.trim(), refs, manualValues: draft.useOutline ? [] : [...draft.manual] };
}

/** A saved row's value in size `sizeIndex`: its segments' lengths plus the typed value. */
export function measureRowValue(row: MeasureRow, sizeIndex: number, doc: PatternDocument): number {
  const fromPanels = row.refs.reduce((sum, ref) => {
    const panel = doc.panels.find((candidate) => candidate.id === ref.panelId);
    return panel ? sum + edgeLengthInSize(panel, ref.edge, sizeIndex, doc) : sum;
  }, 0);
  return fromPanels + (row.manualValues[sizeIndex] ?? 0);
}

/** Saves the draft as a new row (a blank name changes nothing). */
export function addMeasureRow(doc: PatternDocument, draft: MeasureDraft, id?: string): PatternDocument {
  if (!canSaveMeasure(draft)) return doc;
  return { ...doc, measures: [...doc.measures, draftToMeasureRow(draft, doc, id)] };
}

export function removeMeasureRow(doc: PatternDocument, id: string): PatternDocument {
  return { ...doc, measures: doc.measures.filter((row) => row.id !== id) };
}
