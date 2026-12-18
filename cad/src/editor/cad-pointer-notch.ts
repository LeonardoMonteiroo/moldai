// Marcar Pique on the table: a double click on the outline marks a notch, snapping to nearby control
// points. A double click on an existing notch changes its icon or removes it.
import type { Vec } from './pattern-geometry';
import type { PatternPanel } from './pattern-model';
import { type CadPointerContext, type CadPointerDown, type CadPointerDrag, commitPanelChange, findVisiblePanel } from './cad-pointer-context';
import { findNearestControlPoint } from './tool-align-pick';
import { edgeParameterAt } from './tool-edge-hit';
import { notchStyleFromSettings, toggleNotch, toggleNotchAtPoint, withNotchStyle } from './tool-notch';

/** How close (screen pixels) a double click must be to a control point to count as on it. */
const pointReachPx = 9;

type NotchTarget = { panel: PatternPanel; pointIndex: number } | { panel: PatternPanel; notchIndex: number } | { panel: PatternPanel; edge: number };

/** Existing marks and nearby control points take precedence over the outline. */
function notchTargetOf(ctx: CadPointerContext, down: CadPointerDown): NotchTarget | null {
  const doc = ctx.state.doc();
  const hitPanel = findVisiblePanel(doc, down.hit.panelId);
  if (hitPanel && down.hit.kind === 'point' && down.hit.index !== undefined && down.hit.index < hitPanel.points.length) {
    return { panel: hitPanel, pointIndex: down.hit.index };
  }
  if (hitPanel && down.hit.kind === 'notch' && down.hit.index !== undefined && down.hit.index < hitPanel.notches.length) {
    return { panel: hitPanel, notchIndex: down.hit.index };
  }
  const point = nearestPanelPoint(ctx, down.world, hitPanel);
  if (point) return point;
  const edge = down.hit.index;
  return hitPanel && down.hit.kind === 'edge' && edge !== undefined && edge >= 0 && edge < hitPanel.points.length
    ? { panel: hitPanel, edge }
    : null;
}

function nearestPanelPoint(ctx: CadPointerContext, world: Vec, hitPanel?: PatternPanel): NotchTarget | null {
  const doc = ctx.state.doc();
  const found = findNearestControlPoint(hitPanel ? { ...doc, panels: [hitPanel] } : doc, world, pointReachPx / ctx.state.view().scale, { lines: false });
  if (!found || found.ref.kind !== 'panel') return null;
  const panel = findVisiblePanel(doc, found.ref.panelId);
  return panel ? { panel, pointIndex: found.ref.index } : null;
}

export function downNotchGestureTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const target = notchTargetOf(ctx, down);
  if (!target) {
    const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
    ctx.state.selection.set(panel ? { kind: 'panel', panelId: panel.id } : { kind: 'none' });
    return null;
  }
  if ('pointIndex' in target) ctx.state.selection.set({ kind: 'point', panelId: target.panel.id, index: target.pointIndex });
  else ctx.state.selection.set({ kind: 'panel', panelId: target.panel.id });
  // The first click only selects; the second of a double click marks, changes or removes the notch.
  if (down.clicks !== 2) return null;
  const style = notchStyleFromSettings(ctx.state.settings);
  commitPanelChange(ctx, target.panel, (panel) => {
    if ('pointIndex' in target) return toggleNotchAtPoint(panel, target.pointIndex, style);
    if ('notchIndex' in target) return toggleNotch(panel, target.notchIndex, style);
    const t = edgeParameterAt(panel, target.edge, down.world, 0);
    return { ...panel, notches: [...panel.notches, withNotchStyle({ edge: target.edge, t }, style)] };
  });
  return null;
}
