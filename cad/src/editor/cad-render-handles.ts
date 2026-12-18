// Handles drawn at the four corners of a box (Rotacionar / Redimensionar on a selected panel).
import type { Bounds, Vec } from './pattern-geometry';

/** Size of a handle square on screen, in pixels. */
export const transformHandleSizePx = 8;

/** The four corners of `box`: top-left, top-right, bottom-right, bottom-left. */
export function boundsCornerHandles(box: Bounds): Vec[] {
  return [
    { x: box.minX, y: box.minY },
    { x: box.maxX, y: box.minY },
    { x: box.maxX, y: box.maxY },
    { x: box.minX, y: box.maxY },
  ];
}
