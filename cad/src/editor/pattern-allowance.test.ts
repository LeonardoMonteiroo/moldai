// Run with `npm test`. Margem de Costura: taper along an edge, the four finishes at corners, and the
// per-edge arrays staying aligned when edges are split, merged, mirrored or normalised.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Vec } from './pattern-geometry';
import { cuttingOutline, edgeAllowance, hasAllowance, normalizePanel, rectanglePanel } from './pattern-model';
import { applyAllowanceToWholePanel, removeSewingAllowance, setEdgeAllowance, setSewingDotted } from './pattern-allowance';
import { deletePoint, insertDart, insertPoint, setAllowance, unfoldPanel } from './pattern-operations';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
const has = (outline: Vec[], x: number, y: number) => outline.some((p) => Math.abs(p.x - x) < 0.01 && Math.abs(p.y - y) < 0.01);

// Edges of a 20 × 10 rectangle: 0 top (left to right), 1 right (top to bottom), 2 bottom, 3 left.
const rectangle = () => rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
/** Every edge 1 cm, except the right edge that tapers from 1 cm at its start to 3 cm at its end. */
const taperedRight = (finish: 'straight' | 'chamfer' | 'none' | 'round') =>
  setEdgeAllowance(setAllowance(rectangle(), 1), { start: 1, end: 3, finish }, 1);

test('a constant 1 cm margin still grows the rectangle 1 cm on every side', () => {
  const outline = cuttingOutline(setAllowance(rectangle(), 1));
  assert.deepEqual(outline.map((p) => [p.x, p.y]), [[-1, -1], [21, -1], [21, 11], [-1, 11]]);
});

test('Inicial 1 and Final 3 on the right edge: 1 cm out at its start, 3 cm out at its end', () => {
  const panel = setEdgeAllowance(rectangle(), { start: 1, end: 3, finish: 'straight' }, 1);
  const outline = cuttingOutline(panel);
  // The right edge lies on x = 20; its start is (20, 0) and its end (20, 10).
  const atStart = outline.find((p) => Math.abs(p.y) < 0.01 && p.x > 20);
  const atEnd = outline.find((p) => Math.abs(p.y - 10) < 0.01 && p.x > 20);
  assert.ok(atStart && atEnd);
  near(atStart.x - 20, 1);
  near(atEnd.x - 20, 3);
});

test('a margin whose Final equals Inicial is constant', () => {
  const panel = setEdgeAllowance(rectangle(), { start: 2, end: 2, finish: 'straight' }, 1);
  assert.equal(panel.allowanceEnd[1], null);
  near(Math.max(...cuttingOutline(panel).map((p) => p.x)), 22);
});

test('straight finish meets the offset lines in a mitre point', () => {
  const outline = cuttingOutline(taperedRight('straight'));
  assert.ok(has(outline, 23, 11), 'the mitre point is there');
});

test('chamfer cuts the corner between a 3 cm and a 1 cm margin with a straight line', () => {
  const outline = cuttingOutline(taperedRight('chamfer'));
  assert.ok(has(outline, 23, 10) && has(outline, 20, 11), 'both ends of the cut');
  assert.ok(!has(outline, 23, 11), 'no mitre point');
  // The cut runs along x + 3y = 53: nothing may lie beyond it.
  for (const p of outline) assert.ok(p.x + 3 * p.y <= 53 + 0.01, `${p.x},${p.y} is beyond the cut`);
});

test('no finish leaves each margin ending square at the sewing corner', () => {
  const outline = cuttingOutline(taperedRight('none'));
  assert.ok(has(outline, 23, 10) && has(outline, 20, 10) && has(outline, 20, 11));
  assert.ok(!has(outline, 23, 11));
});

test('round finish adds points on an arc around the corner', () => {
  const rounded = cuttingOutline(taperedRight('round'));
  const chamfered = cuttingOutline(taperedRight('chamfer'));
  assert.ok(rounded.length >= chamfered.length + 2, `${rounded.length} points vs ${chamfered.length}`);
  assert.ok(!has(rounded, 23, 11));
  const arc = rounded.filter((p) => p.x > 20 && p.y > 10);
  assert.ok(arc.length >= 2);
  for (const p of arc) {
    const radius = Math.hypot(p.x - 20, p.y - 10);
    assert.ok(radius >= 1 - 0.01 && radius <= 3 + 0.01, `radius ${radius}`);
  }
});

test('the margin tapers by length along a curved edge', () => {
  const curved = { ...rectangle(), curves: [{ x: 10, y: -6 }, null, null, null] };
  const outline = cuttingOutline(setEdgeAllowance(curved, { start: 1, end: 3, finish: 'straight' }, 0));
  // Near the middle of the top edge the margin is about 2 cm: the outline is 2 cm out from the curve.
  const middleOfCurve = { x: 10, y: -3 };
  const closest = Math.min(...outline.map((p) => Math.hypot(p.x - 10, p.y - (-3 - 2))));
  assert.ok(closest < 0.5, `closest outline point is ${closest} cm from where a 2 cm margin would be`);
  assert.ok(middleOfCurve.y < 0);
});

