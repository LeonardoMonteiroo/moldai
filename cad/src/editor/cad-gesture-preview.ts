// The preview of a tool gesture ("click the line, drag aside, double click to confirm"): shapes the
// canvas draws while the person has not confirmed yet. Tools fill it through `ctx.preview`; the
// canvas component cad-canvas-preview.component.ts draws it. All coordinates are table cm.
import type { Vec } from './pattern-geometry';

export type CadPreviewLineStyle =
  | 'shadow' // the folded-over part of Dobrar Painel (filled, dashed)
  | 'band' // the hem flap or a new parallel line (dashed brand colour)
  | 'guide' // a thin blue guide (fold line, axis)
  | 'edge' // an edge highlighted in orange (Unir Painéis, Fita Métrica)
  | 'result'; // the shape the action will leave

export interface CadPreviewLine {
  points: Vec[];
  style: CadPreviewLineStyle;
  closed?: boolean;
}

export type CadPreviewPointStyle = 'ref' | 'start' | 'candidate' | 'end';

export interface CadPreviewPoint {
  at: Vec;
  style: CadPreviewPointStyle;
}

export interface CadPreviewLabel {
  at: Vec;
  text: string;
}

export interface CadGesturePreview {
  lines: CadPreviewLine[];
  points?: CadPreviewPoint[];
  labels?: CadPreviewLabel[];
}
