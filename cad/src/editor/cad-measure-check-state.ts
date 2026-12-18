// The Conferência de Medidas (Fita Métrica) of one editor session. Its rows are transient: they are
// not saved in the molde and are forgotten when the panel closes (the Tabela de Medidas is the saved
// one, in doc.measures). One per editor, found through the EditorStateService like cad-line-draft.ts,
// so the pointer tool and the floating panel share it without being wired to each other.
import { signal } from '@angular/core';
import { type PatternPanel, newId } from './pattern-model';
import type { EditorStateService } from './editor-state.service';
import { type CheckRow, edgeCheckRow, manualCheckRow, removeCheckRow, setManualCheckValue } from './cad-measure-math';

export class CadMeasureCheckState {
  readonly rows = signal<CheckRow[]>([]);
  /** The panel is open (a measurement was made with Fita Métrica). */
  readonly shown = signal(false);
  /** Pinned ("trava"): the panel stays open when another tool is chosen. */
  readonly pinned = signal(false);
  readonly collapsed = signal(false);
  readonly baseOnly = signal(false);
  /** First point of a click-click measurement still waiting for its second point (table cm). */
  pendingStart: { x: number; y: number } | null = null;

  open(): void {
    this.shown.set(true);
  }

  /** Closes the panel and forgets its rows, unless it is pinned. */
  closeUnlessPinned(): void {
    if (this.pinned()) return;
    this.shown.set(false);
    this.rows.set([]);
    this.collapsed.set(false);
  }

  addEdge(panel: PatternPanel, edge: number): void {
    this.rows.update((rows) => [...rows, edgeCheckRow(newId('check'), panel, edge)]);
    this.open();
  }

  addManual(doc: { sizes: string[]; baseSize: number }): void {
    this.rows.update((rows) => [...rows, manualCheckRow(newId('check'), doc)]);
    this.open();
  }

  setManual(id: string, sizeIndex: number, value: number | null): void {
    this.rows.update((rows) => setManualCheckValue(rows, id, sizeIndex, value));
  }

  remove(id: string): void {
    this.rows.update((rows) => removeCheckRow(rows, id));
  }

  /** The trash button: removes every row. */
  clear(): void {
    this.rows.set([]);
  }
}

const checksByEditor = new WeakMap<EditorStateService, CadMeasureCheckState>();

export function cadMeasureCheckFor(state: EditorStateService): CadMeasureCheckState {
  let check = checksByEditor.get(state);
  if (!check) {
    check = new CadMeasureCheckState();
    checksByEditor.set(state, check);
  }
  return check;
}
