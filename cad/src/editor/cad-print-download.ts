// Saves generated PDFs through the browser's download (a Blob and a link; no server involved).
import { pdfStringToBytes } from './cad-print-pdf';

export interface PdfDownload {
  fileName: string;
  /** The PDF as a byte string (see cad-print-pdf.ts). */
  pdf: string;
}

/** Browsers only accept a few automatic downloads at once, so the files start a moment apart. */
const gapBetweenDownloadsMs = 400;

export function downloadPdfs(files: readonly PdfDownload[]): void {
  files.forEach((file, index) => {
    setTimeout(() => {
      const url = URL.createObjectURL(new Blob([pdfStringToBytes(file.pdf) as BlobPart], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = file.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, index * gapBetweenDownloadsMs);
  });
}
