// Changes to a molde. Each function returns new objects and never edits its input, so every step
// can be undone by keeping the previous document.
import { type Vec, add, bounds, centroid, distance, reflectAcross, rotateAround, roundVec, splitQuadratic, sub } from './pattern-geometry';
import {
  type GradeStep,
  type PatternDocument,
  type PatternPanel,
  type PatternText,
  edgeAllowance,
  edgeEnds,
  newId,
  outwardNormal,
  pointOnEdge,
  sewingOutline,
} from './pattern-model';
import { mapOffsets } from './pattern-grade-offsets';
import { gradeForDartPoints, gradeForInsertedPoint, insertGradeEntries } from './pattern-insert-point-grade';
import { allowanceArraysOf,mergeEdgeAllowancesAtPoint, reversedEdgeAllowance, splitEdgeAllowances } from './pattern-allowance';

export function updatePanel(doc: PatternDocument, id: string, change: (panel: PatternPanel) => PatternPanel): PatternDocument {
  return { ...doc, panels: doc.panels.map((panel) => (panel.id === id ? change(panel) : panel)) };
}

export function updateText(doc: PatternDocument, id: string, change: (text: PatternText) => PatternText): PatternDocument {
  return { ...doc, texts: doc.texts.map((text) => (text.id === id ? change(text) : text)) };
}

export function addPanel(doc: PatternDocument, panel: PatternPanel): PatternDocument {
  return { ...doc, panels: [...doc.panels, panel] };
}

export function removePanel(doc: PatternDocument, id: string): PatternDocument {
  return { ...doc, panels: doc.panels.filter((panel) => panel.id !== id) };
}

export function removeText(doc: PatternDocument, id: string): PatternDocument {
  return { ...doc, texts: doc.texts.filter((text) => text.id !== id) };
}

export function movePanel(panel: PatternPanel, delta: Vec): PatternPanel {
  return { ...panel, position: roundVec(add(panel.position, delta)) };
}

/** Moves one point; `to` is relative to the panel. */
export function movePoint(panel: PatternPanel, index: number, to: Vec): PatternPanel {
  return { ...panel, points: panel.points.map((p, i) => (i === index ? roundVec(to) : p)) };
}

/** Sets or clears (null) the curve of an edge. */
export function setCurve(panel: PatternPanel, edge: number, control: Vec | null): PatternPanel {
  return { ...panel, curves: panel.curves.map((c, i) => (i === edge ? (control ? roundVec(control) : null) : c)) };
}

/** Shifts edge-indexed data when an edge is split in two at `edge` (one new edge right after it). */
function remapAfterSplit(panel: PatternPanel, edge: number, t: number) {
  const notches = panel.notches.flatMap((notch) => {
    if (notch.edge < edge) return [notch];
    if (notch.edge > edge) return [{ ...notch, edge: notch.edge + 1 }];
    return notch.t < t ? [{ ...notch, edge, t: notch.t / t }] : [{ ...notch, edge: edge + 1, t: (notch.t - t) / (1 - t) }];
  });
  const allowances = splitEdgeAllowances(panel, edge, [t]);
  const foldEdge = panel.foldEdge === null ? null : panel.foldEdge > edge ? panel.foldEdge + 1 : panel.foldEdge;
  return { notches, ...allowances, foldEdge };
}

/** Adds a point on an edge at `t`, keeping a curved edge's shape. */
export function insertPoint(panel: PatternPanel, edge: number, t: number, baseSize?: number): PatternPanel {
  const { a, b, control } = edgeEnds(panel, edge);
  const at = roundVec(pointOnEdge(panel, edge, t));
  let firstCurve: Vec | null = null;
  let secondCurve: Vec | null = null;
  if (control) {
    const split = splitQuadratic(a, control, b, t);
    firstCurve = roundVec(split.first);
    secondCurve = roundVec(split.second);
  }
  const remapped = remapAfterSplit(panel, edge, t);
  return {
    ...panel,
    points: [...panel.points.slice(0, edge + 1), at, ...panel.points.slice(edge + 1)],
    ...(panel.pointIds && { pointIds: [...panel.pointIds.slice(0, edge + 1), null, ...panel.pointIds.slice(edge + 1)] }),
    ...insertGradeEntries(panel, edge, [gradeForInsertedPoint(panel, edge, t, baseSize)]),
    curves: [...panel.curves.slice(0, edge), firstCurve, secondCurve, ...panel.curves.slice(edge + 1)],
    ...remapped,
  };
}

