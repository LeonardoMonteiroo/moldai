// Undo and redo: a list of earlier and later versions of the document.

const historyLimit = 100;

export class PatternHistory<T> {
  private past: T[] = [];
  private future: T[] = [];

  /** Remembers `previous` before a change; a new change clears what could be redone. */
  record(previous: T): void {
    this.past.push(previous);
    if (this.past.length > historyLimit) this.past.shift();
    this.future = [];
  }

  undo(current: T): T | null {
    const previous = this.past.pop();
    if (previous === undefined) return null;
    this.future.push(current);
    return previous;
  }

  redo(current: T): T | null {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(current);
    return next;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }
}
