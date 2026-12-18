// Per-size grading of a point: panel.gradeOffsets[point][sizeIndex] is where the point is in THAT size,
// as a displacement in cm from the base size (the "X | Y" table of the Gradação tool). A missing or null
// entry means "use the linear step" (panel.grades). Everything here is pure; callers pass the base size.
import type { GradeStep, PatternPanel } from './pattern-model';

export const zeroStep: GradeStep = { dx: 0, dy: 0 };

export const roundGrade = (value: number) => Math.round(value * 100) / 100;

export const isMoving = (step: GradeStep | null | undefined): step is GradeStep => !!step && (step.dx !== 0 || step.dy !== 0);

/** Where the point goes in size `sizeIndex`, from its base-size place: the per-size value if set, else the linear step. */
export function pointDisplacement(panel: PatternPanel, point: number, sizeIndex: number, baseSize: number): GradeStep {
  if (sizeIndex === baseSize) return zeroStep;
  const override = panel.gradeOffsets[point]?.[sizeIndex];
  if (override) return override;
  const step = panel.grades[point] ?? zeroStep;
  const steps = sizeIndex - baseSize;
  return { dx: step.dx * steps, dy: step.dy * steps };
}

/** Sets one point's displacement in one size. A value equal to what the linear step gives goes back to "no override". */
export function withPointSizeOffset(panel: PatternPanel, point: number, sizeIndex: number, baseSize: number, value: GradeStep): PatternPanel {
  if (sizeIndex === baseSize) return panel;
  const clean = { dx: roundGrade(value.dx), dy: roundGrade(value.dy) };
  const step = panel.grades[point] ?? zeroStep;
  const steps = sizeIndex - baseSize;
  const sameAsLinear = roundGrade(step.dx * steps) === clean.dx && roundGrade(step.dy * steps) === clean.dy;
  const row = Array.from({ length: Math.max(panel.gradeOffsets[point]?.length ?? 0, sizeIndex + 1) }, (_, k) => panel.gradeOffsets[point]?.[k] ?? null);
  row[sizeIndex] = sameAsLinear ? null : clean;
  return { ...panel, gradeOffsets: panel.points.map((_, i) => (i === point ? trimRow(row) : (panel.gradeOffsets[i] ?? []))) };
}

/** Drops trailing nulls so an untouched point keeps an empty row. */
function trimRow(row: (GradeStep | null)[]): (GradeStep | null)[] {
  let end = row.length;
  while (end > 0 && row[end - 1] === null) end--;
  return row.slice(0, end);
}

export const emptyOffsets = (pointCount: number): (GradeStep | null)[][] => Array.from({ length: pointCount }, () => []);

export const clearPointOffsets = (panel: PatternPanel, point: number): (GradeStep | null)[][] =>
  panel.points.map((_, i) => (i === point ? [] : (panel.gradeOffsets[i] ?? [])));

export const hasSizeOffsets = (panel: PatternPanel): boolean => panel.gradeOffsets.some((row) => row.some((step) => step !== null));

/** True when the point ends up somewhere else in any size (red on the canvas). */
export function isPointGraded(panel: PatternPanel, point: number): boolean {
  return isMoving(panel.grades[point]) || (panel.gradeOffsets[point] ?? []).some(isMoving);
}

/** Applies a vector transform (rotate, flip, stretch...) to every per-size displacement. */
export const mapOffsets = (offsets: (GradeStep | null)[][], change: (step: GradeStep) => GradeStep): (GradeStep | null)[][] =>
  offsets.map((row) => row.map((step) => (step ? change(step) : null)));

/** A point added on an edge at `t` follows its two neighbours in every size (missing sides count as the linear step, or none without a base size). */
export function averagedOffsets(panel: PatternPanel, edge: number, t: number, baseSize?: number): (GradeStep | null)[] {
  const n = panel.points.length;
  const a = edge % n;
  const b = (edge + 1) % n;
  const length = Math.max(panel.gradeOffsets[a]?.length ?? 0, panel.gradeOffsets[b]?.length ?? 0);
  const at = (point: number, k: number): GradeStep =>
    panel.gradeOffsets[point]?.[k] ?? (baseSize === undefined ? zeroStep : pointDisplacement(panel, point, k, baseSize));
  const row: (GradeStep | null)[] = [];
  for (let k = 0; k < length; k++) {
    if (!panel.gradeOffsets[a]?.[k] && !panel.gradeOffsets[b]?.[k]) {
      row.push(null);
      continue;
    }
    const from = at(a, k);
    const to = at(b, k);
    row.push({ dx: roundGrade(from.dx + (to.dx - from.dx) * t), dy: roundGrade(from.dy + (to.dy - from.dy) * t) });
  }
  return row;
}

/** Size indexes move when sizes are removed or reordered: `order[newIndex] = oldIndex`. */
export const remapOffsetColumns = (offsets: (GradeStep | null)[][], order: readonly number[]): (GradeStep | null)[][] =>
  offsets.map((row) => trimRow(order.map((old) => row[old] ?? null)));
