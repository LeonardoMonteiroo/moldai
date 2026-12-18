// Run with `npm test`. Pence: the wedge follows the pointer along the edge, and a click confirms it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance } from './pattern-geometry';
import { type PatternDocument, emptyPatternDocument, rectanglePanel } from './pattern-model';
import { insertDart } from './pattern-operations';
import { dartPlacementFromPointer, dartWedgeAt } from './tool-dart-gesture';
import { downDartGestureTool } from './cad-pointer-dart';
import { fakePointerContext, pressAt } from './cad-pointer-test-context';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

// 40 x 20 at the origin: edge 0 is the top (y = 0), the inside is below (y > 0).
const panel = () => rectanglePanel('Frente', 40, 20, { x: 0, y: 0 });

test('the wedge opens Abertura at the edge and its apex is Profundidade inside the panel', () => {
  const wedge = dartWedgeAt(panel(), 0, 0.5, 3, 8)!;
  near(distance(wedge.left, wedge.right), 3);
  near(wedge.left.y, 0);
  near(wedge.right.y, 0);
  near(wedge.apex.x, 20);
  near(wedge.apex.y, 8);
});

test('the wedge is exactly what insertDart puts in the outline', () => {
  const wedge = dartWedgeAt(panel(), 0, 0.3, 4, 6)!;
  const darted = insertDart(panel(), 0, wedge.t, 4, 6);
  assert.deepEqual(darted.points.slice(1, 4), [wedge.left, wedge.apex, wedge.right]);
});

test('the opening stays Abertura even when the pointer is almost on the corner', () => {
  const wedge = dartWedgeAt(panel(), 0, 0.001, 4, 6)!;
  near(distance(wedge.left, wedge.right), 4);
  assert.ok(wedge.left.x >= 0);
  const far = dartWedgeAt(panel(), 0, 0.999, 4, 6)!;
  near(distance(far.left, far.right), 4);
  assert.ok(far.right.x <= 40);
});

test('an edge too short for the opening takes no dart', () => {
  assert.equal(dartWedgeAt(panel(), 0, 0.5, 38, 6), null);
});

test('the pointer picks the edge it is closest to among the two that meet at the reference point', () => {
  // Reference point 0 is the top-left corner: edges 0 (top) and 3 (left).
  const onTop = dartPlacementFromPointer(panel(), 0, { x: 15, y: 0.4 }, 3, 8)!;
  assert.equal(onTop.edge, 0);
  near(onTop.t, 15 / 40, 0.02);
  const onLeft = dartPlacementFromPointer(panel(), 0, { x: 0.4, y: 5 }, 3, 8)!;
  assert.equal(onLeft.edge, 3);
  // Edge 3 runs bottom to top, so a pointer 5 cm below the top is 15 of 20 cm along it.
  near(onLeft.t, 15 / 20, 0.02);
});

// ---- The gesture on the table ----

const tableDoc = (): PatternDocument => ({ ...emptyPatternDocument(), panels: [rectanglePanel('Frente', 40, 20, { x: 10, y: 10 })] });

test('click the reference point, then click along the edge: the panel opens with the dart (3 more points)', () => {
  const run = fakePointerContext(tableDoc());
  const id = run.doc().panels[0].id;
  downDartGestureTool(run.ctx, pressAt({ x: 10, y: 10 }, { kind: 'point', panelId: id, index: 0 }));
  assert.equal(run.commits.length, 0);
  const preview = run.lastPreview()!;
  assert.ok(preview.points?.some((p) => p.style === 'ref' && p.at.x === 10 && p.at.y === 10), 'the reference point is marked');
  downDartGestureTool(run.ctx, pressAt({ x: 30, y: 10.3 }, { kind: 'edge', panelId: id, index: 0 }));
  assert.equal(run.commits.length, 1);
  const darted = run.doc().panels[0];
  assert.equal(darted.points.length, 4 + 3);
  near(distance(darted.points[1], darted.points[3]), 2);
  near(darted.points[2].y, 10, 0.01);
  assert.equal(run.lastPreview(), null, 'the preview is gone');
});

test('the preview follows the pointer along the edge, showing the wedge', () => {
  const run = fakePointerContext(tableDoc());
  const id = run.doc().panels[0].id;
  downDartGestureTool(run.ctx, pressAt({ x: 10, y: 10 }, { kind: 'point', panelId: id, index: 0 }));
  const preview = run.lastPreview()!;
  run.cursor.set({ x: 20, y: 10.2 });
  const first = preview.lines.find((l) => l.style === 'result')!;
  run.cursor.set({ x: 40, y: 10.2 });
  const second = preview.lines.find((l) => l.style === 'result')!;
  assert.notDeepEqual(first.points, second.points);
  near(first.points[1].x, 20 - 0, 0.2);
  near(second.points[1].x, 40, 0.2);
  near(distance(second.points[0], second.points[2]), 2);
});

test('with Abrir painel off the outline stays whole: the legs become notches and a V line', () => {
  const run = fakePointerContext(tableDoc());
  run.state.settings.dartOpensPanel.set(false);
  const id = run.doc().panels[0].id;
  downDartGestureTool(run.ctx, pressAt({ x: 10, y: 10 }, { kind: 'point', panelId: id, index: 0 }));
  downDartGestureTool(run.ctx, pressAt({ x: 30, y: 10 }, { kind: 'edge', panelId: id, index: 0 }));
  assert.equal(run.doc().panels[0].points.length, 4);
  assert.equal(run.doc().panels[0].notches.length, 2);
  assert.equal(run.doc().lines.length, 1);
  assert.equal(run.doc().lines[0].points.length, 3);
});

test('switching tool (or Escape) before the second click drops the reference and the preview', () => {
  const run = fakePointerContext(tableDoc());
  const id = run.doc().panels[0].id;
  downDartGestureTool(run.ctx, pressAt({ x: 10, y: 10 }, { kind: 'point', panelId: id, index: 0 }));
  assert.ok(run.lastPreview());
  run.discard();
  assert.equal(run.lastPreview(), null);
  assert.equal(run.ctx.picks.point, null);
  // A click on the edge now is a first click with nothing to confirm.
  downDartGestureTool(run.ctx, pressAt({ x: 30, y: 10 }, { kind: 'edge', panelId: id, index: 0 }));
  assert.equal(run.commits.length, 0);
});

test('pressing on the reference and dragging along the edge makes the dart when the button is released', () => {
  const run = fakePointerContext(tableDoc());
  const id = run.doc().panels[0].id;
  const drag = downDartGestureTool(run.ctx, pressAt({ x: 10, y: 10 }, { kind: 'point', panelId: id, index: 0 }))!;
  drag.move({ x: 30, y: 10 }, { x: 300, y: 100 });
  assert.equal(run.commits.length, 0);
  drag.end();
  assert.equal(run.doc().panels[0].points.length, 7);
});

test('clicking the reference again cancels it', () => {
  const run = fakePointerContext(tableDoc());
  const id = run.doc().panels[0].id;
  const press = pressAt({ x: 10, y: 10 }, { kind: 'point', panelId: id, index: 0 });
  downDartGestureTool(run.ctx, press);
  downDartGestureTool(run.ctx, press);
  assert.equal(run.ctx.picks.point, null);
  assert.equal(run.commits.length, 0);
});
