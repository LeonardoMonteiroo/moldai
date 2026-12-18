// Bainha gesture maths: given the edge pressed and where the pointer is, the flap (Largura x Dobras
// deep) the hem would add, drawn outside the edge, with one fold line per fold. Table coordinates.
// Dragging inward, or barely off the edge, proposes nothing (the original only reacts outward).
import { type Vec, add, scale, sub, dot } from './pattern-geometry';
import { type PatternPanel, edgeSamples, outwardNormal, pointOnEdge, toTable } from './pattern-model';
import { edgeParameterAt } from './tool-edge-hit';

/** The pointer must be this far (cm) outside the edge before the flap shows. */
export const hemOutwardThresholdCm = 0.3;

export interface HemFlapShapes {
  /** The whole flap: the edge, across, back along the far side, across. Closed. */
  band: Vec[];
  /** One line per fold after the first, parallel to the edge (fold k sits k x Largura from it). */
  foldLines: Vec[][];
  /** Total depth, Largura x Dobras, in cm. */
  depthCm: number;
}

/** Points of the edge pushed outward by `distanceCm`, in table coordinates. */
function offsetEdge(panel: PatternPanel, edge: number, distanceCm: number): Vec[] {
  const samples = edgeSamples(panel, edge);
  const last = samples.length - 1;
  return toTable(
    panel,
    samples.map((point, i) => add(point, scale(outwardNormal(panel, edge, i / last), distanceCm))),
  );
}

/** How far outside the edge (cm) the table point `world` is; negative inside the panel. */
export function distanceOutsideEdge(panel: PatternPanel, edge: number, world: Vec): number {
  const t = edgeParameterAt(panel, edge, world);
  const onEdge = toTable(panel, [pointOnEdge(panel, edge, t)])[0];
  return dot(sub(world, onEdge), outwardNormal(panel, edge, t));
}

export function hemFlapForPointer(panel: PatternPanel, edge: number, world: Vec, options: { hemCm: number; folds: number }): HemFlapShapes | null {
  const folds = Math.max(1, Math.round(options.folds));
  const depthCm = options.hemCm * folds;
  if (!(depthCm > 0) || distanceOutsideEdge(panel, edge, world) < hemOutwardThresholdCm) return null;
  const near = toTable(panel, edgeSamples(panel, edge));
  const band = [...near, ...offsetEdge(panel, edge, depthCm).reverse()];
  const foldLines: Vec[][] = [];
  for (let fold = 1; fold < folds; fold++) foldLines.push(offsetEdge(panel, edge, options.hemCm * fold));
  return { band, foldLines, depthCm };
}
