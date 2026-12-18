// Places the panels of an example inside the sheet (the print area starts at the table origin), so
// every piece is on the white paper when the molde is opened, as in the original editor. Pieces are
// packed in rows ("shelves"), tallest first, with a margin to the sheet edge and a gap between cutting
// lines. The panel list keeps its order; only the positions change.
import { roundVec } from '../pattern-geometry';
import { type PatternPanel, panelTableBounds } from '../pattern-model';

export const sheetMarginCm = 2;
export const panelGapCm = 2;
export const exampleSheetWidthCm = 100;
/** Sheet sizes of the examples are multiples of this, and never smaller than `minimumSheetSideCm`. */
export const sheetStepCm = 10;
export const minimumSheetSideCm = 100;

/** Moves each panel (cutting line included) to the first row of the sheet where it fits. */
export function layoutOnSheet(panels: PatternPanel[], sheetWidthCm = exampleSheetWidthCm): PatternPanel[] {
  const sizes = panels.map((panel) => {
    const box = panelTableBounds({ ...panel, position: { x: 0, y: 0 } });
    return { box, width: box.maxX - box.minX, height: box.maxY - box.minY };
  });
  // Tallest first keeps the rows tight; the stable sort keeps list order between equal heights.
  const order = sizes.map((_, index) => index).sort((a, b) => sizes[b].height - sizes[a].height);
  const rows: { y: number; height: number; nextX: number }[] = [];
  const positions = new Map<number, { x: number; y: number }>();
  for (const index of order) {
    const { width, height } = sizes[index];
    let row = rows.find((candidate) => candidate.nextX + width <= sheetWidthCm - sheetMarginCm);
    if (!row) {
      const last = rows[rows.length - 1];
      row = { y: last ? last.y + last.height + panelGapCm : sheetMarginCm, height, nextX: sheetMarginCm };
      rows.push(row);
    }
    positions.set(index, { x: row.nextX, y: row.y });
    row.nextX += width + panelGapCm;
  }
  return panels.map((panel, index) => {
    const spot = positions.get(index)!;
    return { ...panel, position: roundVec({ x: spot.x - sizes[index].box.minX, y: spot.y - sizes[index].box.minY }) };
  });
}

/** The smallest sheet (multiples of 10 cm, at least 100 x 100) that holds the panels with the margin. */
export function smallestSheetFor(panels: readonly PatternPanel[]): { width: number; height: number } {
  const boxes = panels.map(panelTableBounds);
  const fit = (content: number, floor: number) => Math.max(floor, Math.ceil((content + sheetMarginCm) / sheetStepCm) * sheetStepCm);
  return {
    width: fit(Math.max(0, ...boxes.map((box) => box.maxX)), minimumSheetSideCm),
    height: fit(Math.max(0, ...boxes.map((box) => box.maxY)), minimumSheetSideCm),
  };
}