/** Removes a point (a panel keeps at least three). The two edges around it become one straight edge. */
export function deletePoint(panel: PatternPanel, index: number): PatternPanel {
  const n = panel.points.length;
  if (n <= 3) return panel;
  const before = (index - 1 + n) % n;
  const keepEdge = (edge: number) => edge !== index && edge !== before;
  const newIndex = (edge: number) => (edge > index ? edge - 1 : edge);
  const notches = panel.notches.filter((notch) => keepEdge(notch.edge)).map((notch) => ({ ...notch, edge: newIndex(notch.edge) }));
  const curves = panel.curves.map((c, edge) => (edge === before ? null : c)).filter((_, edge) => edge !== index);
  const allowances = mergeEdgeAllowancesAtPoint(panel, index);
  const foldEdge = panel.foldEdge === null || !keepEdge(panel.foldEdge) ? null : newIndex(panel.foldEdge);
  const grades = panel.grades.filter((_, i) => i !== index);
  const gradeOffsets = panel.gradeOffsets.filter((_, i) => i !== index);
  const pointIds = panel.pointIds?.filter((_, i) => i !== index);
  return { ...panel, points: panel.points.filter((_, i) => i !== index), ...(pointIds && { pointIds }), grades, gradeOffsets, curves, ...allowances, notches, foldEdge };
}

export function addNotch(panel: PatternPanel, edge: number, t: number): PatternPanel {
  return { ...panel, notches: [...panel.notches, { edge, t: Math.round(t * 1000) / 1000 }] };
}

export function removeNotch(panel: PatternPanel, index: number): PatternPanel {
  return { ...panel, notches: panel.notches.filter((_, i) => i !== index) };
}

/** One constant amount on an edge (or on every edge); the finish stays as it was. */
export function setAllowance(panel: PatternPanel, amount: number, edge?: number): PatternPanel {
  const clean = Math.max(0, Math.round(amount * 10) / 10);
  const target = (i: number) => edge === undefined || i === edge;
  return {
    ...panel,
    allowances: panel.allowances.map((value, i) => (target(i) ? clean : value)),
    allowanceEnd: panel.allowanceEnd.map((value, i) => (target(i) ? null : value)),
  };
}

/**
 * Applies a point transform to points and curve controls, around the panel's own centre.
 * Grade steps are directions, so they get the same transform measured from the origin.
 */
function transformShape(panel: PatternPanel, transform: (p: Vec) => Vec): PatternPanel {
  const origin = transform({ x: 0, y: 0 });
  const turnGrade = (g: GradeStep | null): GradeStep | null => {
    if (!g) return null;
    const moved = sub(transform({ x: g.dx, y: g.dy }), origin);
    return { dx: Math.round(moved.x * 100) / 100, dy: Math.round(moved.y * 100) / 100 };
  };
  return {
    ...panel,
    points: panel.points.map((p) => roundVec(transform(p))),
    curves: panel.curves.map((c) => (c ? roundVec(transform(c)) : null)),
    grades: panel.grades.map(turnGrade),
    gradeOffsets: mapOffsets(panel.gradeOffsets, (step) => turnGrade(step) ?? step),
  };
}

export function rotatePanel(panel: PatternPanel, degrees: number): PatternPanel {
  const center = centroid(panel.points);
  const turned = transformShape(panel, (p) => rotateAround(p, center, degrees));
  return { ...turned, grainAngle: (((panel.grainAngle + degrees) % 360) + 360) % 360 };
}

