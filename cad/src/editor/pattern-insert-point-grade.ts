// Grading of a point that is inserted into an existing edge (Marcar Pontos, Pence, Dobrar...).
// Why: every size line is the base outline plus each point's displacement (pattern-grading.ts). A new
// point left without grading stays put in every size, so each size line bends towards it and the
// outline of every size is deformed. Giving it the displacement interpolated between the edge's two
// ends (by the same parameter t as the point itself) puts it on the straight line between the two
// neighbours in every size, so each size keeps its shape. For a curved edge the same t is exact too:
// a curve control moves by the average of its ends (panelInSize), which splits consistently at t.
import type { GradeStep, PatternPanel } from './pattern-model';
import { averagedOffsets } from './pattern-grade-offsets';

/** What a new point needs to be graded: the linear step and the per-size overrides. */
export interface InsertedPointGrade {
  grade: GradeStep | null;
  offsets: (GradeStep | null)[];
}

const roundTwo = (value: number) => Math.round(value * 100) / 100;

/**
 * Grading of a point at parameter `t` (0..1) of `edge`, from the edge's two end points. At t = 0 or 1 it is
 * a copy of that end point's own grading. Pass the document's baseSize: without it a size typed on one end
 * point only cannot be mixed with the other end's linear step.
 */
export function gradeForInsertedPoint(panel: PatternPanel, edge: number, t: number, baseSize?: number): InsertedPointGrade {
  const n = panel.points.length;
  const first = edge % n;
  const second = (edge + 1) % n;
  if (t <= 0) return { grade: panel.grades[first] ?? null, offsets: [...(panel.gradeOffsets[first] ?? [])] };
  if (t >= 1) return { grade: panel.grades[second] ?? null, offsets: [...(panel.gradeOffsets[second] ?? [])] };
  return {
    grade: interpolateStep(panel.grades[first], panel.grades[second], t),
    offsets: averagedOffsets(panel, edge, t, baseSize),
  };
}

/**
 * Grading of the three points a dart adds, in outline order: left leg, apex, right leg. The two legs lie on
 * the edge, so they are plain inserted points. The apex lies inside the panel, on no segment, so it takes
 * the average of the two legs, which is the edge's grading at the dart centre (the legs sit symmetrically
 * around `centre`). That way the whole dart moves with the hem in every size: the dart keeps its width and
 * depth and each size gains it at the same place, instead of every size line converging on an ungraded apex.
 */
export function gradeForDartPoints(
  panel: PatternPanel,
  edge: number,
  at: { left: number; centre: number; right: number },
  baseSize?: number,
): InsertedPointGrade[] {
  return [
    gradeForInsertedPoint(panel, edge, at.left, baseSize),
    gradeForInsertedPoint(panel, edge, at.centre, baseSize),
    gradeForInsertedPoint(panel, edge, at.right, baseSize),
  ];
}

function interpolateStep(a: GradeStep | null | undefined, b: GradeStep | null | undefined, t: number): GradeStep | null {
  if (!a && !b) return null;
  const from = a ?? { dx: 0, dy: 0 };
  const to = b ?? { dx: 0, dy: 0 };
  return { dx: roundTwo(from.dx + (to.dx - from.dx) * t), dy: roundTwo(from.dy + (to.dy - from.dy) * t) };
}

/**
 * The `grades` and `gradeOffsets` arrays with `entries` spliced in right after point `afterPoint`, so they
 * stay the same length as `points` after the caller inserts the same number of points there. Missing old
 * entries are padded, so the result is aligned even if the panel came in short.
 */
export function insertGradeEntries(
  panel: PatternPanel,
  afterPoint: number,
  entries: readonly InsertedPointGrade[],
): Pick<PatternPanel, 'grades' | 'gradeOffsets'> {
  const grades = panel.points.map((_, i) => panel.grades[i] ?? null);
  const offsets = panel.points.map((_, i) => panel.gradeOffsets[i] ?? []);
  grades.splice(afterPoint + 1, 0, ...entries.map((entry) => entry.grade));
  offsets.splice(afterPoint + 1, 0, ...entries.map((entry) => entry.offsets));
  return { grades, gradeOffsets: offsets };
}
