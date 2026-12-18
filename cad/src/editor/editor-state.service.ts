import { Injectable, computed, inject, signal } from '@angular/core';
import { type Vec, mergeBounds } from './pattern-geometry';
import { lineBoundsList } from './pattern-lines';
import { type ConstructionLine, type PatternDocument, type PatternPanel, emptyPatternDocument, panelTableBounds } from './pattern-model';
import { PatternHistory } from './pattern-history';
import { type CadToolId, isToolAvailable } from './cad-tools';
import { createActiveToolSignal } from './cad-active-tool';
import { CadDisplayOptions } from './cad-display-options';
import { CadToolSettings } from './cad-tool-settings';
import { type ViewportSize, fitSheetView, panViewBy, pixelsPerCmAt100, zoomViewAt } from './cad-view-math';
import { type SheetSize, printSheetSize } from './cad-sheet-bounds';

export type CadSelection =
  | { kind: 'none' }
  | { kind: 'panel'; panelId: string }
  | { kind: 'point'; panelId: string; index: number }
  | { kind: 'edge'; panelId: string; edge: number }
  | { kind: 'text'; textId: string }
  | { kind: 'line'; lineId: string };

/** How the table is shown: `scale` screen pixels per centimetre, and where the table's origin sits on screen. */
export interface CadView {
  scale: number;
  x: number;
  y: number;
}

const autosaveDelayMs = 400;

/** One editor session for one molde. Provided by the editor page, so it ends when the page closes. */
@Injectable()
export class EditorStateService {
  private readonly host = window.moldaiCad;
  private readonly history = new PatternHistory<PatternDocument>();
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private gestureStart: PatternDocument | null = null;

  readonly doc = signal<PatternDocument>(this.host.initial);
  readonly selection = signal<CadSelection>({ kind: 'none' });
  /** Setting a tool that is not available (Encaixe module) does nothing; see cad-active-tool.ts. */
  readonly tool = createActiveToolSignal('select');
  readonly view = signal<CadView>({ scale: pixelsPerCmAt100 * 0.5, x: 80, y: 60 });
  /** What is shown (rulers, guides, size lines...). */
  readonly display = new CadDisplayOptions();
  /** Values of each tool's options panel. */
  readonly settings = new CadToolSettings();
  readonly snap = this.display.snap;
  readonly grid = this.display.grid;
  /** Panels copied with ⌘C / ⌘X, pasted with ⌘V. */
  readonly clipboard = signal<PatternPanel[]>([]);
  readonly saveState = signal<'saved' | 'saving' | 'failed'>('saved');
  /** Revision counter so undo/redo buttons refresh (the history itself is not a signal). */
  private readonly revision = signal(0);

  /** Tool settings, in cm (shortcuts to the same signals in `settings`). */
  readonly allowanceCm = this.settings.allowanceCm;
  readonly hemCm = this.settings.hemCm;
  readonly dartWidthCm = this.settings.dartWidthCm;
  readonly dartDepthCm = this.settings.dartDepthCm;

  readonly canUndo = computed(() => (this.revision(), this.history.canUndo));
  readonly canRedo = computed(() => (this.revision(), this.history.canRedo));
  readonly zoomPercent = computed(() => Math.round((this.view().scale / pixelsPerCmAt100) * 100));

  readonly patternName = signal(this.host.name);
  readonly printSheet = signal<SheetSize>(printSheetSize(undefined));
  readonly selectedLine = computed<ConstructionLine | null>(() => {
    const selection = this.selection();
    return selection.kind === 'line' ? (this.doc().lines.find((line) => line.id === selection.lineId) ?? null) : null;
  });

  readonly selectedPanel = computed<PatternPanel | null>(() => {
    const selection = this.selection();
    if (selection.kind === 'none' || selection.kind === 'text' || selection.kind === 'line') return null;
    return this.doc().panels.find((panel) => panel.id === selection.panelId) ?? null;
  });

  /** Picks a tool; false (and nothing changes) when the tool is not available. */
  setTool(id: CadToolId): boolean {
    this.tool.set(id);
    return isToolAvailable(id);
  }

  /** A complete change: remembered for undo and saved. */
  commit(next: PatternDocument): void {
    if (next === this.doc()) return;
    this.history.record(this.doc());
    this.doc.set(next);
    this.afterChange();
  }

  /** Dragging: call begin once, update on every move, end when the pointer is released. */
  beginGesture(): void {
    this.gestureStart = this.doc();
  }

  updateGesture(next: PatternDocument): void {
    this.doc.set(next);
  }

  endGesture(): void {
    if (this.gestureStart && this.gestureStart !== this.doc()) {
      this.history.record(this.gestureStart);
      this.afterChange();
    }
    this.gestureStart = null;
  }

