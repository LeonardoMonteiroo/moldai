// Gradação: a molde is drawn in one base size and every point knows how far it is in each other size.
// By default size k moves a point by (k - baseSize) times its linear step (`grades`); a value typed for
// one size in the Gradação table (`gradeOffsets`, see pattern-grade-offsets.ts) wins over that.
// Curve controls move by the average of their edge's two ends, so a curved edge keeps its shape.
import { type Vec, bounds, roundVec } from './pattern-geometry';
import type { GradeStep, PatternDocument, PatternPanel } from './pattern-model';
import {
  clearPointOffsets,
  emptyOffsets,
  hasSizeOffsets,
  isMoving,
  isPointGraded,
  pointDisplacement,
  roundGrade,
  zeroStep,
} from './pattern-grade-offsets';

/** The panel's outline in size `sizeIndex` (same panel when it is the base size). */
export function panelInSize(panel: PatternPanel, sizeIndex: number, baseSize: number): PatternPanel {
  if (sizeIndex === baseSize) return panel;
  const n = panel.points.length;
  const shift = (i: number): Vec => {
    const moved = pointDisplacement(panel, i, sizeIndex, baseSize);
    return { x: moved.dx, y: moved.dy };
  };
  return {
    ...panel,
    points: panel.points.map((p, i) => roundVec({ x: p.x + shift(i).x, y: p.y + shift(i).y })),
    curves: panel.curves.map((control, edge) => {
      if (!control) return null;
      const a = shift(edge);
      const b = shift((edge + 1) % n);
      return roundVec({ x: control.x + (a.x + b.x) / 2, y: control.y + (a.y + b.y) / 2 });
    }),
  };
}

/** True when any point of the panel moves between sizes. */
export function isGraded(panel: PatternPanel): boolean {
  return panel.grades.some(isMoving) || hasSizeOffsets(panel);
}

/** Indexes of the points that are somewhere else in some size: the canvas draws them red. */
export function gradedPointIndexes(panel: PatternPanel): number[] {
  return panel.points.flatMap((_, i) => (isPointGraded(panel, i) ? [i] : []));
}

/** Sets one point's linear step (dragging in the "Gradação" tool). Zero in both axes clears it; per-size values of that point are dropped. */
export function setPointGrade(panel: PatternPanel, index: number, step: GradeStep): PatternPanel {
  const clean = { dx: roundGrade(step.dx), dy: roundGrade(step.dy) };
  const value = clean.dx === 0 && clean.dy === 0 ? null : clean;
  return {
    ...panel,
    grades: panel.points.map((_, i) => (i === index ? value : (panel.grades[i] ?? null))),
    gradeOffsets: clearPointOffsets(panel, index),
  };
}

/** "Remover a Gradação" for one panel: every point stays where it is in every size. */
export function clearPanelGrades(panel: PatternPanel): PatternPanel {
  return { ...panel, grades: panel.points.map(() => null), gradeOffsets: emptyOffsets(panel.points.length) };
}

/**
 * Gradação Automática: per size step the panel grows `horizontal` cm wider and `vertical` cm taller,
 * evenly in both directions from its centre, so every size outline is concentric with the base one.
 */
export function autoGrade(panel: PatternPanel, horizontal: number, vertical: number): PatternPanel {
  const box = bounds(panel.points);
  const width = Math.max(box.maxX - box.minX, 0.01);
  const height = Math.max(box.maxY - box.minY, 0.01);
  const centerX = (box.minX + box.maxX) / 2;
  const centerY = (box.minY + box.maxY) / 2;
  const grades = panel.points.map((p) => {
    const dx = roundGrade((horizontal * (p.x - centerX)) / width);
    const dy = roundGrade((vertical * (p.y - centerY)) / height);
    return dx === 0 && dy === 0 ? null : { dx, dy };
  });
  return { ...panel, grades, gradeOffsets: emptyOffsets(panel.points.length) };
}

/** A molde "Sem grade" has no sizes, so there is nothing to grade. */
export function canGrade(doc: Pick<PatternDocument, 'sizes'>): boolean {
  return doc.sizes.length > 0;
}

/** Gradação Automática for a document: does nothing when the molde has no grade. */
export function autoGradeInDocument(
  doc: Pick<PatternDocument, 'sizes'>,
  panel: PatternPanel,
  horizontal: number,
  vertical: number,
): PatternPanel {
  return canGrade(doc) ? autoGrade(panel, horizontal, vertical) : panel;
}

/** The "Grades" column of the Moldes list: "Sem grade", "PP a GG", or the only size. */
export function gradeRangeLabel(sizes: readonly string[]): string {
  if (sizes.length === 0) return 'Sem grade';
  if (sizes.length === 1) return sizes[0];
  return `${sizes[0]} a ${sizes[sizes.length - 1]}`;
}

/**
 * Copiar Gradação: copies one point's grading to another, only in the axes asked for, in every size
 * (the linear step and the values typed per size).
 */
export function copyPointGrade(
  panel: PatternPanel,
  from: number,
  to: number,
  axes: { x: boolean; y: boolean },
  // Always pass doc.baseSize; the default only keeps the old 4-argument call in cad-pointer-point-tools.ts compiling.
  baseSize = 0,
): PatternPanel {
  const source = panel.grades[from] ?? zeroStep;
  const target = panel.grades[to] ?? zeroStep;
  const sizeCount = Math.max(panel.gradeOffsets[from]?.length ?? 0, panel.gradeOffsets[to]?.length ?? 0);
  const row: (GradeStep | null)[] = [];
  for (let k = 0; k < sizeCount; k++) {
    if (!panel.gradeOffsets[from]?.[k] && !panel.gradeOffsets[to]?.[k]) {
      row.push(null);
      continue;
    }
    const sourceAt = pointDisplacement(panel, from, k, baseSize);
    const targetAt = pointDisplacement(panel, to, k, baseSize);
    row.push({ dx: axes.x ? sourceAt.dx : targetAt.dx, dy: axes.y ? sourceAt.dy : targetAt.dy });
  }
  const linear = setPointGrade(panel, to, { dx: axes.x ? source.dx : target.dx, dy: axes.y ? source.dy : target.dy });
  return { ...linear, gradeOffsets: linear.points.map((_, i) => (i === to ? row : (linear.gradeOffsets[i] ?? []))) };
}

/** Colour of each size line on the canvas, smallest size first; the base size is drawn grey. */
// Eleven colours, so a 36 to 56 grid never repeats one.
export const sizeLineColors = [
  '#2EAD5B', '#F2B705', '#E8553A', '#C04BD8', '#2F80ED', '#9B6B3C',
  '#12B5CB', '#D6336C', '#7CB518', '#FF8A3D', '#4C5BD4',
];

/** The colour chosen in "Adicionar Grade" (doc.sizeColors) wins; otherwise the default palette, grey for the base. */
export function sizeLineColor(doc: Pick<PatternDocument, 'baseSize'> & Partial<Pick<PatternDocument, 'sizeColors'>>, sizeIndex: number): string {
  const chosen = doc.sizeColors?.[sizeIndex];
  if (chosen) return chosen;
  if (sizeIndex === doc.baseSize) return '#8C8698';
  return sizeLineColors[sizeIndex % sizeLineColors.length];
}
