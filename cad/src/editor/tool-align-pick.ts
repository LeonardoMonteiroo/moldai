// Finding the control point under the pointer from table coordinates, with plain geometry, so the
// tools that pick points (Alinhar Pontos, Estender Linha, Pence, Marcar Pique) do not depend on the
// canvas hit shapes (they vanish when "Esconder pontos" is on, and loose lines have none).
import { type Vec, distance } from './pattern-geometry';
import { type PatternDocument, toTable } from './pattern-model';

/** A point of a panel outline, or of a loose construction line. */
export type ControlPointRef =
  | { kind: 'panel'; panelId: string; index: number }
  | { kind: 'line'; lineId: string; index: number };

export interface ControlPointHit {
  ref: ControlPointRef;
  /** Where the point is, in table coordinates. */
  at: Vec;
}

export interface ControlPointSearch {
  /** Look at panel points (default true). */
  panels?: boolean;
  /** Look at loose line points (default true). */
  lines?: boolean;
  /** Ignore points of locked panels, which cannot be edited (default false). */
  skipLocked?: boolean;
}

/**
 * The point closest to `world` within `radiusCm`. Loose lines are drawn under the panels, so on a tie
 * the panel point (and, among equals, the one drawn last) wins.
 */
export function findNearestControlPoint(doc: PatternDocument, world: Vec, radiusCm: number, search: ControlPointSearch = {}): ControlPointHit | null {
  let best: ControlPointHit | null = null;
  let bestDistance = radiusCm;
  const consider = (ref: ControlPointRef, at: Vec) => {
    const d = distance(at, world);
    if (d <= bestDistance) {
      best = { ref, at };
      bestDistance = d;
    }
  };
  if (search.lines !== false) {
    for (const line of doc.lines) line.points.forEach((at, index) => consider({ kind: 'line', lineId: line.id, index }, at));
  }
  if (search.panels !== false) {
    for (const panel of doc.panels) {
      if (panel.hidden || (search.skipLocked && panel.locked)) continue;
      toTable(panel, panel.points).forEach((at, index) => consider({ kind: 'panel', panelId: panel.id, index }, at));
    }
  }
  return best;
}

/** Where a referenced point is now, in table coordinates (null when the panel or line is gone). */
export function controlPointPosition(doc: PatternDocument, ref: ControlPointRef): Vec | null {
  if (ref.kind === 'line') return doc.lines.find((l) => l.id === ref.lineId)?.points[ref.index] ?? null;
  const panel = doc.panels.find((p) => p.id === ref.panelId);
  const point = panel?.points[ref.index];
  return panel && point ? { x: point.x + panel.position.x, y: point.y + panel.position.y } : null;
}

export function sameControlPoint(a: ControlPointRef, b: ControlPointRef): boolean {
  if (a.kind === 'line' && b.kind === 'line') return a.lineId === b.lineId && a.index === b.index;
  if (a.kind === 'panel' && b.kind === 'panel') return a.panelId === b.panelId && a.index === b.index;
  return false;
}
