// Run with `npm test`. The size list of the Gradação tool and "Separar" / "Agrupar Gradação".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { panelInSize } from './pattern-grading';
import { withPointSizeOffset } from './pattern-grade-offsets';
import { type PatternDocument, type PatternPanel, emptyPatternDocument, panelTableBounds, rectanglePanel } from './pattern-model';
import { addSize, gradeColorChoices, removeGrading, removeSizes, renameSize, reorderSizes, setBase, validateNewSize } from './pattern-sizes';
import { groupSizes, parseSeparatedName, repositionSeparated, separateSizes } from './pattern-sizes-separate';

const near = (actual: number, expected: number, message = '') => assert.ok(Math.abs(actual - expected) < 0.01, `${message} ${actual} ≠ ${expected}`);

/** A 10 cm wide "gola" that grows 1 cm in width per size (left edge -0.5, right edge +0.5), base M. */
function golaDocument(): { doc: PatternDocument; panel: PatternPanel } {
  let panel = rectanglePanel('gola', 10, 30, { x: 5, y: 5 });
  panel = { ...panel, grades: [{ dx: -0.5, dy: 0 }, { dx: 0.5, dy: 0 }, { dx: 0.5, dy: 0 }, { dx: -0.5, dy: 0 }] };
  return { doc: { ...emptyPatternDocument(), panels: [panel] }, panel };
}

const widthOf = (panel: PatternPanel) => {
  const box = panelTableBounds(panel);
  return box.maxX - box.minX;
};

test('Adicionar Grade needs a name and one of the 17 colours before Salvar enables', () => {
  const doc = emptyPatternDocument();
  assert.equal(gradeColorChoices.length, 17);
  assert.equal(new Set(gradeColorChoices).size, 17);
  assert.equal(validateNewSize(doc, 'XG', null).ok, false);
  assert.equal(validateNewSize(doc, 'XG', '#000001').ok, false);
  assert.equal(validateNewSize(doc, '  ', gradeColorChoices[0]).ok, false);
  assert.equal(validateNewSize(doc, 'GG', gradeColorChoices[0]).ok, false);
  assert.equal(validateNewSize(doc, 'XG', gradeColorChoices[3]).ok, true);
});

test('adding a size without a colour changes nothing; with one it goes last and keeps its colour', () => {
  const doc = emptyPatternDocument();
  assert.equal(addSize(doc, 'XG', null), doc);
  const added = addSize(doc, ' XG ', gradeColorChoices[4]);
  assert.deepEqual(added.sizes, ['PP', 'P', 'M', 'G', 'GG', 'XG']);
  assert.equal(added.sizeColors[5], gradeColorChoices[4]);
  assert.equal(added.baseSize, 2);
});

test('renaming refuses empty and duplicate names; Definir como Base moves the base', () => {
  const doc = emptyPatternDocument();
  assert.equal(renameSize(doc, 0, 'P'), doc);
  assert.deepEqual(renameSize(doc, 0, 'XPP').sizes.slice(0, 2), ['XPP', 'P']);
  assert.equal(setBase(doc, 3).baseSize, 3);
});

test('reordering sizes keeps each size with its own values, colour and the base', () => {
  const { doc, panel } = golaDocument();
  const edited = withPointSizeOffset(panel, 1, 1, doc.baseSize, { dx: 0, dy: -1 });
  const colored = { ...doc, panels: [edited], sizeColors: ['', '#111111', '', '', ''] };
  // Move P (index 1) to the end.
  const moved = reorderSizes(colored, 1, 4);
  assert.deepEqual(moved.sizes, ['PP', 'M', 'G', 'GG', 'P']);
  assert.equal(moved.baseSize, 1);
  assert.equal(moved.sizeColors[4], '#111111');
  assert.deepEqual(moved.panels[0].gradeOffsets[1][4], { dx: 0, dy: -1 });
  assert.equal(moved.panels[0].gradeOffsets[1][1] ?? null, null);
  assert.deepEqual(panelInSize(moved.panels[0], 4, moved.baseSize).points[1], { x: 10, y: -1 });
});

test('removing sizes drops their values and keeps the base on a size; at least one stays', () => {
  const { doc, panel } = golaDocument();
  const edited = withPointSizeOffset(panel, 1, 3, doc.baseSize, { dx: 7, dy: 0 });
  const removed = removeSizes({ ...doc, panels: [edited] }, [0, 1]);
  assert.deepEqual(removed.sizes, ['M', 'G', 'GG']);
  assert.equal(removed.baseSize, 0);
  assert.deepEqual(removed.panels[0].gradeOffsets[1][1], { dx: 7, dy: 0 });
  assert.equal(removeSizes(doc, [0, 1, 2, 3, 4]), doc);
});

test('Remover a Gradação leaves the molde without sizes and every point still', () => {
  const { doc } = golaDocument();
  const cleared = removeGrading(doc);
  assert.deepEqual(cleared.sizes, []);
  assert.ok(cleared.panels[0].grades.every((g) => g === null));
});

