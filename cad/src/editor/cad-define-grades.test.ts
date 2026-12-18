// Run with `npm test`. The "Definir grades" button that follows "Separar todos os Tam." (cad-define-grades.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defineGrades, hasSeparatedGrades } from './cad-define-grades';
import { groupSizes, separateSizes } from './pattern-sizes-separate';
import { rectanglePanel } from './pattern-model';
import type { PatternDocument } from './pattern-model';
import type { CadToolId } from './cad-tools';

const graded = (): PatternDocument => {
  const panel = rectanglePanel('FRENTE', 20, 10, { x: 0, y: 0 });
  return { panels: [panel], sizes: ['PP', 'P', 'M'], baseSize: 1 } as unknown as PatternDocument;
};

test('Definir grades shows only while separated size panels exist: not before, yes after splitting, not after regrouping', () => {
  const doc = graded();
  assert.equal(hasSeparatedGrades(doc), false);
  const split = separateSizes(doc, doc.panels[0].id);
  assert.equal(hasSeparatedGrades(split), true);
  const joined = groupSizes(split, split.panels.map((p) => p.id));
  assert.ok(joined.ok);
  assert.equal(hasSeparatedGrades(joined.doc), false);
});

test('clicking Definir grades selects the Agrupar Gradação tool', () => {
  let tool: CadToolId = 'select';
  defineGrades({ tool: { set: (next) => (tool = next) } });
  assert.equal(tool, 'groupGrade');
});
