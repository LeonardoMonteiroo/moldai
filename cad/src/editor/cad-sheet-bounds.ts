// The sheet of the molde: the print area (Largura × Altura da Impressão) laid from the table origin.
// The editor draws it white on the grey table, and "Centraliza a folha" fits it on screen.

/** Print area when the molde has none saved, in cm (the original's default "Quadro de Digitalização"). */
export const fallbackPrintSizeCm = { width: 100, height: 150 };

export interface SheetSize {
  width: number;
  height: number;
}

/** The print area in cm; any missing or non-positive side falls back to the default. */
export function printSheetSize(pattern: { printWidthCm?: number; printHeightCm?: number } | undefined): SheetSize {
  const width = Number(pattern?.printWidthCm);
  const height = Number(pattern?.printHeightCm);
  return {
    width: width > 0 ? width : fallbackPrintSizeCm.width,
    height: height > 0 ? height : fallbackPrintSizeCm.height,
  };
}
