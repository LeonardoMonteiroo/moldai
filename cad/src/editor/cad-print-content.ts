// What goes on the printed pages: the molde's lines and texts as paths in table centimetres, chosen by
// the print settings (sizes, seam allowance, dashed size lines, texts). No Angular and no PDF here; cad-print-render.ts
// places this content on pages.
import { type Bounds, type Vec, mergeBounds } from './pattern-geometry';
import { type PatternDocument, type PatternPanel, cuttingOutline, toTable } from './pattern-model';
import { type StrokeKind, panelLineStyles, strokeDashCm } from './cad-line-styles';
import { isGraded, panelInSize, sizeLineColor } from './pattern-grading';
import { panelMarks } from './cad-render';
import { labelScaleFor, reflectAboutAnchor } from './cad-label-flip';
import { notchMark } from './cad-render-notches';
import { linePath } from './pattern-line-path';
import { type PdfPathCommand, type PdfStroke } from './cad-print-pdf';
import { type PrintSettings, selectedSizeIndices } from './cad-print-settings';

export interface PrintPath {
  commands: PdfPathCommand[];
  stroke: PdfStroke;
  bounds: Bounds;
}

export interface PrintLabel {
  /** Left end of the text, table cm. */
  x: number;
  /** Baseline, table cm. */
  y: number;
  text: string;
  sizeCm: number;
  color: [number, number, number];
  bounds: Bounds;
  /** Mirroring of a flipped panel's label (see cad-label-flip.ts); 1 or absent when the text is upright. */
  scaleX?: 1 | -1;
  scaleY?: 1 | -1;
}

export interface PrintContent {
  paths: PrintPath[];
  labels: PrintLabel[];
}

type Rgb = [number, number, number];

const ink: Rgb = [0.196, 0.161, 0.255];
const foldInk: Rgb = [0.49, 0.353, 0.745];
const cutWidthCm = 0.05;
const sewWidthCm = 0.03;
const notchWidthCm = 0.05;
/** Helvetica letters are about half as wide as the font size is tall. */
const letterWidthShare = 0.5;

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Estimated width of a text in cm (the PDF font has no metrics here; used to centre and to bound the text). */
export function estimateTextWidthCm(text: string, sizeCm: number): number {
  return text.length * sizeCm * letterWidthShare;
}

