// Linhas Paralelas: a strip panel running along one edge, on its outer side, `width` cm wide.
// Panels need at least three points, so a lone parallel line becomes a strip (useful for facings
// and bindings: the strip's inner side is the edge itself).
import { type Vec, add, roundVec, scale, sub } from './pattern-geometry';
import { type PatternPanel, createPanel, edgeEnds, outwardNormal } from './pattern-model';

export function parallelStripPanel(panel: PatternPanel, edge: number, width: number): PatternPanel | null {
  if (!(width > 0) || edge < 0 || edge >= panel.points.length) return null;
  const { a, b, control } = edgeEnds(panel, edge);
  const normalAtStart = outwardNormal(panel, edge, 0);
  const normalAtEnd = outwardNormal(panel, edge, 1);
  const farStart = add(a, scale(normalAtStart, width));
  const farEnd = add(b, scale(normalAtEnd, width));
  let farControl: Vec | null = null;
  if (control) {
    // Moves the control so the offset curve's middle lands `width` away from the edge's middle.
    const normalAtMiddle = outwardNormal(panel, edge, 0.5);
    const shift = sub(scale(normalAtMiddle, 2 * width), scale(add(normalAtStart, normalAtEnd), width / 2));
    farControl = add(control, shift);
  }
  // Strip outline: along the edge, across, back along the far side, across.
  const local = [a, b, farEnd, farStart];
  const table = local.map((p) => add(p, panel.position));
  const origin = roundVec({ x: Math.min(...table.map((p) => p.x)), y: Math.min(...table.map((p) => p.y)) });
  const toStrip = (p: Vec) => roundVec(sub(add(p, panel.position), origin));
  return createPanel(`${panel.name} - faixa`, local.map(toStrip), origin, [
    control ? toStrip(control) : null,
    null,
    farControl ? toStrip(farControl) : null,
    null,
  ]);
}
