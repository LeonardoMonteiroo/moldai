// Texto: the text being typed on the table. The box is a real <input> (drawn by
// mc-cad-canvas-lines), so the page's keyboard shortcuts ignore the letters typed in it. The whole
// edit, creation included, is one undo step; an empty text is dropped.
import { signal } from '@angular/core';
import type { Vec } from './pattern-geometry';
import type { PatternDocument } from './pattern-model';
import { addText, updateText } from './pattern-operations';
import type { EditorStateService } from './editor-state.service';

export class CadTextEdit {
  /** The text being edited, or null. */
  readonly textId = signal<string | null>(null);
  private before: PatternDocument | null = null;
  private createdNew = false;

  constructor(private readonly state: EditorStateService) {}

  /** Texto, click on empty table: a new empty text with its box open. */
  startNew(position: Vec): void {
    this.finish();
    this.before = this.state.doc();
    this.createdNew = true;
    this.state.beginGesture();
    this.state.updateGesture(addText(this.before, position, ''));
    const texts = this.state.doc().texts;
    this.open(texts[texts.length - 1].id);
  }

  /** Texto, click on a text that exists: its box opens with the current content. */
  startExisting(textId: string): void {
    if (this.textId() === textId) return;
    this.finish();
    this.before = this.state.doc();
    this.createdNew = false;
    this.state.beginGesture();
    this.open(textId);
  }

  setContent(content: string): void {
    const id = this.textId();
    if (id) this.state.updateGesture(updateText(this.state.doc(), id, (text) => ({ ...text, text: content })));
  }

  /** Tab, Enter, Escape, a click outside or leaving the box. Safe to call when nothing is open. */
  finish(): void {
    const id = this.textId();
    if (!id) return;
    const text = this.state.doc().texts.find((t) => t.id === id);
    if (!text || !text.text.trim()) {
      // Nothing typed: back to how it was (a new text disappears, an old one keeps its words).
      if (this.before) this.state.updateGesture(this.before);
      if (this.createdNew) this.state.selection.set({ kind: 'none' });
    }
    this.state.endGesture();
    this.textId.set(null);
    this.before = null;
  }

  private open(textId: string): void {
    this.state.selection.set({ kind: 'text', textId });
    this.textId.set(textId);
  }
}

const editsByEditor = new WeakMap<EditorStateService, CadTextEdit>();

export function cadTextEditFor(state: EditorStateService): CadTextEdit {
  let edit = editsByEditor.get(state);
  if (!edit) {
    edit = new CadTextEdit(state);
    editsByEditor.set(state, edit);
  }
  return edit;
}
