// Run with `npm test`. Redefinir Perímetro on a loose straight line, in the three ways of the options panel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance } from './pattern-geometry';
import { emptyPatternDocument } from './pattern-model';
import { createLine } from './pattern-lines';
import { drawnLineLength, isRedefinableLine, redefineLineLength } from './cad-tool-options-perimeter-line';
import { downPerimeterPickTool } from './cad-pointer-perimeter';
import { fakePointerContext, pressAt } from './cad-pointer-test-context';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

// The 8 x 8 diagonal of the original's test: C = 11,31.
const diagonal = () => createLine([{ x: 10, y: 10 }, { x: 18, y: 18 }]);

test('Bidirecional stretches both ends equally: 11,31 -> 20 keeps the centre (L 14,14 x A 14,14)', () => {
  const result = redefineLineLength(diagonal(), 20, 'bothWays');
  assert.ok(result.ok);
  near(drawnLineLength(result.line), 20);
  const [a, b] = result.line.points;
  near((a.x + b.x) / 2, 14);
  near((a.y + b.y) / 2, 14);
  near(Math.abs(b.x - a.x), 14.14);
  near(Math.abs(b.y - a.y), 14.14);
  // Both ends moved by the same amount.
  near(distance(a, { x: 10, y: 10 }), distance(b, { x: 18, y: 18 }));
});

test('Unidirecional keeps the first point and moves only the end after it', () => {
  const result = redefineLineLength(diagonal(), 20, 'oneWay');
  assert.ok(result.ok);
  assert.deepEqual(result.line.points[0], { x: 10, y: 10 });
  near(drawnLineLength(result.line), 20);
  near(result.line.points[1].x - 10, result.line.points[1].y - 10);
});

test('Manter extremos refuses a length shorter than the line, and says the minimum', () => {
  const result = redefineLineLength(diagonal(), 10, 'keepEnds');
  assert.ok(!result.ok);
  assert.match(result.reason, /11,31/);
});

test('Manter extremos bends the line into a curve of that length with both ends where they were', () => {
  const result = redefineLineLength(diagonal(), 14, 'keepEnds');
  assert.ok(result.ok);
  assert.equal(result.line.kind, 'curve');
  assert.equal(result.line.smooth, true);
  assert.equal(result.line.points.length, 3);
  assert.deepEqual(result.line.points[0], { x: 10, y: 10 });
  assert.deepEqual(result.line.points[2], { x: 18, y: 18 });
  near(drawnLineLength(result.line), 14, 0.02);
  // Redefinir again on the curve it made works (and can go back to the straight length).
  const again = redefineLineLength(result.line, 18, 'keepEnds');
  assert.ok(again.ok);
  near(drawnLineLength(again.line), 18, 0.02);
  const straight = redefineLineLength(result.line, 11.3137, 'keepEnds');
  assert.ok(straight.ok);
  assert.equal(straight.line.points.length, 2);
});

test('a zero length, or a line that is not a straight two-point line, is refused', () => {
  assert.ok(!redefineLineLength(diagonal(), 0, 'bothWays').ok);
  const polyline = createLine([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }]);
  assert.equal(isRedefinableLine(polyline), false);
  assert.ok(!redefineLineLength(polyline, 20, 'bothWays').ok);
  assert.equal(isRedefinableLine(createLine([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }, { x: 0, y: 0 }], true)), false);
});

test('clicking a straight loose line selects it and fills Comprimento with its length', () => {
  const doc = { ...emptyPatternDocument(), lines: [diagonal()] };
  const run = fakePointerContext(doc);
  downPerimeterPickTool(run.ctx, pressAt({ x: 14, y: 14.1 }));
  assert.deepEqual(run.state.selection(), { kind: 'line', lineId: doc.lines[0].id });
  assert.equal(run.state.settings.perimeterLengthCm(), 11.31);
});

test('clicking away from every line selects nothing', () => {
  const run = fakePointerContext({ ...emptyPatternDocument(), lines: [diagonal()] });
  downPerimeterPickTool(run.ctx, pressAt({ x: 40, y: 40 }));
  assert.equal(run.state.selection().kind, 'none');
});
