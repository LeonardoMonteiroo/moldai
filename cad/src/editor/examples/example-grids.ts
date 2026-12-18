// The size grids of the welcome kit examples (the "Grades" column of the Moldes list).
import { type PatternDocument, type PatternPanel, emptyPatternDocument } from '../pattern-model';
import { layoutOnSheet } from './example-layout';

export interface GradeGrid {
  sizes: string[];
  baseSize: number;
}

/** "Sem grade": no sizes at all, the drawing is the only size. */
export const noGrade: GradeGrid = { sizes: [], baseSize: 0 };
export const gradePpToGg: GradeGrid = { sizes: ['PP', 'P', 'M', 'G', 'GG'], baseSize: 2 };

function evenSizes(first: number, last: number): string[] {
  const sizes: string[] = [];
  for (let size = first; size <= last; size += 2) sizes.push(String(size));
  return sizes;
}

/** 36, 38 ... 54, drawn in 42. */
export const grade36To54: GradeGrid = { sizes: evenSizes(36, 54), baseSize: 3 };
/** 36, 38 ... 56, drawn in 42. */
export const grade36To56: GradeGrid = { sizes: evenSizes(36, 56), baseSize: 3 };

/** The example molde's drawing: its panels laid out on the sheet, with the given grid. */
export function exampleDocumentOf(grid: GradeGrid, panels: PatternPanel[]): PatternDocument {
  return { ...emptyPatternDocument(), panels: layoutOnSheet(panels), sizes: [...grid.sizes], baseSize: grid.baseSize };
}
