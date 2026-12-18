import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rectanglePanel } from './pattern-model';
import { setCurve } from './pattern-operations';
import { neighbourPanelId, pasteOffsetCm, pastedPanels, smoothPanelCurves, toggleTransformMode } from './cad-topbar-operations';

test('Suavizar Curvas centres the control on the edge, keeping the bulge, and leaves straight edges', () => {
  const panel = setCurve(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 0, { x: 4, y: -3 });
  const smooth = smoothPanelCurves(panel);
  assert.deepEqual(smooth.curves[0], { x: 10, y: -3 });
  assert.equal(smooth.curves[1], null);
});

test('pasted copies get new ids and move 5 cm', () => {
  const original = rectanglePanel('A', 10, 10, { x: 1, y: 2 });
  const [copy] = pastedPanels([original]);
  assert.notEqual(copy.id, original.id);
  assert.deepEqual(copy.position, { x: 1 + pasteOffsetCm, y: 2 + pasteOffsetCm });
});

test('next and previous panel wrap around', () => {
  const panels = [rectanglePanel('A', 1, 1, { x: 0, y: 0 }), rectanglePanel('B', 1, 1, { x: 0, y: 0 })];
  assert.equal(neighbourPanelId(panels, panels[1].id, 1), panels[0].id);
  assert.equal(neighbourPanelId(panels, panels[0].id, -1), panels[1].id);
  assert.equal(neighbourPanelId(panels, null, 1), panels[0].id);
  assert.equal(neighbourPanelId([], null, 1), null);
});

test('⌘→ and ⌘← cycle in document order and skip hidden panels', () => {
  const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((name) => rectanglePanel(name, 10, 10, { x: 0, y: 0 }));
  const panels = [a, { ...b, hidden: true }, c, { ...d, hidden: true }];
  assert.equal(neighbourPanelId(panels, a.id, 1), c.id);
  assert.equal(neighbourPanelId(panels, c.id, 1), a.id);
  assert.equal(neighbourPanelId(panels, a.id, -1), c.id);
  assert.equal(neighbourPanelId(panels, c.id, -1), a.id);
  // From a hidden (still selected) panel the next visible one follows in document order.
  assert.equal(neighbourPanelId(panels, b.id, 1), c.id);
  assert.equal(neighbourPanelId(panels, null, -1), c.id);
  assert.equal(neighbourPanelId(panels, null, 1), a.id);
  assert.equal(neighbourPanelId(panels.map((p) => ({ ...p, hidden: true })), a.id, 1), null);
});

test('Rotacionar and Redimensionar toggle on and off, one at a time', () => {
  const off = { rotate: false, resize: false };
  const rotating = toggleTransformMode(off, 'rotate');
  assert.deepEqual(rotating, { rotate: true, resize: false });
  assert.deepEqual(toggleTransformMode(rotating, 'resize'), { rotate: false, resize: true });
  assert.deepEqual(toggleTransformMode(rotating, 'rotate'), off);
});
