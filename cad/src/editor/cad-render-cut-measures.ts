// Length of the cutting line along each edge of a panel (sewing length plus seam allowance), for
// "Mostrar Medidas": a 5 × 45,5 cm gola with 2 cm of allowance reads 9 × 49,5 on its cutting line.
// It follows the corner rules of pattern-allowance-outline.ts (mitre only for the "straight" finish,
// inward corners always meet where the offset lines cross) but measures one edge at a time, which the
// merged cutting outline cannot tell apart. Plain functions, lengths in centimetres.
import { type Vec, add, distance, dot, intersectLines, normalize, polylineLength, scale, signedArea, sub } from './pattern-geometry';
import { type PatternPanel, edgeAllowance, edgeSamples, sewingOutline } from './pattern-model';
import type { EdgeAllowance } from './pattern-allowance-outline';

export interface CutEdgeMeasure {
  edge: number;
  /** Length of the cutting line along the edge, in cm. */
  length: number;
  /** Average allowance of the edge, in cm: how far the cutting line lies outside the sewing line. */
  outsetCm: number;
}

interface EdgeGeometry {
  samples: Vec[];
  allowance: EdgeAllowance;
  firstDirection: Vec;
  lastDirection: Vec;
}

const sameSpot = 1e-9;

/** Cutting-line length of every edge that has seam allowance (the fold edge never has). */
export function cutEdgeMeasures(panel: PatternPanel): CutEdgeMeasure[] {
  const n = panel.points.length;
  const outward = signedArea(sewingOutline(panel).points) > 0 ? 1 : -1;
  const edges = panel.points.map((_, edge): EdgeGeometry => {
    const samples = edgeSamples(panel, edge);
    const allowance = edge === panel.foldEdge ? { ...edgeAllowance(panel, edge), start: 0, end: 0 } : edgeAllowance(panel, edge);
    return {
      samples,
      allowance,
      firstDirection: normalize(sub(samples[1], samples[0])),
      lastDirection: normalize(sub(samples[samples.length - 1], samples[samples.length - 2])),
    };
  });
  const largest = Math.max(0, ...edges.flatMap((e) => [e.allowance.start, e.allowance.end]));
  const normalOf = (d: Vec): Vec => ({ x: d.y * outward, y: -d.x * outward });
  const measures: CutEdgeMeasure[] = [];
  edges.forEach((edge, index) => {
    const { start, end } = edge.allowance;
    if (start <= 0 && end <= 0) return;
    const before = edges[(index - 1 + n) % n];
    const after = edges[(index + 1) % n];
    const first = corner(edge.samples[0], before, edge, normalOf, largest).startOfAfter;
    const last = corner(edge.samples[edge.samples.length - 1], edge, after, normalOf, largest).endOfBefore;
    const line = [first, ...interiorOffsets(edge, normalOf), last];
    measures.push({ edge: index, length: polylineLength(line), outsetCm: (start + end) / 2 });
  });
  return measures;
}

/** Where the cutting line of the edge before ends and the one after starts, at the corner `point`. */
function corner(point: Vec, before: EdgeGeometry, after: EdgeGeometry, normalOf: (d: Vec) => Vec, largest: number): { endOfBefore: Vec; startOfAfter: Vec } {
  const arrival = add(point, scale(normalOf(before.lastDirection), before.allowance.end));
  const departure = add(point, scale(normalOf(after.firstDirection), after.allowance.start));
  const apart = { endOfBefore: arrival, startOfAfter: departure };
  const crossing = intersectLines(arrival, before.lastDirection, departure, after.firstDirection);
  if (!crossing) return apart;
  const meets = { endOfBefore: crossing, startOfAfter: crossing };
  if (dot(sub(crossing, arrival), before.lastDirection) < -sameSpot) return meets;
  const finish = (after.allowance.start > before.allowance.end ? after.allowance : before.allowance).finish;
  if (finish !== 'straight') return apart;
  return distance(crossing, point) <= Math.max(largest * 3, 0.01) ? meets : apart;
}

/** The cutting line over the inside samples of a curved edge, with the allowance tapering along it. */
function interiorOffsets(edge: EdgeGeometry, normalOf: (d: Vec) => Vec): Vec[] {
  const { samples } = edge;
  const total = polylineLength(samples) || 1;
  let walked = 0;
  const result: Vec[] = [];
  for (let i = 1; i < samples.length - 1; i++) {
    walked += distance(samples[i - 1], samples[i]);
    const amount = edge.allowance.start + (edge.allowance.end - edge.allowance.start) * (walked / total);
    const before = normalOf(normalize(sub(samples[i], samples[i - 1])));
    const after = normalOf(normalize(sub(samples[i + 1], samples[i])));
    const mitre = normalize(add(before, after));
    const cosine = dot(mitre, after);
    const reach = cosine < 1e-6 ? amount : Math.min(amount / cosine, amount * 3);
    result.push(add(samples[i], scale(mitre, reach)));
  }
  return result;
}
