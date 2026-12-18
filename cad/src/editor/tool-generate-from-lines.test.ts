// Run with `npm test`. Gerar Painel: closed loose lines become panels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type ConstructionLine, type PatternDocument, emptyPatternDocument, panelTableBounds } from './pattern-model';
import { type GeneratePanelForm, canGeneratePanels, findClosedLineAt, generatePanelFromSelection } from './tool-generate-from-lines';

const rectangleLine: ConstructionLine = {
  id: 'line-1',
  kind: 'rectangle',
  points: [{ x: 5, y: 3 }, { x: 25, y: 3 }, { x: 25, y: 13 }, { x: 5, y: 13 }],
  closed: true,
  smooth: false,
};
const openLine: ConstructionLine = { id: 'line-2', kind: 'line', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }], closed: false, smooth: false };
const docWith = (...lines: ConstructionLine[]): PatternDocument => ({ ...emptyPatternDocument(), lines });
const form: GeneratePanelForm = { name: '  Frente ', textSize: 0.8, grainAngle: 90, rotationAllowed: 'free', asReference: true, deleteLines: false };

test('the button needs a closed line to be selected', () => {
  const doc = docWith(rectangleLine, openLine);
  assert.equal(canGeneratePanels(doc, { kind: 'none' }), false);
  assert.equal(canGeneratePanels(doc, { kind: 'line', lineId: 'line-2' }), false);
  assert.equal(canGeneratePanels(doc, { kind: 'line', lineId: 'missing' }), false);
  assert.equal(canGeneratePanels(doc, { kind: 'line', lineId: 'line-1' }), true);
});

test('a 20 × 10 rectangle line becomes a panel with the typed name and the form values', () => {
  const result = generatePanelFromSelection(docWith(rectangleLine), { kind: 'line', lineId: 'line-1' }, form);
  assert.ok(result);
  const panel = result.doc.panels.find((p) => p.id === result.panelId)!;
  assert.equal(panel.name, 'Frente');
  assert.equal(panel.points.length, 4);
  const bounds = panelTableBounds(panel);
  assert.deepEqual([bounds.minX, bounds.minY, bounds.maxX, bounds.maxY], [5, 3, 25, 13]);
  assert.deepEqual([panel.textSize, panel.grainAngle, panel.rotationAllowed, panel.showReference], [0.8, 90, 'free', true]);
});

test('an empty name falls back to Painel, and nothing is generated from an open line', () => {
  const doc = docWith(rectangleLine, openLine);
  const result = generatePanelFromSelection(doc, { kind: 'line', lineId: 'line-1' }, { ...form, name: '  ', asReference: false });
  assert.equal(result!.doc.panels[0].name, 'Painel');
  assert.equal(result!.doc.panels[0].showReference, false);
  assert.equal(generatePanelFromSelection(doc, { kind: 'line', lineId: 'line-2' }, form), null);
});

test('Excluir linhas de construção removes the source line, otherwise it stays', () => {
  const doc = docWith(rectangleLine, openLine);
  const kept = generatePanelFromSelection(doc, { kind: 'line', lineId: 'line-1' }, form)!;
  assert.deepEqual(kept.doc.lines.map((l) => l.id), ['line-1', 'line-2']);
  const removed = generatePanelFromSelection(doc, { kind: 'line', lineId: 'line-1' }, { ...form, deleteLines: true })!;
  assert.deepEqual(removed.doc.lines.map((l) => l.id), ['line-2']);
});

test('a closing point that repeats the first one is not a corner, and a smooth line keeps its points', () => {
  const repeated = { ...rectangleLine, points: [...rectangleLine.points, rectangleLine.points[0]] };
  const curve: ConstructionLine = { ...rectangleLine, id: 'line-3', kind: 'curve', smooth: true };
  const doc = docWith(repeated, curve);
  assert.equal(generatePanelFromSelection(doc, { kind: 'line', lineId: 'line-1' }, form)!.doc.panels[0].points.length, 4);
  assert.equal(generatePanelFromSelection(doc, { kind: 'line', lineId: 'line-3' }, form)!.doc.panels[0].points.length, 4);
});

test('clicking the outline selects a closed line; clicking inside only does with Selecionar forma', () => {
  const lines = [rectangleLine, openLine];
  assert.equal(findClosedLineAt(lines, { x: 15, y: 3.1 }, 0.3, false)?.id, 'line-1');
  assert.equal(findClosedLineAt(lines, { x: 15, y: 8 }, 0.3, false), null);
  assert.equal(findClosedLineAt(lines, { x: 15, y: 8 }, 0.3, true)?.id, 'line-1');
  assert.equal(findClosedLineAt(lines, { x: 10, y: 0 }, 0.3, true), null, 'an open line is never picked');
});

test('inside several closed lines, Selecionar forma picks the smallest', () => {
  const inner = { ...rectangleLine, id: 'inner', points: [{ x: 10, y: 5 }, { x: 15, y: 5 }, { x: 15, y: 9 }, { x: 10, y: 9 }] };
  assert.equal(findClosedLineAt([rectangleLine, inner], { x: 12, y: 7 }, 0.3, true)?.id, 'inner');
});
