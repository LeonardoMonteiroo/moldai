import { z } from "zod";
import type { Pattern } from "@/lib/types";

export function hasTshirtFlat(pattern: Pattern) {
  const spec = pattern.spec;
  return (
    spec?.type === "tshirt" &&
    (spec.style.neckline ?? "round") === "round" &&
    (spec.style.sleeve ?? "short") === "short" &&
    (spec.style.collar === undefined ||
      spec.style.collar === "band" ||
      spec.style.collar === "none") &&
    ["body-front", "body-back", "sleeve"].every((id) =>
      pattern.pieces.some((piece) => piece.id === id),
    )
  );
}

const text = (length: number) =>
  z
    .string()
    .max(length)
    .refine((value) => !value.includes("\0"));
const name = text(160);
const amount = z.number().min(0).max(100_000);
const optionalAmount = amount.nullable();
const id = z.uuid();
const date = z.iso.datetime();
const sourceSchema = z.object({
  patternVersion: z.number().int(),
  cadRevision: z.number().int().nullable(),
});
export const photoSchema = z.object({
  mediaType: z.literal("image/jpeg"),
  base64: z.base64().min(4).max(360_000),
});
export const flatSchema = z.object({
  lines: z
    .array(
      z
        .array(
          z.object({
            x: z.number().min(0).max(300),
            y: z.number().min(0).max(300),
          }),
        )
        .min(2)
        .max(80),
    )
    .min(1)
    .max(35),
  callouts: z
    .array(
      z.object({
        x: z.number().min(0).max(300),
        y: z.number().min(0).max(300),
        label: name,
      }),
    )
    .max(12),
});
export const flatsSchema = z.object({ front: flatSchema, back: flatSchema });
export const briefingSchema = z.object({
  garment: name,
  silhouette: name,
  neckline: name,
  sleeves: name,
  length: name,
  details: text(1500),
  uncertainties: text(1500),
});
const measurementSchema = z.object({
  id,
  name,
  method: text(500),
  tolerance: optionalAmount,
  values: z
    .array(
      z.object({
        size: name,
        cm: optionalAmount,
        origin: z
          .object({ kind: z.enum(["cad", "pattern"]), source: sourceSchema })
          .optional(),
      }),
    )
    .max(100),
});
const materialSchema = z.object({
  id,
  name,
  unit: z.enum(["m", "kg", "unit"]),
  quantity: optionalAmount,
  price: optionalAmount,
  mainFabric: z.boolean().default(false),
});
const constructionSchema = z.object({
  id,
  area: name,
  seam: name,
  allowance: optionalAmount,
  finish: text(500),
});
export const productionDraftSchema = z.object({
  measurements: z.array(measurementSchema).max(40),
  materials: z.array(materialSchema).max(50),
  construction: z.array(constructionSchema).max(50),
  flats: flatsSchema.nullable(),
  briefing: briefingSchema.nullable(),
  consumption: z.object({
    widthCm: z.number().min(20).max(500),
    garments: z.number().int().min(1).max(250),
    plannedMetres: optionalAmount,
    actualMetres: optionalAmount,
    pricePerMetre: optionalAmount,
  }),
});
const issueSchema = z.object({
  id,
  issuedAt: date,
  source: sourceSchema,
  title: name,
  sizes: z.array(name).max(500),
  pieces: z.array(z.object({ name: name, quantity: amount })).max(2000),
  sheet: productionDraftSchema.omit({ briefing: true, consumption: true }),
});
const measuredSchema = z.object({
  pointId: id,
  measured: optionalAmount,
  correction: text(500),
});
export const sampleInputSchema = z.object({
  issueId: id,
  size: name,
  stage: name,
  notes: text(2000),
  measurements: z.array(measuredSchema).max(40),
  photos: z.array(photoSchema).max(3),
});
const sampleSchema = sampleInputSchema.extend({ id, createdAt: date });
export const productionSchema = z.object({
  revision: z.number().int().nonnegative(),
  draft: productionDraftSchema,
  issues: z.array(issueSchema).max(80),
  samples: z.array(sampleSchema).max(40),
});
const revision = z.number().int().nonnegative();
export const productionCommandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    revision,
    draft: productionDraftSchema,
  }),
  z.object({
    action: z.literal("issue"),
    revision,
    source: sourceSchema,
    draft: productionDraftSchema,
  }),
  z.object({
    action: z.literal("sample"),
    revision,
    sample: sampleInputSchema,
  }),
]);

export type Production = z.infer<typeof productionSchema>;
export type ProductionDraft = Production["draft"];
export type ProductionSource = z.infer<typeof sourceSchema>;
export type ProductionCommand = z.infer<typeof productionCommandSchema>;
export type ProductionIssue = z.infer<typeof issueSchema>;
export type SampleInput = z.infer<typeof sampleInputSchema>;
export type TechnicalFlat = z.infer<typeof flatSchema>;
export type Briefing = z.infer<typeof briefingSchema>;

export const emptyProduction = (): Production => ({
  revision: 0,
  issues: [],
  samples: [],
  draft: {
    measurements: [],
    materials: [],
    construction: [],
    flats: null,
    briefing: null,
    consumption: {
      widthCm: 150,
      garments: 1,
      plannedMetres: null,
      actualMetres: null,
      pricePerMetre: null,
    },
  },
});

export function sameSource(a: ProductionSource, b: ProductionSource) {
  return (
    a.patternVersion === b.patternVersion && a.cadRevision === b.cadRevision
  );
}

export function sampleResult(
  issue: ProductionIssue,
  size: string,
  entry: SampleInput["measurements"][number],
) {
  const point = issue.sheet.measurements.find(({ id }) => id === entry.pointId);
  const target = point?.values.find((value) => value.size === size)?.cm ?? null;
  const tolerance = point?.tolerance ?? null;
  const difference =
    target === null || entry.measured === null
      ? null
      : Math.round((entry.measured - target) * 100) / 100;
  return {
    target,
    tolerance,
    difference,
    within:
      difference === null || tolerance === null
        ? null
        : Math.abs(difference) <= tolerance,
  };
}

export function materialCosts(draft: ProductionDraft, estimate: number | null) {
  const { consumption, materials } = draft;
  const length =
    consumption.actualMetres ?? consumption.plannedMetres ?? estimate;
  const fabric =
    length === null ||
    consumption.pricePerMetre === null ||
    consumption.garments < 1
      ? null
      : (length * consumption.pricePerMetre) / consumption.garments;
  const entries = materials.filter(
    (item) => item.name.trim() && !item.mainFabric,
  );
  const materialsTotal = entries.some(
    (item) => item.price === null || item.quantity === null,
  )
    ? null
    : entries.reduce(
        (sum, item) => sum + (item.price ?? 0) * (item.quantity ?? 0),
        0,
      );
  return {
    fabric,
    materialsTotal,
    total:
      fabric === null || materialsTotal === null
        ? null
        : fabric + materialsTotal,
  };
}
