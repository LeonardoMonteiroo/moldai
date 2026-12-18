// Run with `npm test`. Tabela de Medidas: "Nova Medida" with the outline of panels, the "+" sum,
// the name requirement, and persistence in doc.measures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyPatternDocument, normalizeDocument, rectanglePanel } from './pattern-model';
import { setPointGrade } from './pattern-grading';
import {
  addMeasureRow,
  addMeasureSource,
  canSaveMeasure,
  draftToMeasureRow,
  draftValue,
  emptyMeasureDraft,
  measureRowValue,
  removeMeasureRow,
  setDraftManualValue,
  updateMeasureSource,
} from './cad-measure-table-model';

/** 10 x 5 panel in the base size (M); its two right points move +1 cm per size, so the perimeter is 30 + 2 per size step. */
function tenByFive() {
  let panel = rectanglePanel('Painel Teste', 10, 5, { x: 0, y: 0 });
  panel = setPointGrade(panel, 1, { dx: 1, dy: 0 });
  panel = setPointGrade(panel, 2, { dx: 1, dy: 0 });
  return panel;
}

const docWith = () => ({ ...emptyPatternDocument(), panels: [tenByFive()] });

test('a measure using the outline of a 10 x 5 panel is 30 in the base size and grows 2 per size step', () => {
  const doc = docWith();
  const named = { ...addMeasureSource(emptyMeasureDraft(doc), doc, doc.panels[0].id), name: 'Contorno' };
  assert.equal(draftValue(named, doc.baseSize, doc), 30);
  assert.deepEqual([0, 1, 2, 3, 4].map((size) => draftValue(named, size, doc)), [26, 28, 30, 32, 34]);
});

test('the "+" adds another source and the values are summed (whole panel + one segment)', () => {
  const doc = docWith();
  let draft = addMeasureSource(emptyMeasureDraft(doc), doc, doc.panels[0].id);
  draft = addMeasureSource(draft, doc, doc.panels[0].id);
  assert.equal(draft.sources.length, 2);
  draft = updateMeasureSource(draft, 1, { panelId: doc.panels[0].id, edge: 0 });
  assert.equal(draftValue(draft, doc.baseSize, doc), 30 + 10);
  assert.equal(draftValue(draft, 4, doc), 34 + 12);
});

test('typed values are used while the outline is off, and the outline ignores them', () => {
  const doc = docWith();
  let draft = setDraftManualValue(emptyMeasureDraft(doc), 2, 12.5);
  assert.equal(draftValue(draft, 2, doc), 12.5);
  assert.equal(draftValue(draft, 0, doc), 0);
  draft = addMeasureSource(draft, doc, doc.panels[0].id);
  assert.equal(draftValue(draft, 2, doc), 30);
});

test('Salvar needs a name: a blank name is rejected and saves nothing', () => {
  const doc = docWith();
  const draft = addMeasureSource(emptyMeasureDraft(doc), doc, doc.panels[0].id);
  assert.equal(canSaveMeasure(draft), false);
  assert.equal(canSaveMeasure({ ...draft, name: '   ' }), false);
  assert.equal(addMeasureRow(doc, { ...draft, name: '  ' }), doc);
  assert.equal(canSaveMeasure({ ...draft, name: 'Gola' }), true);
});

test('the saved row lives in doc.measures, keeps its values per size and survives normalizeDocument', () => {
  const doc = docWith();
  const draft = { ...addMeasureSource(emptyMeasureDraft(doc), doc, doc.panels[0].id), name: ' Contorno ' };
  const saved = addMeasureRow(doc, draft, 'm1');
  assert.equal(saved.measures.length, 1);
  assert.equal(saved.measures[0].name, 'Contorno');
  assert.equal(saved.measures[0].refs.length, 4, 'one reference per edge of the outline');
  const reloaded = normalizeDocument(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(reloaded.measures, saved.measures);
  assert.deepEqual([0, 1, 2, 3, 4].map((size) => measureRowValue(reloaded.measures[0], size, reloaded)), [26, 28, 30, 32, 34]);
});

test('a saved manual measure keeps the typed values and Sem grade has a single value', () => {
  const doc = docWith();
  const draft = { ...setDraftManualValue(emptyMeasureDraft(doc), 1, 7), name: 'Busto' };
  const row = draftToMeasureRow(draft, doc, 'm2');
  assert.equal(measureRowValue(row, 1, doc), 7);
  assert.equal(measureRowValue(row, 2, doc), 0);

  const ungraded = { ...doc, sizes: [] as string[], baseSize: 0 };
  const outline = { ...addMeasureSource(emptyMeasureDraft(ungraded), ungraded, ungraded.panels[0].id), name: 'Contorno' };
  assert.equal(measureRowValue(draftToMeasureRow(outline, ungraded, 'm3'), 0, ungraded), 30);
});

test('deleting a row removes only that row, and a deleted panel makes its source count as 0', () => {
  const doc = docWith();
  const draft = { ...addMeasureSource(emptyMeasureDraft(doc), doc, doc.panels[0].id), name: 'A' };
  const two = addMeasureRow(addMeasureRow(doc, draft, 'a'), { ...draft, name: 'B' }, 'b');
  assert.deepEqual(removeMeasureRow(two, 'a').measures.map((row) => row.id), ['b']);
  assert.equal(measureRowValue(two.measures[0], 2, { ...two, panels: [] }), 0);
});
