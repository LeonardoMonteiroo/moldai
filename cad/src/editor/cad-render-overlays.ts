// Extra layers the display options switch on: print sheets, edge lengths and fabric colours.
import type { Bounds, Vec } from './pattern-geometry';
import { type PatternPanel, edgeLength, outwardNormal, pointOnEdge } from './pattern-model';
import { cutEdgeMeasures } from './cad-render-cut-measures';
import { formatMeasure } from '../format-measure';

export interface SheetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Above this many sheets the grid is not drawn (a stray panel far away would otherwise flood the table). */
const maxSheets = 400;

/**
 * "Grade de impressão": the sheets the molde is printed on, `width` × `height` cm each, laid from the
 * table origin (0, 0) and covering every panel.
 */
export function printGridRects(content: Bounds | null, width: number, height: number): SheetRect[] {
  if (!content || !(width > 0) || !(height > 0)) return [];
  const firstColumn = Math.floor(Math.min(content.minX, 0) / width);
  const lastColumn = Math.max(Math.ceil(content.maxX / width), firstColumn + 1);
  const firstRow = Math.floor(Math.min(content.minY, 0) / height);
  const lastRow = Math.max(Math.ceil(content.maxY / height), firstRow + 1);
  if ((lastColumn - firstColumn) * (lastRow - firstRow) > maxSheets) return [];
  const rects: SheetRect[] = [];
  for (let row = firstRow; row < lastRow; row++) {
    for (let column = firstColumn; column < lastColumn; column++) {
      rects.push({ x: column * width, y: row * height, width, height });
    }
  }
  return rects;
}

export interface EdgeMeasureMark {
  /** Middle of the edge on the sewing line, table coordinates. */
  at: Vec;
  /** Outward normal there; the canvas pushes the text out by a few screen pixels along it. */
  normal: Vec;
  /** Extra distance out along the normal, in cm: the seam allowance, for a cutting-line length. */
  outsetCm: number;
  /** Screen pixels to push the text along the normal: out (+) or in (-), so base and cut labels do not overlap. */
  pushPx: number;
  /** Length in cm with two decimals and a comma, e.g. "5,00 cm". */
  text: string;
}

/** "5,00 cm": two decimals, Brazilian notation (the original shows 5,00 × 45,50 for a gola). */
export function formatMeasureCm(value: number): string {
  return `${formatMeasure(value)} cm`;
}

const measurePushPx = 12;
/** Font size of the measure labels on screen, in px (the canvas overlay uses it too). */
export const measureFontPx = 11;
const monospaceAdvance = 0.6;

/** Push in px along the normal: a fixed gap plus half the text width, so a label beside a vertical edge clears the line. */
function measurePush(text: string, normal: Vec, direction: 1 | -1): number {
  const halfWidth = (text.length * monospaceAdvance * measureFontPx) / 2;
  return direction * (measurePushPx + halfWidth * Math.abs(normal.x));
}

/**
 * "Mostrar Medidas": the length of every edge of a panel on its sewing line (the base size), and, for
 * edges with seam allowance, the length of the cutting line next to it (9 × 49,5 for a 5 × 45,5 gola
 * with 2 cm). With allowance the base labels sit just inside the sewing line, the cutting ones outside.
 */
export function edgeMeasureMarks(panel: PatternPanel): EdgeMeasureMark[] {
  const cuts = new Map(cutEdgeMeasures(panel).map((cut) => [cut.edge, cut]));
  const marks: EdgeMeasureMark[] = [];
  panel.points.forEach((_, edge) => {
    const middle = pointOnEdge(panel, edge, 0.5);
    const at = { x: middle.x + panel.position.x, y: middle.y + panel.position.y };
    const normal = outwardNormal(panel, edge, 0.5);
    const cut = cuts.get(edge);
    const baseText = formatMeasureCm(edgeLength(panel, edge));
    marks.push({ at, normal, outsetCm: 0, pushPx: measurePush(baseText, normal, cut ? -1 : 1), text: baseText });
    if (cut) {
      const cutText = formatMeasureCm(cut.length);
      marks.push({ at, normal, outsetCm: cut.outsetCm, pushPx: measurePush(cutText, normal, 1), text: cutText });
    }
  });
  return marks;
}

/** Soft fabric colours for "Mostrar cor do tecido", picked by the panel's place in the list. */
export const fabricColors = ['#FBE0E3', '#DDEFD3', '#DCE8FA', '#FFF0C7', '#E9DFF7', '#D5F0EC', '#FBE3D2'];

export function fabricColor(panelIndex: number): string {
  return fabricColors[((panelIndex % fabricColors.length) + fabricColors.length) % fabricColors.length];
}
