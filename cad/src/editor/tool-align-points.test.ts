// Run with `npm test`. Alinhar Pontos: the first picked point is the reference, "Aplicar" needs two or more.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyPatternDocument, rectanglePanel } from './pattern-model';
import { createLine } from './pattern-lines';
import type { ControlPointRef } from './tool-align-pick';
import { alignPickedPoints, alignPoints, canApplyAlign, togglePick } from './tool-align-points';
import { downAlignPicksTool } from './cad-pointer-align';
import { fakePointerContext, pressAt } from './cad-pointer-test-context';

test('horizontal puts every point at the reference y and leaves the reference and the x values alone', () => {
  const points = [{ x: 1, y: 5 }, { x: 7, y: 9 }, { x: 12, y: -3 }];
  assert.deepEqual(alignPoints(points, 0, 'horizontal'), [{ x: 1, y: 5 }, { x: 7, y: 5 }, { x: 12, y: 5 }]);
});

test('vertical puts every point at the reference x', () => {
  const points = [{ x: 1, y: 5 }, { x: 7, y: 9 }, { x: 12, y: -3 }];
  assert.deepEqual(alignPoints(points, 0, 'vertical'), [{ x: 1, y: 5 }, { x: 1, y: 9 }, { x: 1, y: -3 }]);
  // Any point can be the reference.
  assert.deepEqual(alignPoints(points, 2, 'vertical'), [{ x: 12, y: 5 }, { x: 12, y: 9 }, { x: 12, y: -3 }]);
});

test('Aplicar needs at least two points', () => {
  assert.equal(canApplyAlign([]), false);
  assert.equal(canApplyAlign([1]), false);
  assert.equal(canApplyAlign([1, 2]), true);
});

const mixedDoc = () => ({
  ...emptyPatternDocument(),
  panels: [rectanglePanel('Frente', 20, 10, { x: 5, y: 5 })],
  lines: [createLine([{ x: 40, y: 30 }, { x: 50, y: 33 }])],
});

test('picked points of a panel and of a loose line line up with the first one', () => {
  const doc = mixedDoc();
  const picks: ControlPointRef[] = [
    { kind: 'panel', panelId: doc.panels[0].id, index: 2 }, // (25, 15) on the table
    { kind: 'panel', panelId: doc.panels[0].id, index: 0 }, // (5, 5)
    { kind: 'line', lineId: doc.lines[0].id, index: 1 }, // (50, 33)
  ];
  const next = alignPickedPoints(doc, picks, 'horizontal');
  assert.deepEqual(next.panels[0].points[0], { x: 0, y: 10 }, 'relative to the panel: table y 15 is 10 inside it');
  assert.deepEqual(next.panels[0].points[2], { x: 20, y: 10 }, 'the reference does not move');
  assert.deepEqual(next.lines[0].points[1], { x: 50, y: 15 });
  assert.deepEqual(next.lines[0].points[0], { x: 40, y: 30 }, 'unpicked points stay');
  const vertical = alignPickedPoints(doc, picks, 'vertical');
  assert.deepEqual(vertical.lines[0].points[1], { x: 25, y: 33 });
});

test('a point of a locked panel does not move', () => {
  const doc = mixedDoc();
  doc.panels[0] = { ...doc.panels[0], locked: true };
  const next = alignPickedPoints(doc, [{ kind: 'line', lineId: doc.lines[0].id, index: 0 }, { kind: 'panel', panelId: doc.panels[0].id, index: 0 }], 'horizontal');
  assert.deepEqual(next.panels[0].points, doc.panels[0].points);
});

test('fewer than two points leave the document untouched', () => {
  const doc = mixedDoc();
  assert.equal(alignPickedPoints(doc, [{ kind: 'line', lineId: doc.lines[0].id, index: 0 }], 'horizontal'), doc);
});

test('a second pick of the same point takes it out of the list', () => {
  const a: ControlPointRef = { kind: 'line', lineId: 'l', index: 0 };
  const b: ControlPointRef = { kind: 'line', lineId: 'l', index: 1 };
  assert.deepEqual(togglePick(togglePick([], a), b), [a, b]);
  assert.deepEqual(togglePick([a, b], a), [b]);
});

// ---- The clicks on the table ----

test('clicks add points to the list, the first as the reference in the preview; Aplicar becomes available at two', () => {
  const run = fakePointerContext(mixedDoc());
  downAlignPicksTool(run.ctx, pressAt({ x: 25, y: 15 }));
  assert.equal(canApplyAlign(run.state.settings.alignPicks()), false);
  downAlignPicksTool(run.ctx, pressAt({ x: 50, y: 33 }));
  assert.equal(run.state.settings.alignPicks().length, 2);
  assert.equal(canApplyAlign(run.state.settings.alignPicks()), true);
  const styles = run.lastPreview()!.points!.map((p) => p.style);
  assert.deepEqual(styles, ['ref', 'start']);
  assert.deepEqual(run.lastPreview()!.points![0].at, { x: 25, y: 15 });
});

test('a click away from every point adds nothing; switching tool empties the list', () => {
  const run = fakePointerContext(mixedDoc());
  downAlignPicksTool(run.ctx, pressAt({ x: 100, y: 100 }));
  assert.equal(run.state.settings.alignPicks().length, 0);
  downAlignPicksTool(run.ctx, pressAt({ x: 25, y: 15 }));
  run.discard();
  assert.equal(run.state.settings.alignPicks().length, 0);
});
