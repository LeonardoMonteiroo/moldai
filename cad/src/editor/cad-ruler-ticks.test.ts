// Run with `npm test`. Covers the tick and label spacing of the cm rulers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRulerLabel, minLabelGapPx, rulerLabelStepCm, rulerMinorStepCm, rulerTicks } from './cad-ruler-ticks';

test('labels every 10 cm when 10 cm is about 60 px on screen', () => {
  assert.equal(rulerLabelStepCm(6), 10);
});

test('labels get sparser when zoomed out and denser when zoomed in, never closer than the minimum gap', () => {
  for (const scale of [0.5, 1, 2, 6, 18.9, 37.8, 120, 302]) {
    const step = rulerLabelStepCm(scale);
    assert.ok(step * scale >= minLabelGapPx, `scale ${scale}: step ${step}`);
  }
  assert.ok(rulerLabelStepCm(1) > rulerLabelStepCm(37.8));
});

test('minor ticks are tenths of the label step when they fit, and absent when even halves would be too tight', () => {
  assert.equal(rulerMinorStepCm(10, 6), 1);
  assert.equal(rulerMinorStepCm(10, 0.8), 5);
  assert.equal(rulerMinorStepCm(100, 0.05), null);
});

test('ticks follow the pan: 0 cm sits at the offset and labels carry the cm value', () => {
  const ticks = rulerTicks({ scale: 6, offsetPx: 100, lengthPx: 400 });
  const zero = ticks.find((t) => t.label === '0');
  assert.ok(zero);
  assert.equal(zero.px, 100);
  const minus10 = ticks.find((t) => t.label === '-10');
  assert.equal(minus10?.px, 40);
  assert.equal(ticks.find((t) => t.label === '50')?.px, 400);
  assert.ok(ticks.every((t) => t.px >= 0 && t.px <= 400));
});

test('the tick halfway between two labels is the medium one', () => {
  const ticks = rulerTicks({ scale: 6, offsetPx: 0, lengthPx: 70 });
  assert.equal(ticks.find((t) => Math.abs(t.px - 30) < 1e-9)?.size, 'half');
  assert.equal(ticks.find((t) => Math.abs(t.px - 6) < 1e-9)?.size, 'minor');
  assert.equal(ticks.find((t) => Math.abs(t.px - 60) < 1e-9)?.size, 'major');
});

test('labels have no float noise and no negative zero', () => {
  assert.equal(formatRulerLabel(0.1 + 0.2), '0.3');
  assert.equal(formatRulerLabel(-0), '0');
  const ticks = rulerTicks({ scale: 600, offsetPx: 0, lengthPx: 300 });
  assert.ok(ticks.filter((t) => t.label).every((t) => /^-?\d+(\.\d)?$/.test(t.label!)));
});

test('an empty or broken ruler has no ticks', () => {
  assert.deepEqual(rulerTicks({ scale: 0, offsetPx: 0, lengthPx: 100 }), []);
  assert.deepEqual(rulerTicks({ scale: 5, offsetPx: 0, lengthPx: 0 }), []);
});
