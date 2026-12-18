// Run with `npm test`. Covers the L / A / X / Y fields of the right sidebar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyTransformField, panelBox, placePanelAt, resizePanel, rotateAroundCentre, scalePanel, viewCenteredOn } from './panel-transform';
import { rectanglePanel } from './pattern-model';
import { setAllowance } from './pattern-operations';
import { setPointGrade } from './pattern-grading';

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} ≠ ${expected}`);

test('resizing with the proportion locked grows both sides around the top-left corner', () => {
  const panel = rectanglePanel('Frente', 20, 10, { x: 5, y: 7 });
  const box = panelBox(resizePanel(panel, { width: 40 }, true));
  assert.deepEqual(box, { x: 5, y: 7, width: 40, height: 20 });
});

test('resizing without the lock changes only the side typed', () => {
  const panel = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  assert.deepEqual(panelBox(resizePanel(panel, { height: 15 }, false)), { x: 0, y: 0, width: 20, height: 15 });
});

test('the seam allowance keeps its width when the panel is resized', () => {
  const panel = setAllowance(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 1);
  assert.equal(panelBox(panel).width, 22);
  const resized = resizePanel(panel, { width: 42 }, false);
  near(panelBox(resized).width, 42);
  near(panelBox(resized).x, -1);
  near(resized.points[1].x - resized.points[0].x, 40);
});

test('scaling stretches curve controls and grade steps too', () => {
  let panel = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  panel = { ...panel, curves: [{ x: 10, y: -4 }, null, null, null] };
  panel = setPointGrade(panel, 2, { dx: 1, dy: 0.5 });
  const scaled = scalePanel(panel, 1.1, 1.1);
  near(scaled.curves[0]!.x, 11);
  near(scaled.curves[0]!.y, -4.4);
  assert.deepEqual(scaled.grades[2], { dx: 1.1, dy: 0.55 });
  near(panelBox(scaled).width, 22);
});

test('placing a panel moves the top-left corner of its cutting line to X / Y', () => {
  const panel = setAllowance(rectanglePanel('Frente', 20, 10, { x: 3, y: 3 }), 1);
  const placed = placePanelAt(panel, 10, 20);
  assert.equal(panelBox(placed).x, 10);
  assert.equal(panelBox(placed).y, 20);
  assert.deepEqual(placed.position, { x: 11, y: 21 });
});

test('centring keeps the zoom when the panel fits and zooms out when it does not', () => {
  const view = { scale: 10, x: 0, y: 0 };
  const centred = viewCenteredOn({ minX: 0, minY: 0, maxX: 20, maxY: 10 }, view, { width: 800, height: 600 })!;
  assert.equal(centred.scale, 10);
  assert.equal(centred.x + 10 * centred.scale, 400);
  assert.equal(centred.y + 5 * centred.scale, 300);
  const big = viewCenteredOn({ minX: 0, minY: 0, maxX: 200, maxY: 10 }, view, { width: 800, height: 600 })!;
  assert.equal(big.scale, 3.2);
  assert.equal(viewCenteredOn({ minX: 0, minY: 0, maxX: 1, maxY: 1 }, view, { width: 0, height: 0 }), null);
});

const cm = { percent: false, keepProportion: false };
const cmLocked = { percent: false, keepProportion: true };
const percent = { percent: true, keepProportion: false };

test('lock off: L = 18 changes only the width and the height stays', () => {
  const panel = rectanglePanel('Gola', 9, 26.75, { x: 4, y: 6 });
  assert.deepEqual(panelBox(applyTransformField(panel, 'width', 18, cm)), { x: 4, y: 6, width: 18, height: 26.75 });
});

test('lock off: A changes only the height; lock on keeps the proportion for both L and A', () => {
  const panel = rectanglePanel('Gola', 10, 20, { x: 0, y: 0 });
  assert.deepEqual(panelBox(applyTransformField(panel, 'height', 30, cm)), { x: 0, y: 0, width: 10, height: 30 });
  assert.deepEqual(panelBox(applyTransformField(panel, 'width', 20, cmLocked)), { x: 0, y: 0, width: 20, height: 40 });
  assert.deepEqual(panelBox(applyTransformField(panel, 'height', 40, cmLocked)), { x: 0, y: 0, width: 20, height: 40 });
});

test('X and Y move the panel without resizing it', () => {
  const panel = rectanglePanel('Gola', 10, 20, { x: 0, y: 0 });
  const moved = applyTransformField(applyTransformField(panel, 'x', 12.5, cm), 'y', 7, cm);
  assert.deepEqual(panelBox(moved), { x: 12.5, y: 7, width: 10, height: 20 });
});

test('typing the value already shown changes nothing', () => {
  const panel = rectanglePanel('Gola', 10, 20, { x: 3, y: 4 });
  assert.equal(applyTransformField(panel, 'width', 10, cm), panel);
  assert.equal(applyTransformField(panel, 'x', 3, cm), panel);
  assert.equal(applyTransformField(panel, 'width', 0, cm), panel);
});

test('% mode: 110 is 110% of the size at that moment, and 100 again afterwards', () => {
  const panel = rectanglePanel('Gola', 20, 10, { x: 0, y: 0 });
  const first = applyTransformField(panel, 'width', 110, percent);
  assert.deepEqual(panelBox(first), { x: 0, y: 0, width: 22, height: 10 });
  const second = applyTransformField(first, 'width', 110, percent);
  near(panelBox(second).width, 24.2);
  assert.equal(applyTransformField(second, 'width', 100, percent), second);
});

test('% mode with the lock on scales both sides; the seam allowance keeps its width', () => {
  const panel = setAllowance(rectanglePanel('Gola', 20, 10, { x: 0, y: 0 }), 1);
  const box = panelBox(applyTransformField(panel, 'width', 150, { percent: true, keepProportion: true }));
  near(box.width, 33);
  assert.ok(box.height > 10 * 1.4);
});

test('rotating 90 swaps L and A and keeps the centre', () => {
  const panel = rectanglePanel('Gola', 9, 26.75, { x: 10, y: 5 });
  const before = panelBox(panel);
  const turned = panelBox(rotateAroundCentre(panel, 90));
  near(turned.width, 26.75);
  near(turned.height, 9);
  near(turned.x + turned.width / 2, before.x + before.width / 2);
  near(turned.y + turned.height / 2, before.y + before.height / 2);
});

test('rotating a panel with a seam allowance keeps the centre of its cutting line', () => {
  const panel = setAllowance(rectanglePanel('Gola', 9, 26.75, { x: 10, y: 5 }), 1);
  const before = panelBox(panel);
  const turned = panelBox(rotateAroundCentre(panel, 90));
  near(turned.width, 28.75);
  near(turned.x + turned.width / 2, before.x + before.width / 2);
  near(turned.y + turned.height / 2, before.y + before.height / 2);
});

test('45 degrees on a square makes its bounds the square root of 2 larger', () => {
  const panel = rectanglePanel('Quadrado', 10, 10, { x: 0, y: 0 });
  const box = panelBox(rotateAroundCentre(panel, 45));
  near(box.width, 10 * Math.SQRT2);
  near(box.height, 10 * Math.SQRT2);
});

test('rotating by 0 (or a full turn) does nothing, and the grain follows a real turn', () => {
  const panel = rectanglePanel('Gola', 9, 26.75, { x: 0, y: 0 });
  assert.equal(rotateAroundCentre(panel, 0), panel);
  assert.equal(rotateAroundCentre(panel, 360), panel);
  assert.equal(rotateAroundCentre(panel, 90).grainAngle, (panel.grainAngle + 90) % 360);
});
