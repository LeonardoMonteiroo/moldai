// Top bar behaviours of the original: Travar, Remover, Inverter, Esconder pontos, Mostrar Medidas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type PatternPanel, emptyPatternDocument, ellipsePanel, rectanglePanel } from './pattern-model';
import { addPanel, flipPanel, setAllowance, setCurve } from './pattern-operations';
import { createLine } from './pattern-lines';
import { lockButtonLabel, lockButtonState, panelIsClickable, toggleLockOfSelection } from './cad-panel-lock';
import { removeSelectedObject } from './cad-remove';
import { panelPointMarks, visiblePointMarks } from './cad-render-points';
import { edgeMeasureMarks, formatMeasureCm } from './cad-render-overlays';
import { cutEdgeMeasures } from './cad-render-cut-measures';

const gola = (): PatternPanel => rectanglePanel('gola', 5, 45.5, { x: 10, y: 10 });

test('a locked panel is not a hit target, an unlocked one is', () => {
  assert.equal(panelIsClickable({ locked: true }), false);
  assert.equal(panelIsClickable({ locked: false }), true);
});

test('Travar locks the selected panel and keeps it selected; the button then says Destravar', () => {
  const panel = gola();
  const doc = addPanel(emptyPatternDocument(), panel);
  assert.equal(lockButtonLabel(panel), 'Travar');
  const locked = toggleLockOfSelection(doc, { kind: 'panel', panelId: panel.id }, panel)!;
  assert.equal(locked.doc.panels[0].locked, true);
  const selection = { kind: 'panel', panelId: panel.id } as const;
  assert.deepEqual(locked.selection, selection);
  assert.equal(lockButtonLabel(locked.doc.panels[0]), 'Destravar');
  // The same button unlocks it and keeps the selection.
  const unlocked = toggleLockOfSelection(locked.doc, selection, locked.doc.panels[0])!;
  assert.equal(unlocked.doc.panels[0].locked, false);
  assert.deepEqual(unlocked.selection, selection);
  assert.equal(toggleLockOfSelection(doc, { kind: 'none' }, null), null);
});

test('the lock button: Travar/Destravar by the selected panel, disabled with nothing selected', () => {
  assert.deepEqual(lockButtonState(null), { label: 'Travar', enabled: false, action: 'none' });
  assert.deepEqual(lockButtonState({ locked: false }), { label: 'Travar', enabled: true, action: 'lock' });
  assert.deepEqual(lockButtonState({ locked: true }), { label: 'Destravar', enabled: true, action: 'unlock' });
});

test('Remover deletes the selected panel, text, line or point at once, and keeps locked panels', () => {
  const panel = gola();
  let doc = addPanel(emptyPatternDocument(), panel);
  doc = { ...doc, texts: [{ id: 't1', position: { x: 0, y: 0 }, text: 'x', size: 1 }], lines: [createLine([{ x: 0, y: 0 }, { x: 5, y: 5 }])] };
  assert.equal(removeSelectedObject(doc, { kind: 'panel', panelId: panel.id })!.doc.panels.length, 0);
  assert.equal(removeSelectedObject(doc, { kind: 'text', textId: 't1' })!.doc.texts.length, 0);
  assert.equal(removeSelectedObject(doc, { kind: 'line', lineId: doc.lines[0].id })!.doc.lines.length, 0);
  assert.equal(removeSelectedObject(doc, { kind: 'none' }), null);
  const point = removeSelectedObject(doc, { kind: 'point', panelId: panel.id, index: 1 })!;
  assert.equal(point.doc.panels[0].points.length, 3);
  assert.deepEqual(point.selection, { kind: 'panel', panelId: panel.id });
  const lockedDoc = { ...doc, panels: [{ ...panel, locked: true }] };
  assert.equal(removeSelectedObject(lockedDoc, { kind: 'panel', panelId: panel.id }), null);
});

