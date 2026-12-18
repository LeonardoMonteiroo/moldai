// Run with `npm test`. Panels made from other panels: Linhas Paralelas strips and Gerar Painel copies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasAllowance, rectanglePanel, toTable } from './pattern-model';
import { setAllowance } from './pattern-operations';
import { parallelStripPanel } from './tool-parallel';
import { basePanelCopy } from './tool-generate';

test('a strip runs along the edge, on its outer side', () => {
  const front = rectanglePanel('Frente', 20, 10, { x: 5, y: 5 });
  const strip = parallelStripPanel(front, 0, 3);
  assert.ok(strip);
  assert.equal(strip.name, 'Frente - faixa');
  const corners = toTable(strip, strip.points);
  assert.deepEqual(corners, [
    { x: 5, y: 5 },
    { x: 25, y: 5 },
    { x: 25, y: 2 },
    { x: 5, y: 2 },
  ]);
  assert.equal(parallelStripPanel(front, 0, 0), null);
});

test('the base copy has no allowance and sits to the right of the cutting line', () => {
  const front = setAllowance(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 1);
  const base = basePanelCopy(front);
  assert.notEqual(base.id, front.id);
  assert.equal(base.name, 'Frente - base');
  assert.equal(hasAllowance(base), false);
  assert.deepEqual(base.points, front.points);
  assert.deepEqual(base.position, { x: 26, y: 0 });
});
