// How a panel's name and "cortar Nx" text follow "Inverter". One rule, used by the canvas, the SVG
// export and the PDF print, so the three never disagree. Plain functions, no Angular.
import type { Vec } from './pattern-geometry';
import type { LabelFlip } from './pattern-model';

export interface LabelScale {
  sx: 1 | -1;
  sy: 1 | -1;
}

/**
 * Scale applied to the label around its anchor. The original does not mirror the text with the geometry:
 * "Inverter na Vertical" (swaps left and right, `labelFlip.x`) leaves the text upside down and mirrored,
 * a point reflection combined with the left-right mirror, which is a top-bottom scale; "Inverter na
 * Horizontal" (`labelFlip.y`) only mirrors it left to right. Both together turn it 180° (point reflection).
 */
export function labelScaleFor(flip: LabelFlip): LabelScale {
  return { sx: flip.y ? -1 : 1, sy: flip.x ? -1 : 1 };
}

/** SVG transform of the label around `anchor` (the panel's label centre); null when it is not flipped. */
export function labelTransformFor(flip: LabelFlip, anchor: Vec): string | null {
  const { sx, sy } = labelScaleFor(flip);
  if (sx === 1 && sy === 1) return null;
  return `translate(${anchor.x} ${anchor.y}) scale(${sx} ${sy}) translate(${-anchor.x} ${-anchor.y})`;
}

/** Where a point lands when the label is scaled around `anchor` (the PDF print places text by its origin). */
export function reflectAboutAnchor(point: Vec, anchor: Vec, scale: LabelScale): Vec {
  return {
    x: scale.sx === -1 ? 2 * anchor.x - point.x : point.x,
    y: scale.sy === -1 ? 2 * anchor.y - point.y : point.y,
  };
}
