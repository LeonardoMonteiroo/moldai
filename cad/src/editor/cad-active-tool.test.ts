import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActiveToolSignal } from './cad-active-tool';
import { isToolAvailable, moduleLockedTools, toolByKey } from './cad-tools';
import { cadShortcutFor } from './cad-shortcuts';

const press = (key: string) => ({ key, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false });

test('the three Encaixe tools are unavailable, every other tool still is', () => {
  assert.deepEqual([...moduleLockedTools].sort(), ['cutPoint', 'groupPanels', 'safetyMargin']);
  assert.equal(isToolAvailable('safetyMargin'), false);
  assert.equal(isToolAvailable('cutPoint'), false);
  assert.equal(isToolAvailable('groupPanels'), false);
  assert.equal(isToolAvailable('select'), true);
  assert.equal(isToolAvailable('grade'), true);
});

test('S and K pick no tool, while other keys still do', () => {
  assert.equal(toolByKey('S'), undefined);
  assert.equal(toolByKey('k'), undefined);
  assert.equal(cadShortcutFor(press('s')), null);
  assert.equal(cadShortcutFor(press('K')), null);
  assert.deepEqual(cadShortcutFor(press('R')), { kind: 'tool', tool: 'rectangle' });
});

test('the active tool signal refuses the Encaixe tools from set and update, and accepts the rest', () => {
  const tool = createActiveToolSignal('select');
  tool.set('safetyMargin');
  assert.equal(tool(), 'select');
  tool.update(() => 'cutPoint');
  assert.equal(tool(), 'select');
  tool.set('line');
  assert.equal(tool(), 'line');
  tool.set('groupPanels');
  assert.equal(tool(), 'line');
});
