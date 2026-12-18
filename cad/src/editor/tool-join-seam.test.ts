// Run with `npm test`. Unir Painéis: seam length per size, the 1% gap limit, alignment and mirroring.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type PatternPanel, rectanglePanel } from './pattern-model';
import {
  type ResolvedJoin,
  advanceJoinPlan,
  emptyJoinPlan,
  joinReport,
  placeSecondPanel,
  resolveCompleteJoin,
  seamDirection,
  seamLengthCm,
  seamMismatchMessage,
  shorterSeamOffsetCm,
} from './tool-join-seam';

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} ≠ ${expected}`);
const table = (panel: PatternPanel, index: number) => ({ x: panel.position.x + panel.points[index].x, y: panel.position.y + panel.points[index].y });
const fiveSizes = { sizes: ['PP', 'P', 'M', 'G', 'GG'], baseSize: 2 };

/** Points of a rectangle: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left. */
const front = () => rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
/** The front's right side (1 to 2, runs down) against `moving`'s points `start` to `end`. */
const joinOf = (moving: PatternPanel, start: number, end: number): ResolvedJoin => ({
  first: { panel: front(), start: 1, end: 2 },
  second: { panel: moving, start, end },
});

test('a seam follows the shorter way round the outline', () => {
  const sleeve = rectanglePanel('Manga', 8, 10, { x: 0, y: 0 });
  // Point 0 to point 3 is one edge going backwards (10 cm), not three edges forwards (26 cm).
  assert.equal(seamDirection(sleeve, 0, 3), -1);
  near(seamLengthCm({ panel: sleeve, start: 0, end: 3 }, -1), 10);
  assert.equal(seamDirection(sleeve, 3, 0), 1);
});

test('two identical seams have no gap in any size and "Unir" is enabled', () => {
  const report = joinReport(fiveSizes, joinOf(rectanglePanel('Costas', 20, 10, { x: 50, y: 0 }), 0, 3));
  assert.equal(report.rows.length, 5);
  assert.ok(report.rows.every((row) => row.gapMm === 0 && row.withinLimit));
  assert.equal(report.canJoin, true);
  assert.equal(report.message, null);
});

test('a seam 26 mm longer in PP only disables "Unir" and names PP', () => {
  const doc = { sizes: ['PP', 'M'], baseSize: 1 };
  const back = rectanglePanel('Costas', 20, 10, { x: 50, y: 0 });
  // Bottom-right point drops 2,6 cm per size step below M, so in PP the back's side is 12,6 cm long.
  back.grades = [null, null, { dx: 0, dy: -2.6 }, null];
  const report = joinReport(doc, joinOf(back, 1, 2));
  near(report.rows[0].gapMm, 26);
  near(report.rows[1].gapMm, 0);
  assert.equal(report.failingSize, 'PP');
  assert.equal(report.canJoin, false);
  assert.equal(report.message, 'As linhas de costura não batem no tamanho PP. Confira os painéis ou escolha outros pontos.');
  assert.equal(report.message, seamMismatchMessage('PP'));
});

test('the limit is 1% of the shorter seam of the size', () => {
  const wide = rectanglePanel('Frente larga', 30, 10, { x: 0, y: 0 });
  const edge = (other: PatternPanel): ResolvedJoin => ({ first: { panel: wide, start: 0, end: 1 }, second: { panel: other, start: 0, end: 1 } });
  const exact = joinReport(fiveSizes, edge(rectanglePanel('A', 30, 10, { x: 0, y: 40 })));
  near(exact.rows[2].limitMm, 3);
  // 3 mm apart is exactly on the limit: accepted. 4 mm apart is over it.
  assert.equal(joinReport(fiveSizes, edge(rectanglePanel('B', 30.3, 10, { x: 0, y: 40 }))).canJoin, true);
  const over = joinReport(fiveSizes, edge(rectanglePanel('C', 30.4, 10, { x: 0, y: 40 })));
  assert.equal(over.canJoin, false);
  assert.equal(over.failingSize, 'PP');
});

test('a molde without grade is checked in its only drawing', () => {
  const report = joinReport({ sizes: [], baseSize: 0 }, joinOf(rectanglePanel('Costas', 20, 10, { x: 50, y: 0 }), 0, 3));
  assert.equal(report.rows.length, 1);
  assert.equal(report.canJoin, true);
});

test('a locked second panel cannot be joined', () => {
  const report = joinReport(fiveSizes, joinOf({ ...rectanglePanel('Costas', 20, 10, { x: 50, y: 0 }), locked: true }, 0, 3));
  assert.equal(report.canJoin, false);
  assert.equal(report.failingSize, null);
});

test('Centro moves the shorter seam by half the difference, Fim by all of it', () => {
  assert.equal(shorterSeamOffsetCm(10, 8, 'start'), 0);
  assert.equal(shorterSeamOffsetCm(10, 8, 'center'), 1);
  assert.equal(shorterSeamOffsetCm(10, 8, 'end'), 2);
  assert.equal(shorterSeamOffsetCm(8, 10, 'center'), 1);
});

test('the shorter second seam sits along the first according to the alignment', () => {
  const sleeve = rectanglePanel('Manga', 6, 8, { x: 50, y: 30 });
  const startOf = (alignment: 'start' | 'center' | 'end') => table(placeSecondPanel(joinOf(sleeve, 0, 3), alignment).panel, 0);
  near(startOf('start').y, 0);
  near(startOf('center').y, 1);
  near(startOf('end').y, 2);
  near(startOf('center').x, 20);
});

test('a longer second seam starts before the first one for Centro', () => {
  const tall = rectanglePanel('Manga', 6, 12, { x: 50, y: 30 });
  const placed = placeSecondPanel(joinOf(tall, 0, 3), 'center').panel;
  near(table(placed, 0).y, -1);
  near(table(placed, 3).y, 11);
});

test('a panel already facing away is only moved, not mirrored', () => {
  const sleeve = rectanglePanel('Manga', 8, 10, { x: 50, y: 30 });
  // Front's right side runs down; the sleeve's left side, taken top to bottom (0 to 3), runs down too.
  const { panel, mirrored } = placeSecondPanel(joinOf(sleeve, 0, 3), 'start');
  assert.equal(mirrored, false);
  assert.deepEqual(panel.points, sleeve.points);
  assert.deepEqual(panel.position, { x: 20, y: 0 });
});

test('a panel facing the same way is mirrored and ends up outside the first panel', () => {
  const sleeve = rectanglePanel('Manga', 6, 8, { x: 50, y: 30 });
  // Sleeve's left side taken bottom to top (3 to 0) while the front's runs down: same facing.
  const join = joinOf(sleeve, 3, 0);
  assert.equal(joinReport(fiveSizes, join).mirrored, true);
  const { panel, mirrored } = placeSecondPanel(join, 'start');
  assert.equal(mirrored, true);
  near(table(panel, 3).x, 20);
  near(table(panel, 3).y, 0);
  near(table(panel, 0).x, 20);
  assert.ok(panel.points.every((_, i) => table(panel, i).x > 19.99), 'the second panel lies to the right of the seam, outside the front');
});

test('clicks advance the plan: first seam, then second seam, and a stray click starts over', () => {
  const afterStart = advanceJoinPlan(emptyJoinPlan, 'a', 1);
  assert.deepEqual(afterStart, { first: { panelId: 'a', start: 1, end: null }, second: null });
  assert.equal(advanceJoinPlan(afterStart, 'a', 1), afterStart, 'the same point twice means nothing');
  const first = advanceJoinPlan(afterStart, 'a', 2);
  assert.deepEqual(first.first, { panelId: 'a', start: 1, end: 2 });
  const secondStart = advanceJoinPlan(first, 'b', 0);
  assert.deepEqual(secondStart.second, { panelId: 'b', start: 0, end: null });
  const complete = advanceJoinPlan(secondStart, 'b', 3);
  assert.deepEqual(complete.second, { panelId: 'b', start: 0, end: 3 });
  assert.deepEqual(advanceJoinPlan(complete, 'a', 0), { first: { panelId: 'a', start: 0, end: null }, second: null });
});

test('a plan resolves only while both panels and points still exist', () => {
  const a = { ...front(), id: 'a' };
  const b = { ...rectanglePanel('Costas', 20, 10, { x: 50, y: 0 }), id: 'b' };
  const plan = { first: { panelId: 'a', start: 1, end: 2 }, second: { panelId: 'b', start: 0, end: 3 } };
  assert.ok(resolveCompleteJoin({ panels: [a, b] }, plan));
  assert.equal(resolveCompleteJoin({ panels: [a] }, plan), null);
  assert.equal(resolveCompleteJoin({ panels: [a, b] }, { ...plan, second: { panelId: 'b', start: 0, end: 9 } }), null);
});
