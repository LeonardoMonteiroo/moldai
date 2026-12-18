import { normalizePanel, cuttingOutline } from "@/cad/src/editor/pattern-model";
import { edgeLengthInSize } from "@/cad/src/editor/cad-measure-math";
import { reflectAcross } from "@/cad/src/editor/pattern-geometry";
import { bounds } from "@/lib/cad/document";
import { buildEaseReport } from "@/lib/draft/easeReport";
import { buildExportModel } from "@/lib/export/model";
import {
  cutInstancesFromModel,
  layoutLengthCm,
  packAuto,
  type CutInstance,
} from "@/lib/export/cutplan";
import type { Translate } from "@/lib/i18n/translate";
import type { ProductionProject } from "./project";

export function cutEstimate(
  project: ProductionProject,
  width: number,
  garments: number,
  t: Translate,
) {
  if (
    !project.pieces.length ||
    !Number.isInteger(garments) ||
    garments < 1 ||
    garments > 250 ||
    width < 20 ||
    width > 500
  )
    return null;
  try {
    let one: CutInstance[];
    if (project.drawing?.panels.length) {
      const panels = project.drawing.panels
        .map((panel) =>
          normalizePanel({
            ...panel,
            allowances: panel.allowances,
            cutQuantity: panel.cutQuantity ?? 1,
          }),
        )
        .filter((panel) => !panel.hidden && panel.cutQuantity > 0);
      if (
        panels.reduce((sum, panel) => sum + panel.cutQuantity, 0) * garments >
        2500
      )
        return null;
      one = panels.flatMap((panel) => {
        const angle = (-panel.grainAngle * Math.PI) / 180;
        const outline = cuttingOutline(panel);
        const fold = panel.foldEdge;
        const start = fold === null ? undefined : panel.points[fold];
        const end =
          fold === null
            ? undefined
            : panel.points[(fold + 1) % panel.points.length];
        const unfolded =
          start && end
            ? [
                ...outline,
                ...outline.map((point) => reflectAcross(point, start, end)),
              ]
            : outline;
        const points = unfolded.map(({ x, y }) => ({
          x: x * Math.cos(angle) - y * Math.sin(angle),
          y: x * Math.sin(angle) + y * Math.cos(angle),
        }));
        const box = bounds(points);
        if (!Number.isFinite(box.width) || !Number.isFinite(box.height))
          throw new Error("Invalid cutting outline");
        return Array.from({ length: panel.cutQuantity }, (_, index) => ({
          id: `${panel.id}:${index}`,
          name: panel.name,
          widthCm: box.width,
          heightCm: box.height,
          outline: { start: { x: 0, y: 0 }, segs: [] },
          originCm: { x: 0, y: 0 },
        }));
      });
    } else {
      const model = buildExportModel(project.pattern, t, project.baseSize);
      if (
        model.pieces.reduce((sum, piece) => sum + piece.qty, 0) * garments >
        2500
      )
        return null;
      one = cutInstancesFromModel(model);
    }
    if (!one.length) return null;
    const instances = Array.from({ length: garments }, (_, copy) =>
      one.map((item) => ({ ...item, id: `${copy}:${item.id}` })),
    ).flat();
    const layout = packAuto(instances, width);
    return layout.overflow ? null : layoutLengthCm(layout.placed) / 100;
  } catch {
    return null;
  }
}

export function suggestedMeasurements(
  project: ProductionProject,
  t: Translate,
  labels: Translate,
) {
  const { drawing, sizes, pattern } = project;
  if (drawing?.panels.length) {
    const panels = new Map(
      drawing.panels.map((panel) => [panel.id, normalizePanel(panel)]),
    );
    return drawing.measures.slice(0, 40).flatMap((row) => {
      const name = typeof row.name === "string" ? row.name.slice(0, 160) : "";
      if (
        !name ||
        row.refs.some((ref) => !panels.get(ref.panelId)?.points[ref.edge])
      )
        return [];
      return [
        {
          name,
          method: "",
          values: sizes.slice(0, 100).map((size) => {
            const index = Math.max(0, drawing.sizes.indexOf(size));
            const length = row.refs.reduce(
              (total, ref) =>
                total +
                edgeLengthInSize(
                  panels.get(ref.panelId)!,
                  ref.edge,
                  index,
                  drawing,
                ),
              0,
            );
            const manualValue = row.manualValues[index] ?? null;
            const value = row.refs.length
              ? length + (manualValue ?? 0)
              : manualValue;
            return {
              size,
              origin: { kind: "cad" as const, source: project.source },
              cm:
                value === null || value < 0 || value > 100_000
                  ? null
                  : Math.round(value * 100) / 100,
            };
          }),
        },
      ];
    });
  }
  if (!pattern.spec) return [];
  const bySize = sizes.slice(0, 100).map((size) => ({
    size,
    report: buildEaseReport({ ...pattern, baseSize: size }, t),
  }));
  return (["bust", "waist", "hip"] as const).flatMap((point) => {
    const values = bySize.map(({ size, report }) => ({
      size,
      origin: { kind: "pattern" as const, source: project.source },
      cm:
        report?.girths.find((entry) => entry.girth === point)?.finishedCm ??
        null,
    }));
    return values.some(({ cm }) => cm !== null)
      ? [
          {
            name: labels(`girth.${point}`),
            method: labels("girthMethod"),
            values,
          },
        ]
      : [];
  });
}
