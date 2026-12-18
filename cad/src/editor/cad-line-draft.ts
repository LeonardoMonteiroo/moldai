// The line being drawn by Linha, Curva, Mão Livre and Marcar Pontos. The pointer controller writes
// it; the canvas and the sidebar (mc-cad-line-properties) read it. One per editor session, found
// through the EditorStateService so the three do not need to be wired to each other.
import { computed, signal } from '@angular/core';
import type { Vec } from './pattern-geometry';
import { type SegmentLocks, type SegmentMeasures, hasSegmentLock, markPoint, noSegmentLocks, segmentMeasures } from './pattern-line-segment';
import type { EditorStateService } from './editor-state.service';

export type CadLineDraftMode = 'line' | 'curve' | 'freehand' | 'points';

export class CadLineDraft {
  readonly mode = signal<CadLineDraftMode | null>(null);
  /** Points already fixed, table coordinates. The controller also exposes it as `draft`. */
  readonly points = signal<Vec[]>([]);
  /** The pointer, as it is and after the Imã. */
  readonly rawCursor = signal<Vec | null>(null);
  readonly snappedCursor = signal<Vec | null>(null);
  /** Measures the person typed (and ticked) in the sidebar; they fix the segment being drawn. */
  readonly locks = signal<SegmentLocks>(noSegmentLocks);

  /** Where the segment from the last fixed point ends: at the pointer, with locked measures forced. */
  readonly segmentEnd = computed<Vec | null>(() => {
    const mode = this.mode();
    const points = this.points();
    const raw = this.rawCursor();
    if ((mode !== 'line' && mode !== 'points') || !points.length || !raw) return null;
    const locks = this.locks();
    return hasSegmentLock(locks) ? markPoint(points[points.length - 1], raw, locks) : (this.snappedCursor() ?? raw);
  });

  /** L, A, C and P of that segment, or null when no segment is being drawn. */
  readonly measures = computed<SegmentMeasures | null>(() => {
    const end = this.segmentEnd();
    const points = this.points();
    return end ? segmentMeasures(points[points.length - 1], end) : null;
  });

  /** Something is being drawn (a first point is down). */
  readonly active = computed(() => this.mode() !== null && this.points().length > 0);

  setLock(key: keyof SegmentLocks, value: number | null): void {
    this.locks.update((locks) => ({ ...locks, [key]: value }));
  }

  /** Back to waiting for the first point, with every lock off. */
  reset(): void {
    this.points.set([]);
    this.locks.set(noSegmentLocks);
  }
}

const draftsByEditor = new WeakMap<EditorStateService, CadLineDraft>();

export function cadLineDraftFor(state: EditorStateService): CadLineDraft {
  let draft = draftsByEditor.get(state);
  if (!draft) {
    draft = new CadLineDraft();
    draftsByEditor.set(state, draft);
  }
  return draft;
}
