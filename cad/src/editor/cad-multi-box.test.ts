// Run with `npm test`. The L / A / X / Y box over several panels picked together (cad-multi-box.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMultiTransformField, moveSelectionTo, resizeSelectionTo, selectionBox } from './cad-multi-box';
import { panelBox } from './panel-transform';
import { rectanglePanel } from './pattern-model';
import type { PatternDocument } from './pattern-model';

const left = rectanglePanel('Esquerda', 40, 30, { x: 10, y: 5 });
const right = rectanglePanel('Direita', 40, 30, { x: 60, y: 5.75 });
const asDoc = (...panels: ReturnType<typeof rectanglePanel>[]) => ({ panels }) as unknown as PatternDocument;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test('the box of two panels with a gap is the rectangle that encloses both', () => {
  const box = selectionBox([left, right])!;
  assert.deepEqual([box.x, box.y], [10, 5]);
  near(box.width, 90);
  near(box.height, 30.75);
});

test('one panel alone reads the same numbers as the single-panel box', () => {
  assert.deepEqual(selectionBox([left]), panelBox(left));
});

test('changing X or Y moves every panel by the same distance', () => {
  const moved = moveSelectionTo([left, right], 0, 0);
  assert.deepEqual(selectionBox(moved)!.x, 0);
  assert.deepEqual(selectionBox(moved)!.y, 0);
  assert.deepEqual(moved.map((p) => [p.position.x - 0, p.position.y]), [[0, 0], [50, 0.75]]);
});

test('changing L scales every panel and the gap between them, keeping the top-left corner', () => {
  const [a, b] = resizeSelectionTo([left, right], { width: 45 });
  near(selectionBox([a, b])!.width, 45);
  near(panelBox(a).width, 20);
  near(panelBox(b).x, 10 + 50 / 2);
  assert.deepEqual([selectionBox([a, b])!.x, selectionBox([a, b])!.y], [10, 5]);
  near(panelBox(a).height, 30);
});

test('with the proportion lock, A also drives L', () => {
  const [a, b] = resizeSelectionTo([left, right], { height: 61.5 }, true);
  near(selectionBox([a, b])!.height, 61.5);
  near(selectionBox([a, b])!.width, 180);
  assert.ok(a.id !== b.id);
});

test('typing in the box changes every picked panel in one new document, and leaves the others', () => {
  const other = rectanglePanel('Outro', 5, 5, { x: 200, y: 200 });
  const doc = asDoc(left, right, other);
  const next = applyMultiTransformField(doc, [left.id, right.id], 'x', 20, { percent: false, keepProportion: false });
  assert.notEqual(next, doc);
  assert.equal(next.panels[2], other);
  near(selectionBox(next.panels.slice(0, 2))!.x, 20);
  assert.equal(applyMultiTransformField(doc, [left.id, right.id], 'x', 10, { percent: false, keepProportion: false }), doc);
});
