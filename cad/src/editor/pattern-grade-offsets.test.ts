// Run with `npm test`. Per-size grading of points (the "Tamanho | X | Y" table), colours of sizes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyPointGrade, gradedPointIndexes, isGraded, panelInSize, setPointGrade, sizeLineColor, sizeLineColors } from './pattern-grading';
import { withPointSizeOffset } from './pattern-grade-offsets';
import { rectanglePanel } from './pattern-model';
import { deletePoint, flipPanel, insertPoint, rotatePanel } from './pattern-operations';

// Sizes PP P M G GG, base M (index 2).
const base = 2;
const flatPanel = () => rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });

test('a value typed for one size wins over the linear step; the base never moves and other sizes keep the linear step', () => {
  let panel = setPointGrade(flatPanel(), 1, { dx: 0.5, dy: 0 });
  panel = withPointSizeOffset(panel, 1, 1, base, { dx: 0, dy: -1 });
  assert.deepEqual(panelInSize(panel, 1, base).points[1], { x: 20, y: -1 });
  assert.equal(panelInSize(panel, 2, base), panel);
  assert.deepEqual(panelInSize(panel, 4, base).points[1], { x: 21, y: 0 });
  assert.deepEqual(panelInSize(panel, 3, base).points[1], { x: 20.5, y: 0 });
});

test('typing the value the linear step already gives clears the per-size value', () => {
  const linear = setPointGrade(flatPanel(), 1, { dx: 0.5, dy: 0 });
  assert.deepEqual(withPointSizeOffset(linear, 1, 3, base, { dx: 0.5, dy: 0 }).gradeOffsets[1], []);
});

test('typing zero where the linear step moves the point keeps the point still in that size', () => {
  const linear = setPointGrade(flatPanel(), 1, { dx: 0.5, dy: 0 });
  const still = withPointSizeOffset(linear, 1, 3, base, { dx: 0, dy: 0 });
  assert.deepEqual(panelInSize(still, 3, base).points[1], { x: 20, y: 0 });
});

test('points with any displacement are the graded (red) ones', () => {
  assert.deepEqual(gradedPointIndexes(flatPanel()), []);
  assert.ok(!isGraded(flatPanel()));
  const panel = withPointSizeOffset(flatPanel(), 2, 1, base, { dx: 0, dy: -1 });
  assert.deepEqual(gradedPointIndexes(panel), [2]);
  assert.ok(isGraded(panel));
  assert.deepEqual(gradedPointIndexes(setPointGrade(panel, 0, { dx: 1, dy: 0 })), [0, 2]);
});

test('setting the linear step of a point drops its per-size values', () => {
  const panel = withPointSizeOffset(flatPanel(), 1, 1, base, { dx: 0, dy: -1 });
  assert.deepEqual(setPointGrade(panel, 1, { dx: 1, dy: 0 }).gradeOffsets[1], []);
});

test('copying a grade also copies the per-size values, only in the chosen axes', () => {
  let panel = withPointSizeOffset(flatPanel(), 0, 1, base, { dx: 3, dy: -1 });
  panel = withPointSizeOffset(panel, 2, 1, base, { dx: 9, dy: 9 });
  assert.deepEqual(copyPointGrade(panel, 0, 2, { x: true, y: true }, base).gradeOffsets[2][1], { dx: 3, dy: -1 });
  assert.deepEqual(copyPointGrade(panel, 0, 2, { x: false, y: true }, base).gradeOffsets[2][1], { dx: 9, dy: -1 });
});

test('per-size values follow their point when points are added, deleted, flipped and rotated', () => {
  const panel = withPointSizeOffset(flatPanel(), 1, 1, base, { dx: 2, dy: -1 });
  const added = insertPoint(panel, 0, 0.5, base);
  assert.equal(added.gradeOffsets.length, added.points.length);
  assert.deepEqual(added.gradeOffsets[1][1], { dx: 1, dy: -0.5 });
  assert.deepEqual(added.gradeOffsets[2][1], { dx: 2, dy: -1 });
  assert.equal(deletePoint(added, 0).gradeOffsets.length, 4);
  assert.deepEqual(flipPanel(panel, 'horizontal').gradeOffsets[1][1], { dx: -2, dy: -1 });
  const turned = rotatePanel(panel, 90).gradeOffsets[1][1];
  assert.ok(turned && Math.abs(turned.dx - 1) < 0.01 && Math.abs(turned.dy - 2) < 0.01);
});

test('a size colour chosen in Adicionar Grade is used before the default palette, even for the base', () => {
  const doc = { baseSize: 2, sizeColors: ['', '#123456', '#abcdef'] };
  assert.equal(sizeLineColor(doc, 1), '#123456');
  assert.equal(sizeLineColor(doc, 2), '#abcdef');
  assert.equal(sizeLineColor(doc, 0), sizeLineColors[0]);
  assert.equal(sizeLineColor({ baseSize: 2, sizeColors: [] }, 2), '#8C8698');
});
