// Gerar Painel: closed loose lines (Retângulo, Elipse, Linha fechada...) become panels. Pure
// functions on the document, so the sidebar button and the tests share the same code.
import { type Vec, closestOnSegment, distance, pointInPolygon, signedArea } from './pattern-geometry';
import { type ConstructionLine, type PanelRotation, type PatternDocument, createPanel } from './pattern-model';
import { addPanel, panelFromTablePoints } from './pattern-operations';
import type { CadSelection } from './editor-state.service';

/** The sidebar's fields while the tool is active. */
export interface GeneratePanelForm {
  name: string;
  textSize: number;
  grainAngle: number;
  rotationAllowed: PanelRotation;
  /** "Painéis como referência": the new panel shows the molde's name (Exibir Referência). */
  asReference: boolean;
  /** "Excluir linhas de construção": the source lines are removed afterwards. */
  deleteLines: boolean;
}

export const defaultPanelName = 'Painel';

/** A line the tool can turn into a panel: closed, with at least three corners. */
export function isGeneratableLine(line: ConstructionLine): boolean {
  return line.closed && polygonOfLine(line).length >= 3;
}

/**
 * The corners of a closed line in table coordinates. A last point repeating the first is dropped.
 * A smooth curve (Curva) is approximated by straight segments through its points.
 */
export function polygonOfLine(line: ConstructionLine): Vec[] {
  const points = line.points;
  const last = points[points.length - 1];
  return points.length > 1 && distance(points[0], last) < 1e-6 ? points.slice(0, -1) : [...points];
}

/** The "Gerar painel" button is enabled only while a closed line is selected. */
export function canGeneratePanels(doc: PatternDocument, selection: CadSelection): boolean {
  return selectedGeneratableLines(doc, selection).length > 0;
}

function selectedGeneratableLines(doc: PatternDocument, selection: CadSelection): ConstructionLine[] {
  if (selection.kind !== 'line') return [];
  return doc.lines.filter((line) => line.id === selection.lineId && isGeneratableLine(line));
}

export interface GenerateResult {
  doc: PatternDocument;
  /** The panel to select afterwards. */
  panelId: string;
}

/** Turns the selected closed line(s) into a panel; null when nothing selectable is selected. */
export function generatePanelFromSelection(doc: PatternDocument, selection: CadSelection, form: GeneratePanelForm): GenerateResult | null {
  const lines = selectedGeneratableLines(doc, selection);
  if (!lines.length) return null;
  let next = doc;
  let panelId = '';
  for (const line of lines) {
    const name = form.name.trim() || defaultPanelName;
    const { origin, points } = panelFromTablePoints(name, polygonOfLine(line));
    const panel = {
      ...createPanel(name, points, origin),
      textSize: form.textSize,
      grainAngle: form.grainAngle,
      rotationAllowed: form.rotationAllowed,
      showReference: form.asReference,
    };
    next = addPanel(next, panel);
    panelId = panel.id;
  }
  if (form.deleteLines) {
    const used = new Set(lines.map((line) => line.id));
    next = { ...next, lines: next.lines.filter((line) => !used.has(line.id)) };
  }
  return { doc: next, panelId };
}

/**
 * The closed line under a click: one whose outline is within `radiusCm` of it, or, when
 * `includeInside` ("Selecionar forma"), the smallest closed line the point is inside.
 */
export function findClosedLineAt(lines: readonly ConstructionLine[], world: Vec, radiusCm: number, includeInside: boolean): ConstructionLine | null {
  const candidates = lines.filter(isGeneratableLine);
  const onOutline = candidates.find((line) => outlineDistance(polygonOfLine(line), world) <= radiusCm);
  if (onOutline) return onOutline;
  if (!includeInside) return null;
  const containing = candidates.filter((line) => pointInPolygon(world, polygonOfLine(line)));
  const area = (line: ConstructionLine) => Math.abs(signedArea(polygonOfLine(line)));
  return containing.sort((a, b) => area(a) - area(b))[0] ?? null;
}

function outlineDistance(polygon: readonly Vec[], world: Vec): number {
  return Math.min(...polygon.map((p, i) => closestOnSegment(world, p, polygon[(i + 1) % polygon.length]).distance));
}
