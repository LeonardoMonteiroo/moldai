// Turns panels into SVG path data and marks for the canvas (and the print and file exports).
// Everything is in table centimetres; the canvas scales it to the screen.
import { type Bounds, type Vec, bounds, centroid, quadraticPoint } from './pattern-geometry';
import { grainVector } from './grain-direction';
import { type PanelLineStyles, panelLineStyles } from './cad-line-styles';
import {
  type PatternPanel,
  cutLabel,
  cuttingOutline,
  edgeSamples,
  hasAllowance,
  outwardNormal,
  pointOnEdge,
  sewingOutline,
  toTable,
} from './pattern-model';

const f = (n: number) => Math.round(n * 1000) / 1000;

export function polygonPath(points: readonly Vec[]): string {
  if (!points.length) return '';
  return `M${points.map((p) => `${f(p.x)} ${f(p.y)}`).join('L')}Z`;
}

/** The sewing line with real curves (Q commands), in table coordinates. */
export function sewingPath(panel: PatternPanel): string {
  const n = panel.points.length;
  const at = (p: Vec) => `${f(p.x + panel.position.x)} ${f(p.y + panel.position.y)}`;
  let d = `M${at(panel.points[0])}`;
  for (let edge = 0; edge < n; edge++) {
    const end = panel.points[(edge + 1) % n];
    const control = panel.curves[edge];
    d += control ? `Q${at(control)} ${at(end)}` : `L${at(end)}`;
  }
  return `${d}Z`;
}

export function edgePath(panel: PatternPanel, edge: number): string {
  const samples = toTable(panel, edgeSamples(panel, edge));
  return `M${samples.map((p) => `${f(p.x)} ${f(p.y)}`).join('L')}`;
}

export interface PanelMarks {
  id: string;
  name: string;
  /** The cutting line (outside the sewing line when the panel has a seam allowance). */
  cutPath: string;
  sewPath: string;
  /** The continuous base line: the sewing line when there is an allowance, otherwise the only outline. */
  basePath: string;
  /** True when the panel has a seam allowance: the dashed cutting line then surrounds the base line. */
  showSewLine: boolean;
  /** Stroke of each line (base continuous, allowance dashed or dotted); see cad-line-styles.ts. */
  lineStyles: PanelLineStyles;
  edgePaths: string[];
  fold: { path: string; label: Vec; angle: number } | null;
  notches: { x1: number; y1: number; x2: number; y2: number }[];
  /** Grain arrow through the centre; it points from (x1, y1) to (x2, y2). */
  grain: { x1: number; y1: number; x2: number; y2: number };
  label: Vec;
  /** "cortar 1x" / "cortar 1 par" (see cutLabel). */
  cutText: string;
  /** Box around the cutting line, in table coordinates (lock badge, guides, print grid). */
  cutBounds: Bounds;
}

const notchLengthCm = 0.6;

export function panelMarks(panel: PatternPanel): PanelMarks {
  const outline = sewingOutline(panel).points;
  const center = centroid(outline);
  const offset = panel.position;
  const shift = (p: Vec) => ({ x: p.x + offset.x, y: p.y + offset.y });
  const cutOutline = toTable(panel, cuttingOutline(panel));

  let fold: PanelMarks['fold'] = null;
  if (panel.foldEdge !== null && panel.foldEdge < panel.points.length) {
    const a = shift(panel.points[panel.foldEdge]);
    const b = shift(panel.points[(panel.foldEdge + 1) % panel.points.length]);
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    fold = { path: `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`, label: middle, angle: Math.abs(angle) > 90 ? angle - 180 : angle };
  }

  const notches = panel.notches
    .filter((notch) => notch.edge < panel.points.length)
    .map((notch) => {
      const p = shift(pointOnEdge(panel, notch.edge, notch.t));
      const n = outwardNormal(panel, notch.edge, notch.t);
      return { x1: f(p.x), y1: f(p.y), x2: f(p.x + n.x * notchLengthCm), y2: f(p.y + n.y * notchLengthCm) };
    });

  const grain = grainLine(outline, center, panel.grainAngle);
  return {
    id: panel.id,
    name: panel.name,
    cutPath: polygonPath(cutOutline),
    sewPath: sewingPath(panel),
    basePath: hasAllowance(panel) ? sewingPath(panel) : polygonPath(cutOutline),
    showSewLine: hasAllowance(panel),
    lineStyles: panelLineStyles(panel),
    edgePaths: panel.points.map((_, edge) => edgePath(panel, edge)),
    fold,
    notches,
    grain: { x1: f(grain.from.x + offset.x), y1: f(grain.from.y + offset.y), x2: f(grain.to.x + offset.x), y2: f(grain.to.y + offset.y) },
    label: shift(center),
    cutText: cutLabel(panel),
    cutBounds: bounds(cutOutline),
  };
}

/** Share of the panel's length (along the grain) the arrow spans, as in the original's drawings. */
const grainShare = 0.5;

/** The grain arrow, centred on the panel and as long as half the panel measured along the arrow. */
export function grainLine(outline: readonly Vec[], center: Vec, grainAngle: number): { from: Vec; to: Vec } {
  const v = grainVector(grainAngle);
  const along = outline.map((p) => (p.x - center.x) * v.x + (p.y - center.y) * v.y);
  const extent = along.length ? Math.max(...along) - Math.min(...along) : 0;
  const half = Math.max((extent * grainShare) / 2, 1);
  return {
    from: { x: center.x - v.x * half, y: center.y - v.y * half },
    to: { x: center.x + v.x * half, y: center.y + v.y * half },
  };
}

/** Handles of a selected panel: its corners, and for curves the middle of each edge and the control points. */
export function panelHandles(panel: PatternPanel) {
  const shift = (p: Vec) => ({ x: p.x + panel.position.x, y: p.y + panel.position.y });
  const n = panel.points.length;
  return {
    points: panel.points.map(shift),
    midpoints: panel.points.map((_, edge) => shift(pointOnEdge(panel, edge, 0.5))),
    controls: panel.curves.map((control, edge) => {
      if (!control) return null;
      const a = shift(panel.points[edge]);
      const b = shift(panel.points[(edge + 1) % n]);
      return { a, b, control: shift(control), middle: shift(quadraticPoint(panel.points[edge], control, panel.points[(edge + 1) % n], 0.5)) };
    }),
  };
}
