// Run with `npm test`. Covers the pattern rules that are easy to get wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offsetOutlineVariable, simplifyPolyline } from './pattern-geometry';
import { cuttingOutline, edgeLength, ellipsePanel, panelArea, panelPerimeter, rectanglePanel } from './pattern-model';
import { deletePoint, insertDart, insertPoint, setAllowance, setCurve, toggleFold, unfoldPanel } from './pattern-operations';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('a 20 × 10 rectangle measures 60 cm around and 200 cm²', () => {
  const panel = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  near(panelPerimeter(panel), 60);
  near(panelArea(panel), 200);
});

test('a 1 cm seam allowance grows a rectangle by 1 cm on every side', () => {
  const panel = setAllowance(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 1);
  const outline = cuttingOutline(panel);
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  near(Math.min(...xs), -1);
  near(Math.max(...xs), 21);
  near(Math.min(...ys), -1);
  near(Math.max(...ys), 11);
});

test('a hem deeper than the side seams only moves its own edge', () => {
  let panel = setAllowance(rectanglePanel('Saia', 20, 10, { x: 0, y: 0 }), 1);
  panel = setAllowance(panel, 3, 2); // edge 2 is the bottom (from 20,10 to 0,10)
  const ys = cuttingOutline(panel).map((p) => p.y);
  near(Math.max(...ys), 13);
  near(Math.min(...ys), -1);
});

test('the fold edge gets no seam allowance', () => {
  let panel = setAllowance(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 1);
  panel = toggleFold(panel, 3); // left edge
  const xs = cuttingOutline(panel).map((p) => p.x);
  near(Math.min(...xs), 0);
});

test('adding a point on a curved edge keeps its length', () => {
  const panel = setCurve(rectanglePanel('Cava', 20, 10, { x: 0, y: 0 }), 0, { x: 10, y: -6 });
  const before = edgeLength(panel, 0);
  const split = insertPoint(panel, 0, 0.4);
  near(edgeLength(split, 0) + edgeLength(split, 1), before, 0.05);
  assert.equal(split.points.length, 5);
});

test('deleting a point keeps at least three and drops its curves', () => {
  const panel = insertPoint(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 0, 0.5);
  const back = deletePoint(panel, 1);
  assert.equal(back.points.length, 4);
  assert.equal(deletePoint(deletePoint(back, 0), 0).points.length, 3);
});

test('unfolding a half front on its centre line doubles its width and area', () => {
  const half = rectanglePanel('Frente', 20, 30, { x: 0, y: 0 });
  const whole = unfoldPanel(half, 3); // left edge is the centre front
  near(panelArea(whole), 1200);
  assert.equal(whole.points.length, 6);
  const xs = whole.points.map((p) => p.x);
  near(Math.max(...xs) - Math.min(...xs), 40);
});

test('a dart adds three points and keeps the panel closed', () => {
  const panel = rectanglePanel('Saia', 40, 60, { x: 0, y: 0 });
  const darted = insertDart(panel, 0, 0.5, 2, 10);
  assert.equal(darted.points.length, 7);
  near(panelArea(darted), 2400 - 10, 0.5); // the dart removes a 2 × 10 triangle
});

test('an ellipse from eight arcs is close to the true area', () => {
  near(panelArea(ellipsePanel('Gola', 20, 10, { x: 0, y: 0 })), Math.PI * 10 * 5, 1);
});

test('variable offset and simplification handle simple cases', () => {
  const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  const grown = offsetOutlineVariable(square, [1, 1, 1, 1]);
  near(Math.max(...grown.map((p) => p.x)), 11);
  const line = [{ x: 0, y: 0 }, { x: 5, y: 0.01 }, { x: 10, y: 0 }];
  assert.equal(simplifyPolyline(line, 0.1).length, 2);
});