test('only the end amount counts as a margin too', () => {
  const panel = setEdgeAllowance(rectangle(), { start: 0, end: 2, finish: 'straight' }, 1);
  assert.ok(hasAllowance(panel));
  assert.ok(!hasAllowance(rectangle()));
});

test('the arrays stay aligned when a point is added to a tapered edge', () => {
  const split = insertPoint(taperedRight('chamfer'), 1, 0.5);
  for (const list of [split.allowances, split.allowanceEnd, split.allowanceFinish, split.curves, split.grades]) assert.equal(list.length, 5);
  assert.deepEqual([split.allowances[1], split.allowanceEnd[1]], [1, 2]);
  assert.deepEqual([split.allowances[2], split.allowanceEnd[2]], [2, 3]);
  assert.deepEqual(split.allowanceFinish.slice(1, 3), ['chamfer', 'chamfer']);
  assert.ok(has(cuttingOutline(split), 22, 5), 'the new point is 2 cm out');
});

test('deleting that point joins the two halves back into the original taper', () => {
  const back = deletePoint(insertPoint(taperedRight('chamfer'), 1, 0.5), 2);
  assert.equal(back.allowances.length, 4);
  assert.equal(back.allowanceEnd.length, 4);
  assert.deepEqual([back.allowances[1], back.allowanceEnd[1], back.allowanceFinish[1]], [1, 3, 'chamfer']);
  assert.deepEqual(back.allowanceEnd.filter((end) => end !== null), [3]);
});

test('a dart splits a tapered edge into four pieces that follow the taper', () => {
  const panel = setEdgeAllowance(rectanglePanel('Saia', 40, 60, { x: 0, y: 0 }), { start: 1, end: 3, finish: 'straight' }, 0);
  const darted = insertDart(panel, 0, 0.5, 2, 10);
  assert.equal(darted.allowances.length, 7);
  assert.equal(darted.allowanceEnd.length, 7);
  assert.equal(darted.allowanceFinish.length, 7);
  near(darted.allowances[0], 1);
  near(darted.allowanceEnd[3]!, 3);
  for (let piece = 0; piece < 3; piece++) near(darted.allowanceEnd[piece]!, darted.allowances[piece + 1]);
});

test('unfolding mirrors the margins, and a mirrored edge runs the other way', () => {
  const half = setEdgeAllowance(rectanglePanel('Frente', 20, 30, { x: 0, y: 0 }), { start: 1, end: 3, finish: 'chamfer' }, 0);
  const whole = unfoldPanel(half, 3);
  assert.equal(whole.allowances.length, 6);
  assert.deepEqual([whole.allowances[0], whole.allowanceEnd[0]], [1, 3]);
  assert.deepEqual([whole.allowances[5], whole.allowanceEnd[5], whole.allowanceFinish[5]], [3, 1, 'chamfer']);
});

test('older saved panels get constant, straight, undotted margins', () => {
  const saved = normalizePanel({ points: rectangle().points, allowances: [1, 1, 1, 1] });
  assert.deepEqual(saved.allowanceEnd, [null, null, null, null]);
  assert.deepEqual(saved.allowanceFinish, ['straight', 'straight', 'straight', 'straight']);
  assert.equal(saved.sewingDotted, false);
  assert.deepEqual(edgeAllowance(saved, 2), { start: 1, end: 1, finish: 'straight' });
});

test('Aplicar costura em todo o painel sets every edge, Remover somente a costura clears them', () => {
  const all = applyAllowanceToWholePanel(taperedRight('chamfer'), 2, 'round');
  assert.deepEqual(all.allowances, [2, 2, 2, 2]);
  assert.deepEqual(all.allowanceEnd, [null, null, null, null]);
  assert.deepEqual(all.allowanceFinish, ['round', 'round', 'round', 'round']);
  const cleared = removeSewingAllowance(setSewingDotted(all, true));
  assert.deepEqual(cleared.allowances, [0, 0, 0, 0]);
  assert.deepEqual(cleared.allowanceEnd, [null, null, null, null]);
  assert.ok(!hasAllowance(cleared));
  assert.equal(cleared.points.length, 4);
  assert.deepEqual(cuttingOutline(cleared), cuttingOutline(rectangle()));
});

test('the dotted flag is stored on the panel', () => {
  assert.equal(setSewingDotted(rectangle(), true).sewingDotted, true);
  assert.equal(rectangle().sewingDotted, false);
});
