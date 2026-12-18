// Alinhar Pontos: puts a second point on the same horizontal or vertical line as the first.
import type { PatternPanel } from './pattern-model';
import { movePoint } from './pattern-operations';

/**
 * "horizontal" copies the reference's y (both points end on one horizontal line); "vertical"
 * copies its x. Only `movingIndex` moves.
 */
export function alignPointTo(
  panel: PatternPanel,
  referenceIndex: number,
  movingIndex: number,
  direction: 'horizontal' | 'vertical',
): PatternPanel {
  const reference = panel.points[referenceIndex];
  const moving = panel.points[movingIndex];
  if (!reference || !moving || referenceIndex === movingIndex) return panel;
  const to = direction === 'horizontal' ? { x: moving.x, y: reference.y } : { x: reference.x, y: moving.y };
  return movePoint(panel, movingIndex, to);
}
