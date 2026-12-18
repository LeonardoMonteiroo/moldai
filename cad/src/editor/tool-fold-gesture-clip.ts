// Dobrar Painel, the cut: keeps the part of the panel on the side of the axis that stays, closes it
// with a straight edge on the axis, and marks that edge as the fabric fold. Edges the axis does not
// touch keep their curves, notches and allowances; an edge the axis crosses is split there (a curved
// one is split exactly, unless it crosses twice, then it becomes straight pieces from its samples).
import { type Vec, distance, lerp, quadraticPoint, roundVec, signedArea, splitQuadratic } from './pattern-geometry';
import { type AllowanceFinish } from './pattern-allowance-outline';
import { type PatternNotch, type PatternPanel, edgeAllowance, edgeEnds, edgeSamples } from './pattern-model';
import { type InsertedPointGrade, gradeForInsertedPoint } from './pattern-insert-point-grade';
import { type FoldAxis, removedSideDistance } from './tool-fold-gesture';

const samePointCm = 1e-6;
const bisectionSteps = 40;
const minimumAreaCm2 = 0.01;

/** One stretch of an original edge that stays: `t0`..`t1` of edge `src`, or the new fold edge (src null). */
interface Piece {
  a: Vec;
  b: Vec;
  control: Vec | null;
  src: number | null;
  t0: number;
  t1: number;
}

export function foldPanelAtAxis(panel: PatternPanel, axis: FoldAxis, baseSize?: number): PatternPanel | null {
  // Work in the panel's own coordinates: move the axis by the panel's position.
  const local: FoldAxis = { ...axis, at: axis.at - (axis.orientation === 'horizontal' ? panel.position.y : panel.position.x) };
  const kept = (p: Vec) => -removedSideDistance(local, p);
  const pieces = panel.points.flatMap((_, edge) => clipEdge(panel, edge, kept));
  if (pieces.length === 0) return null;
  // Every edge whole and in place: the axis cuts nothing off.
  if (pieces.length === panel.points.length && pieces.every((piece, i) => piece.src === i && piece.t0 === 0 && piece.t1 === 1)) return null;
  return buildPanel(panel, closeWithFoldEdges(pieces), baseSize);
}

function clipSegment(a: Vec, b: Vec, tA: number, tB: number, src: number, kept: (p: Vec) => number): Piece | null {
  const [ka, kb] = [kept(a), kept(b)];
  if (ka < 0 && kb < 0) return null;
  const crossing = (): Vec => lerp(a, b, ka / (ka - kb));
  const crossingT = () => tA + (tB - tA) * (ka / (ka - kb));
  let piece: Piece;
  if (ka >= 0 && kb >= 0) piece = { a, b, control: null, src, t0: tA, t1: tB };
  else if (ka >= 0) piece = { a, b: crossing(), control: null, src, t0: tA, t1: crossingT() };
  else piece = { a: crossing(), b, control: null, src, t0: crossingT(), t1: tB };
  return distance(piece.a, piece.b) < samePointCm ? null : piece;
}

function clipEdge(panel: PatternPanel, edge: number, kept: (p: Vec) => number): Piece[] {
  const { a, b, control } = edgeEnds(panel, edge);
  if (!control) {
    const piece = clipSegment(a, b, 0, 1, edge, kept);
    return piece ? [piece] : [];
  }
  const samples = edgeSamples(panel, edge);
  const insides = samples.map((p) => kept(p) >= 0);
  if (insides.every(Boolean)) return [{ a, b, control, src: edge, t0: 0, t1: 1 }];
  if (insides.every((inside) => !inside)) return [];
  const changes = insides.filter((inside, i) => i > 0 && inside !== insides[i - 1]).length;
  if (changes === 1) return [splitCurveAtAxis(a, control, b, edge, kept, insides[0])];
  // Crosses the axis more than once: straight pieces from the samples.
  const last = samples.length - 1;
  return samples.slice(1).flatMap((point, i) => clipSegment(samples[i], point, i / last, (i + 1) / last, edge, kept) ?? []);
}

/** A curve crossing the axis once: bisect for the crossing and keep the exact curve on the staying side. */
function splitCurveAtAxis(a: Vec, control: Vec, b: Vec, edge: number, kept: (p: Vec) => number, startKept: boolean): Piece {
  let [low, high] = [0, 1];
  for (let i = 0; i < bisectionSteps; i++) {
    const middle = (low + high) / 2;
    if ((kept(quadraticPoint(a, control, b, middle)) >= 0) === startKept) low = middle;
    else high = middle;
  }
  const t = (low + high) / 2;
  const split = splitQuadratic(a, control, b, t);
  return startKept
    ? { a, b: split.middle, control: split.first, src: edge, t0: 0, t1: t }
    : { a: split.middle, b, control: split.second, src: edge, t0: t, t1: 1 };
}