  receiveDrawing(doc: PatternDocument): void {
    clearTimeout(this.saveTimer);
    this.history.record(this.doc());
    this.doc.set(doc);
    this.keepSelectionValid();
    this.revision.update(r=>r+1);
    this.saveState.set('saved');
  }

  undo(): void {
    const previous = this.history.undo(this.doc());
    if (!previous) return;
    this.doc.set(previous);
    this.keepSelectionValid();
    this.afterChange();
  }

  redo(): void {
    const next = this.history.redo(this.doc());
    if (!next) return;
    this.doc.set(next);
    this.keepSelectionValid();
    this.afterChange();
  }

  // ---- View ----

  toWorld(screen: Vec): Vec {
    const { scale, x, y } = this.view();
    return { x: (screen.x - x) / scale, y: (screen.y - y) / scale };
  }

  /** Zooms keeping the point under `anchor` still; the scale stays inside 1%–500%. */
  zoomAt(factor: number, anchor: Vec): void {
    this.view.update((v) => zoomViewAt(v, factor, anchor));
  }

  setZoomPercent(percent: number, viewport: ViewportSize): void {
    const center = { x: viewport.width / 2, y: viewport.height / 2 };
    this.zoomAt((pixelsPerCmAt100 * percent) / 100 / this.view().scale, center);
  }

  panBy(dx: number, dy: number): void {
    this.view.update((v) => panViewBy(v, dx, dy));
  }

  /** ⌘0 / "Ajustar": the whole sheet (print area) on screen, centred. `insetPx` = band under the rulers. */
  fitSheet(viewport: ViewportSize, insetPx = 0): void {
    if (viewport.width <= 0 || viewport.height <= 0) return;
    this.view.set(fitSheetView(this.printSheet(), viewport, insetPx));
  }

  /**
   * Opening a molde: real size (100%) with the first corner of the drawing near the top-left, as the
   * original does. ⌘0 fits the whole sheet; "Reorganizar Painéis" fits the panels.
   */
  showAtRealSize(): void {
    const all = mergeBounds([...this.doc().panels.map(panelTableBounds), ...lineBoundsList(this.doc())]);
    if (!all) return;
    const margin = 24;
    this.view.set({ scale: pixelsPerCmAt100, x: margin - all.minX * pixelsPerCmAt100, y: margin - all.minY * pixelsPerCmAt100 });
  }

  /** Frames every panel (not the sheet) in the visible area, with a margin; used after "Reorganizar Painéis". */
  fitToContent(viewport: { width: number; height: number }): void {
    const all = mergeBounds([...this.doc().panels.map(panelTableBounds), ...lineBoundsList(this.doc()), ...this.doc().texts.map((t) => ({ minX: t.position.x, minY: t.position.y - t.size, maxX: t.position.x + t.size * 4, maxY: t.position.y }))]);
    if (!all || viewport.width <= 0) {
      this.view.set({ scale: pixelsPerCmAt100 * 0.5, x: 60, y: 60 });
      return;
    }
    const margin = Math.min(48, viewport.width / 8, viewport.height / 8);
    const width = Math.max(all.maxX - all.minX, 1);
    const height = Math.max(all.maxY - all.minY, 1);
    const fitted = Math.min((viewport.width - margin * 2) / width, (viewport.height - margin * 2) / height, pixelsPerCmAt100 * 2);
    const scale = Math.max(fitted, pixelsPerCmAt100 * 0.05);
    this.view.set({
      scale,
      x: (viewport.width - width * scale) / 2 - all.minX * scale,
      y: (viewport.height - height * scale) / 2 - all.minY * scale,
    });
  }

  // ---- Internals ----

  private keepSelectionValid(): void {
    const selection = this.selection();
    if (selection.kind === 'text') {
      if (!this.doc().texts.some((t) => t.id === selection.textId)) this.selection.set({ kind: 'none' });
      return;
    }
    if (selection.kind === 'line') {
      if (!this.doc().lines.some((l) => l.id === selection.lineId)) this.selection.set({ kind: 'none' });
      return;
    }
    if (selection.kind === 'none') return;
    const panel = this.doc().panels.find((p) => p.id === selection.panelId);
    if (!panel) this.selection.set({ kind: 'none' });
    else if (selection.kind === 'point' && selection.index >= panel.points.length) this.selection.set({ kind: 'panel', panelId: panel.id });
    else if (selection.kind === 'edge' && selection.edge >= panel.points.length) this.selection.set({ kind: 'panel', panelId: panel.id });
  }

  private afterChange(): void {
    this.revision.update((r) => r + 1);
    this.host.dirty();
    this.saveState.set('saving');
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), autosaveDelayMs);
  }

  saveNow(): void {
    clearTimeout(this.saveTimer);
    if (this.saveState() === 'saved') return;
    const doc = this.doc();
    this.host.save(doc).then(ok => {
      if (this.doc() === doc) this.saveState.set(ok ? 'saved' : 'failed');
    });
  }
}