/** Reads the "M L C Z" path strings the editor already builds for lines and fold marks. */
export function parseSvgPath(d: string): PdfPathCommand[] {
  const tokens = d.match(/[MLCZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? [];
  const commands: PdfPathCommand[] = [];
  let i = 0;
  while (i < tokens.length) {
    const letter = tokens[i++].toUpperCase();
    const take = (count: number) => tokens.slice(i, (i += count)).map(Number);
    if (letter === 'M') commands.push(['m', ...(take(2) as [number, number])]);
    else if (letter === 'L') commands.push(['l', ...(take(2) as [number, number])]);
    else if (letter === 'C') commands.push(['c', ...(take(6) as [number, number, number, number, number, number])]);
    else if (letter === 'Z') commands.push(['h']);
  }
  return commands;
}

function commandBounds(commands: readonly PdfPathCommand[]): Bounds {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const c of commands) {
    for (let k = 1; k < c.length; k += 2) {
      xs.push(c[k] as number);
      ys.push(c[k + 1] as number);
    }
  }
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

function pathOf(commands: PdfPathCommand[], color: Rgb, widthCm: number, dashed: boolean | StrokeKind): PrintPath {
  const kind: StrokeKind = dashed === true ? 'dashed' : dashed === false ? 'solid' : dashed;
  return { commands, stroke: { color, widthCm, dash: strokeDashCm(kind) }, bounds: commandBounds(commands) };
}

function polygonCommands(points: readonly Vec[]): PdfPathCommand[] {
  return points.map((p, i): PdfPathCommand => [i === 0 ? 'm' : 'l', p.x, p.y]).concat([['h']]);
}

/** The sewing line with its real curves (a quadratic edge becomes the equal cubic), table cm. */
export function sewingCommands(panel: PatternPanel): PdfPathCommand[] {
  const at = (p: Vec): Vec => ({ x: p.x + panel.position.x, y: p.y + panel.position.y });
  const n = panel.points.length;
  if (!n) return [];
  const start = at(panel.points[0]);
  const commands: PdfPathCommand[] = [['m', start.x, start.y]];
  for (let edge = 0; edge < n; edge++) {
    const a = at(panel.points[edge]);
    const b = at(panel.points[(edge + 1) % n]);
    const control = panel.curves[edge];
    if (control) {
      const q = at(control);
      commands.push(['c', a.x + (2 / 3) * (q.x - a.x), a.y + (2 / 3) * (q.y - a.y), b.x + (2 / 3) * (q.x - b.x), b.y + (2 / 3) * (q.y - b.y), b.x, b.y]);
    } else commands.push(['l', b.x, b.y]);
  }
  commands.push(['h']);
  return commands;
}

function arrowHead(grain: { x1: number; y1: number; x2: number; y2: number }): PdfPathCommand[] {
  const angle = Math.atan2(grain.y2 - grain.y1, grain.x2 - grain.x1);
  const headCm = 0.4;
  const side = (turn: number): PdfPathCommand[] => [
    ['m', grain.x2, grain.y2],
    ['l', grain.x2 - headCm * Math.cos(angle + turn), grain.y2 - headCm * Math.sin(angle + turn)],
  ];
  return [...side(0.45), ...side(-0.45)];
}

function textLabel(x: number, y: number, text: string, sizeCm: number, color: Rgb, centred: boolean): PrintLabel {
  const width = estimateTextWidthCm(text, sizeCm);
  const left = centred ? x - width / 2 : x;
  return { x: left, y, text, sizeCm, color, bounds: { minX: left, minY: y - sizeCm, maxX: left + width, maxY: y } };
}

/** One notch with the icon chosen in Marcar Pique: strokes, the Ponto dot as a tiny diamond, and its text. */
function addNotchDrawing(out: PrintContent, panel: PatternPanel, index: number, color: Rgb, sizeName: string): void {
  const mark = notchMark(panel, index, sizeName);
  if (!mark) return;
  for (const s of mark.segments) out.paths.push(pathOf([["m", s.x1, s.y1], ["l", s.x2, s.y2]], color, notchWidthCm, false));
  for (const d of mark.dots) {
    const diamond: PdfPathCommand[] = [["m", d.cx - d.r, d.cy], ["l", d.cx, d.cy - d.r], ["l", d.cx + d.r, d.cy], ["l", d.cx, d.cy + d.r], ["l", d.cx - d.r, d.cy]];
    out.paths.push(pathOf(diamond, color, notchWidthCm, false));
  }
  for (const label of mark.labels) out.labels.push(textLabel(label.x, label.y, label.text, label.fontSizeCm, color, true));
}

/**
 * One panel in one size: base line, seam allowance, fold, notches and grain line. The base line (panel outline)
 * is continuous, and dashed only for a non-base size when "Linhas tracejadas" is on; the seam allowance
 * (cutting line outside it) is always dashed, as in the original.
 */
function addPanelDrawing(out: PrintContent, panel: PatternPanel, color: Rgb, settings: PrintSettings, sizeName: string, isBaseSize: boolean): void {
  const marks = panelMarks(panel);
  const styles = panelLineStyles(panel, { dashedSizeLines: settings.dashedLines });
  out.paths.push(pathOf(sewingCommands(panel), color, cutWidthCm, isBaseSize ? styles.base : styles.size));
  if (settings.showSeamAllowance && styles.allowance) {
    out.paths.push(pathOf(polygonCommands(toTable(panel, cuttingOutline(panel))), color, sewWidthCm, styles.allowance));
  }
  if (marks.fold) out.paths.push(pathOf(parseSvgPath(marks.fold.path), foldInk, 0.06, true));
  panel.notches.forEach((_, index) => addNotchDrawing(out, panel, index, color, sizeName));
  out.paths.push(pathOf([['m', marks.grain.x1, marks.grain.y1], ['l', marks.grain.x2, marks.grain.y2], ...arrowHead(marks.grain)], color, sewWidthCm, false));
}

/** The label as printed after Inverter: its origin and box reflected around the anchor, plus the PDF scale. */
function flippedLabel(label: PrintLabel, panel: PatternPanel, anchor: Vec): PrintLabel {
  const scale = labelScaleFor(panel.labelFlip);
  if (scale.sx === 1 && scale.sy === 1) return label;
  const origin = reflectAboutAnchor(label, anchor, scale);
  const low = reflectAboutAnchor({ x: label.bounds.minX, y: label.bounds.minY }, anchor, scale);
  const high = reflectAboutAnchor({ x: label.bounds.maxX, y: label.bounds.maxY }, anchor, scale);
  const bounds = { minX: Math.min(low.x, high.x), minY: Math.min(low.y, high.y), maxX: Math.max(low.x, high.x), maxY: Math.max(low.y, high.y) };
  return { ...label, x: origin.x, y: origin.y, bounds, scaleX: scale.sx, scaleY: scale.sy };
}

function addPanelLabels(out: PrintContent, panel: PatternPanel): void {
  const marks = panelMarks(panel);
  const name = textLabel(marks.label.x, marks.label.y - panel.textSize * 0.4, marks.name, panel.textSize, ink, true);
  const cut = textLabel(marks.label.x, marks.label.y + panel.textSize * 0.9, marks.cutText, panel.textSize * 0.7, [0.44, 0.41, 0.5], true);
  out.labels.push(flippedLabel(name, panel, marks.label), flippedLabel(cut, panel, marks.label));
}

/**
 * The molde as it will print. A graded panel is drawn once per selected size (the base size in dark ink,
 * the others in their size colour); a panel that is not graded is drawn once when "Incluir painéis sem
 * grade" is on. Hidden panels are never printed.
 */
export function buildPrintContent(doc: PatternDocument, settings: PrintSettings): PrintContent {
  const out: PrintContent = { paths: [], labels: [] };
  const sizes = selectedSizeIndices(settings, doc.sizes.length);
  for (const panel of doc.panels) {
    if (panel.hidden) continue;
    const drawn = isGraded(panel) ? sizes : settings.includeUngraded ? [doc.baseSize] : [];
    drawn.forEach((sizeIndex, order) => {
      const sized = panelInSize(panel, sizeIndex, doc.baseSize);
      const color = sizeIndex === doc.baseSize ? ink : hexToRgb(sizeLineColor(doc, sizeIndex));
      addPanelDrawing(out, sized, color, settings, doc.sizes[sizeIndex] ?? '', sizeIndex === doc.baseSize);
      if (order === 0 && settings.showTexts) addPanelLabels(out, sized);
    });
  }
  for (const line of doc.lines) {
    const commands = parseSvgPath(linePath(line));
    if (commands.length) out.paths.push(pathOf(commands, ink, sewWidthCm, false));
  }
  if (settings.showTexts) {
    for (const text of doc.texts) out.labels.push(textLabel(text.position.x, text.position.y, text.text, text.size, ink, false));
  }
  return out;
}

export function contentBounds(content: PrintContent): Bounds | null {
  return mergeBounds([...content.paths.map((p) => p.bounds), ...content.labels.map((l) => l.bounds)]);
}

/** True when anything printed touches the rectangle (table cm). */
export function contentTouches(content: PrintContent, rect: { x: number; y: number; width: number; height: number }): boolean {
  const touches = (b: Bounds) => b.maxX >= rect.x && b.minX <= rect.x + rect.width && b.maxY >= rect.y && b.minY <= rect.y + rect.height;
  return content.paths.some((p) => touches(p.bounds)) || content.labels.some((l) => touches(l.bounds));
}
