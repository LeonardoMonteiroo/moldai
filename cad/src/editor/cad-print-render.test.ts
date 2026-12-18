import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrintContent, parseSvgPath, sewingCommands } from './cad-print-content';
import { planPrint, planPrintFiles, printBlocker, renderPrintPdf } from './cad-print-render';
import { defaultPrintSettings, type PrintSettings } from './cad-print-settings';
import { type PatternDocument, emptyPatternDocument, rectanglePanel } from './pattern-model';
import { addPanel } from './pattern-operations';
import { autoGrade } from './pattern-grading';
import { applyAllowanceToWholePanel } from './pattern-allowance';
import { patternPdfFileName } from './pattern-export';

const area = { width: 100, height: 150 };

function sampleDoc(): PatternDocument {
  let doc = emptyPatternDocument(); // sizes PP P M G GG, base M (index 2)
  doc = addPanel(doc, { ...autoGrade(rectanglePanel('Frente', 10, 10, { x: 5, y: 5 }), 1, 1), id: 'graded' });
  doc = addPanel(doc, { ...rectanglePanel('Bolso', 4, 4, { x: 60, y: 100 }), id: 'plain' });
  return doc;
}

const settingsFor = (doc: PatternDocument, change: Partial<PrintSettings> = {}): PrintSettings => ({ ...defaultPrintSettings(doc), ...change });
const stylesOf = (doc: PatternDocument, change: Partial<PrintSettings>) => buildPrintContent(doc, settingsFor(doc, change)).paths;

test('size selection filters which graded outlines are drawn', () => {
  const doc = sampleDoc();
  // Panel outlines are the paths that close; each drawn panel/size gives one closed sewing path here (no allowance).
  const outlines = (change: Partial<PrintSettings>) => stylesOf(doc, { includeUngraded: false, ...change }).filter((p) => p.commands.at(-1)?.[0] === 'h');
  assert.equal(outlines({ sizes: [] }).length, 0);
  assert.equal(outlines({ sizes: [2] }).length, 1);
  assert.equal(outlines({ sizes: [0, 2, 4] }).length, 3);
  // A bigger size is a bigger outline: the graded panel grows by 1 cm per step on each moving point.
  const widthAt = (size: number) => {
    const [path] = outlines({ sizes: [size] });
    return path.bounds.maxX - path.bounds.minX;
  };
  assert.ok(widthAt(4) > widthAt(2) && widthAt(2) > widthAt(0));
});

test('"Incluir painéis sem grade" controls the panel that is not graded', () => {
  const doc = sampleDoc();
  const plainAt = (includeUngraded: boolean) =>
    stylesOf(doc, { sizes: [], includeUngraded }).filter((p) => p.bounds.minX >= 60).length;
  assert.ok(plainAt(true) > 0);
  assert.equal(plainAt(false), 0);
});

test('hidden panels are not printed', () => {
  const doc = sampleDoc();
  const hidden = { ...doc, panels: doc.panels.map((p) => ({ ...p, hidden: true })) };
  assert.equal(buildPrintContent(hidden, settingsFor(hidden)).paths.length, 0);
});

test('"Textos" adds the panel name and cutting line; "Margem de costura" adds the cutting line around the sewing line', () => {
  let doc = sampleDoc();
  doc = { ...doc, panels: doc.panels.map((p) => (p.id === 'plain' ? applyAllowanceToWholePanel(p, 1, 'straight') : p)) };
  const base = settingsFor(doc, { showTexts: false });
  assert.equal(buildPrintContent(doc, base).labels.length, 0);
  const withTexts = buildPrintContent(doc, { ...base, showTexts: true });
  assert.ok(withTexts.labels.some((l) => l.text === 'Bolso'));
  const closed = (change: Partial<PrintSettings>) => buildPrintContent(doc, { ...base, sizes: [], ...change }).paths.filter((p) => p.commands.at(-1)?.[0] === 'h' && p.bounds.minX >= 58);
  const on = closed({ showSeamAllowance: true });
  const off = closed({ showSeamAllowance: false });
  assert.equal(on.length, 2);
  assert.equal(off.length, 1);
  // Without allowance the only outline is the sewing line (4 wide); with it, the cutting line is 2 cm wider.
  assert.equal(off[0].bounds.maxX - off[0].bounds.minX, 4);
  assert.equal(Math.max(...on.map((p) => p.bounds.maxX - p.bounds.minX)), 6);
});

