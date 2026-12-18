import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadShortcutFor } from './cad-shortcuts';
import { patternFileName, patternToSvg } from './pattern-export';
import { addPanel } from './pattern-operations';
import { emptyPatternDocument, rectanglePanel } from './pattern-model';

const press = (key: string, extra: Partial<{ metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...extra,
});

test('letters pick tools, but with ⌘ they run commands', () => {
  assert.deepEqual(cadShortcutFor(press('l')), { kind: 'tool', tool: 'line' });
  assert.deepEqual(cadShortcutFor(press('l', { metaKey: true })), { kind: 'flip', direction: 'horizontal' });
  assert.deepEqual(cadShortcutFor(press('k', { metaKey: true })), { kind: 'flip', direction: 'vertical' });
  assert.deepEqual(cadShortcutFor(press('1')), { kind: 'tool', tool: 'allowance' });
  assert.deepEqual(cadShortcutFor(press('z', { ctrlKey: true, shiftKey: true })), { kind: 'redo' });
  assert.deepEqual(cadShortcutFor(press('y', { metaKey: true })), { kind: 'redo' });
});

test('every construction tool of the shortcut list has its key', () => {
  const expected = { V: 'select', R: 'rectangle', O: 'ellipse', L: 'line', C: 'curve', E: 'extend', H: 'freehand', P: 'points', T: 'text', Y: 'align', W: 'digitize', X: 'perimeter' };
  for (const [key, tool] of Object.entries(expected)) assert.deepEqual(cadShortcutFor(press(key.toLowerCase())), { kind: 'tool', tool });
});

test('U, I and G toggle the magnet, the guides and the ghost', () => {
  assert.deepEqual(cadShortcutFor(press('u')), { kind: 'toggle-snap' });
  assert.deepEqual(cadShortcutFor(press('I', { shiftKey: true })), { kind: 'toggle-guides' });
  assert.deepEqual(cadShortcutFor(press('g')), { kind: 'toggle-ghost' });
});

test('⌘A, ⌘C, ⌘X and ⌘V select and use the clipboard; ⌘0 fits the table', () => {
  assert.deepEqual(cadShortcutFor(press('a', { metaKey: true })), { kind: 'select-all' });
  assert.deepEqual(cadShortcutFor(press('c', { ctrlKey: true })), { kind: 'copy' });
  assert.deepEqual(cadShortcutFor(press('x', { metaKey: true })), { kind: 'cut' });
  assert.deepEqual(cadShortcutFor(press('v', { metaKey: true })), { kind: 'paste' });
  assert.deepEqual(cadShortcutFor(press('0', { metaKey: true })), { kind: 'fit' });
  assert.deepEqual(cadShortcutFor(press('=', { metaKey: true })), { kind: 'zoom-in' });
  assert.deepEqual(cadShortcutFor(press('-', { metaKey: true })), { kind: 'zoom-out' });
});

test('⌘ + arrows go to the next or previous panel; plain arrows nudge 1 mm, or 1 cm with Shift', () => {
  assert.deepEqual(cadShortcutFor(press('ArrowRight', { metaKey: true })), { kind: 'cycle-panel', step: 1 });
  assert.deepEqual(cadShortcutFor(press('ArrowLeft', { ctrlKey: true })), { kind: 'cycle-panel', step: -1 });
  assert.deepEqual(cadShortcutFor(press('ArrowLeft')), { kind: 'nudge', dx: -0.1, dy: 0 });
  assert.deepEqual(cadShortcutFor(press('ArrowDown', { shiftKey: true })), { kind: 'nudge', dx: 0, dy: 1 });
});

test('Backspace and Delete remove', () => {
  assert.deepEqual(cadShortcutFor(press('Backspace')), { kind: 'remove' });
  assert.deepEqual(cadShortcutFor(press('Delete')), { kind: 'remove' });
});

test('unknown keys do nothing', () => {
  assert.equal(cadShortcutFor(press('q')), null);
  assert.equal(cadShortcutFor(press('q', { metaKey: true })), null);
  assert.equal(cadShortcutFor(press('l', { altKey: true })), null);
});

test('the SVG export is in real centimetres and escapes names', () => {
  const panel = { ...rectanglePanel('Frente <A>', 20, 30, { x: 0, y: 0 }) };
  const svg = patternToSvg(addPanel(emptyPatternDocument(), panel), 'Saia & blusa');
  assert.match(svg, /width="\d+cm"/);
  assert.match(svg, /Frente &lt;A&gt;/);
  assert.match(svg, /Saia &amp; blusa/);
  assert.equal(patternFileName('Saia Évasê / 2027'), 'Saia-Evase-2027.svg');
});
