// Dobrar / Desdobrar Painel gesture maths. The pointer goes down inside a panel and drags: the axis is
// a horizontal or vertical line through the pointer (whichever way the drag is mostly going), and the
// part of the panel beyond the axis, in the drag direction, is the part that gets folded away.
// Table coordinates in cm. The panel cut itself is in tool-fold-gesture-clip.ts.
import { type Vec, bounds, reflectAcross } from './pattern-geometry';
import { type PatternPanel, sewingOutline, toTable } from './pattern-model';
import { edgeTableEnds } from './tool-edge-hit';

/** A drag shorter than this (cm) has no direction yet. */
export const foldMinimumDragCm = 0.3;
/** Edges this close (cm) to a perfectly horizontal or vertical line count as lying on it. */
const alignedToleranceCm = 0.01;

export interface FoldAxis {
  /** 'horizontal' means the axis is the line y = at; 'vertical' is x = at. */
  orientation: 'horizontal' | 'vertical';
  at: number;
  /** Which way the folded-away part lies from the axis: -1 towards smaller coordinates, 1 towards larger. */
  removeDirection: -1 | 1;
}

export function foldAxisFromDrag(start: Vec, current: Vec): FoldAxis | null {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < foldMinimumDragCm) return null;
  // Dragging up or down puts the axis across the panel horizontally, and the other way round.
  return Math.abs(dy) >= Math.abs(dx)
    ? { orientation: 'horizontal', at: current.y, removeDirection: dy < 0 ? -1 : 1 }
    : { orientation: 'vertical', at: current.x, removeDirection: dx < 0 ? -1 : 1 };
}

const coordinateOf = (axis: FoldAxis, p: Vec): number => (axis.orientation === 'horizontal' ? p.y : p.x);

/** Positive on the folded-away side of the axis, negative on the side that stays. */
export const removedSideDistance = (axis: FoldAxis, p: Vec): number => axis.removeDirection * (coordinateOf(axis, p) - axis.at);

/** The mirror image of `p` across the axis. */
export function reflectAcrossAxis(axis: FoldAxis, p: Vec): Vec {
  const mirrored = 2 * axis.at - coordinateOf(axis, p);
  return axis.orientation === 'horizontal' ? { x: p.x, y: mirrored } : { x: mirrored, y: p.y };
}

/** Sutherland-Hodgman: the part of a closed polygon on one side of the axis. */
export function clipPolygonToSide(polygon: readonly Vec[], axis: FoldAxis, side: 'removed' | 'kept'): Vec[] {
  const inside = (p: Vec) => (side === 'removed' ? 1 : -1) * removedSideDistance(axis, p);
  const result: Vec[] = [];
  polygon.forEach((current, i) => {
    const previous = polygon[(i + polygon.length - 1) % polygon.length];
    const [dCurrent, dPrevious] = [inside(current), inside(previous)];
    if ((dCurrent >= 0) !== (dPrevious >= 0)) {
      const t = dPrevious / (dPrevious - dCurrent);
      result.push({ x: previous.x + (current.x - previous.x) * t, y: previous.y + (current.y - previous.y) * t });
    }
    if (dCurrent >= 0) result.push(current);
  });
  return result;
}

const panelSewingInTable = (panel: PatternPanel): Vec[] => toTable(panel, sewingOutline(panel).points);

/** The "shadow" of Dobrar: the folded-away part of the panel, mirrored over the axis. Null when nothing is folded away. */
export function foldShadow(panel: PatternPanel, axis: FoldAxis): Vec[] | null {
  const removed = clipPolygonToSide(panelSewingInTable(panel), axis, 'removed');
  return removed.length >= 3 ? removed.map((p) => reflectAcrossAxis(axis, p)) : null;
}

/** The part of the panel that stays, as a flat polygon (the preview of the result). */
export function foldKeptOutline(panel: PatternPanel, axis: FoldAxis): Vec[] | null {
  const kept = clipPolygonToSide(panelSewingInTable(panel), axis, 'kept');
  return kept.length >= 3 ? kept : null;
}

/** The axis as a line crossing the panel, a little longer than it, for the blue guide. */
export function foldGuideLine(panel: PatternPanel, axis: FoldAxis, marginCm = 1): Vec[] {
  const box = bounds(panelSewingInTable(panel));
  return axis.orientation === 'horizontal'
    ? [{ x: box.minX - marginCm, y: axis.at }, { x: box.maxX + marginCm, y: axis.at }]
    : [{ x: axis.at, y: box.minY - marginCm }, { x: axis.at, y: box.maxY + marginCm }];
}

/**
 * Desdobrar: the straight edge to mirror across. It must lie along the drag's orientation and beyond
 * where the drag started (the drag heads for it); the panel's fold edge wins, otherwise the edge
 * closest to the pointer. Null when there is none (the original shows nothing either).
 */
export function findUnfoldEdge(panel: PatternPanel, axis: FoldAxis, dragStart: Vec): number | null {
  const startCoordinate = coordinateOf(axis, dragStart);
  const candidates: { edge: number; coordinate: number }[] = [];
  panel.points.forEach((_, edge) => {
    if (panel.curves[edge]) return;
    const { from, to } = edgeTableEnds(panel, edge);
    const [a, b] = [coordinateOf(axis, from), coordinateOf(axis, to)];
    const along = axis.orientation === 'horizontal' ? [from.x, to.x] : [from.y, to.y];
    // An edge lies on the axis orientation when its own coordinate is constant and it has length.
    if (Math.abs(a - b) > alignedToleranceCm || Math.abs(along[0] - along[1]) < alignedToleranceCm) return;
    if (axis.removeDirection * (a - startCoordinate) <= 0) return;
    candidates.push({ edge, coordinate: a });
  });
  const folded = candidates.find((c) => c.edge === panel.foldEdge);
  if (folded) return folded.edge;
  candidates.sort((c1, c2) => Math.abs(c1.coordinate - axis.at) - Math.abs(c2.coordinate - axis.at));
  return candidates[0]?.edge ?? null;
}

/** The whole panel mirrored across the straight edge `edge`: the preview of Desdobrar. */
export function unfoldShadow(panel: PatternPanel, edge: number): Vec[] {
  const { from, to } = edgeTableEnds(panel, edge);
  return panelSewingInTable(panel).map((p) => reflectAcross(p, from, to));
}
