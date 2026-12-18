// Run with `npm test`. The double-click confirmation of the drag tools (Bainha, Dobrar, Desdobrar, Linhas Paralelas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type DragConfirmEvent, type DragConfirmState, emptyDragConfirm, stepDragConfirm } from './tool-drag-confirm';

const run = (events: DragConfirmEvent<string>[]) => {
  let state: DragConfirmState<string> = emptyDragConfirm();
  const confirmed: string[] = [];
  for (const event of events) {
    const step = stepDragConfirm(state, event);
    state = step.state;
    if (step.confirm) confirmed.push(step.confirm);
  }
  return { state, confirmed };
};

test('a single click after the drag confirms nothing', () => {
  const { state, confirmed } = run([{ kind: 'press', clicks: 1 }, { kind: 'drag', plan: 'flap' }, { kind: 'press', clicks: 1 }]);
  assert.deepEqual(confirmed, []);
  assert.equal(state.pending, 'flap');
});

test('the double click confirms the dragged plan once', () => {
  const { state, confirmed } = run([
    { kind: 'press', clicks: 1 },
    { kind: 'drag', plan: 'flap' },
    { kind: 'press', clicks: 1 },
    { kind: 'press', clicks: 2 },
    { kind: 'press', clicks: 2 },
  ]);
  assert.deepEqual(confirmed, ['flap']);
  assert.equal(state.pending, null);
});

test('a double click with nothing dragged does nothing', () => {
  assert.deepEqual(run([{ kind: 'press', clicks: 1 }, { kind: 'press', clicks: 2 }]).confirmed, []);
});

test('dragging inward (no plan) clears the pending plan, so the double click does nothing', () => {
  const { confirmed } = run([{ kind: 'drag', plan: 'flap' }, { kind: 'drag', plan: null }, { kind: 'press', clicks: 2 }]);
  assert.deepEqual(confirmed, []);
});

test('switching tool before the double click discards the plan', () => {
  const { confirmed } = run([{ kind: 'drag', plan: 'flap' }, { kind: 'toolChange' }, { kind: 'press', clicks: 2 }]);
  assert.deepEqual(confirmed, []);
});
