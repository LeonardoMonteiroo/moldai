// Run with `npm test`. Loose construction lines: measures, creation, editing and Marcar Pontos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyPatternDocument, normalizeDocument } from './pattern-model';
import {
  addLine,
  createCurveLine,
  createEllipseLine,
  createFreehandLine,
  createLine,
  createRectangleLine,
  documentLineBounds,
  flipLine,
  lineHeight,
  lineLength,
  lineWidth,
  moveLinePoint,
  removeLine,
  setLineHeight,
  setLineLength,
  setLineWidth,
  updateLine,
} from './pattern-lines';
import { markPoint, noSegmentLocks, segmentMeasures } from './pattern-line-segment';
import { hitLines, linePath } from './pattern-line-path';
import { CadLineDraft } from './cad-line-draft';
import { patternToSvg } from './pattern-export';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('a Linha drawn 8 x 8 measures C = 11,31 (the hypotenuse)', () => {
  const line = createLine([{ x: 10, y: 10 }, { x: 18, y: 18 }]);
  near(lineWidth(line), 8);
  near(lineHeight(line), 8);
  near(lineLength(line), 11.31);
  near(segmentMeasures({ x: 10, y: 10 }, { x: 18, y: 18 }).length, 11.31);
});

test('a rectangle drag makes one closed line of four points with the dragged width and height', () => {
  const line = createRectangleLine({ x: 20, y: 5 }, { x: 5, y: 15 });
  assert.equal(line.points.length, 4);
  assert.equal(line.closed, true);
  assert.equal(line.kind, 'rectangle');
  assert.equal(lineWidth(line), 15);
  assert.equal(lineHeight(line), 10);
  assert.equal(lineLength(line), 50);
});

test('an ellipse is one closed polygon; with the circle flag width equals height, taking the larger drag extent', () => {
  const ellipse = createEllipseLine({ x: 0, y: 0 }, { x: 20, y: 10 }, { circle: false });
  assert.equal(ellipse.closed, true);
  near(lineWidth(ellipse), 20);
  near(lineHeight(ellipse), 10);
  const circle = createEllipseLine({ x: 0, y: 0 }, { x: 20, y: 10 }, { circle: true });
  near(lineWidth(circle), 20);
  near(lineHeight(circle), 20);
  const dragUpLeft = createEllipseLine({ x: 30, y: 30 }, { x: 25, y: 10 }, { circle: true });
  near(lineWidth(dragUpLeft), 20);
  near(lineHeight(dragUpLeft), 20);
});

