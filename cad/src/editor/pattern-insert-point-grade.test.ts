// Run with `npm test`. A point inserted into a graded edge (Marcar Pontos, Pence, Dobrar) inherits the
// interpolated grading, so every size line keeps its shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Vec, distance } from './pattern-geometry';
import { autoGrade, panelInSize, setPointGrade } from './pattern-grading';
import { withPointSizeOffset } from './pattern-grade-offsets';
import { gradeForInsertedPoint } from './pattern-insert-point-grade';
import { type PatternPanel, pointOnEdge, rectanglePanel } from './pattern-model';
import { deletePoint, insertDart, insertPoint, setCurve, unfoldPanel } from './pattern-operations';
import { foldAxisFromDrag } from './tool-fold-gesture';
import { foldPanelAtAxis } from './tool-fold-gesture-clip';

// Three sizes (P M G), base M (index 1); autoGrade grows the panel 2 cm wide and 1 cm tall per size step.
const base = 1;
const sizeCount = 3;
const tolerance = 0.02;
const gradedRectangle = () => autoGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 2, 1);

const near = (actual: number, expected: number, message: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} is not within ${tolerance} of ${expected}`);

const nearPoint = (actual: Vec, expected: Vec, message: string) => {
  near(actual.x, expected.x, `${message} x`);
  near(actual.y, expected.y, `${message} y`);
};

/** Distance from a point to the infinite line through a and b. */
const distanceToLine = (p: Vec, a: Vec, b: Vec): number =>
  Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / Math.max(distance(a, b), 1e-9);

test('a point inserted between two graded points takes the average at t = 0.5 and the 25% mix at t = 0.25', () => {
  let panel = setPointGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 0, { dx: -1, dy: 0 });
  panel = setPointGrade(panel, 1, { dx: 2, dy: 1 });
  assert.deepEqual(gradeForInsertedPoint(panel, 0, 0.5, base).grade, { dx: 0.5, dy: 0.5 });
  assert.deepEqual(gradeForInsertedPoint(panel, 0, 0.25, base).grade, { dx: -0.25, dy: 0.25 });
  // The same mix applies to what was typed for one size; the end without a typed value counts as its linear step.
  panel = withPointSizeOffset(panel, 0, 2, base, { dx: 0, dy: 0 });
  panel = withPointSizeOffset(panel, 1, 2, base, { dx: 4, dy: 2 });
  assert.deepEqual(gradeForInsertedPoint(panel, 0, 0.5, base).offsets[2], { dx: 2, dy: 1 });
  assert.deepEqual(gradeForInsertedPoint(panel, 0, 0.25, base).offsets[2], { dx: 1, dy: 0.5 });
  const onlyOneTyped = withPointSizeOffset(setPointGrade(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 0, { dx: -1, dy: 0 }), 1, 2, base, { dx: 4, dy: 2 });
  assert.deepEqual(gradeForInsertedPoint(onlyOneTyped, 0, 0.25, base).offsets[2], { dx: 0.25, dy: 0.5 });
});

test('Pence opened on a graded panel keeps the hem of every size straight and moves the apex with it', () => {
  let panel = withPointSizeOffset(gradedRectangle(), 2, 2, base, { dx: 5, dy: 3 });
  panel = withPointSizeOffset(panel, 3, 0, base, { dx: -4, dy: -2 });
  // The bottom edge runs from point 2 (20, 10) to point 3 (0, 10); the dart adds left, apex, right at points 3, 4, 5.
  const darted = insertDart(panel, 2, 0.5, 4, 5, base);
  assert.equal(darted.points.length, 7);
  for (let size = 0; size < sizeCount; size++) {
    const before = panelInSize(panel, size, base);
    const after = panelInSize(darted, size, base);
    const [cornerA, cornerB] = [after.points[2], after.points[6]];
    nearPoint(cornerA, before.points[2], `size ${size} corner before the dart`);
    nearPoint(cornerB, before.points[3], `size ${size} corner after the dart`);
    near(distanceToLine(after.points[3], cornerA, cornerB), 0, `size ${size} left leg off the hem`);
    near(distanceToLine(after.points[5], cornerA, cornerB), 0, `size ${size} right leg off the hem`);
    const legsMiddle = { x: (after.points[3].x + after.points[5].x) / 2, y: (after.points[3].y + after.points[5].y) / 2 };
    const baseMiddle = { x: (darted.points[3].x + darted.points[5].x) / 2, y: (darted.points[3].y + darted.points[5].y) / 2 };
    nearPoint(
      { x: after.points[4].x - darted.points[4].x, y: after.points[4].y - darted.points[4].y },
      { x: legsMiddle.x - baseMiddle.x, y: legsMiddle.y - baseMiddle.y },
      `size ${size} apex displacement`,
    );
  }
});

test('Marcar Pontos on a graded edge keeps every size line on its original path, straight or curved', () => {
  const straight = withPointSizeOffset(gradedRectangle(), 1, 0, base, { dx: 3, dy: -2 });
  const curved = setCurve(gradedRectangle(), 0, { x: 10, y: -4 });
  for (const [name, panel] of [['straight', straight], ['curved', curved]] as const) {
    const added = insertPoint(panel, 0, 0.3, base);
    for (let size = 0; size < sizeCount; size++) {
      const original = pointOnEdge(panelInSize(panel, size, base), 0, 0.3);
      nearPoint(panelInSize(added, size, base).points[1], original, `${name} edge, size ${size}`);
    }
  }
});

test('grades and gradeOffsets stay as long as points after every kind of insertion', () => {
  const panel = withPointSizeOffset(gradedRectangle(), 1, 0, base, { dx: 3, dy: -2 });
  const folded = foldPanelAtAxis(panel, foldAxisFromDrag({ x: 10, y: 8 }, { x: 10, y: 4 })!, base)!;
  const results: [string, PatternPanel][] = [
    ['insertPoint', insertPoint(panel, 1, 0.5, base)],
    ['insertDart', insertDart(panel, 2, 0.5, 4, 5, base)],
    ['foldPanelAtAxis', folded],
    ['unfoldPanel', unfoldPanel(folded, folded.foldEdge!)],
    ['deletePoint', deletePoint(insertPoint(panel, 1, 0.5, base), 2)],
  ];
  for (const [name, result] of results) {
    assert.equal(result.grades.length, result.points.length, `${name}: grades`);
    assert.equal(result.gradeOffsets.length, result.points.length, `${name}: gradeOffsets`);
  }
});

test('Dobrar keeps each size line on its original edge where the axis cuts it', () => {
  const panel = gradedRectangle();
  const folded = foldPanelAtAxis(panel, foldAxisFromDrag({ x: 10, y: 8 }, { x: 10, y: 4 })!, base)!;
  for (let size = 0; size < sizeCount; size++) {
    // The axis crosses the right edge (edge 1) at 40% of the way down; the cut point is the fold's first corner.
    const original = pointOnEdge(panelInSize(panel, size, base), 1, 0.4);
    nearPoint(panelInSize(folded, size, base).points[0], original, `size ${size} cut point on the right edge`);
  }
});
