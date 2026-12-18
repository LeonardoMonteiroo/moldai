// Alinhar Pontos ("Aplicar" in the options panel): puts two points of a panel on the same horizontal
// or vertical line. The editor selects one thing at a time, so the button works on the selected edge
// (its end point lines up with its first point) or on the selected point (it lines up with the point
// before it).
import { roundVec } from './pattern-geometry';
import type { PatternPanel } from './pattern-model';
import type { AlignDirection } from './cad-tool-settings';

export function alignPointWith(panel: PatternPanel, moving: number, reference: number, direction: AlignDirection): PatternPanel {
  const from = panel.points[reference];
  const point = panel.points[moving];
  if (!from || !point || moving === reference) return panel;
  const to = direction === 'horizontal' ? { x: point.x, y: from.y } : { x: from.x, y: point.y };
  return { ...panel, points: panel.points.map((p, i) => (i === moving ? roundVec(to) : p)) };
}

/** The selected edge's end point lines up with its first point. */
export function alignEdge(panel: PatternPanel, edge: number, direction: AlignDirection): PatternPanel {
  return alignPointWith(panel, (edge + 1) % panel.points.length, edge, direction);
}

/** The selected point lines up with the point before it. */
export function alignPointWithPrevious(panel: PatternPanel, index: number, direction: AlignDirection): PatternPanel {
  const n = panel.points.length;
  return alignPointWith(panel, index, (index - 1 + n) % n, direction);
}