test('freehand keeps the direction changes and drops the points in between', () => {
  const trail = [];
  for (let x = 0; x <= 10; x += 0.5) trail.push({ x, y: 0 });
  for (let y = 0.5; y <= 10; y += 0.5) trail.push({ x: 10, y });
  const line = createFreehandLine(trail);
  assert.deepEqual(line.points, [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
  assert.equal(line.closed, false);
});

test('a curve is smooth and its path passes through every clicked point', () => {
  const line = createCurveLine([{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 10, y: 0 }]);
  assert.equal(line.smooth, true);
  assert.match(linePath(line), /^M0 0C.* 5 5C.* 10 0$/);
});

test('Marcar Pontos with L = 10 and the mouse to the right lands exactly 10 cm to the right of the reference', () => {
  const reference = { x: 12.3, y: 7.1 };
  const point = markPoint(reference, { x: 40, y: 7.1 }, { ...noSegmentLocks, width: 10 });
  assert.deepEqual(point, { x: 22.3, y: 7.1 });
  // The mouse far to the left: the distance stays 10, the direction flips.
  assert.deepEqual(markPoint(reference, { x: -5, y: 7.1 }, { ...noSegmentLocks, width: 10 }), { x: 2.3, y: 7.1 });
});

test('a locked C keeps the distance and the mouse gives only the direction', () => {
  const point = markPoint({ x: 0, y: 0 }, { x: 30, y: 40 }, { ...noSegmentLocks, length: 10 });
  near(point.x, 6);
  near(point.y, 8);
});

test('a locked P (angle) points the new point that way, with C or L fixing the distance', () => {
  const up = markPoint({ x: 0, y: 0 }, { x: 50, y: 50 }, { ...noSegmentLocks, angle: 90, length: 4 });
  near(up.x, 0);
  near(up.y, -4);
  const diagonal = markPoint({ x: 0, y: 0 }, { x: 1, y: 1 }, { ...noSegmentLocks, angle: 45, width: 3 });
  near(diagonal.x, 3);
  near(diagonal.y, -3);
});

test('locking L and C together fixes the height by Pythagoras', () => {
  const point = markPoint({ x: 0, y: 0 }, { x: 5, y: 9 }, { ...noSegmentLocks, width: 6, length: 10 });
  near(point.x, 6);
  near(point.y, 8);
});

test('without locks the new point is where the mouse is', () => {
  assert.deepEqual(markPoint({ x: 1, y: 1 }, { x: 7.5, y: 3 }, noSegmentLocks), { x: 7.5, y: 3 });
});

test('editing L with the proportion lock scales A too; without it only L changes', () => {
  const rectangle = createRectangleLine({ x: 0, y: 0 }, { x: 10, y: 5 });
  const proportional = setLineWidth(rectangle, 20, true);
  near(lineWidth(proportional), 20);
  near(lineHeight(proportional), 10);
  const free = setLineWidth(rectangle, 20, false);
  near(lineWidth(free), 20);
  near(lineHeight(free), 5);
  const tall = setLineHeight(rectangle, 15, true);
  near(lineWidth(tall), 30);
  assert.equal(setLineWidth(rectangle, 0, true), rectangle);
});

test('editing C scales the line to that length; a locked L keeps the width', () => {
  const line = createLine([{ x: 0, y: 0 }, { x: 6, y: 8 }]);
  const scaled = setLineLength(line, 20);
  near(lineLength(scaled), 20);
  near(lineWidth(scaled), 12);
  const widthKept = setLineLength(line, 10, { width: true, height: false });
  near(lineLength(widthKept), 10, 0.001);
  near(lineWidth(widthKept), 6);
  near(lineHeight(widthKept), 8);
});

test('moving one point stretches the line and the measures follow', () => {
  const line = createLine([{ x: 0, y: 0 }, { x: 3, y: 4 }]);
  const moved = moveLinePoint(line, 1, { x: 6, y: 8 });
  near(lineLength(moved), 10);
  assert.deepEqual(line.points[1], { x: 3, y: 4 });
});

test('flipping keeps the line inside the same box', () => {
  const line = createLine([{ x: 0, y: 0 }, { x: 10, y: 4 }]);
  assert.deepEqual(flipLine(line, 'horizontal').points, [{ x: 10, y: 0 }, { x: 0, y: 4 }]);
});

test('add, update and remove change only the lines of the document', () => {
  const line = createLine([{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  const doc = addLine(emptyPatternDocument(), line);
  assert.equal(doc.lines.length, 1);
  const moved = updateLine(doc, line.id, (l) => moveLinePoint(l, 0, { x: 5, y: 5 }));
  assert.deepEqual(moved.lines[0].points[0], { x: 5, y: 5 });
  assert.equal(removeLine(moved, line.id).lines.length, 0);
  assert.equal(documentLineBounds(emptyPatternDocument()), null);
  assert.deepEqual(documentLineBounds(doc), { minX: 0, minY: 0, maxX: 1, maxY: 1 });
});

test('lines survive the normalizeDocument round trip, dropping ones with fewer than two points', () => {
  const line = createRectangleLine({ x: 1, y: 2 }, { x: 4, y: 6 });
  const doc = addLine(emptyPatternDocument(), line);
  const reloaded = normalizeDocument(JSON.parse(JSON.stringify(doc)));
  assert.deepEqual(reloaded.lines, [line]);
  const broken = normalizeDocument({ lines: [{ ...line, points: [{ x: 0, y: 0 }] }] });
  assert.equal(broken.lines.length, 0);
});

test('hit test: points win over the body, the body needs to be within the tolerance, the top line wins', () => {
  const under = createLine([{ x: 0, y: 0 }, { x: 10, y: 0 }]);
  const over = createLine([{ x: 5, y: -5 }, { x: 5, y: 5 }]);
  const lines = [under, over];
  assert.deepEqual(hitLines(lines, { x: 0.2, y: 0.1 }, 0.5), { lineId: under.id, pointIndex: 0 });
  assert.deepEqual(hitLines(lines, { x: 5.1, y: 0 }, 0.5), { lineId: over.id, pointIndex: null });
  assert.deepEqual(hitLines(lines, { x: 8, y: 0.3 }, 0.5), { lineId: under.id, pointIndex: null });
  assert.equal(hitLines(lines, { x: 8, y: 2 }, 0.5), null);
});

test('the line being drawn follows the pointer, and a typed L fixes the distance while the pointer gives the direction', () => {
  const draft = new CadLineDraft();
  draft.mode.set('points');
  draft.points.set([{ x: 5, y: 5 }]);
  draft.rawCursor.set({ x: 30, y: 5 });
  draft.snappedCursor.set({ x: 30, y: 5 });
  assert.deepEqual(draft.segmentEnd(), { x: 30, y: 5 });
  draft.setLock('width', 10);
  assert.deepEqual(draft.segmentEnd(), { x: 15, y: 5 });
  near(draft.measures()!.width, 10);
  near(draft.measures()!.length, 10);
  draft.reset();
  assert.equal(draft.active(), false);
  assert.equal(draft.segmentEnd(), null);
});

test('the SVG export draws loose lines and counts them in the sheet size', () => {
  const far = createLine([{ x: 100, y: 100 }, { x: 140, y: 100 }]);
  const svg = patternToSvg(addLine(emptyPatternDocument(), far), 'Teste');
  assert.match(svg, /<path d="M100 100L140 100"/);
  assert.match(svg, /viewBox="98 98 44 4"/);
});
