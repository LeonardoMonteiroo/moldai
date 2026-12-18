// The L / A / X / Y fields of the right sidebar: a panel's size and place on the table, and how to
// change them. L and A measure the cutting line (what the person sees and cuts); X and Y are its
// top-left corner on the table. Plain functions, so they can be tested without Angular.
import { type Bounds, type Vec, bounds, roundVec } from './pattern-geometry';
import { type GradeStep, type PatternPanel, panelTableBounds, sewingOutline } from './pattern-model';
import { mapOffsets } from './pattern-grade-offsets';
import { rotatePanel } from './pattern-operations';
import type { CadView } from './editor-state.service';

export interface PanelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function panelBox(panel: PatternPanel): PanelBox {
  const b = panelTableBounds(panel);
  return { x: b.minX, y: b.minY, width: b.maxX - b.minX, height: b.maxY - b.minY };
}

/** Moves the panel so the top-left corner of its cutting line lands on (x, y). */
export function placePanelAt(panel: PatternPanel, x: number, y: number): PatternPanel {
  const b = panelTableBounds(panel);
  return { ...panel, position: roundVec({ x: panel.position.x + x - b.minX, y: panel.position.y + y - b.minY }) };
}

const roundStep = (value: number) => Math.round(value * 100) / 100;

/**
 * Stretches the outline by kx across and ky down: points, curve controls and grade steps (a point
 * that grew 1 cm per size in a panel twice as wide now grows 2 cm). The top-left corner stays put.
 */
export function scalePanel(panel: PatternPanel, kx: number, ky: number): PatternPanel {
  if (!(kx > 0) || !(ky > 0) || (kx === 1 && ky === 1)) return panel;
  const corner = panelTableBounds(panel);
  const origin = bounds(panel.points);
  const stretch = (p: Vec): Vec => roundVec({ x: origin.minX + (p.x - origin.minX) * kx, y: origin.minY + (p.y - origin.minY) * ky });
  const stretchGrade = (g: GradeStep | null): GradeStep | null => (g ? { dx: roundStep(g.dx * kx), dy: roundStep(g.dy * ky) } : null);
  const scaled: PatternPanel = {
    ...panel,
    points: panel.points.map(stretch),
    curves: panel.curves.map((c) => (c ? stretch(c) : null)),
    grades: panel.grades.map(stretchGrade),
    gradeOffsets: mapOffsets(panel.gradeOffsets, (step) => stretchGrade(step) ?? step),
  };
  return placePanelAt(scaled, corner.minX, corner.minY);
}

/**
 * The factor that makes one side of the box `target` cm. The seam allowance keeps its width when the
 * panel grows, so only the sewing line is stretched. Null when the target is too small to reach.
 */
function sideFactor(target: number, cutSpan: number, sewSpan: number): number | null {
  const allowance = cutSpan - sewSpan;
  if (sewSpan < 1e-6 || target - allowance <= 0) return null;
  return (target - allowance) / sewSpan;
}

/** Resizes the panel to `width` and/or `height` cm (cutting line). With keepProportion the other side follows. */
export function resizePanel(panel: PatternPanel, size: { width?: number; height?: number }, keepProportion: boolean): PatternPanel {
  const cut = panelTableBounds(panel);
  const sew = bounds(sewingOutline(panel).points);
  const kx = size.width === undefined ? null : sideFactor(size.width, cut.maxX - cut.minX, sew.maxX - sew.minX);
  const ky = size.height === undefined ? null : sideFactor(size.height, cut.maxY - cut.minY, sew.maxY - sew.minY);
  if (kx === null && ky === null) return panel;
  if (keepProportion) {
    const k = (kx ?? ky)!;
    return scalePanel(panel, k, k);
  }
  return scalePanel(panel, kx ?? 1, ky ?? 1);
}

export type TransformField = 'width' | 'height' | 'x' | 'y';

export interface TransformMode {
  /** "%" instead of "cm": L and A read 100 and the typed value is a percentage of the size right now. */
  percent: boolean;
  keepProportion: boolean;
}

/** Compared at the shown precision (two decimals), so leaving a field untouched adds no undo step. */
const sameShown = (a: number, b: number) => Math.abs(a - b) < 0.005;

/**
 * What typing `value` in one of the L / A / X / Y fields does to the panel. In cm, L and A set the cutting
 * line's size and X / Y its top-left corner. In %, 100 is the size the panel has right now: 110 makes it
 * 110% of that, and the field reads 100 again afterwards. Returns the same panel when nothing changes.
 */
export function applyTransformField(panel: PatternPanel, field: TransformField, value: number, mode: TransformMode): PatternPanel {
  const box = panelBox(panel);
  if (field === 'x') return sameShown(value, box.x) ? panel : placePanelAt(panel, value, box.y);
  if (field === 'y') return sameShown(value, box.y) ? panel : placePanelAt(panel, box.x, value);
  if (!(value > 0)) return panel;
  const current = box[field];
  if (mode.percent ? sameShown(value, 100) : sameShown(value, current)) return panel;
  const target = mode.percent ? (current * value) / 100 : value;
  return resizePanel(panel, field === 'width' ? { width: target } : { height: target }, mode.keepProportion);
}

/**
 * Turns the panel by `degrees` (positive is clockwise on screen) keeping the centre of its cutting line
 * where it was, so a 9 × 26,75 panel turned by 90 becomes 26,75 × 9 on the same spot. The grain follows.
 */
export function rotateAroundCentre(panel: PatternPanel, degrees: number): PatternPanel {
  if (!Number.isFinite(degrees) || degrees % 360 === 0) return panel;
  const before = panelTableBounds(panel);
  const turned = rotatePanel(panel, degrees);
  const after = panelTableBounds(turned);
  const shift = {
    x: (before.minX + before.maxX) / 2 - (after.minX + after.maxX) / 2,
    y: (before.minY + before.maxY) / 2 - (after.minY + after.maxY) / 2,
  };
  return { ...turned, position: roundVec({ x: turned.position.x + shift.x, y: turned.position.y + shift.y }) };
}

/**
 * The view that puts `box` in the middle of the visible table. Keeps the zoom, unless the box does not
 * fit; then it zooms out so it fills 80% of the view. Null while the table size is unknown.
 */
export function viewCenteredOn(box: Bounds, view: CadView, viewport: { width: number; height: number }): CadView | null {
  if (viewport.width <= 0 || viewport.height <= 0) return null;
  const width = Math.max(box.maxX - box.minX, 0.1);
  const height = Math.max(box.maxY - box.minY, 0.1);
  const fitting = Math.min((viewport.width * 0.8) / width, (viewport.height * 0.8) / height);
  const scale = Math.min(view.scale, fitting);
  const center = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  return { scale, x: viewport.width / 2 - center.x * scale, y: viewport.height / 2 - center.y * scale };
}