/** Joins the pieces into a loop: wherever one ends away from where the next starts, a straight fold edge goes between. */
function closeWithFoldEdges(pieces: Piece[]): Piece[] {
  const loop: Piece[] = [];
  pieces.forEach((piece, i) => {
    loop.push(piece);
    const next = pieces[(i + 1) % pieces.length];
    if (distance(piece.b, next.a) > samePointCm) loop.push({ a: piece.b, b: next.a, control: null, src: null, t0: 0, t1: 1 });
  });
  return loop;
}

const roundTwo = (value: number) => Math.round(value * 100) / 100;

function allowanceOfPiece(panel: PatternPanel, piece: Piece): { start: number; end: number | null; finish: AllowanceFinish } {
  if (piece.src === null) return { start: 0, end: null, finish: 'straight' };
  const { start, end, finish } = edgeAllowance(panel, piece.src);
  const [from, to] = [roundTwo(start + (end - start) * piece.t0), roundTwo(start + (end - start) * piece.t1)];
  return { start: from, end: from === to ? null : to, finish };
}

function notchesOfPiece(panel: PatternPanel, piece: Piece, newEdge: number): PatternNotch[] {
  if (piece.src === null) return [];
  return panel.notches
    .filter((notch) => notch.edge === piece.src && notch.t >= piece.t0 && notch.t <= piece.t1)
    .map((notch) => ({ ...notch, edge: newEdge, t: Math.round(((notch.t - piece.t0) / (piece.t1 - piece.t0)) * 1000) / 1000 }));
}

/**
 * Grading of the point a piece starts at. A corner that was already in the panel keeps its own; a point the
 * cut made lies on an original edge, so it inherits the grading interpolated along that edge (see
 * pattern-insert-point-grade.ts). A fold edge starts where the previous piece ended.
 */
function gradeAtStartOf(panel: PatternPanel, loop: Piece[], index: number, baseSize?: number): InsertedPointGrade {
  const piece = loop[index];
  if (piece.src !== null) return gradeForInsertedPoint(panel, piece.src, piece.t0, baseSize);
  const previous = loop[(index - 1 + loop.length) % loop.length];
  if (previous.src === null) return { grade: null, offsets: [] };
  return gradeForInsertedPoint(panel, previous.src, previous.t1, baseSize);
}

function buildPanel(panel: PatternPanel, loop: Piece[], baseSize?: number): PatternPanel | null {
  const points = loop.map((piece) => roundVec(piece.a));
  if (points.length < 3 || Math.abs(signedArea(points)) < minimumAreaCm2) return null;
  const allowances = loop.map((piece) => allowanceOfPiece(panel, piece));
  const startGrades = loop.map((_, i) => gradeAtStartOf(panel, loop, i, baseSize));
  // The longest new edge on the axis is the fold (a concave panel can leave more than one).
  const foldCandidates = loop.map((piece, i) => ({ i, length: piece.src === null ? distance(piece.a, piece.b) : -1 })).filter((c) => c.length >= 0);
  const foldEdge = foldCandidates.sort((x, y) => y.length - x.length)[0]?.i ?? null;
  const pointIds = panel.pointIds && loop.map((piece, i) => {
    if (piece.src !== null) return piece.t0 === 0 ? panel.pointIds![piece.src] : null;
    const previous = loop[(i - 1 + loop.length) % loop.length];
    return previous.src !== null && previous.t1 === 1 ? panel.pointIds![(previous.src + 1) % panel.points.length] : null;
  });
  return {
    ...panel,
    points,
    ...(pointIds && { pointIds }),
    curves: loop.map((piece) => (piece.control ? roundVec(piece.control) : null)),
    grades: startGrades.map((entry) => entry.grade),
    gradeOffsets: startGrades.map((entry) => entry.offsets),
    allowances: allowances.map((a) => a.start),
    allowanceEnd: allowances.map((a) => a.end),
    allowanceFinish: allowances.map((a) => a.finish),
    notches: loop.flatMap((piece, i) => notchesOfPiece(panel, piece, i)),
    foldEdge,
  };
}