test('a separated size name is read by its longest size suffix', () => {
  assert.deepEqual(parseSeparatedName(['P', 'PP'], 'gola-PP'), { prefix: 'gola', sizeIndex: 1 });
  assert.deepEqual(parseSeparatedName(['P', 'PP'], 'gola-frente-P'), { prefix: 'gola-frente', sizeIndex: 0 });
  assert.equal(parseSeparatedName(['P'], 'gola'), null);
});

test('Separar todos os Tam. makes one ungraded panel per size, named NAME-size, 8 to 12 cm wide, side by side', () => {
  const { doc } = golaDocument();
  const result = separateSizes(doc, doc.panels[0].id);
  assert.deepEqual(result.panels.map((p) => p.name), ['gola-PP', 'gola-P', 'gola-M', 'gola-G', 'gola-GG']);
  result.panels.forEach((p, i) => near(widthOf(p), 8 + i, p.name));
  assert.ok(result.panels.every((p) => p.grades.every((g) => g === null) && p.gradeOffsets.every((row) => row.length === 0)));
  for (let i = 1; i < result.panels.length; i++) {
    assert.ok(panelTableBounds(result.panels[i]).minX > panelTableBounds(result.panels[i - 1]).maxX, `panel ${i} overlaps the previous one`);
  }
  assert.equal(new Set(result.panels.map((p) => p.id)).size, 5);
});

test('Separar Tam. Selecionados adds only the checked sizes, to the right of the original, which stays', () => {
  const { doc } = golaDocument();
  const result = separateSizes(doc, doc.panels[0].id, [4, 0]);
  assert.deepEqual(result.panels.map((p) => p.name), ['gola', 'gola-PP', 'gola-GG']);
  const biggest = Math.max(...[0, 1, 2, 3, 4].map((k) => panelTableBounds(panelInSize(doc.panels[0], k, doc.baseSize)).maxX));
  assert.ok(panelTableBounds(result.panels[1]).minX > biggest);
  assert.equal(result.panels[0], doc.panels[0]);
});

test('Sem grade: nothing to separate', () => {
  const { doc } = golaDocument();
  const none = { ...doc, sizes: [] };
  assert.equal(separateSizes(none, none.panels[0].id), none);
});

test('Agrupar Gradação undoes Separar: same point count, every size outline back within 0.01 cm', () => {
  const { doc, panel } = golaDocument();
  const edited = withPointSizeOffset(panel, 2, 1, doc.baseSize, { dx: 1.5, dy: -1 });
  const graded = { ...doc, panels: [edited] };
  const separated = separateSizes(graded, edited.id);
  const result = groupSizes(separated, separated.panels.map((p) => p.id));
  assert.ok(result.ok);
  assert.equal(result.doc.panels.length, 1);
  const grouped = result.doc.panels[0];
  assert.equal(grouped.points.length, edited.points.length);
  assert.deepEqual(grouped.points, edited.points);
  for (let k = 0; k < graded.sizes.length; k++) {
    const expected = panelInSize(edited, k, doc.baseSize).points;
    const actual = panelInSize(grouped, k, doc.baseSize).points;
    expected.forEach((p, i) => {
      near(actual[i].x, p.x, `size ${k} point ${i} x`);
      near(actual[i].y, p.y, `size ${k} point ${i} y`);
    });
  }
});

test('Agrupar Gradação refuses panels that do not fit together, with a message', () => {
  const { doc } = golaDocument();
  const separated = separateSizes(doc, doc.panels[0].id);
  const [first, second, ...rest] = separated.panels;
  const refused = groupSizes(separated, [first.id]);
  assert.ok(!refused.ok);
  const triangle = { ...second, points: second.points.slice(0, 3), curves: second.curves.slice(0, 3) };
  const different = { ...separated, panels: [first, triangle, ...rest] };
  const mismatch = groupSizes(different, different.panels.map((p) => p.id));
  assert.ok(!mismatch.ok && mismatch.message.includes('número de pontos'));
  const withoutBase = groupSizes(separated, separated.panels.filter((p) => p.name !== 'gola-M').map((p) => p.id));
  assert.ok(!withoutBase.ok && withoutBase.message.includes('base'));
});

test('Reposicionar gradação lays the separated panels out again without overlap, in size order', () => {
  const { doc } = golaDocument();
  const separated = separateSizes(doc, doc.panels[0].id);
  const messy = { ...separated, panels: separated.panels.map((p) => ({ ...p, position: { x: 10, y: 10 + p.position.x } })) };
  const fixed = repositionSeparated(messy, messy.panels[0].id);
  const boxes = fixed.panels.map(panelTableBounds);
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i].minX > boxes[i - 1].maxX);
  near(Math.max(...boxes.map((b) => b.minY)), Math.min(...boxes.map((b) => b.minY)), 'tops aligned');
  assert.equal(repositionSeparated(doc), doc);
});
