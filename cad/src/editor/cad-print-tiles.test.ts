import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPrintSettings, type PrintSettings } from './cad-print-settings';
import { effectiveMargins, pageLayout, planTiles, printProblem } from './cad-print-tiles';
import { emptyPatternDocument } from './pattern-model';

const area = { width: 100, height: 150 };
const settings = (change: Partial<PrintSettings> = {}): PrintSettings => ({ ...defaultPrintSettings(emptyPatternDocument()), ...change });
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} should be ${expected}`);

test('paper sizes: A4 21 x 29.7, A3 29.7 x 42, Carta 21.59 x 27.94 (page, before margins)', () => {
  assert.deepEqual([pageLayout(settings({ paper: 'a4', customMargins: false }), area)].map((l) => [l.pageWidth, l.pageHeight]), [[21, 29.7]]);
  const a3 = pageLayout(settings({ paper: 'a3' }), area);
  assert.deepEqual([a3.pageWidth, a3.pageHeight], [29.7, 42]);
  const letter = pageLayout(settings({ paper: 'letter' }), area);
  assert.deepEqual([letter.pageWidth, letter.pageHeight], [21.59, 27.94]);
});

test('landscape swaps the paper sides', () => {
  const layout = pageLayout(settings({ paper: 'a4', orientation: 'landscape' }), area);
  assert.deepEqual([layout.pageWidth, layout.pageHeight], [29.7, 21]);
});

test('the default 0,5 cm margin shrinks the printable area; custom margins replace it', () => {
  const normal = pageLayout(settings(), area);
  near(normal.printableWidth, 20);
  near(normal.printableHeight, 28.7);
  const custom = pageLayout(settings({ customMargins: true, margins: { top: 1, right: 2, bottom: 3, left: 4 } }), area);
  near(custom.printableWidth, 15);
  near(custom.printableHeight, 25.7);
});

test('100 x 150 cm on A4 portrait with 0,5 cm margins takes 5 x 6 = 30 pages, left to right then down', () => {
  const tiles = planTiles(area, pageLayout(settings(), area), () => true, true);
  assert.equal(tiles.length, 30);
  assert.deepEqual([tiles[0].column, tiles[0].row, tiles[4].column, tiles[5].column, tiles[5].row], [1, 1, 5, 1, 2]);
  assert.equal(tiles[29].pageNumber, 30);
  // The last row is shorter: 150 - 5 * 28.7 = 6.5 cm.
  near(tiles[29].rect.height, 6.5);
  near(tiles[29].rect.width, 20);
});

test('an area that fits an exact number of pages does not ask for one more', () => {
  const tiles = planTiles({ width: 60, height: 28.7 }, pageLayout(settings(), area), () => true, true);
  assert.equal(tiles.length, 3);
});

test('"Páginas em branco" off drops the pages with nothing on them and renumbers the rest', () => {
  const layout = pageLayout(settings(), area);
  const onlyFirstAndLastColumn = (rect: { x: number }) => rect.x < 20 || rect.x >= 80;
  const kept = planTiles(area, layout, onlyFirstAndLastColumn, false);
  assert.equal(kept.length, 12);
  assert.deepEqual(kept.map((t) => t.pageNumber), Array.from({ length: 12 }, (_, i) => i + 1));
  assert.equal(planTiles(area, layout, onlyFirstAndLastColumn, true).length, 30);
});

test('Dimensões Totais is one page as big as the whole area, with no margins', () => {
  const total = settings({ paper: 'total', customMargins: true, margins: { top: 9, right: 9, bottom: 9, left: 9 } });
  assert.deepEqual(effectiveMargins(total), { top: 0, right: 0, bottom: 0, left: 0 });
  const layout = pageLayout(total, area);
  assert.deepEqual([layout.pageWidth, layout.pageHeight], [100, 150]);
  const tiles = planTiles(area, layout, () => true, true);
  assert.equal(tiles.length, 1);
  assert.deepEqual(tiles[0].rect, { x: 0, y: 0, width: 100, height: 150 });
});

test('Plotter is one strip as long as the area, as wide as the roll', () => {
  const plotter = settings({ paper: 'plotter', plotterWidthCm: 60 });
  const layout = pageLayout(plotter, area);
  near(layout.printableWidth, 59);
  near(layout.printableHeight, 150);
  assert.equal(planTiles(area, layout, () => true, true).length, 2);
});

test('Customizar uses the typed width and height', () => {
  const layout = pageLayout(settings({ paper: 'custom', customWidthCm: 50, customHeightCm: 75 }), area);
  assert.deepEqual([layout.pageWidth, layout.pageHeight], [50, 75]);
});

test('settings that leave no room, or no paper size, cannot print', () => {
  assert.equal(printProblem(settings(), area), null);
  assert.ok(printProblem(settings({ customMargins: true, margins: { top: 15, right: 0.5, bottom: 15, left: 0.5 } }), area));
  assert.ok(printProblem(settings({ paper: 'plotter', plotterWidthCm: 0 }), area));
  assert.ok(printProblem(settings({ paper: 'custom', customWidthCm: Number.NaN }), area));
});
