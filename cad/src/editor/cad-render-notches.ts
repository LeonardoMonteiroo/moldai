// What a notch (pique) looks like, as plain geometry for any size of the panel: the "Ícone Contorno"
// on the outline (traço, T, contínuo, fundido, seta, texto, tamanho, U) and the "Ícone Interno" inside
// the panel (cruz, ponto, texto). The original marks the notch on every size line at once, so the
// geometry is computed from the panel as it is in each size (panelInSize). Table centimetres.
// The canvas, the print and the SVG export draw what this returns; they add nothing of their own.
import { type Vec, add, normalize, scale } from './pattern-geometry';
import { type PatternDocument, type PatternNotch, type PatternPanel, outwardNormal, pointOnEdge } from './pattern-model';
import { isGraded, panelInSize, sizeLineColor } from './pattern-grading';
import { notchStyleOf } from './tool-notch';

export interface NotchSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** A tiny text (the notch number or the size name), centred on (x, y). */
export interface NotchLabel {
  x: number;
  y: number;
  text: string;
  fontSizeCm: number;
}

/** The Ponto inner icon: a filled circle. */
export interface NotchDot {
  cx: number;
  cy: number;
  r: number;
}

export interface NotchMark {
  /** Index in panel.notches (the canvas puts it in data-index so a press finds the notch). */
  index: number;
  segments: NotchSegment[];
  labels: NotchLabel[];
  dots: NotchDot[];
  /** All segments as one SVG path ("Mx yLx y..."), for drawing in one element. */
  path: string;
}

/** The size layers of a panel: the base size first, then every other size of a graded panel. */
export interface NotchLayer {
  sizeIndex: number;
  sizeName: string;
  /** Stroke colour of that size's line; null for the base size (the notch keeps the ink colour). */
  color: string | null;
  isBase: boolean;
  marks: NotchMark[];
}

const mmToCm = 0.1;
const rounded = (n: number) => Math.round(n * 1000) / 1000;

/** Where the notch is, which way is out of the panel there, and the direction along the outline. */
export interface NotchFrame {
  at: Vec;
  normal: Vec;
  tangent: Vec;
}

/** A notch on a corner leans out along the middle of the two edges that meet there. */
export function notchFrame(panel: PatternPanel, notch: PatternNotch): NotchFrame {
  const n = panel.points.length;
  const at = pointOnEdge(panel, notch.edge, notch.t);
  let normal = outwardNormal(panel, notch.edge, notch.t);
  const neighbour = notch.t >= 1 - 1e-6 ? outwardNormal(panel, (notch.edge + 1) % n, 0) : notch.t <= 1e-6 ? outwardNormal(panel, (notch.edge - 1 + n) % n, 1) : null;
  if (neighbour) {
    const middle = normalize(add(normal, neighbour));
    if (middle.x !== 0 || middle.y !== 0) normal = middle;
  }
  return { at, normal, tangent: { x: -normal.y, y: normal.x } };
}

const segment = (a: Vec, b: Vec): NotchSegment => ({ x1: rounded(a.x), y1: rounded(a.y), x2: rounded(b.x), y2: rounded(b.y) });

/** Point at `along` cm out of the panel and `across` cm along the outline, from the notch. */
const at = (frame: NotchFrame, along: number, across = 0): Vec =>
  add(frame.at, add(scale(frame.normal, along), scale(frame.tangent, across)));

/** U: two sides and a rounded bottom resting on the outline, open towards the seam allowance. */
function uSegments(frame: NotchFrame, height: number): NotchSegment[] {
  const radius = height / 4;
  const steps = 6;
  // The bottom is a half circle: from one side, through the outline itself, to the other side.
  const arc: Vec[] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI;
    arc.push(at(frame, radius - Math.sin(angle) * radius, Math.cos(angle) * radius));
  }
  const outline = [at(frame, height, radius), ...arc, at(frame, height, -radius)];
  return outline.slice(1).map((point, i) => segment(outline[i], point));
}

/** The outline icon as segments (and labels), `height` cm tall, index 0-based, `sizeName` of that size's line. */
function outlineIcon(frame: NotchFrame, icon: NonNullable<PatternNotch['icon']>, height: number, label: { number: number; sizeName: string }) {
  const labels: NotchLabel[] = [];
  const tick = segment(frame.at, at(frame, height));
  let segments: NotchSegment[];
  switch (icon) {
    case 'dash':
      segments = [tick];
      break;
    case 't':
      segments = [tick, segment(at(frame, height, -height / 2), at(frame, height, height / 2))];
      break;
    case 'continuous':
      segments = [segment(at(frame, -height), at(frame, height))];
      break;
    case 'fused':
    case 'triple': {
      const gap = height * 0.2;
      segments = [segment(at(frame, 0, -gap), at(frame, height, -gap)), segment(at(frame, 0, gap), at(frame, height, gap))];
      if (icon === 'triple') segments.push(tick);
      break;
    }
    case 'arrow': {
      // From outside the panel in towards the outline, with the head on the outline.
      const head = height * 0.35;
      segments = [tick, segment(frame.at, at(frame, head, head * 0.7)), segment(frame.at, at(frame, head, -head * 0.7))];
      break;
    }
    case 'text':
      segments = [segment(frame.at, at(frame, height * 0.4))];
      labels.push({ ...labelPlace(frame, height), text: String(label.number), fontSizeCm: rounded(height * 0.8) });
      break;
    case 'size':
      segments = [segment(frame.at, at(frame, height * 0.4))];
      labels.push({ ...labelPlace(frame, height), text: label.sizeName, fontSizeCm: rounded(height * 0.8) });
      break;
    case 'u':
      segments = uSegments(frame, height);
      break;
  }
  return { segments, labels };
}

