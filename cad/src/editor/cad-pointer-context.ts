// What every tool module receives from the pointer controller: the editor state, the overlay
// signals the canvas draws, snapping, and the first pick of two-click tools.
import type { WritableSignal } from '@angular/core';
import type { Vec } from './pattern-geometry';
import type { PatternDocument, PatternPanel } from './pattern-model';
import type { EditorStateService } from './editor-state.service';
import type { CadLineDraft } from './cad-line-draft';
import type { CadTextEdit } from './cad-text-edit';
import type { CadGesturePreview } from './cad-gesture-preview';

/** What the pointer landed on, read from data-* attributes the canvas puts on its shapes. */
export interface CadHit {
  kind: 'panel' | 'point' | 'control' | 'midpoint' | 'edge' | 'notch' | 'text' | 'empty';
  panelId?: string;
  textId?: string;
  index?: number;
}

/** One pointer press, already converted to table coordinates. */
export interface CadPointerDown {
  screen: Vec;
  world: Vec;
  hit: CadHit;
  /** 2 on a double click. */
  clicks: number;
}

/** A press that keeps going until the pointer is released. */
export interface CadPointerDrag {
  move(world: Vec, screen: Vec): void;
  /** Pointer released. */
  end(): void;
  /** Interrupted (pinch started, Escape). */
  cancel(): void;
}

export interface CadShapePreview {
  shape: 'rectangle' | 'ellipse';
  from: Vec;
  to: Vec;
}

/** Fita Métrica line; `label` replaces the plain distance (edge length, Conferência por Aproximação). */
export interface CadMeasureOverlay {
  from: Vec;
  to: Vec;
  label?: string;
}

export interface CadPointRef {
  panelId: string;
  index: number;
}

/** A point of a loose construction line. */
export interface CadLinePointRef {
  lineId: string;
  index: number;
}

export interface CadEdgeRef {
  panelId: string;
  edge: number;
}

/** First click of the two-click tools (Alinhar, Copiar Gradação, Aproximação, Unir). */
export interface CadPointerPicks {
  point: CadPointRef | null;
  edge: CadEdgeRef | null;
}

export interface CadPointerContext {
  readonly state: EditorStateService;
  readonly draft: WritableSignal<Vec[]>;
  readonly shapePreview: WritableSignal<CadShapePreview | null>;
  readonly measure: WritableSignal<CadMeasureOverlay | null>;
  readonly picks: CadPointerPicks;
  /** The line being drawn with Linha, Curva, Mão Livre or Marcar Pontos (its points are `draft`). */
  readonly lineDraft: CadLineDraft;
  /** The text box open on the table (Texto). */
  readonly textEdit: CadTextEdit;
  /**
   * What the active tool previews before the person confirms (see cad-gesture-preview.ts). Set it with
   * `showPreview`, clear it with `showPreview(null)`; it disappears by itself when the tool changes.
   */
  showPreview(preview: CadGesturePreview | null): void;
  /**
   * Registers state to forget when the person switches tool or presses Escape before confirming
   * ("trocar de ferramenta antes do duplo clique descarta a prévia"). Call it once per gesture; the
   * callback runs at most once.
   */
  discardOnToolChange(forget: () => void): void;
  /** Shift is down (Elipse draws a circle). */
  shiftHeld(): boolean;
  snap(world: Vec, ignore?: CadPointRef | CadLinePointRef): Vec;
  snapDelta(world: Vec, start: Vec): Vec;
}

/**
 * The first pick, while it is still what is selected. Escape or a click elsewhere changes the
 * selection, and with it the pair starts over. Read it before the press changes the selection.
 */
export function pendingEdgePick(ctx: CadPointerContext): CadEdgeRef | null {
  const pick = ctx.picks.edge;
  const selection = ctx.state.selection();
  if (!pick || selection.kind !== 'edge' || selection.panelId !== pick.panelId || selection.edge !== pick.edge) return null;
  return pick;
}

export function pendingPointPick(ctx: CadPointerContext): CadPointRef | null {
  const pick = ctx.picks.point;
  const selection = ctx.state.selection();
  if (!pick || selection.kind !== 'point' || selection.panelId !== pick.panelId || selection.index !== pick.index) return null;
  return pick;
}

/** A tool's reaction to a press; returns the drag that follows, if any. */
export type CadToolDownHandler = (ctx: CadPointerContext, down: CadPointerDown) => CadPointerDrag | null;

/** A panel the pointer can act on: hidden panels are not drawn, so they are never hit. */
export function findVisiblePanel(doc: PatternDocument, panelId: string | undefined): PatternPanel | undefined {
  if (!panelId) return undefined;
  const panel = doc.panels.find((p) => p.id === panelId);
  return panel && !panel.hidden ? panel : undefined;
}

/** Applies a change to one panel as one undo step. Locked panels can be selected but not edited. */
export function commitPanelChange(ctx: CadPointerContext, panel: PatternPanel, change: (p: PatternPanel) => PatternPanel): boolean {
  if (panel.locked) return false;
  const doc = ctx.state.doc();
  ctx.state.commit({ ...doc, panels: doc.panels.map((p) => (p.id === panel.id ? change(p) : p)) });
  return true;
}

/** A drag that edits the document live and becomes one undo step when released. */
export function gestureDrag(ctx: CadPointerContext, move: (world: Vec, screen: Vec) => void): CadPointerDrag {
  ctx.state.beginGesture();
  return {
    move,
    end: () => ctx.state.endGesture(),
    cancel: () => ctx.state.endGesture(),
  };
}

/** Moves the view with the pointer (middle button, Space, or pressing on the empty table). */
export function panDrag(ctx: CadPointerContext, startScreen: Vec): CadPointerDrag {
  let last = startScreen;
  return {
    move: (_world, screen) => {
      ctx.state.panBy(screen.x - last.x, screen.y - last.y);
      last = screen;
    },
    end: () => undefined,
    cancel: () => undefined,
  };
}

/** Pressing outside every panel: clear the selection and pan the table. */
export function deselectAndPan(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag {
  ctx.state.selection.set({ kind: 'none' });
  return panDrag(ctx, down.screen);
}
