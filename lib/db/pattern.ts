import type { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { documentSchema, projectCad } from "@/lib/cad/document";
import { seedPatternState } from "@/lib/editor/state";
import { buildThumbnailSvg } from "@/lib/editor/thumbnail";
import { apiError, ERROR_STATUS } from "@/lib/api/errors";
import { reportError } from "@/lib/observability/report";
import { PatternStateSchema } from "@/lib/schemas/pattern";
import {
  MAX_PATTERNS_LISTED,
  type GarmentType,
  type PatternState,
} from "@/lib/types";
import type { Translate } from "@/lib/i18n/translate";
import {
  emptyProduction,
  productionSchema,
  type ProductionCommand,
} from "@/lib/production/model";
import {
  applyProductionCommand,
  productionProject,
} from "@/lib/production/project";

type Tx = Prisma.TransactionClient;

// The timeout needs to cover the AI call (proposeGarment ~5–12s), which runs
// INSIDE the transaction — Prisma's 5s default would time out. Holding the
// lock during the AI call is intentional: it's what serializes the user's requests.
export const TX_OPTS = { timeout: 30_000, maxWait: 10_000 } as const;

// #58: used to be a bare assertion (`data as unknown as PatternState`) that
// trusted the stored blob's shape unconditionally. A row whose `sizeTable`
// no longer has a key under `baseSize` (or any other structural drift) now
// fails to parse and returns null instead of feeding NaN geometry to every
// consumer downstream -- see lib/schemas/pattern.ts's PatternStateSchema.
function toState(
  patternId: string,
  data: Prisma.JsonValue,
): PatternState | null {
  const result = PatternStateSchema.safeParse(data);
  if (!result.success) {
    reportError("db.pattern.parse", result.error, { patternId });
    return null;
  }
  // #216: seedPattern() bakes a placeholder `id: "demo"` into the blob, and
  // nothing ever rewrote it -- every consumer of PatternState.pattern.id
  // (the editor footer's export/versions links, ExportShell's back link)
  // inherited that placeholder instead of the row's real id. This is the one
  // place every blob becomes a typed PatternState, so it's the one place
  // that can guarantee pattern.id always matches the row it was read from.
  const drawing =
    result.data.cad && documentSchema.safeParse(result.data.cad.document);
  const projection =
    drawing?.success &&
    (drawing.data.panels.length || !result.data.pattern.pieces.length)
      ? projectCad(drawing.data)
      : {};
  return {
    ...result.data,
    pattern: { ...result.data.pattern, ...projection, id: patternId },
  };
}

export function patternNotFound(): NextResponse {
  return apiError("pattern_not_found", ERROR_STATUS.pattern_not_found);
}

// Locks and reads the row, scoped to (id, userId) — a pattern owned by someone
// else reads as null, identical to a pattern that doesn't exist at all.
// Exported so lib/db/pattern-wallet.ts can lock this row inside its own
// combined transaction without duplicating the SQL.
export async function lockPattern(
  tx: Tx,
  patternId: string,
  userId: string,
): Promise<PatternState | null> {
  const rows = await tx.$queryRaw<{ data: Prisma.JsonValue }[]>`
    SELECT "data" FROM "Pattern" WHERE "id" = ${patternId} AND "userId" = ${userId} FOR UPDATE`;
  return rows[0] ? toState(patternId, rows[0].data) : null;
}

// Store the CAD geometry once. Piece paths and viewport are derived when
// reading the row. A first draft may still be waiting for a blank CAD to load.
function persisted(state: PatternState) {
  if (!state.cad || state.cad.sourceVersion !== state.pattern.version)
    return state;
  return {
    ...state,
    pattern: { ...state.pattern, pieces: [], viewBox: undefined },
  };
}
export async function savePattern(
  tx: Tx,
  patternId: string,
  userId: string,
  state: PatternState,
): Promise<void> {
  // #72: scoped to (id, userId), mirroring lockPattern's read, even though
  // every current caller only ever reaches this after lockPattern already
  // verified ownership inside the same transaction -- defense in depth
  // against a future caller that saves without locking first.
  await tx.$executeRaw`
    UPDATE "Pattern" SET "data" = ${JSON.stringify(persisted(state))}::jsonb
      || CASE WHEN "data" ? 'production' THEN jsonb_build_object('production', "data"->'production') ELSE '{}'::jsonb END,
      "updatedAt" = now()
    WHERE "id" = ${patternId} AND "userId" = ${userId}`;
}

function readProduction(data: Prisma.JsonValue) {
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    !("production" in data)
  ) {
    return emptyProduction();
  }
  const parsed = productionSchema.safeParse(data.production);
  if (!parsed.success) {
    reportError("db.pattern.production.parse", parsed.error);
    return null;
  }
  return parsed.data;
}

export async function loadProductionWorkspace(
  patternId: string,
  userId: string,
) {
  const row = await prisma.pattern.findFirst({
    where: { id: patternId, userId },
    select: { data: true },
  });
  if (!row) return null;
  const state = toState(patternId, row.data);
  const production = readProduction(row.data);
  if (!state || !production) return null;
  return { project: productionProject(state), production };
}

