import { documentSchema, type Drawing } from "@/lib/cad/document";
import type { PatternState } from "@/lib/types";
import {
  emptyProduction,
  sameSource,
  type Production,
  type ProductionCommand,
} from "./model";

export function productionProject(state: PatternState) {
  const { pattern, cad } = state;
  const parsed = cad && documentSchema.safeParse(cad.document);
  const drawing: Drawing | null = parsed?.success ? parsed.data : null;
  const hasCad = Boolean(drawing?.panels.length);
  const sizes = hasCad && drawing?.sizes.length ? drawing.sizes : pattern.sizes;
  const baseSize =
    hasCad && drawing
      ? (drawing.sizes[drawing.baseSize] ?? pattern.baseSize)
      : pattern.baseSize;
  return {
    pattern,
    drawing,
    sizes: [
      ...new Set(
        (sizes.length ? sizes : [baseSize]).map((size) => size.slice(0, 160)),
      ),
    ],
    baseSize,
    hasSeamConflict: state.conflict !== null,
    source: {
      patternVersion: pattern.version,
      cadRevision: cad?.revision ?? null,
    },
    pieces: pattern.pieces.map((piece) => ({
      name: piece.name.slice(0, 160),
      quantity: piece.qty,
    })),
  };
}

export type ProductionProject = ReturnType<typeof productionProject>;
export type ProductionWorkspace = {
  project: ProductionProject;
  production: Production;
};
type CommandResult =
  | { production: Production }
  | {
      error:
        | "production_conflict"
        | "production_seam_conflict"
        | "bad_body"
        | "production_limit"
        | "production_no_pieces";
    };

export function applyProductionCommand(
  previous: Production | null,
  project: ProductionProject,
  command: ProductionCommand,
  id: string,
  now: string,
): CommandResult {
  const current = previous ?? emptyProduction();
  if (current.revision !== command.revision)
    return { error: "production_conflict" } as const;
  const next = { ...current, revision: current.revision + 1 };
  if (command.action === "sample") {
    const sample = command.sample;
    const issue = current.issues.find((item) => item.id === sample.issueId);
    if (
      !issue ||
      !issue.sizes.includes(sample.size) ||
      !sample.stage.trim() ||
      sample.measurements.some(
        (row) =>
          !issue.sheet.measurements.some((point) => point.id === row.pointId),
      ) ||
      new Set(sample.measurements.map((row) => row.pointId)).size !==
        sample.measurements.length
    ) {
      return { error: "bad_body" } as const;
    }
    if (current.samples.length >= 40)
      return { error: "production_limit" } as const;
    next.samples = [{ ...sample, id, createdAt: now }, ...current.samples];
  } else {
    next.draft = command.draft;
    if (command.action === "issue") {
      if (!sameSource(project.source, command.source))
        return { error: "production_conflict" } as const;
      if (!project.pieces.length)
        return { error: "production_no_pieces" } as const;
      if (project.hasSeamConflict)
        return { error: "production_seam_conflict" } as const;
      if (current.issues.length >= 80)
        return { error: "production_limit" } as const;
      const { measurements, materials, construction, flats } = next.draft;
      next.issues = [
        {
          id,
          issuedAt: now,
          source: project.source,
          title: project.pattern.name,
          sizes: project.sizes,
          pieces: project.pieces,
          sheet: { measurements, materials, construction, flats },
        },
        ...current.issues,
      ];
    }
  }
  return { production: next };
}
