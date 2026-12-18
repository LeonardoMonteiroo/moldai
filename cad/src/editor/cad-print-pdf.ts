// A minimal PDF writer, so printing needs no library. It writes pages of vector paths and Helvetica
// text, and returns the file as a "byte string": one character per byte (use pdfStringToBytes to save it).
// Pages are drawn in centimetres from the top-left corner; this file converts to PDF points (1/72 in).

export type PdfPathCommand =
  | ['m', number, number]
  | ['l', number, number]
  | ['c', number, number, number, number, number, number]
  | ['h'];

export interface PdfStroke {
  /** RGB, each 0..1. */
  color: [number, number, number];
  widthCm: number;
  /** On/off lengths in cm, or null for a solid line. */
  dash: number[] | null;
}

const pointsPerCm = 72 / 2.54;

/** Shortest decimal for a PDF number (never exponent notation, which PDF does not accept). */
export function pdfNumber(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  if (rounded === 0) return '0';
  return rounded.toFixed(3).replace(/\.?0+$/, '');
}

/** A literal string for the Helvetica WinAnsi font: Latin-1 letters are kept, anything else becomes "?". */
export function pdfLiteral(text: string): string {
  let out = '';
  for (const char of text.normalize('NFC')) {
    const code = char.codePointAt(0) ?? 63;
    if (code === 0x28 || code === 0x29 || code === 0x5c) out += `\\${char}`;
    else if (code < 32) out += ' ';
    else out += code <= 255 ? char : '?';
  }
  return `(${out})`;
}

/** One page: collects drawing operators. Sizes and coordinates are in cm, y grows downwards. */
export class PdfPage {
  readonly widthPt: number;
  readonly heightPt: number;
  private readonly ops: string[] = [];

  constructor(widthCm: number, heightCm: number) {
    this.widthPt = widthCm * pointsPerCm;
    this.heightPt = heightCm * pointsPerCm;
  }

  private px(x: number): string {
    return pdfNumber(x * pointsPerCm);
  }

  private py(y: number): string {
    return pdfNumber(this.heightPt - y * pointsPerCm);
  }

  /** Everything drawn until `restore()` is cut to this rectangle. */
  clip(x: number, y: number, width: number, height: number): void {
    this.ops.push('q', `${this.px(x)} ${this.py(y + height)} ${pdfNumber(width * pointsPerCm)} ${pdfNumber(height * pointsPerCm)} re W n`);
  }

  restore(): void {
    this.ops.push('Q');
  }

  stroke(commands: readonly PdfPathCommand[], style: PdfStroke): void {
    if (!commands.length) return;
    this.ops.push(
      `${style.color.map(pdfNumber).join(' ')} RG`,
      `${pdfNumber(style.widthCm * pointsPerCm)} w`,
      style.dash ? `[${style.dash.map((d) => pdfNumber(d * pointsPerCm)).join(' ')}] 0 d` : '[] 0 d',
    );
    for (const command of commands) {
      switch (command[0]) {
        case 'm':
        case 'l':
          this.ops.push(`${this.px(command[1])} ${this.py(command[2])} ${command[0]}`);
          break;
        case 'c':
          this.ops.push(`${this.px(command[1])} ${this.py(command[2])} ${this.px(command[3])} ${this.py(command[4])} ${this.px(command[5])} ${this.py(command[6])} c`);
          break;
        case 'h':
          this.ops.push('h');
          break;
      }
    }
    this.ops.push('S');
  }

  /** Text with its baseline starting at (x, y); `sizeCm` is the font size. */
  text(x: number, y: number, text: string, sizeCm: number, color: [number, number, number] = [0.2, 0.16, 0.25], scaleX: 1 | -1 = 1, scaleY: 1 | -1 = 1): void {
    // A mirrored label (Inverter) needs a text matrix; upright text keeps the plain Td.
    const place = scaleX === 1 && scaleY === 1 ? `${this.px(x)} ${this.py(y)} Td` : `${scaleX} 0 0 ${scaleY} ${this.px(x)} ${this.py(y)} Tm`;
    this.ops.push(`${color.map(pdfNumber).join(' ')} rg`, 'BT', `/F1 ${pdfNumber(sizeCm * pointsPerCm)} Tf`, place, `${pdfLiteral(text)} Tj`, 'ET');
  }

  content(): string {
    return this.ops.join('\n');
  }
}

/** The whole file. Objects: 1 catalog, 2 page tree, 3 font, 4 info, then a page and its content stream for each page. */
export function buildPdf(pages: readonly PdfPage[], title: string): string {
  if (!pages.length) throw new Error('A PDF needs at least one page.');
  const objects: string[] = [];
  const kids = pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ');
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push(`<< /Title ${pdfLiteral(title)} /Producer (Moldecraft) >>`);
  pages.forEach((page, i) => {
    const stream = page.content();
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfNumber(page.widthPt)} ${pdfNumber(page.heightPt)}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
    );
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  // The second header line holds bytes above 127 so that tools treat the file as binary.
  let file = '%PDF-1.4\n%âãÏÓ\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(file.length);
    file += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefAt = file.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries}`;
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return file;
}

/** The byte string as real bytes (a Blob built from the string itself would re-encode it as UTF-8). */
export function pdfStringToBytes(file: string): Uint8Array {
  const bytes = new Uint8Array(file.length);
  for (let i = 0; i < file.length; i++) bytes[i] = file.charCodeAt(i) & 0xff;
  return bytes;
}