/**
 * Mirrors the panel: "horizontal" swaps left and right (a mirror across a vertical axis, what the top bar
 * calls "Inverter na Vertical"), "vertical" swaps top and bottom. The grain arrow and the label follow.
 */
export function flipPanel(panel: PatternPanel, direction: 'horizontal' | 'vertical'): PatternPanel {
  const b = bounds(panel.points);
  const flip = (p: Vec): Vec =>
    direction === 'horizontal' ? { x: b.minX + b.maxX - p.x, y: p.y } : { x: p.x, y: b.minY + b.maxY - p.y };
  // Grain 0 points down and turns clockwise: a left-right mirror maps a to 360 - a, a top-bottom one to 180 - a.
  const grainAngle = direction === 'horizontal' ? (360 - panel.grainAngle) % 360 : (540 - panel.grainAngle) % 360;
  const labelFlip = direction === 'horizontal' ? { ...panel.labelFlip, x: !panel.labelFlip.x } : { ...panel.labelFlip, y: !panel.labelFlip.y };
  return { ...transformShape(panel, flip), grainAngle, labelFlip };
}

export function duplicatePanel(panel: PatternPanel): PatternPanel {
  const b = bounds(panel.points);
  return { ...panel, id: newId('panel'), name: `${panel.name} (cópia)`, position: roundVec(add(panel.position, { x: b.maxX - b.minX + 5, y: 0 })) };
}

/**
 * Pence: opens a V-shaped dart on an edge at `t`, `width` cm across at the edge and `depth` cm into
 * the panel. Pass the document's baseSize so the new points inherit the grading of the edge's ends.
 */
export function insertDart(panel: PatternPanel, edge: number, t: number, width: number, depth: number, baseSize?: number): PatternPanel {
  const { a, b, control } = edgeEnds(panel, edge);
  const edgeLengthApprox = Math.max(distance(a, b), 0.1);
  const halfT = Math.min(width / 2 / edgeLengthApprox, t * 0.9, (1 - t) * 0.9);
  const t1 = t - halfT;
  const t2 = t + halfT;
  const left = roundVec(pointOnEdge(panel, edge, t1));
  const right = roundVec(pointOnEdge(panel, edge, t2));
  const inward = outwardNormal(panel, edge, t);
  const middle = pointOnEdge(panel, edge, t);
  const apex = roundVec({ x: middle.x - inward.x * depth, y: middle.y - inward.y * depth });
  let firstCurve: Vec | null = null;
  let lastCurve: Vec | null = null;
  if (control) {
    firstCurve = roundVec(splitQuadratic(a, control, b, t1).first);
    const rest = splitQuadratic(a, control, b, t1);
    const tail = splitQuadratic(rest.middle, rest.second, b, (t2 - t1) / (1 - t1));
    lastCurve = roundVec(tail.second);
  }
  const shift = (e: number) => (e > edge ? e + 3 : e);
  return {
    ...panel,
    points: [...panel.points.slice(0, edge + 1), left, apex, right, ...panel.points.slice(edge + 1)],
    ...(panel.pointIds && { pointIds: [...panel.pointIds.slice(0, edge + 1), null, null, null, ...panel.pointIds.slice(edge + 1)] }),
    ...insertGradeEntries(panel, edge, gradeForDartPoints(panel, edge, { left: t1, centre: t, right: t2 }, baseSize)),
    curves: [...panel.curves.slice(0, edge), firstCurve, null, null, lastCurve, ...panel.curves.slice(edge + 1)],
    ...splitEdgeAllowances(panel, edge, [t1, t, t2]),
    notches: panel.notches.filter((n) => n.edge !== edge).map((n) => ({ ...n, edge: shift(n.edge) })),
    foldEdge: panel.foldEdge === null ? null : panel.foldEdge === edge ? null : shift(panel.foldEdge),
  };
}

/**
 * Desdobrar: mirrors the panel across a straight edge and joins both halves into one panel
 * (e.g. a centre-front cut on the fold becomes the whole front).
 */
