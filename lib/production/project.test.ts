import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { seedPatternState } from "@/lib/editor/state";
import { cuttingOutline, rectanglePanel } from "@/cad/src/editor/pattern-model";
import { fromMoldAI } from "@/cad/src/editor/moldai-import";
import { SCALE } from "@/lib/draft/core";
import { draftGarment } from "@/lib/draft/engine/facade";
import { hasSelfIntersection } from "@/lib/draft/geometryPredicates";
import { SIZE_TABLE } from "@/lib/measurements";
import { projectCad, type Drawing } from "@/lib/cad/document";
import {
  emptyProduction,
  materialCosts,
  productionCommandSchema,
  productionSchema,
  sampleResult,
  type ProductionDraft,
} from "./model";
import { applyProductionCommand, productionProject } from "./project";
import { cutEstimate, suggestedMeasurements } from "./geometry";
import { productionPdf } from "./pdf";
import { buildTshirtFlats } from "./tshirtFlats";
import { flatsSchema } from "./model";

const t = (key: string) => key;
const now = "2026-12-17T12:00:00.000Z";
const pointId = "c8f7760e-ed2e-4a4e-8e30-64321c0e14b5";
const issueId = "52330ba4-ce8a-4d18-9456-2db5af5bc9e2";

function fixture(versionOffset = 0) {
  const panel = rectanglePanel("Frente", 40, 60, { x: 0, y: 0 });
  panel.allowances = [1, 1, 1, 1];
  const drawing: Drawing = {
    version: 2,
    panels: [
      {
        ...panel,
        notches: [],
        grades: [{ dx: 0, dy: 0 }, { dx: 2, dy: 0 }, null, null],
      },
    ],
    lines: [],
    texts: [],
    sizes: ["P", "M"],
    baseSize: 0,
    sizeColors: [],
    measures: [
      {
        id: "edge",
        name: "Barra",
        refs: [{ panelId: panel.id, edge: 0 }],
        manualValues: [null, null],
      },
    ],
  };
  const state = seedPatternState(t);
  return productionProject({
    ...state,
    pattern: {
      ...state.pattern,
      version: state.pattern.version + versionOffset,
      ...projectCad(drawing),
    },
    cad: {
      document: drawing,
      revision: 2,
      sourceVersion: state.pattern.version,
    },
  });
}

function issueDraft(): ProductionDraft {
  const draft = emptyProduction().draft;
  const front = {
    lines: [
      [
        { x: 20, y: 20 },
        { x: 60, y: 20 },
        { x: 60, y: 80 },
        { x: 20, y: 20 },
      ],
    ],
    callouts: [{ x: 40, y: 20, label: "Gola" }],
  };
  return {
    ...draft,
    measurements: [
      {
        id: pointId,
        name: "Largura do peito",
        method: "Meça de lateral a lateral.",
        tolerance: 1,
        values: [{ size: "M", cm: 53 }],
      },
    ],
    materials: [
      {
        id: crypto.randomUUID(),
        name: "Malha",
        unit: "m",
        quantity: 1,
        price: null,
        mainFabric: true,
      },
    ],
    construction: [
      {
        id: crypto.randomUUID(),
        area: "Lateral",
        seam: "Overloque",
        allowance: 1,
        finish: "Aberto",
      },
    ],
    flats: { front, back: front },
  };
}

