// Run with `npm test`. Estender Linha: the end of a straight line slides to the first element in its way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type PatternDocument, emptyPatternDocument, rectanglePanel } from './pattern-model';
import { createLine } from './pattern-lines';
import { extendEndToFirstHit, extendInDocument } from './tool-extend-to-hit';
import { downExtendToHitTool } from './cad-pointer-extend';
import { fakePointerContext, pressAt } from './cad-pointer-test-context';

const vertical = (x: number) => ({ from: { x, y: -50 }, to: { x, y: 50 } });

test('a horizontal line extends to the first vertical line ahead of it', () => {
  const hit = extendEndToFirstHit({ x: 0, y: 0 }, { x: 5, y: 0 }, [vertical(20), vertical(10)]);
  assert.deepEqual(hit, { x: 10, y: 0 });
});

test('elements behind the line, and lines running parallel to it, are ignored', () => {
  assert.equal(extendEndToFirstHit({ x: 0, y: 0 }, { x: 5, y: 0 }, [vertical(-8), { from: { x: 0, y: 3 }, to: { x: 30, y: 3 } }]), null);
  // The one in front still wins when there are others behind.
  assert.deepEqual(extendEndToFirstHit({ x: 0, y: 0 }, { x: 5, y: 0 }, [vertical(-8), vertical(12)]), { x: 12, y: 0 });
});

test('with nothing in the way the line stays as it is', () => {
  assert.equal(extendEndToFirstHit({ x: 0, y: 0 }, { x: 5, y: 0 }, []), null);
  // A segment that ends before the line's path does not stop it.
  assert.equal(extendEndToFirstHit({ x: 0, y: 0 }, { x: 5, y: 0 }, [{ from: { x: 10, y: 1 }, to: { x: 10, y: 9 } }]), null);
});

test('a diagonal line keeps its direction', () => {
  const hit = extendEndToFirstHit({ x: 0, y: 0 }, { x: 2, y: 2 }, [vertical(10)]);
  assert.deepEqual(hit, { x: 10, y: 10 });
});

const lineDoc = (): PatternDocument => ({
  ...emptyPatternDocument(),
  lines: [createLine([{ x: 0, y: 0 }, { x: 5, y: 0 }]), createLine([{ x: 12, y: -5 }, { x: 12, y: 5 }])],
});

test('in a document the line does not stop on itself, and other loose lines stop it', () => {
  const doc = lineDoc();
  assert.deepEqual(extendInDocument(doc, { x: 0, y: 0 }, { x: 5, y: 0 }), { x: 12, y: 0 });
});

test('a panel edge is an element too: the line stops at the first edge it reaches', () => {
  const doc = { ...emptyPatternDocument(), lines: [createLine([{ x: 0, y: 5 }, { x: 4, y: 5 }])], panels: [rectanglePanel('P', 10, 10, { x: 20, y: 0 })] };
  assert.deepEqual(extendInDocument(doc, { x: 0, y: 5 }, { x: 4, y: 5 }), { x: 20, y: 5 });
});

// ---- The click on the table ----

test('clicking near the end of a loose line moves that end to the first element ahead', () => {
  const run = fakePointerContext(lineDoc());
  downExtendToHitTool(run.ctx, pressAt({ x: 5.2, y: 0.2 }));
  assert.equal(run.commits.length, 1);
  assert.deepEqual(run.doc().lines[0].points, [{ x: 0, y: 0 }, { x: 12, y: 0 }]);
});

test('the first point of a line extends the other way', () => {
  const run = fakePointerContext(lineDoc());
  const doc = { ...run.doc(), lines: [createLine([{ x: 0, y: 0 }, { x: 5, y: 0 }]), createLine([{ x: -7, y: -5 }, { x: -7, y: 5 }])] };
  const second = fakePointerContext(doc);
  downExtendToHitTool(second.ctx, pressAt({ x: 0.1, y: 0 }));
  assert.deepEqual(second.doc().lines[0].points, [{ x: -7, y: 0 }, { x: 5, y: 0 }]);
});

test('clicking far from any end, or with nothing ahead, changes nothing', () => {
  const run = fakePointerContext(lineDoc());
  downExtendToHitTool(run.ctx, pressAt({ x: 2.5, y: 0 }));
  assert.equal(run.commits.length, 0);
  const alone = fakePointerContext({ ...emptyPatternDocument(), lines: [createLine([{ x: 0, y: 0 }, { x: 5, y: 0 }])] });
  downExtendToHitTool(alone.ctx, pressAt({ x: 5, y: 0 }));
  assert.equal(alone.commits.length, 0);
});

test('clicking the end of a straight panel edge slides that corner along the edge to the first element', () => {
  // 20 x 10 at the origin; a vertical line at x = 30 stops the top edge once extended to the right.
  const doc = { ...emptyPatternDocument(), panels: [rectanglePanel('P', 20, 10, { x: 0, y: 0 })], lines: [createLine([{ x: 30, y: -5 }, { x: 30, y: 15 }])] };
  const run = fakePointerContext(doc);
  downExtendToHitTool(run.ctx, pressAt({ x: 20.3, y: -0.1 }));
  assert.deepEqual(run.doc().panels[0].points[1], { x: 30, y: 0 });
  assert.deepEqual(run.doc().panels[0].points[0], { x: 0, y: 0 });
});
