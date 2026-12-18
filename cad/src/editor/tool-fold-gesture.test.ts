// Run with `npm test`. Dobrar / Desdobrar Painel: the axis from the drag, the cut, the shadow, the unfold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bounds } from './pattern-geometry';
import { rectanglePanel, sewingOutline, toTable } from './pattern-model';
import { addNotch, setAllowance, setCurve, unfoldPanel } from './pattern-operations';
import { foldAxisFromDrag, findUnfoldEdge, foldShadow, unfoldShadow } from './tool-fold-gesture';
import { foldPanelAtAxis } from './tool-fold-gesture-clip';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

const size = (points: { x: number; y: number }[]) => {
  const box = bounds(points);
  return { width: box.maxX - box.minX, height: box.maxY - box.minY, box };
};

// The spec example: a 9 x 49.5 gola at (10, 10), dragged up to y = 32.75 (22.75 below its top).
const gola = () => rectanglePanel('gola', 9, 49.5, { x: 10, y: 10 });
const dragUp = foldAxisFromDrag({ x: 14, y: 50 }, { x: 14, y: 32.75 })!;

test('the axis follows the dominant direction of the drag, through the pointer', () => {
  assert.deepEqual(foldAxisFromDrag({ x: 0, y: 0 }, { x: 1, y: -5 }), { orientation: 'horizontal', at: -5, removeDirection: -1 });
  assert.deepEqual(foldAxisFromDrag({ x: 0, y: 0 }, { x: 1, y: 5 }), { orientation: 'horizontal', at: 5, removeDirection: 1 });
  assert.deepEqual(foldAxisFromDrag({ x: 0, y: 0 }, { x: 6, y: 2 }), { orientation: 'vertical', at: 6, removeDirection: 1 });
  assert.equal(foldAxisFromDrag({ x: 0, y: 0 }, { x: 0.1, y: 0.1 }), null);
});

test('folding a 9 x 49.5 panel at y = 26.75 from the bottom leaves 9 x 26.75 with the new edge as the fold', () => {
  const folded = foldPanelAtAxis(gola(), dragUp);
  assert.ok(folded);
  const { width, height, box } = size(toTable(folded, sewingOutline(folded).points));
  near(width, 9);
  near(height, 26.75);
  near(box.minY, 32.75);
  assert.equal(folded.points.length, 4);
  assert.notEqual(folded.foldEdge, null);
  const edge = folded.foldEdge!;
  const [a, b] = [folded.points[edge], folded.points[(edge + 1) % 4]];
  assert.equal(folded.curves[edge], null);
  near(a.y, 22.75);
  near(b.y, 22.75);
  near(Math.abs(a.x - b.x), 9);
});

test('the shadow is the removed part mirrored over the axis', () => {
  const shadow = foldShadow(gola(), dragUp)!;
  // Removed: the top 22.75 cm (y 10..32.75); mirrored it covers y 32.75..55.5.
  const { width, height, box } = size(shadow);
  near(width, 9);
  near(height, 22.75);
  near(box.minY, 32.75);
  near(box.maxY, 55.5);
});

test('an axis outside the panel folds nothing', () => {
  const above = foldAxisFromDrag({ x: 14, y: 50 }, { x: 14, y: 3 })!;
  assert.equal(foldPanelAtAxis(gola(), above), null);
  assert.equal(foldShadow(gola(), above), null);
  const belowEverything = foldAxisFromDrag({ x: 14, y: 50 }, { x: 14, y: 70 })!;
  assert.equal(foldPanelAtAxis(gola(), belowEverything), null);
});

test('dragging sideways folds along a vertical axis, keeping the opposite side', () => {
  const axis = foldAxisFromDrag({ x: 12, y: 20 }, { x: 16, y: 20 })!;
  const folded = foldPanelAtAxis(gola(), axis)!;
  const { width, height } = size(toTable(folded, sewingOutline(folded).points));
  near(width, 6); // x from 10 to 16 stays on the left
  near(height, 49.5);
});

test('unfolding the folded half gives the full width back', () => {
  const folded = foldPanelAtAxis(gola(), dragUp)!;
  const whole = unfoldPanel(folded, folded.foldEdge!);
  const { width, height } = size(whole.points);
  near(width, 9);
  near(height, 2 * 26.75);
});

test('edges the cut does not touch keep their curve; the allowance of cut edges is kept', () => {
  let panel = setCurve(gola(), 2, { x: 4.5, y: 55 }); // the bottom edge, bent outward
  panel = setAllowance(panel, 1.5);
  const folded = foldPanelAtAxis(panel, dragUp)!;
  assert.equal(folded.curves.filter(Boolean).length, 1);
  assert.deepEqual(folded.curves[1], { x: 4.5, y: 55 });
  // Three original edges survive (right, bottom, left) with their 1.5 cm; the fold edge has none.
  assert.equal(folded.allowances.filter((a) => a === 1.5).length, 3);
  assert.equal(folded.allowances[folded.foldEdge!], 0);
});

test('a curved edge crossed once by the axis is cut where it crosses and stays curved', () => {
  const panel = setCurve(gola(), 1, { x: 12, y: 35 }); // right side bulging out
  const folded = foldPanelAtAxis(panel, dragUp)!;
  assert.equal(folded.curves.filter(Boolean).length, 1);
  const curved = folded.curves.findIndex(Boolean);
  const end = folded.points[(curved + 1) % folded.points.length];
  near(end.y, 49.5); // the kept stretch runs from the axis down to the old corner
});

test('notches on a cut edge are re-measured along the part that stays, and notches on the removed part go', () => {
  // The left edge (3) runs from the bottom (t 0) up to the top (t 1); the cut keeps its lower 26.75 / 49.5 = 0.5404.
  const panel = addNotch(addNotch(gola(), 3, 0.4), 3, 0.8);
  const folded = foldPanelAtAxis(panel, dragUp)!;
  assert.equal(folded.notches.length, 1);
  assert.equal(folded.notches[0].edge, 2);
  near(folded.notches[0].t, 0.4 / 0.5404, 0.002);
});

test('Desdobrar picks the straight edge the drag heads for', () => {
  const folded = foldPanelAtAxis(gola(), dragUp)!; // edges: 0 right, 1 bottom (y 59.5), 2 left, 3 fold (y 32.75)
  const towardsFold = foldAxisFromDrag({ x: 14, y: 50 }, { x: 14, y: 36 })!;
  assert.equal(findUnfoldEdge(folded, towardsFold, { x: 14, y: 50 }), 3);
  const towardsBottom = foldAxisFromDrag({ x: 14, y: 40 }, { x: 14, y: 58 })!;
  assert.equal(findUnfoldEdge(folded, towardsBottom, { x: 14, y: 40 }), 1);
  const sideways = foldAxisFromDrag({ x: 8, y: 40 }, { x: 11, y: 40 })!;
  assert.equal(findUnfoldEdge(folded, sideways, { x: 8, y: 40 }), 2); // nearest vertical edge on that side
  assert.equal(findUnfoldEdge({ ...folded, foldEdge: 0 }, sideways, { x: 8, y: 40 }), 0); // the fold edge wins
});

test('the unfold shadow mirrors the whole panel across the chosen edge', () => {
  const folded = foldPanelAtAxis(gola(), dragUp)!;
  const { height, box } = size(unfoldShadow(folded, folded.foldEdge!));
  near(height, 26.75);
  near(box.maxY, 32.75);
});
