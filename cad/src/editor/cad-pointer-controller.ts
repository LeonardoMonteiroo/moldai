// Mouse, pen and touch on the table. The canvas component forwards its pointer events here; this
// class handles panning and pinch zoom and hands each press to the active tool's module
// (cad-pointer-<tool>.ts). Drawings in progress (draft line, measuring tape, background photo)
// are signals so the canvas can show them.
import { type WritableSignal, computed, signal } from '@angular/core';
import { type Vec, distance } from './pattern-geometry';
import type { CadToolId } from './cad-tools';
import { EditorStateService } from './editor-state.service';
import {
  type CadLinePointRef,
  type CadMeasureOverlay,
  type CadPointRef,
  type CadPointerContext,
  type CadPointerDrag,
  type CadPointerPicks,
  type CadShapePreview,
  type CadToolDownHandler,
  type CadHit,
  panDrag,
} from './cad-pointer-context';
import { type ClickRecord, countClick } from './cad-double-click';
import { snapTableDelta, snapTablePoint } from './cad-pointer-snap';
import { finishLineDraft } from './cad-pointer-line-draw';
import { isShiftHeld } from './cad-pointer-modifiers';
import { type CadLineDraft, cadLineDraftFor } from './cad-line-draft';
import { type CadTextEdit, cadTextEditFor } from './cad-text-edit';
import { CadDigitizeBackground } from './cad-pointer-digitize';
import { createCadToolHandlers } from './cad-pointer-tool-handlers';
import type { CadGesturePreview } from './cad-gesture-preview';
import { pointInPolygon } from './pattern-geometry';
import { cuttingOutline, toTable } from './pattern-model';

// The canvas imports CadHit from here; its definition is in cad-pointer-context.ts.
export type { CadHit } from './cad-pointer-context';

export class CadPointerController implements CadPointerContext {
  /** The line being drawn (Linha, Curva, Mão Livre, Marcar Pontos); the sidebar and canvas read it too. */
  readonly lineDraft: CadLineDraft;
  /** The text box open on the table (Texto). */
  readonly textEdit: CadTextEdit;
  /** Points of that line already fixed, in table coordinates. */
  readonly draft: WritableSignal<Vec[]>;
  /** Where the pointer is, in table coordinates (for the draft line and the status bar). */
  readonly cursor = signal<Vec | null>(null);
  /** Rubber band of the Retângulo/Elipse tools. */
  readonly shapePreview = signal<CadShapePreview | null>(null);
  /** Fita Métrica / Conferência por Aproximação line and its text. */
  readonly measure = signal<CadMeasureOverlay | null>(null);
  readonly picks: CadPointerPicks = { point: null, edge: null };
  /** The panel under the pointer; its control points light up blue while a tool is active. */
  readonly hoverPanelId = signal<string | null>(null);
  private readonly previewState = signal<{ tool: CadToolId; preview: CadGesturePreview } | null>(null);
  /** The tool preview, only while the tool that made it is still the active one. */
  readonly preview = computed<CadGesturePreview | null>(() => {
    const current = this.previewState();
    return current && current.tool === this.state.tool() ? current.preview : null;
  });
  private discarders: (() => void)[] = [];

  private readonly digitize = new CadDigitizeBackground();
  /** Photo laid under the panels by Digitalização de Painéis. */
  readonly backgroundImage = this.digitize.image;

  private readonly toolHandlers: Record<CadToolId, CadToolDownHandler> = createCadToolHandlers(this.digitize);

  private drag: CadPointerDrag | null = null;
  private readonly touches = new Map<number, Vec>();
  private pinch: { distance: number; center: Vec } | null = null;
  /** Tool of the previous press; a different tool forgets the first pick of two-click tools. */
  private lastTool: CadToolId | null = null;

  /** The previous tool press, to tell the second click of a double click. */
  private lastPress: ClickRecord | null = null;

  /** `now` returns milliseconds; tests pass their own clock. */
  constructor(
    readonly state: EditorStateService,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.lineDraft = cadLineDraftFor(state);
    this.textEdit = cadTextEditFor(state);
    this.draft = this.lineDraft.points;
  }


  // ---- Pointer events (screen positions are relative to the canvas) ----

  down(screen: Vec, hit: CadHit, event: { pointerId: number; pointerType: string; button: number; spaceHeld: boolean; detail: number }): void {
    if (event.pointerType === 'touch') {
      this.touches.set(event.pointerId, screen);
      if (this.touches.size === 2) {
        this.cancelDrag();
        this.pinch = this.pinchState();
        return;
      }
    }
    this.cancelDrag();
    if (event.button === 1 || event.spaceHeld) {
      this.drag = panDrag(this, screen);
      return;
    }
    // A click outside the text box only closes it.
    const editingText = this.textEdit.textId() !== null;
    this.textEdit.finish();
    if (editingText) return;
    this.dropStaleLineDraft();
    this.forgetPicksOnToolChange();
    // Counted here (timing + distance), not from event.detail: see cad-double-click.ts.
    const counted = countClick(this.lastPress, { timeMs: this.now(), screen, detail: event.detail });
    this.lastPress = counted.record;
    const down = { screen, world: this.state.toWorld(screen), hit, clicks: counted.clicks };
    this.drag = this.toolHandlers[this.state.tool()](this, down);
  }

