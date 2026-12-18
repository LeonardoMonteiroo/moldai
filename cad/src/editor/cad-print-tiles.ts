// Paper sizes and how the print area is cut into pages. Lengths in centimetres, y grows downwards.
import { type PrintMargins, type PrintSettings, defaultMarginCm } from './cad-print-settings';

/** Sheet sizes in portrait, width × height (ISO 216 for A4/A3, US Letter for Carta). */
export const paperSizesCm = {
  a4: { width: 21, height: 29.7 },
  a3: { width: 29.7, height: 42 },
  letter: { width: 21.59, height: 27.94 },
} as const;

export interface PageLayout {
  pageWidth: number;
  pageHeight: number;
  margins: PrintMargins;
  /** The part of the page that carries the drawing. */
  printableWidth: number;
  printableHeight: number;
}

export interface PrintRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One page: `rect` is the slice of the print area it shows (smaller than a full page at the right and bottom edges). */
export interface PrintTile {
  /** 1-based, after blank pages were dropped (when they are). */
  pageNumber: number;
  column: number;
  row: number;
  rect: PrintRect;
}

const noMargins: PrintMargins = { top: 0, right: 0, bottom: 0, left: 0 };

export function effectiveMargins(settings: PrintSettings): PrintMargins {
  if (settings.paper === 'total') return noMargins;
  if (settings.customMargins) return settings.margins;
  return { top: defaultMarginCm, right: defaultMarginCm, bottom: defaultMarginCm, left: defaultMarginCm };
}

/** Page size before margins; "Dimensões Totais" is one page as big as the whole area. */
function pageSize(settings: PrintSettings, area: { width: number; height: number }): { width: number; height: number } {
  const margins = effectiveMargins(settings);
  switch (settings.paper) {
    case 'total':
      return { width: area.width, height: area.height };
    case 'plotter':
      // A plotter prints on a roll: fixed width, as long as the area needs (one strip per column).
      return { width: settings.plotterWidthCm, height: area.height + margins.top + margins.bottom };
    case 'custom':
      return orient(settings.customWidthCm, settings.customHeightCm, settings.orientation);
    default:
      return orient(paperSizesCm[settings.paper].width, paperSizesCm[settings.paper].height, settings.orientation);
  }
}

function orient(width: number, height: number, orientation: PrintSettings['orientation']) {
  return orientation === 'landscape' ? { width: height, height: width } : { width, height };
}

export function pageLayout(settings: PrintSettings, area: { width: number; height: number }): PageLayout {
  const margins = effectiveMargins(settings);
  const page = pageSize(settings, area);
  return {
    pageWidth: page.width,
    pageHeight: page.height,
    margins,
    printableWidth: page.width - margins.left - margins.right,
    printableHeight: page.height - margins.top - margins.bottom,
  };
}

/** Why the settings cannot print, or null. */
export function printProblem(settings: PrintSettings, area: { width: number; height: number }): string | null {
  const positive = (n: number) => Number.isFinite(n) && n > 0;
  if (settings.paper === 'plotter' && !positive(settings.plotterWidthCm)) return 'Informe a largura do plotter.';
  if (settings.paper === 'custom' && (!positive(settings.customWidthCm) || !positive(settings.customHeightCm))) return 'Informe a altura e a largura do papel.';
  const layout = pageLayout(settings, area);
  if (!(layout.printableWidth > 0) || !(layout.printableHeight > 0)) return 'As margens não deixam espaço para o desenho.';
  return null;
}

// Guards against 100 / 20 = 5.000000000000001 asking for an extra, empty column.
const ceilTolerance = 1e-9;

/** How many pages it takes to cover `length` with pages of `step`. */
export function pageCount(length: number, step: number): number {
  return Math.max(1, Math.ceil(length / step - ceilTolerance));
}

/**
 * Cuts the area (from 0,0) into pages left to right, then top to bottom. Pages with nothing on
 * them (`hasContent` false) are dropped unless `includeBlank`.
 */
export function planTiles(
  area: { width: number; height: number },
  layout: PageLayout,
  hasContent: (rect: PrintRect) => boolean,
  includeBlank: boolean,
): PrintTile[] {
  const columns = pageCount(area.width, layout.printableWidth);
  const rows = pageCount(area.height, layout.printableHeight);
  const tiles: PrintTile[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = column * layout.printableWidth;
      const y = row * layout.printableHeight;
      const rect = { x, y, width: Math.min(layout.printableWidth, area.width - x), height: Math.min(layout.printableHeight, area.height - y) };
      if (includeBlank || hasContent(rect)) tiles.push({ pageNumber: tiles.length + 1, column: column + 1, row: row + 1, rect });
    }
  }
  return tiles;
}
