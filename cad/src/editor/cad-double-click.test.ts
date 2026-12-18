// Run with `npm test`. Double click detection by timing and distance (a pointerdown reports detail 0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type ClickRecord, countClick, doubleClickReachPx, doubleClickWindowMs } from './cad-double-click';

const at = (timeMs: number, x = 100, y = 100, detail = 0) => ({ timeMs, screen: { x, y }, detail });

test('the first press is a single click even when the browser reports detail 0', () => {
  assert.equal(countClick(null, at(0)).clicks, 1);
});

test('two presses close in time and place are a double click', () => {
  const first = countClick(null, at(0));
  assert.equal(countClick(first.record, at(200, 103, 102)).clicks, 2);
});

test('the window and the reach are inclusive, one step beyond is two single clicks', () => {
  const first = countClick(null, at(0));
  assert.equal(countClick(first.record, at(doubleClickWindowMs)).clicks, 2);
  assert.equal(countClick(first.record, at(doubleClickWindowMs + 1)).clicks, 1);
  assert.equal(countClick(first.record, at(100, 100 + doubleClickReachPx)).clicks, 2);
  assert.equal(countClick(first.record, at(100, 100 + doubleClickReachPx + 1)).clicks, 1);
});

test('a press that comes with an earlier time than the last one does not count as a double click', () => {
  const first = countClick(null, at(500));
  assert.equal(countClick(first.record, at(400)).clicks, 1);
});

test('the press after a double click starts a new count, so each pair of clicks is one double click', () => {
  const first = countClick(null, at(0));
  const second = countClick(first.record, at(100));
  assert.equal(second.clicks, 2);
  const third = countClick(second.record, at(200));
  assert.equal(third.clicks, 1);
  assert.equal(countClick(third.record, at(300)).clicks, 2);
});

test('the browser count is a fallback: detail 2 makes a double click even without a record', () => {
  assert.equal(countClick(null, at(0, 100, 100, 2)).clicks, 2);
  const stale: ClickRecord = { timeMs: 0, screen: { x: 0, y: 0 }, clicks: 1 };
  assert.equal(countClick(stale, at(5000, 100, 100, 2)).clicks, 2);
});
