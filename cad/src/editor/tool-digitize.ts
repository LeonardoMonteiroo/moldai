// Digitalização de Painéis: how big a photo of a paper molde is placed on the table.

/** 96 dpi: a page scanned at screen resolution comes in at its real size. */
const imagePixelsPerCm = 37.8;
/** Photos from a phone are thousands of pixels wide; they are scaled down to fit a table this wide. */
const largestImageSideCm = 150;

export function backgroundImageSizeCm(widthPx: number, heightPx: number): { width: number; height: number } {
  if (!(widthPx > 0) || !(heightPx > 0)) return { width: 0, height: 0 };
  const width = widthPx / imagePixelsPerCm;
  const height = heightPx / imagePixelsPerCm;
  const shrink = Math.min(1, largestImageSideCm / Math.max(width, height));
  return { width: Math.round(width * shrink * 10) / 10, height: Math.round(height * shrink * 10) / 10 };
}
