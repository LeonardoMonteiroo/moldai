// Reorganizar Painéis (shelf packing on the print sheet) and the top bar flip names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyPatternDocument, panelTableBounds, rectanglePanel } from './pattern-model';
import { addPanel } from './pattern-operations';
import { arrangeGapCm, arrangePanelsOnSheet, mirrorDirectionFor } from './cad-topbar-operations';

type Box = { minX: number; maxX: number; minY: number; maxY: number };

/** True when two cutting-line boxes overlap by more than a rounding error. */
function overlaps(a: Box, b: Box): boolean {
  const e = 1e-6;
  return a.minX < b.maxX - e && b.minX < a.maxX - e && a.minY < b.maxY - e && b.minY < a.maxY - e;
}

function sixPanels() {
  let doc = emptyPatternDocument();
  const sizes: [number, number][] = [[60, 40], [30, 30], [45, 20], [10, 10], [70, 25], [20, 50]];
  sizes.forEach(([w, h], i) => (doc = addPanel(doc, rectanglePanel(`P${i}`, w, h, { x: 200 - i * 17, y: 90 + i * 3 }))));
  return doc;
}

test('Reorganizar Painéis packs every panel inside the sheet width without overlaps', () => {
  const arranged = arrangePanelsOnSheet(sixPanels(), 100);
  const boxes = arranged.panels.map(panelTableBounds);
  assert.ok(boxes.every((box) => box.minX >= 0 && box.maxX <= 100 + 1e-6 && box.minY >= 0));
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.equal(overlaps(a, b), false)));
  assert.ok(new Set(boxes.map((box) => box.minY)).size > 1, 'more than one row was needed');
});

test('Reorganizar Painéis opens with the largest panel and keeps the gap between neighbours', () => {
  const arranged = arrangePanelsOnSheet(sixPanels(), 100);
  const byName = new Map(arranged.panels.map((panel) => [panel.name, panelTableBounds(panel)]));
  // P0 (60 x 40 = 2400 cm2) is the largest, so it takes the sheet corner.
  assert.deepEqual([byName.get('P0')!.minX, byName.get('P0')!.minY], [0, 0]);
  const firstRow = [...byName.values()].filter((box) => box.minY === 0).sort((p, q) => p.minX - q.minX);
  assert.ok(firstRow.length >= 2);
  firstRow.slice(1).forEach((box, i) => assert.ok(box.minX - firstRow[i].maxX >= arrangeGapCm - 1e-6));
});

test('Reorganizar Painéis is deterministic and leaves locked panels where they are', () => {
  const doc = sixPanels();
  const locked = { ...doc, panels: doc.panels.map((panel, i) => (i === 3 ? { ...panel, locked: true } : panel)) };
  const first = arrangePanelsOnSheet(locked, 100);
  assert.deepEqual(arrangePanelsOnSheet(locked, 100), first);
  assert.deepEqual(first.panels[3].position, locked.panels[3].position);
  assert.notDeepEqual(first.panels[0].position, locked.panels[0].position);
});

test('Reorganizar Painéis gives a panel wider than the sheet a row of its own', () => {
  let doc = emptyPatternDocument();
  doc = addPanel(doc, rectanglePanel('Larga', 150, 10, { x: 0, y: 0 }));
  doc = addPanel(doc, rectanglePanel('Pequena', 10, 10, { x: 0, y: 0 }));
  const [wide, small] = arrangePanelsOnSheet(doc, 100).panels.map(panelTableBounds);
  assert.equal(wide.minX, 0);
  assert.equal(small.minX, 0);
  assert.equal(small.minY, wide.maxY + arrangeGapCm);
});

test('the top bar flip names are the opposite of the swap flipPanel does', () => {
  assert.equal(mirrorDirectionFor('vertical'), 'horizontal');
  assert.equal(mirrorDirectionFor('horizontal'), 'vertical');
});
