// Run with `npm test`. Conferência de Medidas (Fita Métrica) maths: lengths per size, sum row,
// base-only filter, manual rows, clearing, and the floating box position.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyPatternDocument, rectanglePanel } from './pattern-model';
import { setPointGrade } from './pattern-grading';
import {
  edgeCheckRow,
  checkRowValue,
  checkSumValue,
  formatMeasureValue,
  manualCheckRow,
  measureColumns,
  parseMeasureInput,
  removeCheckRow,
  setManualCheckValue,
} from './cad-measure-math';
import { CadMeasureCheckState } from './cad-measure-check-state';
import { clampFloatingPosition } from './cad-floating-position';

/** A collar-like panel: 24,75 cm wide in the base size (M), growing 1 cm per size on its two right points. */
function gradedCollar() {
  let panel = rectanglePanel('gola', 24.75, 5, { x: 0, y: 0 });
  panel = setPointGrade(panel, 1, { dx: 1, dy: 0 });
  panel = setPointGrade(panel, 2, { dx: 1, dy: 0 });
  return panel;
}

const docWith = (panel = gradedCollar()) => ({ ...emptyPatternDocument(), panels: [panel] });
const columnsOf = (doc: ReturnType<typeof docWith>) => measureColumns(doc, false);

test('a segment graded +1 cm per size reads 22,75 / 23,75 / 24,75 / 25,75 / 26,75 in PP P M G GG', () => {
  const doc = docWith();
  const row = edgeCheckRow('r1', doc.panels[0], 0);
  const labels = columnsOf(doc).map((column) => formatMeasureValue(checkRowValue(row, column.index, doc)));
  assert.deepEqual(labels, ['22,75', '23,75', '24,75', '25,75', '26,75']);
  assert.deepEqual(columnsOf(doc).map((column) => column.name), ['PP', 'P', 'M', 'G', 'GG']);
});

test('the last row adds every row per size: two sides of the collar give 45,50 ... 53,50', () => {
  const doc = docWith();
  const rows = [edgeCheckRow('a', doc.panels[0], 0), edgeCheckRow('b', doc.panels[0], 2)];
  const sums = columnsOf(doc).map((column) => formatMeasureValue(checkSumValue(rows, column.index, doc)));
  assert.deepEqual(sums, ['45,50', '47,50', '49,50', '51,50', '53,50']);
});

test('a manual row adds into the sum of its own size only', () => {
  const doc = docWith();
  let rows = [edgeCheckRow('a', doc.panels[0], 0), manualCheckRow('m', doc)];
  rows = setManualCheckValue(rows, 'm', 2, 1.5);
  assert.equal(checkSumValue(rows, 2, doc), 24.75 + 1.5);
  assert.equal(checkSumValue(rows, 0, doc), 22.75);
});

test('segment rows ignore typed values (setManualCheckValue only edits manual rows)', () => {
  const doc = docWith();
  const rows = [edgeCheckRow('a', doc.panels[0], 0)];
  assert.equal(setManualCheckValue(rows, 'a', 2, 99)[0].manual.length, 0);
});

test('Exibir apenas tamanho Base keeps only the base column', () => {
  const doc = docWith();
  const columns = measureColumns(doc, true);
  assert.equal(columns.length, 1);
  assert.equal(columns[0].name, 'M');
  assert.equal(columns[0].index, doc.baseSize);
});

test('a molde "Sem grade" has one BASE column with the plain length', () => {
  const doc = { ...docWith(), sizes: [] as string[], baseSize: 0 };
  const columns = measureColumns(doc, false);
  assert.deepEqual(columns.map((column) => column.name), ['BASE']);
  const row = edgeCheckRow('a', doc.panels[0], 0);
  assert.equal(formatMeasureValue(checkRowValue(row, columns[0].index, doc)), '24,75');
});

test('a segment of a panel that was deleted counts as zero instead of failing', () => {
  const doc = docWith();
  const row = edgeCheckRow('a', doc.panels[0], 0);
  assert.equal(checkRowValue(row, 2, { ...doc, panels: [] }), 0);
});

test('removing a row drops only that row; clearing empties the panel state and Fita Métrica opens it', () => {
  const doc = docWith();
  const rows = [edgeCheckRow('a', doc.panels[0], 0), edgeCheckRow('b', doc.panels[0], 2)];
  assert.deepEqual(removeCheckRow(rows, 'a').map((row) => row.id), ['b']);

  const check = new CadMeasureCheckState();
  assert.equal(check.shown(), false);
  check.addEdge(doc.panels[0], 0);
  check.addEdge(doc.panels[0], 2);
  assert.equal(check.shown(), true);
  assert.equal(check.rows().length, 2);
  check.clear();
  assert.equal(check.rows().length, 0);
});

test('closing the panel forgets the rows, but a pinned panel survives a tool change', () => {
  const doc = docWith();
  const check = new CadMeasureCheckState();
  check.addEdge(doc.panels[0], 0);
  check.pinned.set(true);
  check.closeUnlessPinned();
  assert.equal(check.shown(), true);
  assert.equal(check.rows().length, 1);
  check.pinned.set(false);
  check.closeUnlessPinned();
  assert.equal(check.shown(), false);
  assert.equal(check.rows().length, 0);
});

test('measures are written with a comma and two decimals; typed text with comma or dot is read back', () => {
  assert.equal(formatMeasureValue(22.7), '22,70');
  assert.equal(formatMeasureValue(0), '0,00');
  assert.equal(parseMeasureInput('22,5'), 22.5);
  assert.equal(parseMeasureInput(' 3.25 '), 3.25);
  assert.equal(parseMeasureInput(''), null);
  assert.equal(parseMeasureInput('abc'), null);
});

test('a floating box is kept inside the table area', () => {
  const area = { width: 800, height: 600 };
  const box = { width: 400, height: 200 };
  assert.deepEqual(clampFloatingPosition({ x: -30, y: -5 }, box, area), { x: 0, y: 0 });
  assert.deepEqual(clampFloatingPosition({ x: 700, y: 590 }, box, area), { x: 400, y: 400 });
  assert.deepEqual(clampFloatingPosition({ x: 120, y: 80 }, box, area), { x: 120, y: 80 });
  assert.deepEqual(clampFloatingPosition({ x: 50, y: 50 }, { width: 900, height: 700 }, area), { x: 0, y: 0 });
});
