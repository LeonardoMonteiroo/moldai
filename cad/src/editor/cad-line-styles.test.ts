// Run with `npm test`. The drawing convention of the original: the base line (panel outline) is continuous
// and the seam allowance (cutting line outside it) is dashed, on the canvas model, in print and in the SVG export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type PatternPanel, emptyPatternDocument, rectanglePanel } from './pattern-model';
import { addPanel } from './pattern-operations';
import { autoGrade, panelInSize } from './pattern-grading';
import { applyAllowanceToWholePanel, setSewingDotted } from './pattern-allowance';
import { panelLineStyles, strokeDashCm } from './cad-line-styles';
import { panelMarks, sewingPath } from './cad-render';
import { panelSizeOutlines } from './cad-render-sizes';
import { buildPrintContent } from './cad-print-content';
import { defaultPrintSettings } from './cad-print-settings';
import { dashAttributes, patternToSvg } from './pattern-export';

const plain = (): PatternPanel => ({ ...rectanglePanel('Frente', 10, 10, { x: 5, y: 5 }), id: 'p' });
const withAllowance = (): PatternPanel => applyAllowanceToWholePanel(plain(), 1, 'straight');

test('base line is continuous and the allowance is dashed; no allowance means no allowance line', () => {
  assert.deepEqual(panelLineStyles(withAllowance()), { base: 'solid', allowance: 'dashed', size: 'solid' });
  assert.deepEqual(panelLineStyles(plain()), { base: 'solid', allowance: null, size: 'solid' });
});

test('"Aplicar pontilhado" turns the allowance dotted and never the base line', () => {
  const styles = panelLineStyles(setSewingDotted(withAllowance(), true));
  assert.equal(styles.allowance, 'dotted');
  assert.equal(styles.base, 'solid');
});

test('size lines are dashed only when asked to be', () => {
  assert.equal(panelLineStyles(plain(), { dashedSizeLines: true }).size, 'dashed');
  assert.equal(panelLineStyles(plain(), { dashedSizeLines: false }).size, 'solid');
  assert.equal(panelLineStyles(plain(), { dashedSizeLines: true }).base, 'solid');
});

test('dash patterns: continuous has none, dashed and dotted differ', () => {
  assert.equal(strokeDashCm('solid'), null);
  assert.ok(strokeDashCm('dashed'));
  assert.notDeepEqual(strokeDashCm('dashed'), strokeDashCm('dotted'));
  assert.equal(dashAttributes('solid'), '');
  assert.match(dashAttributes('dashed'), /stroke-dasharray="0.3 0.2"/);
});

test('canvas marks: the base line is the sewing line inside, the cutting line outside carries the allowance style', () => {
  const marks = panelMarks(withAllowance());
  assert.equal(marks.basePath, marks.sewPath);
  assert.notEqual(marks.cutPath, marks.sewPath);
  assert.equal(marks.lineStyles.allowance, 'dashed');
  // Without allowance the only outline is the base line.
  const bare = panelMarks(plain());
  assert.equal(bare.basePath, bare.cutPath);
  assert.equal(bare.lineStyles.allowance, null);
});

test('size lines are the panel outline in that size, not the cutting line', () => {
  const doc = emptyPatternDocument();
  const panel = applyAllowanceToWholePanel(autoGrade(plain(), 1, 1), 1, 'straight');
  const outlines = panelSizeOutlines(panel, doc, false);
  assert.ok(outlines.length > 0);
  for (const outline of outlines) assert.equal(outline.path, sewingPath(panelInSize(panel, outline.sizeIndex, doc.baseSize)));
});

function printedClosedPaths(panel: PatternPanel, dashedLines: boolean, sizes: number[]) {
  const doc = addPanel(emptyPatternDocument(), panel); // base size M is index 2
  const settings = { ...defaultPrintSettings(doc), dashedLines, sizes, showSeamAllowance: true, showTexts: false };
  return buildPrintContent(doc, settings).paths.filter((p) => p.commands.at(-1)?.[0] === 'h');
}

test('print: base line solid, allowance line dashed (even with "Linhas tracejadas" off)', () => {
  const [base, allowance, ...rest] = printedClosedPaths(withAllowance(), false, [2]);
  assert.equal(rest.length, 0);
  assert.equal(base.stroke.dash, null);
  assert.deepEqual(allowance.stroke.dash, strokeDashCm('dashed'));
  // The allowance is the outer one: 10 cm panel plus 1 cm on each side.
  assert.equal(allowance.bounds.maxX - allowance.bounds.minX, 12);
  assert.equal(base.bounds.maxX - base.bounds.minX, 10);
});

test('print: with "Linhas tracejadas" the other sizes are dashed and the base size stays solid', () => {
  const graded = applyAllowanceToWholePanel(autoGrade(plain(), 1, 1), 1, 'straight');
  const baseSize = printedClosedPaths(graded, true, [2]);
  assert.equal(baseSize[0].stroke.dash, null);
  const otherSize = printedClosedPaths(graded, true, [0]);
  assert.deepEqual(otherSize[0].stroke.dash, strokeDashCm('dashed'));
  assert.deepEqual(printedClosedPaths(graded, false, [0])[0].stroke.dash, null);
  // The allowance of any size is dashed whatever the option says.
  assert.deepEqual(printedClosedPaths(graded, false, [0])[1].stroke.dash, strokeDashCm('dashed'));
});

test('print: a dotted panel prints its allowance dotted', () => {
  const [, allowance] = printedClosedPaths(setSewingDotted(withAllowance(), true), false, [2]);
  assert.deepEqual(allowance.stroke.dash, strokeDashCm('dotted'));
});

test('SVG export: base line without dashes, allowance line dashed', () => {
  const svg = patternToSvg(addPanel(emptyPatternDocument(), withAllowance()), 'Teste');
  const paths = svg.split('\n').filter((line) => line.startsWith('<path') && line.includes('stroke-width="0.0'));
  const base = paths.find((line) => line.includes(`d="${panelMarks(withAllowance()).sewPath}"`));
  const allowance = paths.find((line) => line.includes(`d="${panelMarks(withAllowance()).cutPath}"`));
  assert.ok(base && !base.includes('stroke-dasharray'));
  assert.ok(allowance?.includes('stroke-dasharray'));
});
