// Run with `npm test`. Covers what the canvas draws per panel: grain arrow, sizes, label, points and overlays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoGrade } from './pattern-grading';
import { emptyPatternDocument, rectanglePanel, ellipsePanel } from './pattern-model';
import { panelMarks } from './cad-render';
import { panelSizeOutlines } from './cad-render-sizes';
import { panelLabelLayout } from './cad-render-label';
import { panelPointMarks } from './cad-render-points';
import { fabricColor, printGridRects } from './cad-render-overlays';

test('the grain arrow runs through the centre in the panel grain direction (270 = right)', () => {
  const panel = { ...rectanglePanel('Frente', 40, 20, { x: 10, y: 0 }), grainAngle: 270 };
  const { grain } = panelMarks(panel);
  assert.equal(grain.y1, 10);
  assert.equal(grain.y2, 10);
  assert.ok(grain.x2 > grain.x1);
  assert.equal((grain.x1 + grain.x2) / 2, 30);
  assert.equal(grain.x2 - grain.x1, 20);
});

test('the cut text follows cutLabel and the cut bounds include the allowance', () => {
  const panel = { ...rectanglePanel('Manga', 20, 10, { x: 0, y: 0 }), allowMirror: true, allowances: [1, 1, 1, 1] };
  const marks = panelMarks(panel);
  assert.equal(marks.cutText, 'cortar 1 par');
  assert.ok(Math.abs(marks.cutBounds.minX + 1) < 1e-6);
  assert.ok(Math.abs(marks.cutBounds.maxX - 21) < 1e-6);
});

test('a graded panel gets one outline per other size, in that size colour; hidden grades give none', () => {
  const doc = emptyPatternDocument();
  const panel = autoGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 2, 1);
  const outlines = panelSizeOutlines(panel, doc, false);
  assert.deepEqual(outlines.map((o) => o.sizeName), ['PP', 'P', 'G', 'GG']);
  assert.ok(outlines.every((o) => o.path.startsWith('M') && o.color.startsWith('#')));
  assert.deepEqual(panelSizeOutlines(panel, doc, true), []);
  assert.deepEqual(panelSizeOutlines({ ...panel, gradingHidden: true }, doc, false), []);
  assert.deepEqual(panelSizeOutlines(rectanglePanel('Liso', 5, 5, { x: 0, y: 0 }), doc, false), []);
});

test('the label block is centred on the longest line and ends above the centre', () => {
  const layout = panelLabelLayout({ x: 50, y: 20 }, ['FRENTE', 'cortar 1x'], 2);
  assert.equal(layout.x, 50 - (9 * 0.6 * 2) / 2);
  assert.ok(layout.lines[1].y < 20);
  assert.ok(layout.lines[0].y < layout.lines[1].y);
});

test('points inside a curve are smooth (hollow), corners are not', () => {
  assert.ok(panelPointMarks(ellipsePanel('Oval', 10, 6, { x: 0, y: 0 })).every((p) => p.smooth));
  const square = panelPointMarks(rectanglePanel('Q', 10, 10, { x: 5, y: 5 }));
  assert.ok(square.every((p) => !p.smooth));
  assert.deepEqual({ x: square[2].x, y: square[2].y }, { x: 15, y: 15 });
});

test('the print grid covers the content from the origin, sheet by sheet', () => {
  const rects = printGridRects({ minX: 10, minY: 10, maxX: 230, maxY: 140 }, 110, 150);
  assert.equal(rects.length, 3);
  assert.deepEqual(rects[0], { x: 0, y: 0, width: 110, height: 150 });
  assert.deepEqual(printGridRects(null, 110, 150), []);
  assert.equal(printGridRects({ minX: -5, minY: 0, maxX: 5, maxY: 5 }, 110, 150)[0].x, -110);
});

test('fabric colours cycle through the palette', () => {
  assert.equal(fabricColor(0), fabricColor(7));
  assert.notEqual(fabricColor(0), fabricColor(1));
});