export async function updateProductionWorkspace(
  patternId: string,
  userId: string,
  command: ProductionCommand,
) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ data: Prisma.JsonValue }[]>`
      SELECT "data" FROM "Pattern" WHERE "id" = ${patternId} AND "userId" = ${userId} FOR UPDATE`;
    if (!rows[0]) return null;
    const state = toState(patternId, rows[0].data);
    const previous = readProduction(rows[0].data);
    if (!state || !previous) return null;
    const project = productionProject(state);
    const result = applyProductionCommand(
      previous,
      project,
      command,
      crypto.randomUUID(),
      new Date().toISOString(),
    );
    if ("error" in result) return result;
    await tx.$executeRaw`
      UPDATE "Pattern" SET "data" = jsonb_set("data", '{production}', ${JSON.stringify(result.production)}::jsonb)
      WHERE "id" = ${patternId} AND "userId" = ${userId}`;
    return { workspace: { project, production: result.production } };
  }, TX_OPTS);
}

// load → fn(state) → save, inside an interactive transaction with a row lock.
// Returns null (without calling fn) when the pattern doesn't exist or isn't
// the caller's — routes turn that into patternNotFound().
export async function withPattern<T>(
  patternId: string,
  userId: string,
  fn: (state: PatternState) => T | Promise<T>,
): Promise<T | null> {
  return prisma.$transaction(async (tx) => {
    const state = await lockPattern(tx, patternId, userId);
    if (!state) return null;
    const result = await fn(state);
    await savePattern(tx, patternId, userId, state);
    return result;
  }, TX_OPTS);
}

// Read-only fetch, ownership-scoped. Null when missing or not owned. Widened
// (unlike lockPattern) to also return the row's own `updatedAt` column: this
// is the one non-mutating reader that needs the *stored* save time rather
// than "now" — mutating routes get `updatedAt = now()` from savePattern in
// the same transaction, so they never need to read it back.
export async function loadPattern(
  patternId: string,
  userId: string,
): Promise<{ state: PatternState; updatedAt: Date } | null> {
  const row = await prisma.pattern.findUnique({ where: { id: patternId } });
  if (!row || row.userId !== userId) return null;
  const state = toState(patternId, row.data);
  if (!state) return null;
  return { state, updatedAt: row.updatedAt };
}

export async function createPatternFromState(
  userId: string,
  state: PatternState,
): Promise<string> {
  const row = await prisma.pattern.create({
    data: {
      userId,
      data: persisted(state) as unknown as Prisma.InputJsonValue,
    },
  });
  return row.id;
}

// `name` is the name the pattern should start under, for a caller that
// already knows it (the creation form's "Nome do molde"). Omitted -- or
// blank, which is the same thing here -- keeps seedPatternState's own
// t("newPatternName"), so every existing caller is unchanged. The cap and
// the NUL check belong to the route, not here: this repository has no way to
// answer a rejection, and PATCH /api/patterns/[id] already owns that pair.
export async function createPattern(
  userId: string,
  t: Translate,
  name?: string,
): Promise<string> {
  const state = seedPatternState(t);
  if (name) state.pattern.name = name;
  return createPatternFromState(userId, state);
}

export interface PatternListItem {
  id: string;
  name: string;
  garmentType: GarmentType | null;
  updatedAt: string;
  thumbnailSvg: string;
  hasPieces: boolean;
}

// A plain count, not listPatternsForUser's length -- that read is capped at
// MAX_PATTERNS_LISTED and parses every row's blob just to build thumbnails,
// which the settings account-summary card (its one caller) needs neither of.
export function countPatternsForUser(userId: string): Promise<number> {
  return prisma.pattern.count({ where: { userId } });
}

// Settings' "Moldes ativos" stat card own sub-caption -- a real count, not
// the plan-allowance-shaped number countPatternsForUser already serves.
export function countPatternsCreatedSince(
  userId: string,
  since: Date,
): Promise<number> {
  return prisma.pattern.count({
    where: { userId, createdAt: { gte: since } },
  });
}

export async function listPatternsForUser(
  userId: string,
): Promise<PatternListItem[]> {
  const rows = await prisma.pattern.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: MAX_PATTERNS_LISTED,
  });
  // #58: an unparseable row is skipped rather than thrown on -- one drifted
  // blob costs its own tile, not the whole dashboard.
  const items: PatternListItem[] = [];
  for (const row of rows) {
    const state = toState(row.id, row.data);
    if (!state) continue;
    items.push({
      id: row.id,
      name: state.pattern.name,
      // `pattern.spec` always has a default `type` (even pre-generation, for
      // baseMeasurements) — a pattern only really "is" that garment type once
      // it's been drafted into pieces. A blank pattern reports null.
      garmentType:
        state.pattern.pieces.length > 0
          ? (state.pattern.spec?.type ?? null)
          : null,
      updatedAt: row.updatedAt.toISOString(),
      thumbnailSvg: buildThumbnailSvg(state.pattern),
      hasPieces: state.pattern.pieces.length > 0,
    });
  }
  return items;
}

export async function renamePattern(
  patternId: string,
  userId: string,
  name: string,
): Promise<boolean> {
  const renamed = await withPattern(patternId, userId, (state) => {
    state.pattern = { ...state.pattern, name };
  });
  return renamed !== null;
}

// #280: same shape as renamePattern -- `cutQuantities` is already validated
// (validateCutQuantities) by the caller against this pattern's own gradeable
// sizes, so this is a plain overwrite, not a merge.
export async function updatePatternCutQuantities(
  patternId: string,
  userId: string,
  cutQuantities: Record<string, number>,
): Promise<boolean> {
  const updated = await withPattern(patternId, userId, (state) => {
    state.pattern = { ...state.pattern, cutQuantities };
  });
  return updated !== null;
}

export async function deletePattern(
  patternId: string,
  userId: string,
): Promise<boolean> {
  const res = await prisma.pattern.deleteMany({
    where: { id: patternId, userId },
  });
  return res.count > 0;
}
