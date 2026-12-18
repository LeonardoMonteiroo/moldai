// Run with `npm test`. Estender Linha and Alinhar Pontos move one point under a rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rectanglePanel } from './pattern-model';
import { setCurve } from './pattern-operations';
import { extendPointAlongStraightEdge } from './tool-extend';
import { alignPointTo } from './tool-align';

test('extending keeps the point on the edge line the pointer is closest to', () => {
  const panel = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  // Point 1 (20, 0): dragged right and a bit down stays on the top edge's line.
  assert.deepEqual(extendPointAlongStraightEdge(panel, 1, { x: 26, y: 1 }), { x: 26, y: 0 });
  // Dragged up stays on the right edge's line.
  assert.deepEqual(extendPointAlongStraightEdge(panel, 1, { x: 21, y: -5 }), { x: 20, y: -5 });
});

test('a point between two curved edges cannot be extended', () => {
  let panel = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  panel = setCurve(setCurve(panel, 0, { x: 10, y: -2 }), 1, { x: 22, y: 5 });
  assert.equal(extendPointAlongStraightEdge(panel, 1, { x: 26, y: 1 }), null);
});

test('aligning copies the reference y (horizontal) or x (vertical)', () => {
  const panel = { ...rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }) };
  const tilted = { ...panel, points: panel.points.map((p, i) => (i === 2 ? { x: 21, y: 12 } : p)) };
  assert.deepEqual(alignPointTo(tilted, 3, 2, 'horizontal').points[2], { x: 21, y: 10 });
  assert.deepEqual(alignPointTo(tilted, 1, 2, 'vertical').points[2], { x: 20, y: 12 });
});