/** A label sits just past the tip of a short tick. */
const labelPlace = (frame: NotchFrame, height: number): { x: number; y: number } => {
  const place = at(frame, height * 0.4 + height * 0.5);
  return { x: rounded(place.x), y: rounded(place.y) };
};

/** The inner icon, `size` cm, centred one size inside the panel from the notch. */
function innerIcon(frame: NotchFrame, kind: NonNullable<PatternNotch['innerIcon']>, size: number, number: number) {
  const centre = at(frame, -size);
  const half = size / 2;
  const segments: NotchSegment[] = [];
  const labels: NotchLabel[] = [];
  const dots: NotchDot[] = [];
  if (kind === 'cross') {
    segments.push(segment(add(centre, scale(frame.tangent, -half)), add(centre, scale(frame.tangent, half))));
    segments.push(segment(add(centre, scale(frame.normal, -half)), add(centre, scale(frame.normal, half))));
  } else if (kind === 'dot') {
    dots.push({ cx: rounded(centre.x), cy: rounded(centre.y), r: rounded(half) });
  } else {
    labels.push({ x: rounded(centre.x), y: rounded(centre.y), text: String(number), fontSizeCm: rounded(size) });
  }
  return { segments, labels, dots };
}

const pathOf = (segments: readonly NotchSegment[]): string => segments.map((s) => `M${s.x1} ${s.y1}L${s.x2} ${s.y2}`).join('');

/**
 * One notch of `panel` (already in the size to draw), in table coordinates. `sizeName` is the name
 * written by the "Tamanho" icon; the number written by "Texto" is the notch's place in the list (1-based).
 */
export function notchMark(panel: PatternPanel, index: number, sizeName: string): NotchMark | null {
  const notch = panel.notches[index];
  if (!notch || notch.edge >= panel.points.length) return null;
  const style = notchStyleOf(notch);
  const local = notchFrame(panel, notch);
  const frame: NotchFrame = { ...local, at: add(local.at, panel.position) };
  const outline = outlineIcon(frame, style.icon, style.heightMm * mmToCm, { number: index + 1, sizeName });
  const inner = style.innerIcon ? innerIcon(frame, style.innerIcon, style.innerSizeMm * mmToCm, index + 1) : null;
  const segments = [...outline.segments, ...(inner?.segments ?? [])];
  return { index, segments, labels: [...outline.labels, ...(inner?.labels ?? [])], dots: inner?.dots ?? [], path: pathOf(segments) };
}

/** Every notch of the panel as it is in size `sizeIndex`: the notch follows its point when the point is graded. */
export function panelNotchMarks(panel: PatternPanel, doc: Pick<PatternDocument, 'sizes' | 'baseSize'>, sizeIndex: number): NotchMark[] {
  const sized = panelInSize(panel, sizeIndex, doc.baseSize);
  const sizeName = doc.sizes[sizeIndex] ?? '';
  return panel.notches.flatMap((_, index) => notchMark(sized, index, sizeName) ?? []);
}

/**
 * The notches on every size line: the base size first, then each other size of a graded panel (none
 * when the panel's grades are hidden, as for the size outlines in cad-render-sizes.ts).
 */
export function panelNotchLayers(panel: PatternPanel, doc: Pick<PatternDocument, 'sizes' | 'baseSize'>, hideGrades: boolean): NotchLayer[] {
  const layers: NotchLayer[] = [{ sizeIndex: doc.baseSize, sizeName: doc.sizes[doc.baseSize] ?? '', color: null, isBase: true, marks: panelNotchMarks(panel, doc, doc.baseSize) }];
  if (hideGrades || panel.gradingHidden || !isGraded(panel)) return layers;
  doc.sizes.forEach((sizeName, sizeIndex) => {
    if (sizeIndex === doc.baseSize) return;
    layers.push({ sizeIndex, sizeName, color: sizeLineColor(doc, sizeIndex), isBase: false, marks: panelNotchMarks(panel, doc, sizeIndex) });
  });
  return layers;
}
