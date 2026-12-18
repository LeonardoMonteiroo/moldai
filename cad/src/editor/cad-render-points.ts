// The small squares on a panel's outline: filled at corners, hollow on smooth points inside a curve,
// red on points that are somewhere else in some size (Gradação).
import type { Vec } from './pattern-geometry';
import type { PatternPanel } from './pattern-model';
import { isPointGraded } from './pattern-grade-offsets';

export interface PanelPointMark extends Vec {
  /** Index of the point in the panel (the canvas reads it from data-index, so it survives hiding some marks). */
  index: number;
  /** True when both edges meeting here are curved, so the point lies inside a curve (hollow square). */
  smooth: boolean;
  /** True when the point moves between sizes (drawn red). */
  graded: boolean;
}

export function panelPointMarks(panel: PatternPanel): PanelPointMark[] {
  const n = panel.points.length;
  return panel.points.map((p, i) => ({
    index: i,
    x: p.x + panel.position.x,
    y: p.y + panel.position.y,
    smooth: !!panel.curves[i] && !!panel.curves[(i - 1 + n) % n],
    graded: isPointGraded(panel, i),
  }));
}

/** Esconder pontos: only the corners stay; the points inside a curve go. */
export function visiblePointMarks(marks: PanelPointMark[], hidePoints: boolean): PanelPointMark[] {
  return hidePoints ? marks.filter((mark) => !mark.smooth) : marks;
}
