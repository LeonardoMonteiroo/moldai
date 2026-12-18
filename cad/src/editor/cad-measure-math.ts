// Pure maths of the two measure tables: "Conferência de Medidas" (Fita Métrica, transient rows) and
// "Tabela de Medidas" (saved in doc.measures). Lengths in cm, one value per size of the grade.
// Why one column per size: the original sums edge lengths in every size so the person can check a
// grade (e.g. a collar growing 1 cm per size) without switching sizes by hand.
import { type PatternDocument, type PatternPanel, edgeLength } from './pattern-model';
import { panelInSize, sizeLineColors } from './pattern-grading';
import { formatMeasure } from '../format-measure';

export interface MeasureColumn {
  /** Index in `doc.sizes` (0 when the molde is "Sem grade"). */
  index: number;
  name: string;
  isBase: boolean;
}

type GradeInfo = Pick<PatternDocument, 'sizes' | 'baseSize'>;

/** One column per size; "Sem grade" has only BASE. `baseOnly` keeps just the base size ("Exibir apenas tamanho Base"). */
export function measureColumns(doc: GradeInfo, baseOnly: boolean): MeasureColumn[] {
  const all: MeasureColumn[] = doc.sizes.length === 0
    ? [{ index: 0, name: 'BASE', isBase: true }]
    : doc.sizes.map((name, index) => ({ index, name, isBase: index === doc.baseSize }));
  return baseOnly ? all.filter((column) => column.isBase) : all;
}

/** How many size slots a row stores values for. */
export function sizeSlotCount(doc: Pick<PatternDocument, 'sizes'>): number {
  return Math.max(doc.sizes.length, 1);
}

/** Length of one edge of a panel in size `sizeIndex` (graded points move per size step). */
export function edgeLengthInSize(panel: PatternPanel, edge: number, sizeIndex: number, doc: GradeInfo): number {
  const base = doc.sizes.length === 0 ? 0 : doc.baseSize;
  const inSize = panelInSize(panel, doc.sizes.length === 0 ? 0 : sizeIndex, base);
  return edge < inSize.points.length ? edgeLength(inSize, edge) : 0;
}

/** Perimeter of a whole panel in size `sizeIndex` (sum of its edges). */
export function perimeterInSize(panel: PatternPanel, sizeIndex: number, doc: GradeInfo): number {
  let total = 0;
  for (let edge = 0; edge < panel.points.length; edge++) total += edgeLengthInSize(panel, edge, sizeIndex, doc);
  return total;
}

/** Brazilian notation with the decimals chosen in Configurações Pessoais and no unit: 22,75. */
export function formatMeasureValue(value: number): string {
  return formatMeasure(value);
}

/** Reads what the person typed in a value box: "22,5" or "22.5"; empty or not a number gives null. */
export function parseMeasureInput(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

/** Badge colour of a size column: the base is purple, the others follow the grade line palette. */
export function measureColumnColor(column: MeasureColumn): string {
  return column.isBase ? '#52407A' : sizeLineColors[column.index % sizeLineColors.length];
}

// ---- Conferência de Medidas (Fita Métrica) ----

/** A row of the Conferência: a panel segment (`ref`, measured live) or typed values per size. */
export interface CheckRow {
  id: string;
  label: string;
  ref: { panelId: string; edge: number } | null;
  /** Typed values per size index; only used when `ref` is null. */
  manual: (number | null)[];
}

export function edgeCheckRow(id: string, panel: PatternPanel, edge: number): CheckRow {
  return { id, label: `${panel.name} · segmento ${edge + 1}`, ref: { panelId: panel.id, edge }, manual: [] };
}

export function manualCheckRow(id: string, doc: GradeInfo): CheckRow {
  return { id, label: 'Novo valor', ref: null, manual: Array.from({ length: sizeSlotCount(doc) }, () => null) };
}

/** The row's value in size `sizeIndex`; a segment whose panel was deleted counts as 0. */
export function checkRowValue(row: CheckRow, sizeIndex: number, doc: PatternDocument): number {
  if (!row.ref) return row.manual[sizeIndex] ?? 0;
  const panel = doc.panels.find((candidate) => candidate.id === row.ref!.panelId);
  return panel ? edgeLengthInSize(panel, row.ref.edge, sizeIndex, doc) : 0;
}

/** The last row of the Conferência: every row added up, per size. */
export function checkSumValue(rows: readonly CheckRow[], sizeIndex: number, doc: PatternDocument): number {
  return rows.reduce((sum, row) => sum + checkRowValue(row, sizeIndex, doc), 0);
}

export function setManualCheckValue(rows: readonly CheckRow[], id: string, sizeIndex: number, value: number | null): CheckRow[] {
  return rows.map((row) => {
    if (row.id !== id || row.ref) return row;
    const manual = [...row.manual];
    while (manual.length <= sizeIndex) manual.push(null);
    manual[sizeIndex] = value;
    return { ...row, manual };
  });
}

export function removeCheckRow(rows: readonly CheckRow[], id: string): CheckRow[] {
  return rows.filter((row) => row.id !== id);
}