test('"Linhas tracejadas" dashes only the sizes that are not the base size', () => {
  const doc = sampleDoc();
  const dashes = (dashedLines: boolean, sizes: number[]) => stylesOf(doc, { dashedLines, sizes, includeUngraded: false }).filter((p) => p.commands.at(-1)?.[0] === 'h').map((p) => p.stroke.dash);
  // Size 2 is the base size: its outline stays continuous with the option on.
  assert.deepEqual(dashes(false, [2]), [null]);
  assert.deepEqual(dashes(true, [2]), [null]);
  // Size 0 is another size: dashed only when the option is on.
  assert.deepEqual(dashes(false, [0]), [null]);
  assert.ok(dashes(true, [0]).every((d) => d !== null));
});

test('curved edges become cubic segments and the path parser reads M L C Z', () => {
  const panel = { ...rectanglePanel('Curva', 10, 10, { x: 0, y: 0 }), curves: [{ x: 5, y: -3 }, null, null, null] };
  const commands = sewingCommands(panel);
  assert.equal(commands.filter((c) => c[0] === 'c').length, 1);
  assert.deepEqual(parseSvgPath('M1 2L3.5 -4C1 1 2 2 3 3Z'), [['m', 1, 2], ['l', 3.5, -4], ['c', 1, 1, 2, 2, 3, 3], ['h']]);
});

test('blank pages: pages with nothing on them are dropped unless asked for; the PDF has as many pages as tiles', () => {
  const doc = sampleDoc();
  const lean = settingsFor(doc);
  const kept = planPrint(doc, lean, area).tiles.length;
  assert.ok(kept >= 2 && kept < 30, `kept ${kept}`);
  assert.equal(planPrint(doc, { ...lean, blankPages: true }, area).tiles.length, 30);
  const pdf = renderPrintPdf(doc, lean, area, 'Molde Teste')!;
  assert.equal(pdf.match(/\/Type \/Page(?!s)/g)?.length, kept);
  assert.ok(pdf.includes('página 1 de '));
  assert.ok(pdf.includes('(Molde Teste) Tj'));
  assert.ok(!renderPrintPdf(doc, { ...lean, showName: false }, area, 'Molde Teste')!.includes('(Molde Teste) Tj'));
});

test('Dimensões Totais prints one page of the whole area, even when it is empty', () => {
  const empty = emptyPatternDocument();
  const total = settingsFor(empty, { paper: 'total' });
  assert.equal(planPrint(empty, total, area).tiles.length, 1);
  const pdf = renderPrintPdf(empty, total, area, 'Vazio')!;
  assert.equal(pdf.match(/\/Type \/Page(?!s)/g)?.length, 1);
  assert.ok(pdf.includes(`/MediaBox [0 0 ${(100 * 72 / 2.54).toFixed(3)} ${(150 * 72 / 2.54).toFixed(3)}]`));
});

test('nothing to print is reported, and no PDF is made', () => {
  const empty = emptyPatternDocument();
  assert.ok(printBlocker(empty, settingsFor(empty), area));
  assert.equal(renderPrintPdf(empty, settingsFor(empty), area, 'Vazio'), null);
  assert.equal(printBlocker(sampleDoc(), settingsFor(sampleDoc()), area), null);
});

test('too many pages is refused', () => {
  const doc = sampleDoc();
  assert.ok(printBlocker(doc, settingsFor(doc, { blankPages: true, paper: 'custom', customWidthCm: 2, customHeightCm: 2 }), area));
});

test('"Exportar individualmente" makes one file per selected size, named after the size', () => {
  const doc = sampleDoc();
  const together = planPrintFiles(doc, settingsFor(doc, { sizes: [4, 1] }));
  assert.equal(together.length, 1);
  assert.deepEqual(together[0].settings.sizes, [1, 4]);
  const apart = planPrintFiles(doc, settingsFor(doc, { sizes: [4, 1], individually: true }));
  assert.deepEqual(apart.map((f) => [f.suffix, f.settings.sizes]), [['P', [1]], ['GG', [4]]]);
  assert.equal(patternPdfFileName('Molde Teste', 'GG'), 'Molde-Teste-GG.pdf');
  assert.equal(patternPdfFileName('Molde Teste'), 'Molde-Teste.pdf');
});
