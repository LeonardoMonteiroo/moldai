import { z } from "zod";
import { SCALE } from "@/lib/draft/core";
import type { Pattern, Piece } from "@/lib/types";
const coordinate = z.number().finite().min(-1000000).max(1000000);
const point = z.object({ x: coordinate, y: coordinate });
const identifier = z.string().min(1).max(256);
const panel = z
  .object({
    id: identifier,
    name: z.string(),
    cutQuantity: z.number().int().min(0).max(100000).optional(),
    locked: z.boolean().optional(),
    hidden: z.boolean().optional(),
    foldEdge: z.number().int().nullable().optional(),
    grainAngle: z.number().finite().optional(),
    allowanceEnd: z.array(z.number().nullable()).optional(),
    grades: z
      .array(z.object({ dx: z.number(), dy: z.number() }).nullable())
      .optional(),
    gradeOffsets: z
      .array(z.array(z.object({ dx: z.number(), dy: z.number() }).nullable()))
      .optional(),
    position: point,
    points: z.array(point).min(3),
    pointIds: z.array(identifier.nullable()).optional(),
    curves: z.array(point.nullable()),
    allowances: z.array(z.number().finite()),
    notches: z.array(
      z
        .object({
          edge: z.number().int().nonnegative(),
          t: z.number().min(0).max(1),
          id: identifier.optional(),
        })
        .passthrough(),
    ),
  })
  .passthrough();
const linkedSeam = z.object({
  panelId: identifier,
  startId: identifier,
  endId: identifier,
  direction: z.union([z.literal(1), z.literal(-1)]),
  notchIds: z.array(identifier),
});
export const documentSchema = z.object({
  version: z.literal(2),
  panels: z
    .array(panel)
    .max(2000)
    .refine(
      (items) => new Set(items.map((p) => pieceId(p.id))).size === items.length,
    ),
  lines: z.array(
    z.object({ id: identifier, points: z.array(point).min(2) }).passthrough(),
  ),
  texts: z.array(
    z
      .object({ id: identifier, text: z.string(), position: point })
      .passthrough(),
  ),
  sizes: z.array(z.string()).max(500),
  baseSize: z.number().int().nonnegative(),
  sizeColors: z.array(z.string()),
  seamLinks: z
    .array(
      z
        .object({
          id: identifier,
          armhole: linkedSeam,
          sleeve: linkedSeam,
          easeMm: z.array(z.number().nonnegative()),
        })
        .refine(
          ({ armhole, sleeve, easeMm }) =>
            armhole.panelId !== sleeve.panelId &&
            armhole.notchIds.length === sleeve.notchIds.length &&
            easeMm.length === armhole.notchIds.length + 1,
        ),
    )
    .optional(),
  measures: z.array(
    z
      .object({
        id: identifier,
        refs: z.array(
          z.object({
            panelId: identifier,
            edge: z.number().int().nonnegative(),
          }),
        ),
        manualValues: z.array(z.number().nullable()),
      })
      .passthrough(),
  ),
});
export type Drawing = z.infer<typeof documentSchema>;
export type Panel = Drawing["panels"][number];
type Point = { x: number; y: number };

export const pieceId = (id: string) => id.replace(/^moldai:/, "");
export function bounds(points: Point[]) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const p of points) {
    left = Math.min(left, p.x);
    top = Math.min(top, p.y);
    right = Math.max(right, p.x);
    bottom = Math.max(bottom, p.y);
  }
  return { left, top, width: right - left, height: bottom - top };
}
const lerp = (a: Point, b: Point, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const xy = (p: Point) => p.x + " " + p.y;

// Pattern.pieces is the renderable projection of the CAD document. Translate
// the whole table together so negative positions fit the project viewport.
export function projectCad(doc: Drawing): Pick<Pattern, "pieces" | "viewBox"> {
  const world = doc.panels.flatMap((p) =>
    [...p.points, ...p.curves].flatMap((v) =>
      v ? [{ x: v.x + p.position.x, y: v.y + p.position.y }] : [],
    ),
  );
  const box = world.length
    ? bounds(world)
    : { left: 0, top: 0, width: 0, height: 0 };
  const pixels = (p: Point) => ({
    x: (p.x - box.left + 4) * SCALE,
    y: (p.y - box.top + 4) * SCALE,
  });
  const pieces = doc.panels.map((p): Piece => {
    const local = (v: Point) =>
      pixels({ x: p.position.x + v.x, y: p.position.y + v.y });
    const vertices = p.points.map(local);
    const curves = p.curves.map((c) => c && local(c));
    const next = (i: number) => vertices[(i + 1) % vertices.length];
    const d =
      "M " +
      xy(vertices[0]) +
      vertices
        .map((a, i) => {
          const b = next(i),
            q = curves[i];
          return q
            ? " C " +
                xy(lerp(a, q, 2 / 3)) +
                " " +
                xy(lerp(b, q, 2 / 3)) +
                " " +
                xy(b)
            : " L " + xy(b);
        })
        .join("") +
      " Z";
    const b = bounds(vertices);
    const label = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    const angle = ((p.grainAngle ?? 0) * Math.PI) / 180;
    const length = Math.min(b.width, b.height) * 0.2;
    const dx = Math.sin(angle) * length,
      dy = Math.cos(angle) * length;
    const notches = p.notches.flatMap(({ edge, t, icon }) => {
      const a = vertices[edge];
      if (!a) return [];
      const end = next(edge),
        q = curves[edge];
      const start = q ? lerp(a, q, t) : a,
        finish = q ? lerp(q, end, t) : end;
      const at = lerp(start, finish, t);
      const nx = finish.y - start.y,
        ny = start.x - finish.x,
        n = Math.hypot(nx, ny) || 1;
      return [
        {
          type:
            icon === "fused"
              ? ("double" as const)
              : icon === "triple"
                ? ("triple" as const)
                : ("single" as const),
          x1: at.x,
          y1: at.y,
          x2: at.x + (nx * 3) / n,
          y2: at.y + (ny * 3) / n,
        },
      ];
    });
    return {
      id: pieceId(p.id),
      name: p.name,
      qty: p.cutQuantity ?? 1,
      outline: { kind: "path", d },
      vertices,
      label,
      notches,
      grainline: {
        x1: label.x + dx,
        y1: label.y - dy,
        x2: label.x - dx,
        y2: label.y + dy,
      },
      ...(p.foldEdge != null && vertices[p.foldEdge]
        ? {
            foldEdge: [p.foldEdge, (p.foldEdge + 1) % vertices.length] as [
              number,
              number,
            ],
          }
        : {}),
      detailRows: [
        { label: "Largura", value: (b.width / SCALE).toFixed(2) + " cm" },
        { label: "Altura", value: (b.height / SCALE).toFixed(2) + " cm" },
      ],
    };
  });
  return {
    pieces,
    viewBox: { w: (box.width + 8) * SCALE, h: (box.height + 8) * SCALE },
  };
}
