// Which stroke each panel line gets. The canvas, the Painéis thumbnails, the printed PDF and the SVG export
// all ask here, so the drawing convention lives in one place and cannot drift between them.
//
// The convention is the original editor's: the panel outline (the sewing line, called "base line" here) is
// CONTINUOUS, and the seam allowance (the cutting line outside it) is DASHED. The per-size coloured lines
// are continuous too, except when the print option "Linhas tracejadas" asks for them dashed.
import { type PatternPanel, hasAllowance } from './pattern-model';

export type StrokeKind = 'solid' | 'dashed' | 'dotted';

export interface PanelLineStyles {
  /** The panel outline (sewing line). Always continuous. */
  base: StrokeKind;
  /** The cutting line around the base line; null when the panel has no seam allowance. */
  allowance: StrokeKind | null;
  /** The outline of a size that is not the base size. */
  size: StrokeKind;
}

/**
 * "Aplicar pontilhado ao painel" (panel.sewingDotted) used to make the dashed line dotted; the dashed line is
 * now the allowance, so it is the allowance that turns dotted. The base line stays continuous either way.
 */
export function panelLineStyles(panel: PatternPanel, options: { dashedSizeLines?: boolean } = {}): PanelLineStyles {
  const allowance: StrokeKind = panel.sewingDotted ? 'dotted' : 'dashed';
  return {
    base: 'solid',
    allowance: hasAllowance(panel) ? allowance : null,
    size: options.dashedSizeLines ? 'dashed' : 'solid',
  };
}

/** Dash pattern in centimetres for outputs in real size (PDF and SVG); null means a continuous line. */
export function strokeDashCm(kind: StrokeKind): [number, number] | null {
  if (kind === 'dashed') return [0.3, 0.2];
  if (kind === 'dotted') return [0.05, 0.15];
  return null;
}
