// Run with `npm test`. Bainha preview: the flap grows outward only, as deep as Largura x Dobras.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bounds } from './pattern-geometry';
import { rectanglePanel } from './pattern-model';
import { hemFlapForPointer } from './tool-hem-gesture';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

// 20 x 40 at (5, 5): edge 2 is the bottom, y = 45 on the table.
const skirt = () => rectanglePanel('Saia', 20, 40, { x: 5, y: 5 });

test('dragging below the bottom edge shows a flap of width x folds (3 x 2 = 6 cm) with one inner fold line', () => {
  const flap = hemFlapForPointer(skirt(), 2, { x: 15, y: 48 }, { hemCm: 3, folds: 2 });
  assert.ok(flap);
  near(flap.depthCm, 6);
  const box = bounds(flap.band);
  near(box.minY, 45);
  near(box.maxY, 51);
  near(box.minX, 5);
  near(box.maxX, 25);
  assert.equal(flap.foldLines.length, 1);
  near(flap.foldLines[0][0].y, 48);
});

test('dragging into the panel, or staying on the edge, shows no flap', () => {
  assert.equal(hemFlapForPointer(skirt(), 2, { x: 15, y: 40 }, { hemCm: 3, folds: 2 }), null);
  assert.equal(hemFlapForPointer(skirt(), 2, { x: 15, y: 45.1 }, { hemCm: 3, folds: 2 }), null);
});

test('a hem of zero width has no flap', () => {
  assert.equal(hemFlapForPointer(skirt(), 2, { x: 15, y: 48 }, { hemCm: 0, folds: 2 }), null);
});

test('the top edge flaps upward', () => {
  const flap = hemFlapForPointer(skirt(), 0, { x: 15, y: 2 }, { hemCm: 2, folds: 1 });
  assert.ok(flap);
  const box = bounds(flap.band);
  near(box.minY, 3);
  near(box.maxY, 5);
});
