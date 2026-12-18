import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offersReadyBases } from './cad-ready-bases-rule';

test('an empty molde offers the ready-made bases', () => {
  assert.equal(offersReadyBases({ panels: [], lines: [], texts: [] }), true);
});

test('a panel, a line or a text each stop the bases from being offered', () => {
  assert.equal(offersReadyBases({ panels: [{}], lines: [], texts: [] }), false);
  assert.equal(offersReadyBases({ panels: [], lines: [{}], texts: [] }), false);
  assert.equal(offersReadyBases({ panels: [], lines: [], texts: [{}] }), false);
});
