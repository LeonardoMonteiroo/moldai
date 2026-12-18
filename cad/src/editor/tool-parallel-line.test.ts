// Run with `npm test`. Linhas Paralelas: the new line is exactly Distância away, same length, on the dragged side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance } from './pattern-geometry';
import { emptyPatternDocument, rectanglePanel } from './pattern-model';
import { setCurve } from './pattern-operations';
import { findStraightSegmentNear, parallelSegment } from './tool-parallel-line';
import { createCurveLine, createLine } from './pattern-lines';

const horizontal = { from: { x: 0, y: 0 }, to: { x: 10, y: 0 } };

test('the parallel of a horizontal 10 cm line at 1 cm is 1 cm below when the pointer is below', () => {
  const parallel = parallelSegment(horizontal, 1, { x: 5, y: 4 });
  assert.deepEqual(parallel, { from: { x: 0, y: 1 }, to: { x: 10, y: 1 } });
  assert.equal(distance(parallel!.from, parallel!.to), 10);
});

test('the side follows the drag: pointer above gives a line 1 cm above', () => {
  assert.deepEqual(parallelSegment(horizontal, 1, { x: 5, y: -3 }), { from: { x: 0, y: -1 }, to: { x: 10, y: -1 } });
});

test('a slanted line is offset exactly Distância perpendicular to itself', () => {
  const slanted = { from: { x: 0, y: 0 }, to: { x: 3, y: 4 } };
  const parallel = parallelSegment(slanted, 2, { x: 10, y: 0 });
  assert.ok(parallel);
  // Perpendicular offset of 2 cm: the shift is orthogonal to the direction and 2 cm long.
  const shift = { x: parallel.from.x, y: parallel.from.y };
  assert.ok(Math.abs(shift.x * 3 + shift.y * 4) < 1e-9);
  assert.ok(Math.abs(Math.hypot(shift.x, shift.y) - 2) < 1e-9);
  assert.ok(Math.abs(distance(parallel.from, parallel.to) - 5) < 1e-9);
});

test('no side, no distance or no length means no parallel', () => {
  assert.equal(parallelSegment(horizontal, 1, { x: 5, y: 0.01 }), null);
  assert.equal(parallelSegment(horizontal, 0, { x: 5, y: 4 }), null);
  assert.equal(parallelSegment({ from: { x: 1, y: 1 }, to: { x: 1, y: 1 } }, 1, { x: 5, y: 4 }), null);
});

test('a press near a loose line picks its segment; a panel edge and a loose line compete by distance', () => {
  const doc = { ...emptyPatternDocument(), lines: [createLine([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }])] };
  assert.deepEqual(findStraightSegmentNear(doc, { x: 10.1, y: 6 }, 0.5), { from: { x: 10, y: 0 }, to: { x: 10, y: 10 } });
  assert.equal(findStraightSegmentNear(doc, { x: 5, y: 5 }, 0.5), null);
  const withPanel = { ...doc, panels: [rectanglePanel('A', 20, 20, { x: 0, y: 20 })] };
  assert.deepEqual(findStraightSegmentNear(withPanel, { x: 10, y: 20.1 }, 0.5), { from: { x: 0, y: 20 }, to: { x: 20, y: 20 } });
});

test('curved edges and smooth curves are not straight lines', () => {
  const curved = setCurve(rectanglePanel('A', 20, 20, { x: 0, y: 0 }), 0, { x: 10, y: -4 });
  assert.equal(findStraightSegmentNear({ ...emptyPatternDocument(), panels: [curved] }, { x: 10, y: 0 }, 0.5), null);
  const smooth = createCurveLine([{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 10, y: 0 }]);
  assert.equal(findStraightSegmentNear({ ...emptyPatternDocument(), lines: [smooth] }, { x: 2.5, y: 2.5 }, 0.5), null);
});
