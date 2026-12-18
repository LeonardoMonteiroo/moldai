import {
  createPanel,
  emptyPatternDocument,
} from "../../cad/src/editor/pattern-model";
import { closestOnSegment } from "../../cad/src/editor/pattern-geometry";
import type { DxfDocument } from "./dxf";
import type { LayerRole } from "./types";

// Preserve the sheet layout, flipping DXF's upward Y once for the CAD table.
export function toCad(
  doc: DxfDocument,
  roles: Record<string, LayerRole>,
  names: Record<string, string>,
  scale: number,
) {
  if (doc.truncated || !Number.isFinite(scale) || scale <= 0)
    throw new Error("Invalid DXF");
  const drawing = emptyPatternDocument();
  const point = ([x, y]: [number, number]) => ({ x: x * scale, y: -y * scale });
  const same = (a: ReturnType<typeof point>, b: ReturnType<typeof point>) =>
    Math.hypot(a.x - b.x, a.y - b.y) < 1e-7;
  const marks: Array<{
    role: "grain" | "notch";
    a: ReturnType<typeof point>;
    b: ReturnType<typeof point>;
  }> = [];
  let edges = 0;
  doc.entities.forEach((entity, index) => {
    const role = roles[entity.layer];
    if (!role || role === "ignore" || entity.kind === "text") return;
    const raw =
      entity.kind === "polyline" ? entity.vertices : [entity.a, entity.b];
    const points = raw
      .map(point)
      .filter((p, i, list) => !i || !same(p, list[i - 1]));
    if (points.length < 2) return;
    const closed = entity.kind === "polyline" && entity.closed;
    if (closed && same(points[0], points[points.length - 1])) points.pop();
    if (role === "cut" && closed) {
      if (points.length < 3) throw new Error("Degenerate outline");
      const x = Math.min(...points.map((p) => p.x)),
        y = Math.min(...points.map((p) => p.y));
      const panel = createPanel(
        names[index] || "Painel " + (drawing.panels.length + 1),
        points.map((p) => ({ x: p.x - x, y: p.y - y })),
        { x, y },
      );
      panel.id = "dxf-" + index;
      drawing.panels.push(panel);
      edges += points.length;
    } else if ((role === "grain" || role === "notch") && points.length === 2) {
      marks.push({ role, a: points[0], b: points[1] });
    } else {
      drawing.lines.push({
        kind: "line",
        id: "trace-" + index,
        points,
        closed,
        smooth: false,
      });
    }
  });
  if (!drawing.panels.length || edges * marks.length > 10000000)
    throw new Error("Invalid or oversized DXF");
  for (const { role, a, b } of marks) {
    let best = Infinity,
      edge = 0,
      t = 0;
    let target: (typeof drawing.panels)[number] | undefined;
    for (const panel of drawing.panels) {
      const local = (p: typeof a) => ({
        x: p.x - panel.position.x,
        y: p.y - panel.position.y,
      });
      const start = local(a),
        end = local(b);
      const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
      let inside = false;
      for (let i = 0; i < panel.points.length; i++) {
        const p = panel.points[i],
          q = panel.points[(i + 1) % panel.points.length];
        if (role === "grain") {
          if (
            p.y > middle.y !== q.y > middle.y &&
            middle.x < ((q.x - p.x) * (middle.y - p.y)) / (q.y - p.y) + p.x
          )
            inside = !inside;
        } else
          for (const tip of [start, end]) {
            const hit = closestOnSegment(tip, p, q);
            if (hit.distance < best && hit.distance <= 0.25) {
              best = hit.distance;
              target = panel;
              edge = i;
              t = hit.t;
            }
          }
      }
      if (inside) {
        target = panel;
        break;
      }
    }
    if (!target)
      drawing.lines.push({
        kind: "line",
        id: "mark-" + drawing.lines.length,
        points: [a, b],
        closed: false,
        smooth: false,
      });
    else if (role === "grain")
      target.grainAngle = (Math.atan2(a.x - b.x, b.y - a.y) * 180) / Math.PI;
    else target.notches.push({ edge, t });
  }
  const left = Math.min(...drawing.panels.map((p) => p.position.x)),
    top = Math.min(...drawing.panels.map((p) => p.position.y));
  for (const p of [
    ...drawing.panels.map((p) => p.position),
    ...drawing.lines.flatMap((l) => l.points),
  ]) {
    p.x -= left;
    p.y -= top;
  }
  return drawing;
}
