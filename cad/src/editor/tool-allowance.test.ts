// Run with `npm test`. Margem de Costura clicks: the first click selects, then edges take the margin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cuttingOutline, rectanglePanel } from './pattern-model';
import { setEdgeAllowance } from './pattern-allowance';
import { allowanceChoiceFromSettings, nextAllowanceClick } from './tool-allowance';

test('the first click on a panel only selects it, even on an edge', () => {
  assert.deepEqual(nextAllowanceClick(null, { panelId: 'a', edge: 1 }), { select: { kind: 'panel', panelId: 'a' }, applyToEdge: null });
  assert.deepEqual(nextAllowanceClick('b', { panelId: 'a', edge: 1 }), { select: { kind: 'panel', panelId: 'a' }, applyToEdge: null });
});

test('with the panel selected, a click on an edge applies to that edge', () => {
  assert.deepEqual(nextAllowanceClick('a', { panelId: 'a', edge: 2 }), { select: { kind: 'edge', panelId: 'a', edge: 2 }, applyToEdge: 2 });
});

test('a click inside the selected panel, or on the empty table, applies nothing', () => {
  assert.deepEqual(nextAllowanceClick('a', { panelId: 'a', edge: null }), { select: { kind: 'panel', panelId: 'a' }, applyToEdge: null });
  assert.deepEqual(nextAllowanceClick('a', { panelId: null, edge: null }), { select: { kind: 'none' }, applyToEdge: null });
});

test('an unedited Final (or one equal to Inicial) gives a constant margin', () => {
  assert.deepEqual(allowanceChoiceFromSettings(1, null, 'straight'), { start: 1, end: null, finish: 'straight' });
  assert.deepEqual(allowanceChoiceFromSettings(1, 1, 'chamfer'), { start: 1, end: null, finish: 'chamfer' });
  assert.deepEqual(allowanceChoiceFromSettings(1, 3, 'round'), { start: 1, end: 3, finish: 'round' });
});

test('clicking one edge leaves the others without margin', () => {
  const panel = setEdgeAllowance(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), allowanceChoiceFromSettings(2, null, 'straight'), 2);
  assert.deepEqual(panel.allowances, [0, 0, 2, 0]);
  assert.equal(Math.max(...cuttingOutline(panel).map((p) => p.y)), 12);
  assert.equal(Math.min(...cuttingOutline(panel).map((p) => p.y)), 0);
});
