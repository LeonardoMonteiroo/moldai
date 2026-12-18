// Run with `npm test`. Bainha: allowance per fold and the side-seam notches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rectanglePanel } from './pattern-model';
import { setAllowance } from './pattern-operations';
import { applyHem } from './tool-hem';

// Edges of a 20 × 40 rectangle: 0 top, 1 right, 2 bottom (the hem), 3 left.
const skirt = () => rectanglePanel('Saia', 20, 40, { x: 0, y: 0 });

test('the hem edge gets one fold width per fold', () => {
  const hemmed = applyHem(skirt(), 2, { hemCm: 2, folds: 2, notches: false });
  assert.deepEqual(hemmed.allowances, [0, 0, 4, 0]);
  assert.equal(hemmed.notches.length, 0);
});

test('hem notches sit one fold width up both side seams, once', () => {
  let hemmed = applyHem(skirt(), 2, { hemCm: 2, folds: 1, notches: true });
  hemmed = applyHem(hemmed, 2, { hemCm: 2, folds: 1, notches: true });
  assert.deepEqual(hemmed.notches, [
    { edge: 1, t: 0.95 },
    { edge: 3, t: 0.05 },
  ]);
});

test('the other edges keep their own allowance when one edge gets the hem', () => {
  const seamed = setAllowance(skirt(), 2);
  const hemmed = applyHem(seamed, 2, { hemCm: 3, folds: 2, notches: false });
  assert.deepEqual(hemmed.allowances, [2, 2, 6, 2]);
});

test('with two folds, notches mark both fold lines on each side seam', () => {
  const hemmed = applyHem(skirt(), 2, { hemCm: 2, folds: 2, notches: true });
  assert.deepEqual(hemmed.notches, [
    { edge: 1, t: 0.95 },
    { edge: 3, t: 0.05 },
    { edge: 1, t: 0.9 },
    { edge: 3, t: 0.1 },
  ]);
});
