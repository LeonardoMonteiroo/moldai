// Run with `npm test`. Measuring and grading helpers of the canvas tools.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rectanglePanel } from './pattern-model';
import { measuredEdge, proximityLabel } from './tool-proximity';
import { gradeStepFromDrag } from './tool-grade-drag';
import { backgroundImageSizeCm } from './tool-digitize';
import { edgeParameterAt, findEdgeNear, nearestEdgeIndex } from './tool-edge-hit';

test('the comparison names both edges, their lengths and the difference', () => {
  const armhole = measuredEdge(rectanglePanel('Cava', 24.3, 5, { x: 0, y: 0 }), 0, false);
  const sleeve = measuredEdge(rectanglePanel('Manga', 25.1, 5, { x: 0, y: 0 }), 0, false);
  assert.equal(proximityLabel(armhole, sleeve), 'Cava 24,30 cm · Manga 25,10 cm · diferença 0,80 cm');
  assert.equal(measuredEdge(rectanglePanel('Frente', 2, 5, { x: 0, y: 0 }), 1, true).name, 'Frente (linha 2)');
});

test('a grade drag is split over the sizes up to the largest one', () => {
  // Sizes P, M, G, GG with M as base: GG is two steps up.
  assert.deepEqual(gradeStepFromDrag({ x: 2, y: -1 }, 4, 1), { dx: 1, dy: -0.5 });
  // Base is the largest: the drag shows the smallest size, three steps down.
  assert.deepEqual(gradeStepFromDrag({ x: 3, y: 0 }, 4, 3), { dx: -1, dy: 0 });
  assert.equal(gradeStepFromDrag({ x: 3, y: 0 }, 1, 0), null);
});

test('a photo comes in at 96 dpi, shrunk to fit 150 cm', () => {
  assert.deepEqual(backgroundImageSizeCm(378, 756), { width: 10, height: 20 });
  assert.deepEqual(backgroundImageSizeCm(6000, 3000), { width: 150, height: 75 });
});

test('edge hits find the closest edge, and only on visible panels', () => {
  const panel = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  assert.equal(nearestEdgeIndex(panel, { x: 19.5, y: 5 }), 1);
  assert.equal(edgeParameterAt(panel, 0, { x: 5, y: 0 }), 0.25);
  assert.equal(findEdgeNear([panel], { x: 10, y: 10.2 }, 0.5)?.edge, 2);
  assert.equal(findEdgeNear([{ ...panel, hidden: true }], { x: 10, y: 10.2 }, 0.5), null);
  assert.equal(findEdgeNear([panel], { x: 10, y: 5 }, 0.5), null);
});
