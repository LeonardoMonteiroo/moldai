// Loose construction lines (Retângulo, Elipse, Linha, Curva, Mão Livre, Marcar Pontos): how they are
// created, measured (L, A, C) and edited. Plain functions with no Angular. Lengths in centimetres,
// points in table coordinates.
import { type Bounds, type Vec, bounds, mergeBounds, polylineLength, roundVec, simplifyPolyline } from './pattern-geometry';
import { type ConstructionLine, type PatternDocument, newId } from './pattern-model';

/** Straight pieces an ellipse is drawn with. */
const ellipseSegments = 32;
/** Freehand drawings keep a point only where the direction changes by more than this many cm. */
const freehandToleranceCm = 0.3;

function makeLine(kind: ConstructionLine['kind'], points: Vec[], closed: boolean, smooth = false): ConstructionLine {
  return { id: newId('line'), kind, points: points.map(roundVec), closed, smooth };
}

/** A closed four-point line, clockwise from the top-left corner of the dragged box. */
export function createRectangleLine(from: Vec, to: Vec): ConstructionLine {
  const left = Math.min(from.x, to.x);
  const right = Math.max(from.x, to.x);
  const top = Math.min(from.y, to.y);
  const bottom = Math.max(from.y, to.y);
  return makeLine('rectangle', [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }], true);
}

/** The corner a circle is dragged to: both sides take the larger drag extent (Shift). */
export function circleCorner(from: Vec, to: Vec): Vec {
  const size = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  return { x: from.x + (to.x < from.x ? -size : size), y: from.y + (to.y < from.y ? -size : size) };
}

/** A closed polygon of 32 points inside the dragged box; `circle` makes the box square first. */
export function createEllipseLine(from: Vec, to: Vec, options: { circle: boolean }): ConstructionLine {
  const corner = options.circle ? circleCorner(from, to) : to;
  const centerX = (from.x + corner.x) / 2;
  const centerY = (from.y + corner.y) / 2;
  const radiusX = Math.abs(corner.x - from.x) / 2;
  const radiusY = Math.abs(corner.y - from.y) / 2;
  const points: Vec[] = [];
  for (let i = 0; i < ellipseSegments; i++) {
    const angle = (i * 2 * Math.PI) / ellipseSegments;
    points.push({ x: centerX + radiusX * Math.cos(angle), y: centerY + radiusY * Math.sin(angle) });
  }
  return makeLine('ellipse', points, true);
}

export function createLine(points: Vec[], closed = false): ConstructionLine {
  return makeLine('line', points, closed);
}

/** Curva: a smooth curve through the clicked points. */
export function createCurveLine(points: Vec[]): ConstructionLine {
  return makeLine('curve', points, false, true);
}

/** Mão Livre: the raw pointer trail becomes a polyline with a point where the direction changes. */
export function createFreehandLine(rawPoints: Vec[]): ConstructionLine {
  return makeLine('freehand', simplifyPolyline(rawPoints, freehandToleranceCm), false);
}

// ---- Measures: L (largura), A (altura) and C (comprimento) ----

export function lineBounds(line: ConstructionLine): Bounds {
  return bounds(line.points);
}

export const lineWidth = (line: ConstructionLine): number => {
  const box = lineBounds(line);
  return box.maxX - box.minX;
};

export const lineHeight = (line: ConstructionLine): number => {
  const box = lineBounds(line);
  return box.maxY - box.minY;
};

/** C: the length along the line (a closed line includes the segment back to its first point). */
export function lineLength(line: ConstructionLine): number {
  const path = line.closed ? [...line.points, line.points[0]] : line.points;
  return polylineLength(path);
}

/** The box of every loose line, or null when there are none (for fitting the view and exporting). */
/** The bounds of all loose lines as a list of zero or one item, ready to spread into mergeBounds. */
export function lineBoundsList(doc: PatternDocument): Bounds[] {
  const all = documentLineBounds(doc);
  return all ? [all] : [];
}

export function documentLineBounds(doc: PatternDocument): Bounds | null {
  return mergeBounds(doc.lines.map(lineBounds));
}

// ---- Editing ----

function mapPoints(line: ConstructionLine, change: (p: Vec) => Vec): ConstructionLine {
  return { ...line, points: line.points.map((p) => roundVec(change(p))) };
}

