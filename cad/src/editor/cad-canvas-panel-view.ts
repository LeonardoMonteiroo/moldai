// Everything the canvas draws for one panel, computed once per change (outside the template).
// Plain functions, no Angular.
import { type PatternDocument, type PatternPanel } from './pattern-model';
import { type PanelMarks, panelMarks } from './cad-render';
import { type SizeOutlineMark, panelSizeOutlines } from './cad-render-sizes';
import { type PanelLabelLayout, panelLabelLayout } from './cad-render-label';
import { labelTransformFor } from './cad-label-flip';
import { type PanelPointMark, panelPointMarks } from './cad-render-points';
import { fabricColor } from './cad-render-overlays';
import { type NotchLayer, panelNotchLayers } from './cad-render-notches';

export interface CadPanelView {
  id: string;
  marks: PanelMarks;
  /** Other sizes' outlines, continuous (empty when not graded or grades hidden). */
  sizes: SizeOutlineMark[];
  /** Notch icons on the base line and on every other size line. */
  notchLayers: NotchLayer[];
  label: PanelLabelLayout;
  /** Mirrors the label after Inverter (null = it reads normally). */
  labelTransform: string | null;
  points: PanelPointMark[];
  locked: boolean;
  /** Fabric colour fill, or null for the default grey. */
  fabric: string | null;
}

export interface CadPanelViewOptions {
  hideGrades: boolean;
  showFabricColor: boolean;
  /** The molde's name, written on panels with "Exibir Referência". */
  patternName: string;
}

/** Lines of the panel label: name, molde name ("Exibir Referência"), then "cortar 1x". */
export function panelLabelLines(panel: PatternPanel, cutText: string, patternName: string): string[] {
  const lines = [panel.name];
  if (panel.showReference && patternName) lines.push(patternName);
  lines.push(cutText);
  return lines;
}

/**
 * Remembers each panel's view by panel object. Panels are replaced (never mutated) on every edit, so
 * while one panel is dragged the others keep their view and their size outlines are not recomputed.
 */
export type CadPanelViewCache = WeakMap<PatternPanel, { key: string; view: CadPanelView }>;

/** Views of the visible panels (hidden ones are not drawn), in list order. */
export function cadPanelViews(doc: PatternDocument, options: CadPanelViewOptions, cache?: CadPanelViewCache): CadPanelView[] {
  const views: CadPanelView[] = [];
  const shared = `${options.hideGrades}|${options.showFabricColor}|${options.patternName}|${doc.baseSize}|${doc.sizes.join(',')}|${doc.sizeColors.join(',')}`;
  doc.panels.forEach((panel, index) => {
    if (panel.hidden) return;
    const key = `${shared}|${index}`;
    const cached = cache?.get(panel);
    if (cached && cached.key === key) {
      views.push(cached.view);
      return;
    }
    const view = panelView(panel, index, doc, options);
    cache?.set(panel, { key, view });
    views.push(view);
  });
  return views;
}

function panelView(panel: PatternPanel, index: number, doc: PatternDocument, options: CadPanelViewOptions): CadPanelView {
  const marks = panelMarks(panel);
  return {
    id: panel.id,
    marks,
    sizes: panelSizeOutlines(panel, doc, options.hideGrades),
    notchLayers: panelNotchLayers(panel, doc, options.hideGrades),
    label: panelLabelLayout(marks.label, panelLabelLines(panel, marks.cutText, options.patternName), panel.textSize),
    labelTransform: labelTransformFor(panel.labelFlip, marks.label),
    points: panelPointMarks(panel),
    locked: panel.locked,
    fabric: options.showFabricColor ? fabricColor(index) : null,
  };
}
