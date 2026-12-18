// What a molde is made of, and how its outlines are computed. Lengths in centimetres.
import {
  type Vec,
  bounds,
  centroid,
  polylineLength,
  quadraticPoint,
  sampleEdge,
  signedArea,
} from './pattern-geometry';
import { type AllowanceFinish, type EdgeAllowance, offsetOutlineWithFinish } from './pattern-allowance-outline';

/** A pique: a small cut on an edge, at `t` (0..1) of the way along it. */
export interface PatternNotch {
  id?: string;
  edge: number;
  t: number;
  /** "Ícone Contorno": the mark on the outline (default 'dash'). */
  icon?: NotchOutlineIcon;
  /** Height of the outline icon, in mm. */
  heightMm?: number;
  /** "Ícone Interno": the mark drawn inside the panel at the notch (default none). */
  innerIcon?: NotchInnerIcon;
  /** Size of the inner icon, in mm. */
  innerSizeMm?: number;
}

export type NotchOutlineIcon = 'dash' | 't' | 'continuous' | 'fused' | 'triple' | 'arrow' | 'text' | 'size' | 'u';
export type NotchInnerIcon = 'cross' | 'dot' | 'text';

/**
 * One row of "Conferência de Medidas" (Fita Métrica) or of the Tabela de Medidas: a name and the panel
 * segments it adds up, or typed values per size when it has no segments.
 */
export interface MeasureRow {
  id: string;
  name: string;
  /** Segments of panels (edge index), whose lengths in each size are added. */
  refs: { panelId: string; edge: number }[];
  /** Typed value per size index (null = none); used when there are no refs, or added to them. */
  manualValues: (number | null)[];
}

/**
 * One panel (painel) of the molde: a closed outline. Edge i runs from point i to point i + 1
 * (the last edge closes back to point 0) and is curved when curves[i] holds a control point.
 * Points are relative to `position`, the panel's place on the table.
 */
export interface PatternPanel {
  id: string;
  name: string;
  position: Vec;
  points: Vec[];
  /** Stable identities for points referenced by a saved seam. */
  pointIds?: (string | null)[];
  curves: (Vec | null)[];
  notches: PatternNotch[];
  /**
   * Seam allowance per edge, in cm (0 = none): the amount at the edge's first point.
   * Edge i has three aligned values: `allowances[i]`, `allowanceEnd[i]` and `allowanceFinish[i]`.
   */
  allowances: number[];
  /** Amount at the edge's last point, in cm (the margin tapers along the edge); null = same as the start. */
  allowanceEnd: (number | null)[];
  /** "Acabamento" of the edge's corners (see pattern-allowance-outline.ts). */
  allowanceFinish: AllowanceFinish[];
  /** "Aplicar pontilhado ao painel": the sewing line is drawn dashed. */
  sewingDotted: boolean;
  /** Edge cut on the fabric fold, or null. It never gets seam allowance. */
  foldEdge: number | null;
  /** How many times to cut it. */
  cutQuantity: number;
  /**
   * Grain line direction in degrees: 0 points down (↓) and the angle turns clockwise on screen.
   * The 8 arrows of the "Sentido do fio" select are in grain-direction.ts.
   */
  grainAngle: number;
  /** Letter height of the panel's name and "cortar" line, in cm ("Tam. do texto"). */
  textSize: number;
  /** How the panel may turn on the cutting table ("Rotação Permitida"). */
  rotationAllowed: PanelRotation;
  /** Cut as a mirrored pair ("Permitir Espelhar"): the label reads "cortar N par". */
  allowMirror: boolean;
  /** "Dobra no Tecido Tubular". */
  tubularFold: boolean;
  /** Show the molde's name on the panel ("Exibir Referência"). */
  showReference: boolean;
  /** Show the quantity on the panel ("Exibir Quantidade"). */
  showQuantity: boolean;
  /** Eye icon in the Painéis list. Hidden panels are not drawn or printed. */
  hidden: boolean;
  /** Lock icon ("Travar"): a locked panel can be selected but not moved or edited. */
  locked: boolean;
  /** Grade icon in the Painéis list: hides this panel's other sizes. */
  gradingHidden: boolean;
  /**
   * Inverter na Vertical / Horizontal also mirror the panel's name and "cortar" text: x = mirrored
   * left-right, y = turned upside down. Each flip toggles its flag, so flipping twice restores it.
   */
  labelFlip: LabelFlip;
  /**
   * Grading: for each point, how far it moves per size step away from the base size
   * (dx: "Diferença no eixo x (horizontal)", dy: "... eixo y (vertical)"). null = it does not move.
   */
  grades: (GradeStep | null)[];
  /**
   * Grading per size (table "Tamanho | X | Y" of the Gradação tool): gradeOffsets[point][sizeIndex] is how far
   * that point is in THAT size, in cm from where it is in the base size. An entry that is null or missing
   * falls back to `grades` (the linear step); one that is set wins. Aligned with `points`.
   */
  gradeOffsets: (GradeStep | null)[][];
}