function scaleAbout(line: ConstructionLine, anchor: Vec, kx: number, ky: number): ConstructionLine {
  return mapPoints(line, (p) => ({ x: anchor.x + (p.x - anchor.x) * kx, y: anchor.y + (p.y - anchor.y) * ky }));
}

/** Sets L, keeping the top-left corner in place; with `keepProportion` A follows. */
export function setLineWidth(line: ConstructionLine, width: number, keepProportion: boolean): ConstructionLine {
  const current = lineWidth(line);
  if (width <= 0 || current <= 0) return line;
  const box = lineBounds(line);
  const k = width / current;
  return scaleAbout(line, { x: box.minX, y: box.minY }, k, keepProportion ? k : 1);
}

/** Sets A, keeping the top-left corner in place; with `keepProportion` L follows. */
export function setLineHeight(line: ConstructionLine, height: number, keepProportion: boolean): ConstructionLine {
  const current = lineHeight(line);
  if (height <= 0 || current <= 0) return line;
  const box = lineBounds(line);
  const k = height / current;
  return scaleAbout(line, { x: box.minX, y: box.minY }, keepProportion ? k : 1, k);
}

/**
 * Sets C. The shape grows from its first point on both axes, or on one axis only when the other
 * measure is locked (a locked L keeps the width, so only the height moves).
 */
export function setLineLength(line: ConstructionLine, length: number, locked: { width: boolean; height: boolean } = { width: false, height: false }): ConstructionLine {
  const current = lineLength(line);
  if (length <= 0 || current <= 0 || (locked.width && locked.height)) return line;
  const anchor = line.points[0];
  const at = (k: number) => lineLength(scaleAbout(line, anchor, locked.width ? 1 : k, locked.height ? 1 : k));
  if (!locked.width && !locked.height) return scaleAbout(line, anchor, length / current, length / current);
  // One axis is fixed, so the length is not proportional to the scale: search it.
  let low = 0;
  let high = 1;
  for (let i = 0; i < 40 && at(high) < length; i++) high *= 2;
  if (at(high) < length || at(low) > length) return line;
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2;
    if (at(middle) < length) low = middle;
    else high = middle;
  }
  const k = (low + high) / 2;
  return scaleAbout(line, anchor, locked.width ? 1 : k, locked.height ? 1 : k);
}

export function moveLinePoint(line: ConstructionLine, index: number, to: Vec): ConstructionLine {
  if (index < 0 || index >= line.points.length) return line;
  return { ...line, points: line.points.map((p, i) => (i === index ? roundVec(to) : p)) };
}

export function moveLine(line: ConstructionLine, delta: Vec): ConstructionLine {
  return mapPoints(line, (p) => ({ x: p.x + delta.x, y: p.y + delta.y }));
}

/** Mirrors the line across the vertical (`horizontal` flip) or horizontal axis through its centre. */
export function flipLine(line: ConstructionLine, direction: 'horizontal' | 'vertical'): ConstructionLine {
  const box = lineBounds(line);
  return mapPoints(line, (p) => (direction === 'horizontal' ? { x: box.minX + box.maxX - p.x, y: p.y } : { x: p.x, y: box.minY + box.maxY - p.y }));
}

/** Turns the line clockwise (on screen) around the centre of its box. */
export function rotateLine(line: ConstructionLine, degrees: number): ConstructionLine {
  const box = lineBounds(line);
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return mapPoints(line, (p) => ({ x: cx + (p.x - cx) * cos - (p.y - cy) * sin, y: cy + (p.x - cx) * sin + (p.y - cy) * cos }));
}

export function duplicateLine(line: ConstructionLine, offset: Vec = { x: 2, y: 2 }): ConstructionLine {
  return { ...moveLine(line, offset), id: newId('line') };
}

// ---- The document ----

export function addLine(doc: PatternDocument, line: ConstructionLine): PatternDocument {
  return { ...doc, lines: [...doc.lines, line] };
}

export function updateLine(doc: PatternDocument, id: string, change: (line: ConstructionLine) => ConstructionLine): PatternDocument {
  return { ...doc, lines: doc.lines.map((line) => (line.id === id ? change(line) : line)) };
}

export function removeLine(doc: PatternDocument, id: string): PatternDocument {
  return { ...doc, lines: doc.lines.filter((line) => line.id !== id) };
}
