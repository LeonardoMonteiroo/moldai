// Turns the print settings into PDF files: cuts the print area into pages, draws the molde's content on
// each page (1 cm on the table is 1 cm on paper) and adds the name, page number and corner marks.
import { type PrintContent, buildPrintContent, contentTouches } from './cad-print-content';
import { type PdfPathCommand, PdfPage, buildPdf } from './cad-print-pdf';
import { type PrintSettings, selectedSizeIndices } from './cad-print-settings';
import { type PageLayout, type PrintTile, pageCount, pageLayout, planTiles, printProblem } from './cad-print-tiles';
import type { PatternDocument } from './pattern-model';

export interface PrintArea {
  width: number;
  height: number;
}

export interface PrintPlan {
  layout: PageLayout;
  tiles: PrintTile[];
  content: PrintContent;
}

/** More pages than this is almost surely a typo in the paper size or margins. */
export const maxPrintPages = 400;

const markArmCm = 0.25;
const markInk: [number, number, number] = [0.44, 0.41, 0.5];
const noteSizeCm = 0.28;
/** Keeps the header and the page note clear of the corner marks. */
const noteIndentCm = markArmCm + 0.15;

export function planPrint(doc: PatternDocument, settings: PrintSettings, area: PrintArea): PrintPlan {
  const layout = pageLayout(settings, area);
  const content = buildPrintContent(doc, settings);
  const tiles = planTiles(area, layout, (rect) => contentTouches(content, rect), settings.blankPages || settings.paper === 'total');
  return { layout, tiles, content };
}

/** What stops the print (settings that cannot work, nothing to print, too many pages), or null. */
export function printBlocker(doc: PatternDocument, settings: PrintSettings, area: PrintArea): string | null {
  const problem = printProblem(settings, area);
  if (problem) return problem;
  const { tiles, layout } = planPrint(doc, settings, area);
  if (!tiles.length) return 'Não há nada para imprimir com estas opções.';
  const total = pageCount(area.width, layout.printableWidth) * pageCount(area.height, layout.printableHeight);
  if (total > maxPrintPages) return 'São páginas demais: aumente o papel ou diminua a área de impressão.';
  return null;
}

function shifted(commands: readonly PdfPathCommand[], dx: number, dy: number): PdfPathCommand[] {
  return commands.map((c): PdfPathCommand => {
    if (c[0] === 'h') return c;
    if (c[0] === 'c') return ['c', c[1] + dx, c[2] + dy, c[3] + dx, c[4] + dy, c[5] + dx, c[6] + dy];
    return [c[0], c[1] + dx, c[2] + dy];
  });
}

function drawCornerMarks(page: PdfPage, left: number, top: number, width: number, height: number): void {
  const stroke = { color: markInk, widthCm: 0.02, dash: null };
  for (const [x, y] of [[left, top], [left + width, top], [left, top + height], [left + width, top + height]]) {
    page.stroke([['m', x - markArmCm, y], ['l', x + markArmCm, y]], stroke);
    page.stroke([['m', x, y - markArmCm], ['l', x, y + markArmCm]], stroke);
  }
}

function drawTile(plan: PrintPlan, tile: PrintTile, title: string, settings: PrintSettings): PdfPage {
  const { layout, content } = plan;
  const { margins } = layout;
  const page = new PdfPage(layout.pageWidth, layout.pageHeight);
  const dx = margins.left - tile.rect.x;
  const dy = margins.top - tile.rect.y;
  page.clip(margins.left, margins.top, tile.rect.width, tile.rect.height);
  for (const path of content.paths) {
    if (!contentTouches({ paths: [path], labels: [] }, tile.rect)) continue;
    page.stroke(shifted(path.commands, dx, dy), path.stroke);
  }
  for (const label of content.labels) {
    if (!contentTouches({ paths: [], labels: [label] }, tile.rect)) continue;
    page.text(label.x + dx, label.y + dy, label.text, label.sizeCm, label.color, label.scaleX, label.scaleY);
  }
  page.restore();
  if (settings.showName) page.text(margins.left + noteIndentCm, Math.max(margins.top - 0.12, noteSizeCm + 0.1), title, noteSizeCm);
  if (plan.tiles.length > 1) {
    drawCornerMarks(page, margins.left, margins.top, tile.rect.width, tile.rect.height);
    const note = `página ${tile.pageNumber} de ${plan.tiles.length} (coluna ${tile.column}, linha ${tile.row})`;
    page.text(margins.left + noteIndentCm, layout.pageHeight - Math.max(margins.bottom - 0.12, 0.12), note, noteSizeCm, markInk);
  }
  return page;
}

/** The PDF (as a byte string, see cad-print-pdf.ts) for these settings; null when there is nothing to print. */
export function renderPrintPdf(doc: PatternDocument, settings: PrintSettings, area: PrintArea, title: string): string | null {
  if (printBlocker(doc, settings, area)) return null;
  const plan = planPrint(doc, settings, area);
  return buildPdf(plan.tiles.map((tile) => drawTile(plan, tile, title, settings)), title);
}

export interface PrintFile {
  /** Added to the molde's name: empty, or the size's name when printing one file per size. */
  suffix: string;
  settings: PrintSettings;
}

/** One file with every selected size, or one file per selected size with "Exportar individualmente". */
export function planPrintFiles(doc: PatternDocument, settings: PrintSettings): PrintFile[] {
  const sizes = selectedSizeIndices(settings, doc.sizes.length);
  if (!settings.individually || !sizes.length) return [{ suffix: '', settings: { ...settings, sizes } }];
  return sizes.map((size) => ({ suffix: doc.sizes[size], settings: { ...settings, sizes: [size] } }));
}
