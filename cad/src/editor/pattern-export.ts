// A molde as a stand-alone SVG file in real size (1 unit = 1 cm), for printing and downloading.
import { mergeBounds } from './pattern-geometry';
import { type PatternDocument, panelTableBounds } from './pattern-model';
import { panelMarks } from './cad-render';
import { labelTransformFor } from './cad-label-flip';
import { lineBounds } from './pattern-lines';
import { linePath } from './pattern-line-path';
import { panelNotchMarks } from './cad-render-notches';
import { type StrokeKind, strokeDashCm } from './cad-line-styles';

const marginCm = 2;

function escapeXml(text: string): string {
  return text.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] ?? c);
}

function line(l: { x1: number; y1: number; x2: number; y2: number }, style: string): string {
  return `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" ${style}/>`;
}

/** SVG attributes (with a leading space) for a stroke kind: nothing when continuous. */
export function dashAttributes(kind: StrokeKind): string {
  const dash = strokeDashCm(kind);
  if (!dash) return '';
  return ` stroke-dasharray="${dash.join(' ')}"${kind === 'dotted' ? ' stroke-linecap="round"' : ''}`;
}

/** Every panel with its base line, seam allowance, fold, notches, grain line and labels, then the loose lines and texts. */
export function patternToSvg(doc: PatternDocument, title: string): string {
  const textBounds = doc.texts.map((t) => ({ minX: t.position.x, minY: t.position.y - t.size, maxX: t.position.x + t.size * t.text.length * 0.6, maxY: t.position.y }));
  const all = mergeBounds([...doc.panels.map(panelTableBounds), ...doc.lines.map(lineBounds), ...textBounds]) ?? { minX: 0, minY: 0, maxX: 10, maxY: 10 };
  const x = all.minX - marginCm;
  const y = all.minY - marginCm;
  const width = Math.ceil(all.maxX - all.minX + marginCm * 2);
  const height = Math.ceil(all.maxY - all.minY + marginCm * 2);
  const parts: string[] = [];
  for (const panel of doc.panels) {
    const marks = panelMarks(panel);
    parts.push(`<g><title>${escapeXml(marks.name)}</title>`);
    // Same convention as the canvas: continuous base line, dashed (or dotted) seam allowance outside it.
    parts.push(`<path d="${marks.basePath}" fill="none" stroke="#322941" stroke-width="0.05"/>`);
    if (marks.lineStyles.allowance) {
      parts.push(`<path d="${marks.cutPath}" fill="none" stroke="#716880" stroke-width="0.03"${dashAttributes(marks.lineStyles.allowance)}/>`);
    }
    if (marks.fold) parts.push(`<path d="${marks.fold.path}" stroke="#7d5abe" stroke-width="0.06" stroke-dasharray="0.6 0.3"/>`);
    for (const notch of panelNotchMarks(panel, doc, doc.baseSize)) {
      if (notch.path) parts.push(`<path d="${notch.path}" fill="none" stroke="#322941" stroke-width="0.05"/>`);
      for (const dot of notch.dots) parts.push(`<circle cx="${dot.cx}" cy="${dot.cy}" r="${dot.r}" fill="#322941"/>`);
      for (const label of notch.labels) {
        parts.push(`<text x="${label.x}" y="${label.y}" font-size="${label.fontSizeCm}" text-anchor="middle" dominant-baseline="central" font-family="Inter, sans-serif" fill="#322941">${escapeXml(label.text)}</text>`);
      }
    }
    parts.push(line(marks.grain, 'stroke="#322941" stroke-width="0.03"'));
    // The name and the "cortar" text follow Inverter (see cad-label-flip.ts).
    const flipAttr = labelTransformFor(panel.labelFlip, marks.label);
    const labelTransform = flipAttr ? ` transform="${flipAttr}"` : '';
    parts.push(`<text x="${marks.label.x}" y="${marks.label.y - 0.4}" font-size="1" text-anchor="middle"${labelTransform} font-family="Inter, sans-serif" fill="#322941">${escapeXml(marks.name)}</text>`);
    parts.push(`<text x="${marks.label.x}" y="${marks.label.y + 0.9}" font-size="0.7" text-anchor="middle"${labelTransform} font-family="Inter, sans-serif" fill="#716880">${escapeXml(marks.cutText)}</text>`);
    parts.push('</g>');
  }
  for (const line of doc.lines) parts.push(`<path d="${linePath(line)}" fill="none" stroke="#322941" stroke-width="0.05"/>`);
  for (const text of doc.texts) {
    parts.push(`<text x="${text.position.x}" y="${text.position.y}" font-size="${text.size}" font-family="Inter, sans-serif" fill="#322941">${escapeXml(text.text)}</text>`);
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}cm" height="${height}cm" viewBox="${x} ${y} ${width} ${height}">`,
    `<title>${escapeXml(title)}</title>`,
    ...parts,
    '</svg>',
  ].join('\n');
}

/** The molde's name without characters that file systems reject. */
function fileStem(title: string): string {
  const clean = title.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-');
  return clean || 'molde';
}

/** A file name without characters that file systems reject. */
export function patternFileName(title: string): string {
  return `${fileStem(title)}.svg`;
}

/** Name of a printed PDF: the molde's name, plus the size's name when each size is its own file. */
export function patternPdfFileName(title: string, sizeName = ''): string {
  const size = sizeName ? `-${fileStem(sizeName)}` : '';
  return `${fileStem(title)}${size}.pdf`;
}
