// Run with `npm test`. Covers the actions of the tool options panels (Redefinir Perímetro, Tabela de
// Medidas, Alinhar Pontos).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redefineEdgeLength } from './cad-tool-options-perimeter';
import { addSize, removeSize, renameSize, setBaseSize } from './cad-tool-options-size-table';
import { alignEdge, alignPointWithPrevious } from './cad-tool-options-align';
import { edgeLength, emptyPatternDocument, rectanglePanel } from './pattern-model';

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} ≠ ${expected}`);
const rectangle = () => rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });

test('Unidirecional stretches the panel away from the edge first point', () => {
  const result = redefineEdgeLength(rectangle(), 0, 30, 'oneWay');
  assert.ok(result.ok);
  assert.deepEqual(result.panel.points, [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 10 }, { x: 0, y: 10 }]);
});

test('Bidirecional stretches the panel to both sides of the edge middle', () => {
  const result = redefineEdgeLength(rectangle(), 0, 30, 'bothWays');
  assert.ok(result.ok);
  assert.deepEqual(result.panel.points, [{ x: -5, y: 0 }, { x: 25, y: 0 }, { x: 25, y: 10 }, { x: -5, y: 10 }]);
});

test('Manter extremos keeps both ends and bends the edge to the new length', () => {
  const result = redefineEdgeLength(rectangle(), 0, 24, 'keepEnds');
  assert.ok(result.ok);
  assert.deepEqual(result.panel.points, rectangle().points);
  near(edgeLength(result.panel, 0), 24);
  assert.ok(result.panel.curves[0]!.y < 0, 'bulges outwards');
  assert.equal(redefineEdgeLength(rectangle(), 0, 15, 'keepEnds').ok, false);
});

test('a curved edge reaches the length asked for when stretched', () => {
  const curved = { ...rectangle(), curves: [{ x: 10, y: -5 }, null, null, null] };
  const result = redefineEdgeLength(curved, 0, 40, 'bothWays');
  assert.ok(result.ok);
  near(edgeLength(result.panel, 0), 40);
});

test('removing sizes keeps the base size on a real size', () => {
  const doc = { ...emptyPatternDocument(), sizes: ['P', 'M', 'G', 'GG'], baseSize: 1 };
  assert.deepEqual(removeSize(doc, 0), { ...doc, sizes: ['M', 'G', 'GG'], baseSize: 0 });
  assert.equal(removeSize(doc, 1).baseSize, 1);
  assert.equal(removeSize(setBaseSize(doc, 3), 3).baseSize, 2);
  assert.equal(removeSize({ ...doc, sizes: ['U'], baseSize: 0 }, 0).sizes.length, 1);
  assert.deepEqual(addSize(doc, ' XG ').sizes, ['P', 'M', 'G', 'GG', 'XG']);
  assert.equal(renameSize(doc, 0, '  '), doc);
});

test('aligning puts the edge end point on the same line as its first point', () => {
  const slanted = { ...rectangle(), points: [{ x: 0, y: 0 }, { x: 20, y: 3 }, { x: 20, y: 10 }, { x: 0, y: 10 }] };
  assert.deepEqual(alignEdge(slanted, 0, 'horizontal').points[1], { x: 20, y: 0 });
  assert.deepEqual(alignPointWithPrevious(slanted, 1, 'vertical').points[1], { x: 0, y: 3 });
});
