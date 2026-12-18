import { panelMarks } from './cad-render';
import { type PatternDocument, cuttingOutline, sewingOutline, toTable } from './pattern-model';
import type { Vec } from './pattern-geometry';

// Millimetres in the file and an upward Y axis. The layer names are the same
// ones recognised by the MoldAI DXF importer.
export function patternToDxf(doc: PatternDocument): string {
  const records: string[] = [];
  const group = (code: number, value: number | string) => records.push(String(code), String(value));
  const coordinate = (value: number) => Number((value * 10).toFixed(4));

  function polyline(points: readonly Vec[], layer: string, closed: boolean) {
    if (points.length < 2) return;
    group(0, 'LWPOLYLINE');
    group(100, 'AcDbEntity');
    group(8, layer);
    group(100, 'AcDbPolyline');
    group(90, points.length);
    group(70, closed ? 1 : 0);
    for (const point of points) {
      group(10, coordinate(point.x));
      group(20, coordinate(-point.y));
    }
  }

  function line(mark: { x1: number; y1: number; x2: number; y2: number }, layer: string) {
    group(0, 'LINE');
    group(100, 'AcDbEntity');
    group(8, layer);
    group(100, 'AcDbLine');
    group(10, coordinate(mark.x1));
    group(20, coordinate(-mark.y1));
    group(11, coordinate(mark.x2));
    group(21, coordinate(-mark.y2));
  }

  function text(content: string, at: Vec, height: number) {
    group(0, 'TEXT');
    group(100, 'AcDbEntity');
    group(8, 'TEXTO');
    group(100, 'AcDbText');
    group(10, coordinate(at.x));
    group(20, coordinate(-at.y));
    group(40, coordinate(height));
    group(1, content.replace(/[\r\n]+/g, ' '));
    group(100, 'AcDbText');
  }

  group(0, 'SECTION'); group(2, 'HEADER');
  group(9, '$ACADVER'); group(1, 'AC1021');
  group(9, '$INSUNITS'); group(70, 4);
  group(0, 'ENDSEC');
  group(0, 'SECTION'); group(2, 'ENTITIES');
  for (const panel of doc.panels.filter(panel => !panel.hidden)) {
    const marks = panelMarks(panel);
    polyline(toTable(panel, cuttingOutline(panel)), 'CONTORNO', true);
    if (marks.showSewLine) polyline(toTable(panel, sewingOutline(panel).points), 'COSTURA', true);
    line(marks.grain, 'GRAINLINE');
    for (const notch of marks.notches) line(notch, 'PIQUE');
    text(panel.name, marks.label, 0.8);
  }
  for (const entry of doc.lines) polyline(entry.points, 'INTERNO', entry.closed);
  for (const label of doc.texts) text(label.text, label.position, label.size);
  group(0, 'ENDSEC'); group(0, 'EOF');
  return records.join('\n') + '\n';
}