export type PanelRotation = 'free' | '90' | '180' | 'none';

export interface LabelFlip {
  x: boolean;
  y: boolean;
}

export interface GradeStep {
  dx: number;
  dy: number;
}

export interface PatternText {
  id: string;
  position: Vec;
  text: string;
  /** Letter height in cm. */
  size: number;
}

/**
 * A loose drawing made with the Construção tools (Retângulo, Elipse, Linha, Curva, Mão Livre,
 * Marcar Pontos). It is not a panel: it has no seam allowance, grain or cut quantity until
 * "Gerar Painel" turns closed lines into one.
 */
export interface ConstructionLine {
  id: string;
  kind: 'rectangle' | 'ellipse' | 'line' | 'curve' | 'freehand';
  /** Table coordinates, in cm (lines have no panel position). */
  points: Vec[];
  /** The last point joins the first (rectangle, ellipse, or a Linha closed on its first point). */
  closed: boolean;
  /** Drawn as a smooth curve through the points (Curva) instead of straight segments. */
  smooth: boolean;
}

export interface PatternDocument {
  version: 2;
  panels: PatternPanel[];
  texts: PatternText[];
  /** Loose construction lines, drawn under the panels. */
  lines: ConstructionLine[];
  /** Size names, smallest first ("P", "M", "G", "GG"). */
  sizes: string[];
  /** Index in `sizes` of the size the panels are drawn in. */
  baseSize: number;
  /** One colour (hex) per size, chosen in "Adicionar Grade"; missing = the default palette colour. */
  sizeColors: string[];
  /** Rows of the measure tables (Conferência de Medidas, Tabela de Medidas). */
  measures: MeasureRow[];
  seamLinks?: SeamLink[];
}

export interface LinkedSeam {
  panelId: string;
  startId: string;
  endId: string;
  direction: 1 | -1;
  notchIds: string[];
}

export interface SeamLink {
  id: string;
  armhole: LinkedSeam;
  sleeve: LinkedSeam;
  /** Planned sleeve excess in mm for each interval delimited by the ends and paired notches. */
  easeMm: number[];
}

export const defaultSizes = ['PP', 'P', 'M', 'G', 'GG'];
export const defaultBaseSize = 2;

export const emptyPatternDocument = (): PatternDocument => ({
  version: 2,
  panels: [],
  texts: [],
  lines: [],
  sizes: [...defaultSizes],
  baseSize: defaultBaseSize,
  sizeColors: [],
  measures: [],
});

/** The properties a new panel starts with, as in the original editor. */
export const defaultPanelProperties = {
  grainAngle: 0,
  textSize: 1.4,
  rotationAllowed: '180' as PanelRotation,
  allowMirror: false,
  tubularFold: false,
  showReference: false,
  showQuantity: false,
  hidden: false,
  locked: false,
  gradingHidden: false,
  labelFlip: { x: false, y: false },
};

/** Unique enough for one person's browser. */
export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Builds a panel from points; curves, allowances and notches start empty. */
export function createPanel(name: string, points: Vec[], position: Vec, curves?: (Vec | null)[]): PatternPanel {
  return {
    id: newId('panel'),
    name,
    position,
    points,
    curves: curves ?? points.map(() => null),
    notches: [],
    allowances: points.map(() => 0),
    allowanceEnd: points.map(() => null),
    allowanceFinish: points.map(() => 'straight'),
    sewingDotted: false,
    foldEdge: null,
    cutQuantity: 1,
    ...defaultPanelProperties,
    grades: points.map(() => null),
    gradeOffsets: points.map(() => []),
  };
}

