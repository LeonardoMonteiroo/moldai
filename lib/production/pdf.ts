import type { Translate } from "@/lib/i18n/translate";
import type { ProductionIssue, TechnicalFlat } from "./model";

export async function productionPdf(issue: ProductionIssue, t: Translate) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.11, 0.11, 0.1);
  const width = 595;
  const height = 842;
  const margin = 48;
  const supported = new Set(font.getCharacterSet());
  const clean = (value: string) =>
    Array.from(value.replace(/\s+/g, " "))
      .map((char) => (supported.has(char.codePointAt(0)!) ? char : "?"))
      .join("");
  const format = (value: number | null) =>
    value === null
      ? t("missing")
      : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(
          value,
        );
  let page = pdf.addPage([width, height]);
  let cursor = height - margin;
  function reserve(space: number) {
    if (cursor - space >= margin) return;
    page = pdf.addPage([width, height]);
    cursor = height - margin;
  }
  function line(value: string, size = 10, heading = false) {
    const typeface = heading ? bold : font;
    let segment = "";
    for (const word of clean(value).split(" ")) {
      const joined = segment ? `${segment} ${word}` : word;
      if (typeface.widthOfTextAtSize(joined, size) <= width - margin * 2) {
        segment = joined;
        continue;
      }
      if (segment) draw(segment);
      segment = "";
      for (const char of word) {
        if (
          typeface.widthOfTextAtSize(segment + char, size) >
          width - margin * 2
        ) {
          draw(segment);
          segment = "";
        }
        segment += char;
      }
    }
    if (segment) draw(segment);

    function draw(content: string) {
      reserve(size + 5);
      page.drawText(content, {
        x: margin,
        y: cursor - size,
        font: typeface,
        size,
        color: ink,
      });
      cursor -= size + 5;
    }
  }
  function heading(value: string) {
    reserve(42);
    cursor -= 12;
    line(value, 12, true);
  }
  line(issue.title, 19, true);
  line(t("pdfTitle"), 13, true);
  line(
    issue.source.cadRevision === null
      ? t("patternSource", { version: issue.source.patternVersion })
      : t("cadSource", {
          version: issue.source.patternVersion,
          cad: issue.source.cadRevision,
        }),
  );
  line(
    `${t("issuedOn", { date: new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(issue.issuedAt)) })} · ${issue.id.slice(0, 8)}`,
  );
  heading(t("pieces"));
  for (const piece of issue.pieces) line(`${piece.name} · ${piece.quantity}×`);
  if (issue.sheet.measurements.length) {
    heading(t("measurements"));
    for (const row of issue.sheet.measurements) {
      reserve(60);
      line(
        `${row.name} · ${t("tolerance")} ${format(row.tolerance)}`,
        10,
        true,
      );
      if (row.method) line(row.method);
      line(
        issue.sizes
          .map(
            (size) =>
              `${size}: ${format(row.values.find((value) => value.size === size)?.cm ?? null)}`,
          )
          .join("   |   "),
      );
    }
  }
  if (issue.sheet.materials.length) {
    heading(t("materials"));
    for (const row of issue.sheet.materials)
      line(`${row.name} · ${format(row.quantity)} ${t(`units.${row.unit}`)}`);
  }
  if (issue.sheet.construction.length) {
    heading(t("construction"));
    for (const row of issue.sheet.construction) {
      line(
        [
          row.area,
          row.seam,
          row.allowance === null
            ? ""
            : t("cm", { value: format(row.allowance) }),
          row.finish,
        ]
          .filter(Boolean)
          .join(" · "),
      );
    }
  }
  if (issue.sheet.flats) {
    drawFlat(t("front"), issue.sheet.flats.front);
    drawFlat(t("back"), issue.sheet.flats.back);
  }
  return pdf.save();

  function drawFlat(title: string, flat: TechnicalFlat) {
    reserve(275);
    heading(title);
    const factor = 0.75;
    const y = cursor - 4;
    const point = ({ x, y: offsetY }: { x: number; y: number }) => ({
      x: margin + x * factor,
      y: y - offsetY * factor,
    });
    for (const polyline of flat.lines) {
      for (let i = 1; i < polyline.length; i++)
        page.drawLine({
          start: point(polyline[i - 1]),
          end: point(polyline[i]),
          thickness: 0.8,
          color: ink,
        });
    }
    flat.callouts.forEach((callout, index) => {
      const at = point(callout);
      page.drawCircle({ ...at, size: 7, color: ink });
      page.drawText(String(index + 1), {
        x: at.x - (index < 9 ? 2 : 4),
        y: at.y - 2.5,
        size: 7,
        font: bold,
        color: rgb(1, 1, 1),
      });
    });
    cursor -= 232;
    flat.callouts.forEach((callout, index) =>
      line(`${index + 1}. ${callout.label}`),
    );
  }
}
