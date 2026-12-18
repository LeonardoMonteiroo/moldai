// Tabela de Medidas: the molde's size names and which one is the base size (the one the panels are
// drawn in). Grade steps count from the base size, so the base index must always point at a size.
import type { PatternDocument } from './pattern-model';
import { removeSizes } from './pattern-sizes';

export function renameSize(doc: PatternDocument, index: number, name: string): PatternDocument {
  const clean = name.trim();
  if (!clean || doc.sizes[index] === undefined || doc.sizes[index] === clean) return doc;
  return { ...doc, sizes: doc.sizes.map((size, i) => (i === index ? clean : size)) };
}

/** Adds a size after the largest one. */
export function addSize(doc: PatternDocument, name: string): PatternDocument {
  const clean = name.trim();
  if (!clean) return doc;
  return { ...doc, sizes: [...doc.sizes, clean] };
}

/** Removes a size (a molde keeps at least one). The base size stays on the same size, or its neighbour when it is the one removed. */
export function removeSize(doc: PatternDocument, index: number): PatternDocument {
  // The same rule as "Remover Tam. Selecionados" of the Gradação tool, which also moves per-size values.
  return removeSizes(doc, [index]);
}

export function setBaseSize(doc: PatternDocument, index: number): PatternDocument {
  if (doc.sizes[index] === undefined || doc.baseSize === index) return doc;
  return { ...doc, baseSize: index };
}

/** A name for a new size that is not taken yet ("Tamanho 5", "Tamanho 6"...). */
export function nextSizeName(doc: PatternDocument): string {
  let n = doc.sizes.length + 1;
  while (doc.sizes.includes(`Tamanho ${n}`)) n++;
  return `Tamanho ${n}`;
}