/** Fills in what older saved panels lack (they were saved before sizes and panel properties). */
export function normalizePanel(saved: Partial<PatternPanel> & Pick<PatternPanel, 'points'>): PatternPanel {
  const points = saved.points;
  const fit = <T>(list: T[] | undefined, fill: T): T[] => points.map((_, i) => list?.[i] ?? fill);
  return {
    id: saved.id ?? newId('panel'),
    name: saved.name ?? 'Painel',
    position: saved.position ?? { x: 0, y: 0 },
    points,
    curves: fit<Vec | null>(saved.curves, null),
    ...(saved.pointIds?.length === points.length ? { pointIds: saved.pointIds } : {}),
    notches: (saved.notches ?? []).filter((notch) => notch.edge < points.length),
    allowances: fit(saved.allowances, 0),
    allowanceEnd: fit<number | null>(saved.allowanceEnd, null),
    allowanceFinish: fit<AllowanceFinish>(saved.allowanceFinish, 'straight'),
    sewingDotted: saved.sewingDotted ?? false,
    foldEdge: saved.foldEdge ?? null,
    cutQuantity: saved.cutQuantity ?? 1,
    grainAngle: saved.grainAngle ?? defaultPanelProperties.grainAngle,
    textSize: saved.textSize ?? defaultPanelProperties.textSize,
    rotationAllowed: saved.rotationAllowed ?? defaultPanelProperties.rotationAllowed,
    allowMirror: saved.allowMirror ?? false,
    tubularFold: saved.tubularFold ?? false,
    showReference: saved.showReference ?? false,
    showQuantity: saved.showQuantity ?? false,
    hidden: saved.hidden ?? false,
    locked: saved.locked ?? false,
    gradingHidden: saved.gradingHidden ?? false,
    labelFlip: { x: saved.labelFlip?.x ?? false, y: saved.labelFlip?.y ?? false },
    grades: fit<GradeStep | null>(saved.grades, null),
    gradeOffsets: points.map((_, i) => saved.gradeOffsets?.[i] ?? []),
  };
}

/** Reads a saved document of any version. */
export function normalizeDocument(saved: Partial<Omit<PatternDocument, 'version'>> | null | undefined): PatternDocument {
  // A missing size list (older saves) gets the default grid; a saved empty list means "Sem grade" and stays empty.
  const sizes = Array.isArray(saved?.sizes) ? saved.sizes : [...defaultSizes];
  const baseSize = sizes.length === 0 ? 0 : Math.min(Math.max(saved?.baseSize ?? defaultBaseSize, 0), sizes.length - 1);
  return {
    version: 2,
    panels: (saved?.panels ?? []).filter((panel) => Array.isArray(panel?.points)).map(normalizePanel),
    texts: saved?.texts ?? [],
    lines: (saved?.lines ?? []).filter((line) => Array.isArray(line?.points) && line.points.length >= 2),
    sizes,
    baseSize,
    sizeColors: Array.isArray(saved?.sizeColors) ? saved.sizeColors : [],
    measures: Array.isArray(saved?.measures) ? saved.measures : [],
    ...(Array.isArray(saved?.seamLinks) ? { seamLinks: saved.seamLinks } : {}),
  };
}

/** "cortar 1x", or "cortar 1 par" when the panel is cut as a mirrored pair. */
export function cutLabel(panel: PatternPanel): string {
  const fold = panel.foldEdge !== null ? ' na dobra' : '';
  return panel.allowMirror ? `cortar ${panel.cutQuantity} par${fold}` : `cortar ${panel.cutQuantity}x${fold}`;
}

export function rectanglePanel(name: string, width: number, height: number, position: Vec): PatternPanel {
  return createPanel(name, [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }], position);
}

/** An ellipse from 8 quadratic arcs (within about 0.1% of a true ellipse). */
export function ellipsePanel(name: string, width: number, height: number, position: Vec): PatternPanel {
  const rx = width / 2;
  const ry = height / 2;
  const points: Vec[] = [];
  const curves: Vec[] = [];
  const controlScale = 1 / Math.cos(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const mid = a + Math.PI / 8;
    points.push({ x: rx + rx * Math.cos(a), y: ry + ry * Math.sin(a) });
    curves.push({ x: rx + rx * controlScale * Math.cos(mid), y: ry + ry * controlScale * Math.sin(mid) });
  }
  return createPanel(name, points, position, curves);
}

