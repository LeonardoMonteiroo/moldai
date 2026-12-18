// Where the panel's name and "cortar" lines go: a left-aligned block of monospace text whose
// bottom sits just above the panel centre, so the grain arrow passes under it (as in the original).
import type { Vec } from './pattern-geometry';

/** Advance of one character of Monaco/Menlo, as a share of the font size. */
export const monospaceCharWidth = 0.6;
const lineHeight = 1.15;
/** Gap between the last line's baseline and the centre (grain arrow), in font sizes. */
const gapAboveCenter = 0.45;

export interface PanelLabelLayout {
  /** Left edge of every line. */
  x: number;
  fontSize: number;
  lines: { text: string; y: number }[];
}

/** Lines are drawn top to bottom; `fontSize` is the panel's "Tam. do texto" in cm. */
export function panelLabelLayout(center: Vec, lines: readonly string[], fontSize: number): PanelLabelLayout {
  const size = fontSize > 0 ? fontSize : 1;
  const longest = Math.max(0, ...lines.map((line) => line.length));
  const x = center.x - (longest * monospaceCharWidth * size) / 2;
  const lastBaseline = center.y - gapAboveCenter * size;
  return {
    x,
    fontSize: size,
    lines: lines.map((text, i) => ({ text, y: lastBaseline - (lines.length - 1 - i) * lineHeight * size })),
  };
}