export function unfoldPanel(panel: PatternPanel, edge: number): PatternPanel {
  const n = panel.points.length;
  if (panel.curves[edge]) return panel;
  const axisA = panel.points[edge];
  const axisB = panel.points[(edge + 1) % n];
  const mirror = (p: Vec) => roundVec(reflectAcross(p, axisA, axisB));
  // Walk the outline starting after the fold edge, so it ends on the fold edge's first point.
  const order = Array.from({ length: n }, (_, i) => (edge + 1 + i) % n);
  const half = order.map((i) => panel.points[i]);
  const halfCurves = order.slice(0, n - 1).map((i) => panel.curves[i]);
  const halfEdges = order.slice(0, n - 1);
  const mirroredPoints = half.slice(1, n - 1).reverse().map(mirror);
  const mirroredCurves = halfCurves.slice().reverse().map((c) => (c ? mirror(c) : null));
  // A mirrored edge is walked the other way round, so its start and end amounts swap.
  const unfoldedAllowances = allowanceArraysOf([
    ...halfEdges.map((i) => edgeAllowance(panel, i)),
    ...halfEdges.slice().reverse().map((i) => reversedEdgeAllowance(panel, i)),
  ]);
  const halfGrades = order.map((i) => panel.grades[i] ?? null);
  const mirrorGrade = (g: GradeStep | null): GradeStep | null => {
    if (!g) return null;
    const moved = sub(reflectAcross(add(axisA, { x: g.dx, y: g.dy }), axisA, axisB), axisA);
    return { dx: Math.round(moved.x * 100) / 100, dy: Math.round(moved.y * 100) / 100 };
  };
  const mirroredGrades = halfGrades.slice(1, n - 1).reverse().map(mirrorGrade);
  const halfOffsets = order.map((i) => panel.gradeOffsets[i] ?? []);
  const mirroredOffsets = mapOffsets(halfOffsets.slice(1, n - 1).reverse(), (step) => mirrorGrade(step) ?? step);
  const edgeInHalf = (original: number) => (original - (edge + 1) + n) % n;
  const notches = panel.notches
    .filter((notch) => notch.edge !== edge)
    .flatMap(({ id, ...notch }) => {
      const i = edgeInHalf(notch.edge);
      return [
        { ...notch, ...(id && { id }), edge: i },
        { ...notch, edge: 2 * n - 3 - i, t: Math.round((1 - notch.t) * 1000) / 1000 },
      ];
    });
  return {
    ...panel,
    points: [...half, ...mirroredPoints],
    ...(panel.pointIds && { pointIds: [...order.map((i) => panel.pointIds![i]), ...mirroredPoints.map(() => null)] }),
    grades: [...halfGrades, ...mirroredGrades],
    gradeOffsets: [...halfOffsets, ...mirroredOffsets],
    curves: [...halfCurves, ...mirroredCurves],
    ...unfoldedAllowances,
    notches,
    foldEdge: null,
  };
}

/** Dobrar: marks a straight edge as the fabric fold (or clears it when it already is). */
export function toggleFold(panel: PatternPanel, edge: number): PatternPanel {
  if (panel.curves[edge]) return panel;
  return { ...panel, foldEdge: panel.foldEdge === edge ? null : edge };
}

export function addText(doc: PatternDocument, position: Vec, text: string): PatternDocument {
  return { ...doc, texts: [...doc.texts, { id: newId('text'), position: roundVec(position), text, size: 2 }] };
}

/** Turns a closed list of table points into a panel placed where they were drawn. */
export function panelFromTablePoints(name: string, tablePoints: Vec[]): { origin: Vec; points: Vec[] } {
  const b = bounds(tablePoints);
  const origin = roundVec({ x: b.minX, y: b.minY });
  return { origin, points: tablePoints.map((p) => roundVec(sub(p, origin))) };
}

/** True when an outline crosses itself badly enough that the panel area is near zero. */
export function isDegenerate(panel: PatternPanel): boolean {
  const outline = sewingOutline(panel).points;
  const b = bounds(outline);
  return b.maxX - b.minX < 0.2 || b.maxY - b.minY < 0.2;
}
