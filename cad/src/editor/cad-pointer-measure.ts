// Fita Métrica (drag or click two points to measure, click an edge for its length, double click an
// edge to add it to the Conferência de Medidas) and Conferência por Aproximação (click two edges to
// compare their lengths). Both show their result in the measure overlay.
import { type Vec, add, distance } from './pattern-geometry';
import { type PatternPanel, pointOnEdge } from './pattern-model';
import { type CadPointerContext, type CadPointerDown, type CadPointerDrag, findVisiblePanel, pendingEdgePick } from './cad-pointer-context';
import { snapRadiusPx } from './cad-pointer-snap';
import { cadMeasureCheckFor } from './cad-measure-check-state';
import { edgeTableEnds, findEdgeNear, nearestEdgeIndex } from './tool-edge-hit';
import { edgeLengthLabel, measuredEdge, proximityLabel } from './tool-proximity';

/** A press on an edge turns into a distance measurement once the pointer moves this far. */
const measureDragStartPx = 4;

/** Two clicks closer than this (cm) are the same point, not a measurement. */
const sameClickPointCm = 0.01;

/**
 * Fita Métrica. Press and drag, or click two points: the distance shows on the table and the floating
 * "Conferência de Medidas" opens. Clicking an edge shows its length; a double click on an edge adds
 * a row with that segment's length in every size (see cad-measure-check-state.ts).
 */
export function downMeasureTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const check = cadMeasureCheckFor(ctx.state);
  const start = ctx.snap(down.world);
  const onEdge = findEdgeNear(ctx.state.doc().panels, down.world, snapRadiusPx / ctx.state.view().scale);
  let from = start;
  if (onEdge) {
    check.pendingStart = null;
    showEdgeLength(ctx, onEdge.panel, onEdge.edge);
    check.open();
    if (down.clicks === 2) check.addEdge(onEdge.panel, onEdge.edge);
  } else {
    const pending = check.pendingStart;
    if (pending && distance(pending, start) > sameClickPointCm) {
      from = pending;
      check.pendingStart = null;
      check.open();
    } else {
      // First click of a click-click measurement: wait for the second point (or a drag).
      check.pendingStart = start;
      ctx.discardOnToolChange(() => (check.pendingStart = null));
    }
    ctx.measure.set({ from, to: start });
  }
  let moved = false;
  return {
    move: (world, screen) => {
      if (distance(screen, down.screen) < measureDragStartPx) return;
      moved = true;
      check.pendingStart = null;
      ctx.measure.set({ from, to: ctx.snap(world) });
    },
    end: () => {
      if (moved) check.open();
    },
    cancel: () => undefined,
  };
}

export function downProximityTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const doc = ctx.state.doc();
  const panel = findVisiblePanel(doc, down.hit.panelId);
  if (!panel) {
    ctx.state.selection.set({ kind: 'none' });
    ctx.picks.edge = null;
    ctx.measure.set(null);
    return null;
  }
  if (down.hit.kind !== 'edge' && down.hit.kind !== 'notch') {
    ctx.state.selection.set({ kind: 'panel', panelId: panel.id });
    return null;
  }
  const first = pendingEdgePick(ctx);
  const edge = nearestEdgeIndex(panel, down.world);
  ctx.state.selection.set({ kind: 'edge', panelId: panel.id, edge });
  const firstPanel = first ? findVisiblePanel(doc, first.panelId) : undefined;
  if (!first || !firstPanel || first.edge >= firstPanel.points.length || (first.panelId === panel.id && first.edge === edge)) {
    ctx.picks.edge = { panelId: panel.id, edge };
    showEdgeLength(ctx, panel, edge);
    return null;
  }
  const samePanel = firstPanel.id === panel.id;
  ctx.measure.set({
    from: edgeMiddle(firstPanel, first.edge),
    to: edgeMiddle(panel, edge),
    label: proximityLabel(measuredEdge(firstPanel, first.edge, samePanel), measuredEdge(panel, edge, samePanel)),
  });
  ctx.picks.edge = null;
  return null;
}

function showEdgeLength(ctx: CadPointerContext, panel: PatternPanel, edge: number): void {
  ctx.measure.set({ ...edgeTableEnds(panel, edge), label: edgeLengthLabel(measuredEdge(panel, edge, false)) });
}

function edgeMiddle(panel: PatternPanel, edge: number): Vec {
  return add(panel.position, pointOnEdge(panel, edge, 0.5));
}