describe("production workflow", () => {
  it("draws two closed T-shirt silhouettes with the actual difference in neckline depth", () => {
    const state = seedPatternState(t);
    const spec = {
      type: "tshirt",
      gender: "female",
      measurementOverrides: {},
      style: {},
    } as const;
    const { pieces } = draftGarment(spec, SIZE_TABLE.M, t);
    const views = flatsSchema.parse(
      buildTshirtFlats(
        {
          ...state.pattern,
          baseSize: "M",
          sizeTable: SIZE_TABLE,
          spec,
          pieces,
        },
        t,
        t,
      ),
    );
    for (const view of [views.front, views.back]) {
      const outline = view.lines[0];
      expect(outline[0]).toEqual(outline[outline.length - 1]);
      expect(hasSelfIntersection(outline.map(({ x, y }) => [x, y]))).toBe(
        false,
      );
      expect(view.callouts[0].x).toBe(150);
    }
    expect(views.front.callouts[0].y).toBeGreaterThan(views.back.callouts[0].y);
  });
  it("keeps real T-shirt cut contours simple when bringing 1 cm allowances into CAD", () => {
    const { pieces } = draftGarment(
      {
        type: "tshirt",
        gender: "female",
        measurementOverrides: {},
        style: {
          neckline: "round",
          necklineDepthCm: 7,
          sleeve: "short",
          stretch: "medium",
          collar: "band",
          seamAllowanceCm: 1,
        },
      },
      SIZE_TABLE.M,
      t,
    );
    const document = fromMoldAI({
      scale: SCALE,
      pieces,
      sizes: ["M"],
      baseSize: "M",
      seamAllowanceCm: 1,
    });
    expect(document.panels).toHaveLength(4);
    for (const panel of document.panels) {
      expect(panel.allowances.every((value) => value === 1)).toBe(true);
      expect(
        hasSelfIntersection(cuttingOutline(panel).map(({ x, y }) => [x, y])),
      ).toBe(false);
    }
  });
  it("rejects publication while the pattern has a recorded seam conflict", () => {
    const project = { ...fixture(), hasSeamConflict: true };
    expect(
      applyProductionCommand(
        null,
        project,
        {
          action: "issue",
          revision: 0,
          source: project.source,
          draft: issueDraft(),
        },
        issueId,
        now,
      ),
    ).toEqual({ error: "production_seam_conflict" });
  });
  it("issues a printable revision and keeps pilot targets stable after a new revision", async () => {
    const project = fixture();
    const draft = issueDraft();
    const issued = applyProductionCommand(
      null,
      project,
      { action: "issue", revision: 0, source: project.source, draft },
      issueId,
      now,
    );
    if (!("production" in issued)) throw new Error(issued.error);
    const nextProject = {
      ...project,
      source: { ...project.source, cadRevision: 3 },
    };
    const stale = applyProductionCommand(
      issued.production,
      nextProject,
      { action: "issue", revision: 1, source: project.source, draft },
      crypto.randomUUID(),
      now,
    );
    expect(stale).toEqual({ error: "production_conflict" });
    const sample = {
      issueId,
      size: "M",
      stage: "Piloto 1",
      notes: "Rever a lateral",
      photos: [],
      measurements: [{ pointId, measured: 51, correction: "Aumentar 2 cm" }],
    };
    const reviewed = applyProductionCommand(
      issued.production,
      nextProject,
      { action: "sample", revision: 1, sample },
      crypto.randomUUID(),
      now,
    );
    if (!("production" in reviewed)) throw new Error(reviewed.error);
    const stored = productionSchema.parse(
      JSON.parse(JSON.stringify(reviewed.production)),
    );
    const issue = stored.issues[0];
    expect(issue.source.cadRevision).toBe(2);
    expect(stored.samples[0].measurements[0].correction).toBe(
      sample.measurements[0].correction,
    );
    expect(sampleResult(issue, "M", sample.measurements[0])).toEqual({
      target: 53,
      tolerance: 1,
      difference: -2,
      within: false,
    });
    expect(
      sampleResult(issue, "M", { ...sample.measurements[0], measured: 52 })
        .within,
    ).toBe(true);
    expect(sampleResult(issue, "P", sample.measurements[0]).within).toBeNull();
    const pdf = await PDFDocument.load(await productionPdf(issue, t));
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it("reads graded CAD measurements and nests the real cut outline", () => {
    const project = fixture();
    expect(suggestedMeasurements(project, t, t)[0].values).toMatchObject([
      { size: "P", cm: 40, origin: { kind: "cad", source: project.source } },
      { size: "M", cm: 42, origin: { kind: "cad", source: project.source } },
    ]);
    expect(cutEstimate(project, 150, 1, t)).toBeGreaterThan(0.62);
    expect(cutEstimate(project, 45, 1, t)).toBeNull();
  });

  it("keeps reading the saved CAD drawing when the parametric version advances", () => {
    const project = fixture(1);
    expect(project.source).toEqual({ patternVersion: 1, cadRevision: 2 });
    expect(project.sizes).toEqual(["P", "M"]);
    expect(suggestedMeasurements(project, t, t)[0].values[1].cm).toBe(42);
  });

  it("uses actual fabric first and charges the main fabric once", () => {
    const draft = issueDraft();
    draft.consumption = {
      widthCm: 150,
      garments: 2,
      plannedMetres: 2,
      actualMetres: 2.4,
      pricePerMetre: 20,
    };
    draft.materials.push({
      id: crypto.randomUUID(),
      name: "Botão",
      unit: "unit",
      quantity: 2,
      price: 1.5,
      mainFabric: false,
    });
    expect(materialCosts(draft, 2.1)).toEqual({
      fabric: 24,
      materialsTotal: 3,
      total: 27,
    });
    expect(
      productionCommandSchema.safeParse({ action: "save", revision: 0, draft })
        .success,
    ).toBe(true);
    expect(
      productionCommandSchema.safeParse({
        action: "save",
        revision: 0,
        draft: { ...draft, consumption: { ...draft.consumption, widthCm: -1 } },
      }).success,
    ).toBe(false);
  });
});
