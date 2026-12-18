// Pence on the table: click a reference control point, slide the pointer along one of the two edges
// that meet there (the wedge of the dart follows it) and click again to confirm. Pressing on the point
// and dragging along the edge also works: the dart is made when the button is released. Escape or
// another tool drops the reference. The maths are in tool-dart-gesture.ts; "Abrir painel" (options)
// decides between cutting the wedge out of the panel (insertDart) and only marking its legs.
import { type Vec, distance, formatCm, sub } from './pattern-geometry';
import { insertDart } from './pattern-operations';
import type { CadGesturePreview } from './cad-gesture-preview';
import {
  type CadPointRef,
  type CadPointerContext,
  type CadPointerDown,
  type CadPointerDrag,
  commitPanelChange,
  findVisiblePanel,
  pendingPointPick,
} from './cad-pointer-context';
import { distanceFromReference, dartPlacementFromPointer, markDartLegs } from './tool-dart-gesture';
import { findNearestControlPoint } from './tool-align-pick';

/** How close (screen pixels) a click must be to a control point to pick it as the reference. */
const pointReachPx = 9;
/** A press on the reference becomes a drag along the edge after this many screen pixels. */
const dragStartPx = 4;

/** The pointer position the canvas keeps (CadPointerController.cursor); absent in a bare test context. */
type ContextWithCursor = CadPointerContext & { readonly cursor?: () => Vec | null };

export function downDartGestureTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const doc = ctx.state.doc();
  const reference = pendingReference(ctx);
  const point = findNearestControlPoint(doc, down.world, pointReachPx / ctx.state.view().scale, { lines: false, skipLocked: true });
  const picked = point && point.ref.kind === 'panel' ? point.ref : null;
  // A second click that is not on a control point confirms the dart where the pointer is.
  if (reference && !picked) {
    confirmDart(ctx, reference, down.world);
    return null;
  }
  const panel = findVisiblePanel(doc, picked?.panelId ?? down.hit.panelId);
  if (!picked || !panel) {
    forgetReference(ctx);
    ctx.state.selection.set(panel ? { kind: 'panel', panelId: panel.id } : { kind: 'none' });
    return null;
  }
  if (reference && reference.panelId === picked.panelId && reference.index === picked.index) {
    forgetReference(ctx);
    return null;
  }
  return pickReference(ctx, { panelId: picked.panelId, index: picked.index }, down);
}

/** The reference point picked by an earlier click, while it is still the selection. */
function pendingReference(ctx: CadPointerContext): CadPointRef | null {
  const pick = pendingPointPick(ctx);
  return pick && findVisiblePanel(ctx.state.doc(), pick.panelId) ? pick : null;
}

function forgetReference(ctx: CadPointerContext): void {
  ctx.picks.point = null;
  ctx.showPreview(null);
}

function pickReference(ctx: CadPointerContext, reference: CadPointRef, down: CadPointerDown): CadPointerDrag {
  ctx.picks.point = reference;
  ctx.state.selection.set({ kind: 'point', panelId: reference.panelId, index: reference.index });
  ctx.discardOnToolChange(() => forgetReference(ctx));
  ctx.showPreview(followingPreview(ctx as ContextWithCursor, reference, down.world));
  let dragged = false;
  let last = down.world;
  return {
    move: (world, screen) => {
      if (!dragged && distance(screen, down.screen) < dragStartPx) return;
      dragged = true;
      last = world;
    },
    end: () => {
      if (dragged) confirmDart(ctx, reference, last);
    },
    cancel: () => undefined,
  };
}

function confirmDart(ctx: CadPointerContext, reference: CadPointRef, world: Vec): void {
  const doc = ctx.state.doc();
  const panel = findVisiblePanel(doc, reference.panelId);
  forgetReference(ctx);
  if (!panel || panel.locked || reference.index >= panel.points.length) return;
  const { settings } = ctx.state;
  const [width, depth] = [settings.dartWidthCm(), settings.dartDepthCm()];
  const wedge = dartPlacementFromPointer(panel, reference.index, sub(world, panel.position), width, depth);
  if (!wedge) return;
  if (settings.dartOpensPanel()) commitPanelChange(ctx, panel, (p) => insertDart(p, wedge.edge, wedge.t, width, depth, doc.baseSize));
  else ctx.state.commit(markDartLegs(doc, panel.id, wedge));
  ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
}

/**
 * The preview that follows the pointer. Its parts are getters over the pointer signal, so the canvas
 * (which reads them while drawing) redraws on every move even though no press is going on, which
 * the pointer controller would not report to a tool.
 */
function followingPreview(ctx: ContextWithCursor, reference: CadPointRef, pressedAt: Vec): CadGesturePreview {
  const current = (): CadGesturePreview => dartPreviewAt(ctx, reference, ctx.cursor?.() ?? pressedAt);
  return {
    get lines() {
      return current().lines;
    },
    get points() {
      return current().points;
    },
    get labels() {
      return current().labels;
    },
  };
}

function dartPreviewAt(ctx: CadPointerContext, reference: CadPointRef, pointer: Vec): CadGesturePreview {
  const panel = findVisiblePanel(ctx.state.doc(), reference.panelId);
  const origin = panel?.position ?? { x: 0, y: 0 };
  const refAt = panel?.points[reference.index];
  if (!panel || !refAt) return { lines: [] };
  const { settings } = ctx.state;
  const wedge = dartPlacementFromPointer(panel, reference.index, sub(pointer, origin), settings.dartWidthCm(), settings.dartDepthCm());
  const toTable = (p: Vec): Vec => ({ x: p.x + origin.x, y: p.y + origin.y });
  const points = [{ at: toTable(refAt), style: 'ref' as const }];
  if (!wedge) return { lines: [], points };
  return {
    lines: [
      { points: [toTable(wedge.left), toTable(wedge.apex), toTable(wedge.right)], style: 'result' },
      { points: [toTable(wedge.left), toTable(wedge.right)], style: 'band' },
    ],
    points,
    labels: [{ at: toTable(wedge.apex), text: formatCm(distanceFromReference(panel, reference.index, wedge)) }],
  };
}
