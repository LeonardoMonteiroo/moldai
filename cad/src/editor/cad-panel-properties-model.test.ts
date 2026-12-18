// Run with `npm test`. Covers the Propriedades block of the panel inspector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toggleNotchAtPoint, defaultNotchStyle } from './tool-notch';
import { applyPropertiesToAllPanels, canRemoveAllNotches, panelRotationChoices, panelTextSizes, textSizeChoices } from './cad-panel-properties-model';
import { defaultPanelProperties, rectanglePanel } from './pattern-model';
import type { PatternDocument } from './pattern-model';

test('Tam. do texto offers 0,2 to 2 cm only, and the default 1,4 is among them', () => {
  assert.equal(panelTextSizes[0], 0.2);
  assert.deepEqual(panelTextSizes.slice(0, 5), [0.2, 0.25, 0.3, 0.4, 0.5]);
  assert.equal(panelTextSizes[panelTextSizes.length - 1], 2);
  assert.equal(Math.max(...panelTextSizes), 2);
  assert.ok(panelTextSizes.includes(1.4));
  assert.ok(panelTextSizes.includes(defaultPanelProperties.textSize));
  assert.equal(panelTextSizes.length, 20);
});

test('a panel with a text size outside the list still shows it', () => {
  assert.ok(textSizeChoices(3).includes(3));
  assert.deepEqual(textSizeChoices(1.4), panelTextSizes);
});

test('Rotação Permitida offers Livre, 90º, 180º and Sem Rotação', () => {
  assert.deepEqual(panelRotationChoices.map((c) => c.label), ['Livre', '90 º', '180 º', 'Sem Rotação']);
  assert.deepEqual(panelRotationChoices.map((c) => c.value), ['free', '90', '180', 'none']);
});

test('Aplicar em todos os painéis copies the cutting properties but not name, shape or position', () => {
  const source = {
    ...rectanglePanel('Frente', 20, 10, { x: 1, y: 2 }),
    textSize: 0.8, grainAngle: 90, rotationAllowed: 'none' as const, cutQuantity: 3,
    allowMirror: true, tubularFold: true, showReference: true, showQuantity: true,
  };
  const other = rectanglePanel('Costas', 30, 15, { x: 50, y: 60 });
  const doc = { panels: [source, other] } as unknown as PatternDocument;
  const next = applyPropertiesToAllPanels(doc, source).panels[1];
  assert.equal(next.textSize, 0.8);
  assert.equal(next.grainAngle, 90);
  assert.equal(next.rotationAllowed, 'none');
  assert.equal(next.cutQuantity, 3);
  assert.deepEqual([next.allowMirror, next.tubularFold, next.showReference, next.showQuantity], [true, true, true, true]);
  assert.equal(next.name, 'Costas');
  assert.deepEqual(next.position, { x: 50, y: 60 });
  assert.equal(next.points.length, other.points.length);
});

test('"Remover todos os piques" is enabled once a notch is marked, disabled when there is none', () => {
  const bare = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  assert.equal(canRemoveAllNotches(bare), false);
  assert.equal(canRemoveAllNotches(toggleNotchAtPoint(bare, 1, defaultNotchStyle)), true);
});
