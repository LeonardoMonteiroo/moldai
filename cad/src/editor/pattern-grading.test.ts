// Run with `npm test`. Covers sizes (gradação), saved-document upgrades and the grain arrow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closestGrainOption, grainVector, reverseGrain } from './grain-direction';
import { autoGrade, autoGradeInDocument, canGrade, copyPointGrade, gradeRangeLabel, gradedPointIndexes, isGraded, panelInSize, setPointGrade, sizeLineColor, sizeLineColors } from './pattern-grading';
import { withPointSizeOffset } from './pattern-grade-offsets';
import { gradeStepFromDrag } from './tool-grade-drag';
import { cutLabel, normalizeDocument, rectanglePanel } from './pattern-model';
import { deletePoint, flipPanel, insertPoint, rotatePanel } from './pattern-operations';
import { tshirtDocument } from './tshirt-template';

test('a point graded 1 cm right moves 2 cm two sizes up and 1 cm left one size down', () => {
  const panel = setPointGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 1, { dx: 1, dy: 0 });
  assert.equal(panelInSize(panel, 3, 1).points[1].x, 22);
  assert.equal(panelInSize(panel, 0, 1).points[1].x, 19);
  assert.equal(panelInSize(panel, 1, 1), panel);
});

test('automatic grading grows the panel evenly in both directions from its centre, per size step', () => {
  const panel = autoGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 2, 4);
  const bigger = panelInSize(panel, 2, 1).points;
  assert.equal(Math.min(...bigger.map((p) => p.x)), -1);
  assert.equal(Math.max(...bigger.map((p) => p.x)), 21);
  assert.equal(Math.min(...bigger.map((p) => p.y)), -2);
  assert.equal(Math.max(...bigger.map((p) => p.y)), 12);
  const smaller = panelInSize(panel, 0, 1).points;
  assert.equal(Math.min(...smaller.map((p) => p.x)), 1);
  assert.equal(Math.min(...smaller.map((p) => p.y)), 2);
});

test('copying a grade only touches the chosen axis', () => {
  let panel = setPointGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 0, { dx: 1, dy: 2 });
  panel = setPointGrade(panel, 2, { dx: 5, dy: 5 });
  assert.deepEqual(copyPointGrade(panel, 0, 2, { x: true, y: false }, 1).grades[2], { dx: 1, dy: 5 });
});

test('adding and deleting points keeps one grade per point', () => {
  let panel = autoGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 2, 1);
  panel = insertPoint(panel, 0, 0.5);
  assert.equal(panel.grades.length, panel.points.length);
  panel = deletePoint(panel, 0);
  assert.equal(panel.grades.length, panel.points.length);
});

test('flipping and rotating turn the grades with the shape', () => {
  const panel = setPointGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 1, { dx: 1, dy: 0 });
  assert.deepEqual(flipPanel(panel, 'horizontal').grades[1], { dx: -1, dy: 0 });
  const turned = rotatePanel(panel, 90).grades[1];
  assert.ok(turned && Math.abs(turned.dx) < 0.01 && Math.abs(turned.dy - 1) < 0.01);
});

test('a document saved before sizes existed opens with PP, P, M, G, GG and default panel properties', () => {
  const old = { version: 1, panels: [{ id: 'a', name: 'Saia', position: { x: 0, y: 0 }, points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }] }], texts: [] };
  const doc = normalizeDocument(old as never);
  assert.deepEqual(doc.sizes, ['PP', 'P', 'M', 'G', 'GG']);
  assert.equal(doc.baseSize, 2);
  assert.equal(doc.panels[0].textSize, 1.4);
  assert.equal(doc.panels[0].rotationAllowed, '180');
  assert.equal(doc.panels[0].grades.length, 3);
  assert.equal(doc.panels[0].curves.length, 3);
});

test('the cut label says "par" for mirrored panels', () => {
  const panel = rectanglePanel('Manga', 20, 10, { x: 0, y: 0 });
  assert.equal(cutLabel(panel), 'cortar 1x');
  assert.equal(cutLabel({ ...panel, allowMirror: true }), 'cortar 1 par');
});

test('the grain arrow: 0 points down, 270 right, and the swap turns it around', () => {
  assert.deepEqual(grainVector(0), { x: 0, y: 1 });
  assert.deepEqual(grainVector(270), { x: 1, y: 0 });
  assert.equal(reverseGrain(270), 90);
  assert.equal(closestGrainOption(100).arrow, '←');
});

test('the T-shirt example has a graded front, back and sleeve pair', () => {
  const doc = tshirtDocument();
  assert.deepEqual(doc.panels.map((p) => p.name), ['FRENTE', 'COSTAS', 'MANGA']);
  assert.equal(cutLabel(doc.panels[2]), 'cortar 1 par');
  assert.ok(doc.panels.every((p) => p.grades.some((g) => g !== null)));
});

test('a document saved with no sizes ("Sem grade") stays empty; a missing list gets the default grid', () => {
  const none = normalizeDocument({ sizes: [], baseSize: 2, panels: [] });
  assert.deepEqual(none.sizes, []);
  assert.equal(none.baseSize, 0);
  assert.deepEqual(normalizeDocument({ panels: [] }).sizes, ['PP', 'P', 'M', 'G', 'GG']);
  assert.deepEqual(normalizeDocument({ sizes: ['36', '38'], baseSize: 9 }).sizes, ['36', '38']);
  assert.equal(normalizeDocument({ sizes: ['36', '38'], baseSize: 9 }).baseSize, 1);
});

test('the Grades column label: Sem grade, first a last, or the only size', () => {
  assert.equal(gradeRangeLabel([]), 'Sem grade');
  assert.equal(gradeRangeLabel(['PP', 'P', 'M', 'G', 'GG']), 'PP a GG');
  assert.equal(gradeRangeLabel(['36', '38', '40']), '36 a 40');
  assert.equal(gradeRangeLabel(['U']), 'U');
});

test('Gradação Automática does nothing on a molde with no grade', () => {
  const panel = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  assert.ok(!canGrade({ sizes: [] }));
  assert.equal(autoGradeInDocument({ sizes: [] }, panel, 2, 1), panel);
  assert.notEqual(autoGradeInDocument({ sizes: ['P', 'M'] }, panel, 2, 1), panel);
  assert.equal(gradeStepFromDrag({ x: 3, y: 3 }, 0, 0), null);
});

test('there is a distinct size line colour for each of 11 sizes', () => {
  const doc = { baseSize: 3 };
  const colours = Array.from({ length: 11 }, (_, i) => sizeLineColor(doc, i));
  assert.equal(new Set(colours).size, 11);
  assert.ok(sizeLineColors.length >= 11);
});
