// The molde's size list ("Tamanho | X | Y" table of the Gradação tool): add, rename, reorder, remove and
// choose the base size. Every function returns a new document and keeps what hangs off a size index
// (colours in doc.sizeColors, per-size point values in panel.gradeOffsets) attached to the same size.
import type { PatternDocument } from './pattern-model';
import { remapOffsetColumns } from './pattern-grade-offsets';
import { clearPanelGrades, sizeLineColors } from './pattern-grading';

/** The 17 colours "Adicionar Grade" offers; the person picks exactly one. */
export const gradeColorChoices: readonly string[] = [
  '#2EAD5B', '#F2B705', '#E8553A', '#C04BD8', '#2F80ED', '#9B6B3C',
  '#12B5CB', '#D6336C', '#7CB518', '#FF8A3D', '#4C5BD4', '#E5484D',
  '#30A46C', '#0091FF', '#E93D82', '#AB6400', '#889096',
];

export type NewSizeCheck = { ok: true } | { ok: false; reason: string };

/** "Salvar" of the Adicionar Grade dialog is enabled only when this says ok: a free name and one of the 17 colours. */
export function validateNewSize(doc: Pick<PatternDocument, 'sizes'>, name: string, color: string | null): NewSizeCheck {
  const clean = name.trim();
  if (!clean) return { ok: false, reason: 'Informe o nome do tamanho.' };
  if (doc.sizes.includes(clean)) return { ok: false, reason: 'Já existe um tamanho com esse nome.' };
  if (!color || !gradeColorChoices.includes(color)) return { ok: false, reason: 'Escolha uma cor.' };
  return { ok: true };
}

const colorsFor = (doc: PatternDocument, count: number): string[] => Array.from({ length: count }, (_, i) => doc.sizeColors[i] ?? '');

/** Adds a size after the largest one, with the colour chosen in the dialog. Returns the document as it was when the check fails. */
export function addSize(doc: PatternDocument, name: string, color: string | null): PatternDocument {
  if (!validateNewSize(doc, name, color).ok) return doc;
  return {
    ...doc,
    sizes: [...doc.sizes, name.trim()],
    sizeColors: [...colorsFor(doc, doc.sizes.length), color as string],
    baseSize: doc.sizes.length === 0 ? 0 : doc.baseSize,
  };
}

/** "Salvar" of the Editar Grade dialog: the new name must not be empty or belong to another size. */
export function validateSizeName(doc: Pick<PatternDocument, 'sizes'>, index: number, name: string): NewSizeCheck {
  const clean = name.trim();
  if (!clean) return { ok: false, reason: 'Informe o nome do tamanho.' };
  if (doc.sizes.some((size, i) => i !== index && size === clean)) return { ok: false, reason: 'Já existe um tamanho com esse nome.' };
  return { ok: true };
}

/** Renames a size; an empty name or one another size already has is refused. */
export function renameSize(doc: PatternDocument, index: number, name: string): PatternDocument {
  const clean = name.trim();
  if (doc.sizes[index] === undefined || doc.sizes[index] === clean || !validateSizeName(doc, index, clean).ok) return doc;
  return { ...doc, sizes: doc.sizes.map((size, i) => (i === index ? clean : size)) };
}

export function setBase(doc: PatternDocument, index: number): PatternDocument {
  if (doc.sizes[index] === undefined || doc.baseSize === index) return doc;
  return { ...doc, baseSize: index };
}

/**
 * Rebuilds the size list in a new order (`order[newIndex] = oldIndex`), carrying colours, base and per-size
 * values along. `pinColors` writes the palette colour of a size without a chosen one into doc.sizeColors,
 * because after a reorder the palette (which goes by position) would paint that size differently.
 */
function withSizeOrder(doc: PatternDocument, order: number[], pinColors: boolean): PatternDocument {
  const colorOf = (old: number) => doc.sizeColors[old] || (pinColors && old !== doc.baseSize ? sizeLineColors[old % sizeLineColors.length] : '');
  const colors = order.map(colorOf);
  while (colors.length > 0 && colors[colors.length - 1] === '') colors.pop();
  const keptBase = order.indexOf(doc.baseSize);
  // A removed base moves to the nearest size left (the larger one on a tie).
  const nearest = order.reduce((best, old, i) => (Math.abs(old - doc.baseSize) <= Math.abs(order[best] - doc.baseSize) ? i : best), 0);
  return {
    ...doc,
    sizes: order.map((old) => doc.sizes[old]),
    sizeColors: colors,
    baseSize: keptBase >= 0 ? keptBase : nearest,
    panels: doc.panels.map((panel) => ({ ...panel, gradeOffsets: remapOffsetColumns(panel.gradeOffsets, order) })),
  };
}

/** Drag handle of a row: moves size `from` to where size `to` is. */
export function reorderSizes(doc: PatternDocument, from: number, to: number): PatternDocument {
  if (from === to || doc.sizes[from] === undefined || doc.sizes[to] === undefined) return doc;
  const order = doc.sizes.map((_, i) => i);
  order.splice(to, 0, ...order.splice(from, 1));
  return withSizeOrder(doc, order, true);
}

/** "Remover Tam. Selecionados". A molde keeps at least one size, so removing all of them is refused. */
export function removeSizes(doc: PatternDocument, indexes: readonly number[]): PatternDocument {
  const doomed = new Set(indexes.filter((i) => doc.sizes[i] !== undefined));
  if (doomed.size === 0 || doomed.size >= doc.sizes.length) return doc;
  return withSizeOrder(doc, doc.sizes.flatMap((_, i) => (doomed.has(i) ? [] : [i])), false);
}

/** "Remover a Gradação": the molde becomes "Sem grade" and no panel moves between sizes any more. */
export function removeGrading(doc: PatternDocument): PatternDocument {
  return { ...doc, sizes: [], baseSize: 0, sizeColors: [], panels: doc.panels.map(clearPanelGrades) };
}

/** A name for a new size that is not taken yet ("Tamanho 5", "Tamanho 6"...). */
export function nextSizeName(doc: Pick<PatternDocument, 'sizes'>): string {
  let n = doc.sizes.length + 1;
  while (doc.sizes.includes(`Tamanho ${n}`)) n++;
  return `Tamanho ${n}`;
}
