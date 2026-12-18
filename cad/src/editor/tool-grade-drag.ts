// Gradação by dragging: the point is dragged to where it should be in the largest size, and the
// step per size is that distance split over the sizes in between.
import type { Vec } from './pattern-geometry';
import type { GradeStep } from './pattern-model';

/**
 * Step per size for a drag of `delta` cm. When the base size is already the largest, the drag
 * shows the smallest size instead (so the step points the other way). null with a single size.
 */
export function gradeStepFromDrag(delta: Vec, sizeCount: number, baseSize: number): GradeStep | null {
  const stepsToLargest = sizeCount - 1 - baseSize;
  const steps = stepsToLargest > 0 ? stepsToLargest : -baseSize;
  if (steps === 0) return null;
  // `|| 0` turns -0 into 0 so a still axis reads as plain zero.
  return { dx: delta.x / steps || 0, dy: delta.y / steps || 0 };
}
