import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PdfPage, buildPdf, pdfLiteral, pdfNumber, pdfStringToBytes } from './cad-print-pdf';

function samplePdf(pageCount: number): string {
  const pages = Array.from({ length: pageCount }, (_, i) => {
    const page = new PdfPage(21, 29.7);
    page.stroke([['m', 1, 1], ['l', 5, 1], ['c', 6, 2, 7, 3, 8, 4], ['h']], { color: [0, 0, 0], widthCm: 0.05, dash: i === 0 ? [0.3, 0.2] : null });
    page.text(1, 2, 'página (1)', 0.3);
    return page;
  });
  return buildPdf(pages, 'Molde Teste');
}

test('the file starts with %PDF- and ends with %%EOF', () => {
  const pdf = samplePdf(2);
  assert.ok(pdf.startsWith('%PDF-'));
  assert.ok(pdf.trimEnd().endsWith('%%EOF'));
});

test('there is one /Type /Page per page and the page tree counts them', () => {
  const pdf = samplePdf(3);
  assert.equal(pdf.match(/\/Type \/Page(?!s)/g)?.length, 3);
  assert.ok(pdf.includes('/Count 3'));
});

test('every xref offset points at its "N 0 obj" and startxref points at the xref table', () => {
  const pdf = samplePdf(2);
  const startxref = Number(/startxref\n(\d+)\n%%EOF/.exec(pdf)?.[1]);
  assert.equal(pdf.slice(startxref, startxref + 4), 'xref');
  const lines = pdf.slice(startxref).split('\n');
  const [first, count] = lines[1].split(' ').map(Number);
  assert.equal(first, 0);
  // 4 fixed objects + a page and a content stream per page.
  assert.equal(count, 1 + 4 + 2 * 2);
  for (let n = 1; n < count; n++) {
    const entry = lines[2 + n];
    assert.match(entry, /^\d{10} 00000 n $/);
    const offset = Number(entry.slice(0, 10));
    assert.equal(pdf.slice(offset, offset + `${n} 0 obj`.length), `${n} 0 obj`);
  }
  assert.ok(pdf.includes(`/Size ${count}`));
});

test('each content stream /Length matches its bytes', () => {
  const pdf = samplePdf(2);
  const streams = [...pdf.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)];
  assert.equal(streams.length, 2);
  for (const [, length, body] of streams) assert.equal(Number(length), body.length);
});

test('paths use m l c h S, dashes use d, and the page height flips y (PDF counts from the bottom)', () => {
  const pdf = samplePdf(2);
  const first = /stream\n([\s\S]*?)\nendstream/.exec(pdf)![1];
  assert.match(first, /\[8\.504 5\.669\] 0 d/);
  assert.match(first, /^0 0 0 RG\n1\.417 w\n/);
  const heightPt = 29.7 * (72 / 2.54);
  const cm = 72 / 2.54;
  assert.ok(first.includes(`${pdfNumber(cm)} ${pdfNumber(heightPt - cm)} m`));
  for (const op of [' l', ' c', '\nh', '\nS', 'BT', 'Tj', 'ET']) assert.ok(first.includes(op), `missing ${op}`);
  const second = pdf.split('endstream')[1];
  assert.ok(second.includes('[] 0 d'));
});

test('text is set in Helvetica with escaped parentheses and Latin-1 accents kept as single bytes', () => {
  const pdf = samplePdf(1);
  assert.ok(pdf.includes('/BaseFont /Helvetica'));
  assert.ok(pdf.includes('(página \\(1\\)) Tj'));
  assert.equal(pdfLiteral('a中b'), '(a?b)');
  const bytes = pdfStringToBytes(pdf);
  assert.equal(bytes.length, pdf.length);
  assert.deepEqual([...bytes.slice(0, 5)], [...'%PDF-'].map((c) => c.charCodeAt(0)));
});

test('numbers never use exponent notation', () => {
  assert.equal(pdfNumber(0.0000001), '0');
  assert.equal(pdfNumber(12.3456), '12.346');
  assert.equal(pdfNumber(5), '5');
  assert.equal(pdfNumber(-0.0001), '0');
});

test('a PDF without pages is refused', () => {
  assert.throws(() => buildPdf([], 'x'));
});