export function edgeCount(panel: PatternPanel): number {
  return panel.points.length;
}

export function edgeEnds(panel: PatternPanel, edge: number): { a: Vec; b: Vec; control: Vec | null } {
  const n = panel.points.length;
  return { a: panel.points[edge % n], b: panel.points[(edge + 1) % n], control: panel.curves[edge % n] ?? null };
}

/** Point on an edge, relative to the panel. */
export function pointOnEdge(panel: PatternPanel, edge: number, t: number): Vec {
  const { a, b, control } = edgeEnds(panel, edge);
  return control ? quadraticPoint(a, control, b, t) : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const curveSteps = 24;

export function edgeSamples(panel: PatternPanel, edge: number): Vec[] {
  const { a, b, control } = edgeEnds(panel, edge);
  return sampleEdge(a, b, control, curveSteps);
}

export function edgeLength(panel: PatternPanel, edge: number): number {
  return polylineLength(edgeSamples(panel, edge));
}

/** The sewing line as a flat polygon, relative to the panel, plus which edge each segment belongs to. */
export function sewingOutline(panel: PatternPanel): { points: Vec[]; segmentEdges: number[] } {
  const points: Vec[] = [];
  const segmentEdges: number[] = [];
  for (let edge = 0; edge < panel.points.length; edge++) {
    const samples = edgeSamples(panel, edge);
    for (let i = 0; i < samples.length - 1; i++) {
      points.push(samples[i]);
      segmentEdges.push(edge);
    }
  }
  return { points, segmentEdges };
}

/** The allowance stored for an edge, as it is (the fold edge is not zeroed here). */
export function edgeAllowance(panel: PatternPanel, edge: number): EdgeAllowance {
  const start = panel.allowances[edge] ?? 0;
  return { start, end: panel.allowanceEnd[edge] ?? start, finish: panel.allowanceFinish[edge] ?? 'straight' };
}

/** The cutting line: the sewing line grown by each edge's seam allowance (none on the fold). */
export function cuttingOutline(panel: PatternPanel): Vec[] {
  const { points, segmentEdges } = sewingOutline(panel);
  const edges = panel.points.map((_, edge) => (edge === panel.foldEdge ? { ...edgeAllowance(panel, edge), start: 0, end: 0 } : edgeAllowance(panel, edge)));
  if (edges.every((e) => e.start === 0 && e.end === 0)) return points;
  return offsetOutlineWithFinish(points, segmentEdges, edges);
}

export function hasAllowance(panel: PatternPanel): boolean {
  return panel.points.some((_, edge) => {
    const { start, end } = edgeAllowance(panel, edge);
    return (start > 0 || end > 0) && edge !== panel.foldEdge;
  });
}

export function panelPerimeter(panel: PatternPanel): number {
  let total = 0;
  for (let edge = 0; edge < panel.points.length; edge++) total += edgeLength(panel, edge);
  return total;
}

export function panelArea(panel: PatternPanel): number {
  return Math.abs(signedArea(sewingOutline(panel).points));
}

/** Outline in table coordinates. */
export function toTable(panel: PatternPanel, points: readonly Vec[]): Vec[] {
  return points.map((p) => ({ x: p.x + panel.position.x, y: p.y + panel.position.y }));
}

export function panelTableBounds(panel: PatternPanel) {
  return bounds(toTable(panel, cuttingOutline(panel)));
}

export function panelCenter(panel: PatternPanel): Vec {
  return centroid(sewingOutline(panel).points);
}

/** Outward normal of an edge at `t` (pointing away from the panel's inside). */
export function outwardNormal(panel: PatternPanel, edge: number, t: number): Vec {
  const before = pointOnEdge(panel, edge, Math.max(0, t - 0.01));
  const after = pointOnEdge(panel, edge, Math.min(1, t + 0.01));
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const len = Math.hypot(dx, dy) || 1;
  const sign = signedArea(sewingOutline(panel).points) > 0 ? 1 : -1;
  return { x: (dy / len) * sign, y: (-dx / len) * sign };
}