test('Inverter swaps left and right on the vertical axis, and flipping twice restores the panel', () => {
  const panel = { ...rectanglePanel('manga', 10, 20, { x: 0, y: 0 }), points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 20 }, { x: 2, y: 20 }], grainAngle: 90 };
  const flipped = flipPanel(panel, 'horizontal');
  assert.deepEqual(flipped.points[0], { x: 10, y: 0 });
  assert.deepEqual(flipped.points[3], { x: 8, y: 20 });
  assert.equal(flipped.grainAngle, 270);
  assert.deepEqual(flipPanel(flipped, 'horizontal').points, panel.points);
  const upside = flipPanel(panel, 'vertical');
  assert.deepEqual(upside.points[0], { x: 0, y: 20 });
  assert.equal(upside.grainAngle, 90);
  assert.deepEqual(flipPanel(upside, 'vertical'), panel);
});

test('Inverter also mirrors the panel text: each flip toggles its flag', () => {
  const panel = gola();
  assert.deepEqual(panel.labelFlip, { x: false, y: false });
  const once = flipPanel(panel, 'horizontal');
  assert.deepEqual(once.labelFlip, { x: true, y: false });
  assert.deepEqual(flipPanel(once, 'vertical').labelFlip, { x: true, y: true });
  assert.deepEqual(flipPanel(once, 'horizontal').labelFlip, { x: false, y: false });
});

test('Esconder pontos keeps corners and hides only the points inside curves', () => {
  const oval = panelPointMarks(ellipsePanel('Oval', 10, 6, { x: 0, y: 0 }));
  assert.equal(visiblePointMarks(oval, true).length, 0);
  assert.equal(visiblePointMarks(oval, false).length, oval.length);
  // One bent edge: its two end points touch a straight edge too, so all four corners stay.
  const bent = panelPointMarks(setCurve(rectanglePanel('Q', 10, 10, { x: 0, y: 0 }), 0, { x: 5, y: -3 }));
  assert.equal(visiblePointMarks(bent, true).length, 4);
  // Two bends in a row make the point between them an intermediate one: it goes, the others stay with their index.
  const twoBends = panelPointMarks(setCurve(setCurve(rectanglePanel('Q', 10, 10, { x: 0, y: 0 }), 0, { x: 5, y: -3 }), 1, { x: 13, y: 5 }));
  assert.deepEqual(visiblePointMarks(twoBends, true).map((mark) => mark.index), [0, 2, 3]);
});

test('Mostrar Medidas: every edge with two decimals and a comma', () => {
  assert.equal(formatMeasureCm(5), '5,00 cm');
  assert.equal(formatMeasureCm(45.5), '45,50 cm');
  const texts = edgeMeasureMarks(gola()).map((mark) => mark.text);
  assert.deepEqual(texts, ['5,00 cm', '45,50 cm', '5,00 cm', '45,50 cm']);
});

test('Mostrar Medidas: with 2 cm of allowance the cutting line reads 9 x 49,5 next to the 5 x 45,5 base', () => {
  const withAllowance = setAllowance(gola(), 2);
  const cuts = cutEdgeMeasures(withAllowance).map((cut) => Math.round(cut.length * 100) / 100);
  assert.deepEqual(cuts, [9, 49.5, 9, 49.5]);
  const texts = edgeMeasureMarks(withAllowance).map((mark) => mark.text);
  assert.deepEqual(texts, ['5,00 cm', '9,00 cm', '45,50 cm', '49,50 cm', '5,00 cm', '9,00 cm', '45,50 cm', '49,50 cm']);
  // Base labels sit inside the sewing line, cutting ones outside it by the allowance.
  const [base, cut] = edgeMeasureMarks(withAllowance);
  assert.ok(base.pushPx < 0 && cut.pushPx > 0);
  assert.equal(cut.outsetCm, 2);
  assert.equal(cutEdgeMeasures(gola()).length, 0);
});

test('Mostrar Medidas: the fold edge has no cutting length', () => {
  const folded = { ...setAllowance(gola(), 2), foldEdge: 0 };
  assert.deepEqual(cutEdgeMeasures(folded).map((cut) => cut.edge), [1, 2, 3]);
});
