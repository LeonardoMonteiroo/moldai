import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPrintSettings } from './cad-print-settings';
import { emptyPatternDocument } from './pattern-model';
import { saveUserSettings, useSettingsStorage } from '../user-settings';

afterEach(() => useSettingsStorage(null));

test('the print dialog starts with the paper and orientation saved in Configurações Pessoais', () => {
  const data: Record<string, string> = {};
  useSettingsStorage({ getItem: (key) => data[key] ?? null, setItem: (key, value) => void (data[key] = value) });
  saveUserSettings({ decimals: 2, paper: 'letter', orientation: 'landscape' });
  const settings = defaultPrintSettings(emptyPatternDocument());
  assert.equal(settings.paper, 'letter');
  assert.equal(settings.orientation, 'landscape');
});

test('without saved settings the print dialog starts on A4, retrato', () => {
  useSettingsStorage({ getItem: () => null, setItem: () => undefined });
  const settings = defaultPrintSettings(emptyPatternDocument());
  assert.equal(settings.paper, 'a4');
  assert.equal(settings.orientation, 'portrait');
});
