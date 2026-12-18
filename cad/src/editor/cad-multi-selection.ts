// Seleção múltipla: Shift + clique adds or removes panels. The editor's own selection stays single
// (the last panel clicked); this keeps the panels picked together, for Agrupar Gradação today and for
// the L/A/X/Y box over several panels later. One per editor session, found through the EditorStateService
// (same pattern as cad-line-draft.ts), so the pointer tools, the canvas and the sidebar need no wiring.
import { computed, signal } from '@angular/core';
import type { EditorStateService } from './editor-state.service';

export class CadMultiSelection {
  private readonly picked = signal<string[]>([]);

  constructor(private readonly state: EditorStateService) {}

  /**
   * Ids of the panels selected together, in the order they were picked; empty when fewer than two are
   * picked. It stops counting as soon as the selection moves elsewhere (a point, another panel, none).
   */
  readonly panelIds = computed<string[]>(() => {
    const selection = this.state.selection();
    if (selection.kind !== 'panel') return [];
    const alive = this.picked().filter((id) => this.state.doc().panels.some((panel) => panel.id === id));
    return alive.length > 1 && alive.includes(selection.panelId) ? alive : [];
  });

  /** Shift + click on a panel: adds it, or takes it out when it was already picked. The panel becomes the selection. */
  toggle(panelId: string): void {
    const current = this.panelIds();
    const selection = this.state.selection();
    const start = current.length > 0 ? current : selection.kind === 'panel' ? [selection.panelId] : [];
    const next = start.includes(panelId) ? start.filter((id) => id !== panelId) : [...start, panelId];
    this.picked.set(next.length > 1 ? next : []);
    this.state.selection.set(next.length > 0 ? { kind: 'panel', panelId: next[next.length - 1] } : { kind: 'none' });
  }

  clear(): void {
    if (this.picked().length > 0) this.picked.set([]);
  }
}

const multiSelectionsByEditor = new WeakMap<EditorStateService, CadMultiSelection>();

export function cadMultiSelectionFor(state: EditorStateService): CadMultiSelection {
  let multi = multiSelectionsByEditor.get(state);
  if (!multi) {
    multi = new CadMultiSelection(state);
    multiSelectionsByEditor.set(state, multi);
  }
  return multi;
}
