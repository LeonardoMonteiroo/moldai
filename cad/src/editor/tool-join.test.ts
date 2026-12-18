// Run with `npm test`. Unir Painéis: the second panel ends up sewn against the first one's edge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rectanglePanel } from './pattern-model';
import { joinPanelToEdge } from './tool-join';

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} ≠ ${expected}`);

test('a panel already facing the right way is only moved against the edge', () => {
  const front = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  const sleeve = rectanglePanel('Manga', 8, 10, { x: 50, y: 30 });
  // Front's right side (edge 1) runs down; the sleeve's left side (edge 3) runs up: no turn needed.
  const joined = joinPanelToEdge(front, 1, sleeve, 3);
  assert.deepEqual(joined.points, sleeve.points);
  assert.deepEqual(joined.position, { x: 20, y: 0 });
});

test('a panel is turned so its edge runs back along the fixed edge', () => {
  const front = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  const strip = rectanglePanel('Faixa', 10, 3, { x: 40, y: 40 });
  // Strip's top (edge 0, runs right) must lie on the front's right side (edge 1, runs down).
  const joined = joinPanelToEdge(front, 1, strip, 0);
  const start = { x: joined.position.x + joined.points[0].x, y: joined.position.y + joined.points[0].y };
  const end = { x: joined.position.x + joined.points[1].x, y: joined.position.y + joined.points[1].y };
  near(start.x, 20);
  near(start.y, 10);
  near(end.x, 20);
  near(end.y, 0);
  // The rest of the strip sits outside the front (to the right of x = 20).
  assert.ok(joined.points.every((p) => joined.position.x + p.x > 19.99));
  assert.equal(joined.grainAngle, 270);
});