  move(screen: Vec, event: { pointerId: number; pointerType: string }): void {
    if (event.pointerType === 'touch' && this.touches.has(event.pointerId)) {
      this.touches.set(event.pointerId, screen);
      if (this.pinch && this.touches.size === 2) return this.movePinch();
    }
    const world = this.state.toWorld(screen);
    this.cursor.set(world);
    this.hoverPanelId.set(this.panelUnder(world));
    this.discardIfToolChanged();
    this.followLineDraft(world);
    this.drag?.move(world, screen);
  }

  up(event: { pointerId: number; pointerType: string }): void {
    if (event.pointerType === 'touch') {
      this.touches.delete(event.pointerId);
      if (this.pinch) {
        if (this.touches.size < 2) this.pinch = null;
        return;
      }
    }
    const drag = this.drag;
    this.drag = null;
    drag?.end();
  }

  wheel(screen: Vec, deltaX: number, deltaY: number, zoomGesture: boolean): void {
    if (zoomGesture) this.state.zoomAt(Math.exp(-deltaY * 0.01), screen);
    else this.state.panBy(-deltaX, -deltaY);
  }

  /** Enter ends the line being drawn (Linha, Curva). */
  finishLine(): void {
    finishLineDraft(this);
  }

  /** Escape drops whatever is being drawn or picked. */
  cancelDraft(): void {
    this.lineDraft.reset();
    this.shapePreview.set(null);
    this.measure.set(null);
    this.forgetPicks();
    this.runDiscarders();
    this.previewState.set(null);
    this.cancelDrag();
  }

  removeLastDraftPoint(): void {
    this.draft.update((points) => points.slice(0, -1));
  }

  // ---- Context for the tool modules ----

  showPreview(preview: CadGesturePreview | null): void {
    this.previewState.set(preview ? { tool: this.state.tool(), preview } : null);
  }

  discardOnToolChange(forget: () => void): void {
    this.discarders.push(forget);
  }

  shiftHeld(): boolean {
    return isShiftHeld();
  }

  snap(world: Vec, ignore?: CadPointRef | CadLinePointRef): Vec {
    return snapTablePoint(world, {
      snapOn: this.state.snap(),
      scale: this.state.view().scale,
      doc: this.state.doc(),
      draftStart: this.draft()[0],
      ignore,
    });
  }

  snapDelta(world: Vec, start: Vec): Vec {
    return snapTableDelta(world, start, this.state.snap());
  }

  // ---- Internals ----

  /** Switching tool with a line half drawn drops that line. */
  private dropStaleLineDraft(): void {
    const mode = this.lineDraft.mode();
    if (mode !== null && mode !== this.state.tool()) {
      this.lineDraft.reset();
      this.lineDraft.mode.set(null);
    }
  }

  /** While Linha or Marcar Pontos waits for the next point, its measures follow the pointer. */
  private followLineDraft(world: Vec): void {
    this.dropStaleLineDraft();
    if (!this.draft().length) return;
    this.lineDraft.rawCursor.set(world);
    this.lineDraft.snappedCursor.set(this.snap(world));
  }

  private forgetPicksOnToolChange(): void {
    const tool = this.state.tool();
    if (tool === this.lastTool) return;
    this.lastTool = tool;
    this.forgetPicks();
    this.measure.set(null);
    this.runDiscarders();
    this.previewState.set(null);
  }

  /** A gesture half done when the tool changes is dropped, even before the next press. */
  private discardIfToolChanged(): void {
    if (this.state.tool() !== this.lastTool && this.discarders.length) this.forgetPicksOnToolChange();
  }

  private runDiscarders(): void {
    const forget = this.discarders;
    this.discarders = [];
    forget.forEach((run) => run());
  }

  private panelUnder(world: Vec): string | null {
    const doc = this.state.doc();
    for (let i = doc.panels.length - 1; i >= 0; i--) {
      const panel = doc.panels[i];
      if (!panel.hidden && pointInPolygon(world, toTable(panel, cuttingOutline(panel)))) return panel.id;
    }
    return null;
  }

  private forgetPicks(): void {
    this.picks.point = null;
    this.picks.edge = null;
  }

  private pinchState(): { distance: number; center: Vec } {
    const [a, b] = [...this.touches.values()];
    return { distance: distance(a, b), center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }

  private movePinch(): void {
    const next = this.pinchState();
    const previous = this.pinch!;
    this.state.panBy(next.center.x - previous.center.x, next.center.y - previous.center.y);
    if (previous.distance > 0) this.state.zoomAt(next.distance / previous.distance, next.center);
    this.pinch = next;
  }

  private cancelDrag(): void {
    const drag = this.drag;
    this.drag = null;
    drag?.cancel();
  }
}
