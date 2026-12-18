import { NextResponse } from "next/server";
import { documentSchema, projectCad } from "@/lib/cad/document";
import { requireUser } from "@/lib/auth/guard";
import { readJsonObject } from "@/lib/api/body";
import { apiError } from "@/lib/api/errors";
import {
  loadPattern,
  lockPattern,
  savePattern,
  patternNotFound,
  TX_OPTS,
} from "@/lib/db/pattern";
import { prisma } from "@/lib/db/prisma";
import { CadSnapshotSchema } from "@/lib/schemas/pattern";

type Context = { params: Promise<{ id: string }> };
const bodySchema = CadSnapshotSchema.extend({ document: documentSchema });

export async function GET(_request: Request, { params }: Context) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const { id } = await params;
  const loaded = await loadPattern(id, user.id);
  if (!loaded) return patternNotFound();
  return NextResponse.json(loaded.state.cad ?? null, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function PUT(request: Request, { params }: Context) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const { id } = await params;
  const body = await readJsonObject(request, 4 * 1024 * 1024);
  if (body instanceof NextResponse) return body;
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success || JSON.stringify(body).includes("\\u0000"))
    return apiError("bad_body", 400);
  const snapshot = parsed.data;
  // Serialize CAD and AI updates on the same row. A stale tab must not overwrite another tab.
  const revision = await prisma.$transaction(async (tx) => {
    const state = await lockPattern(tx, id, user.id);
    if (!state) return null;
    if ((state.cad?.revision ?? 0) !== snapshot.revision) return false;
    if (snapshot.sourceVersion !== state.pattern.version) return false;
    const projection = projectCad(snapshot.document);
    state.pattern = { ...state.pattern, ...projection };
    state.cad = { ...snapshot, revision: snapshot.revision + 1 };
    await savePattern(tx, id, user.id, state);
    return { revision: state.cad.revision, ...projection };
  }, TX_OPTS);
  if (revision === null) return patternNotFound();
  if (revision === false)
    return NextResponse.json(
      { error: "cad_revision_conflict" },
      { status: 409 },
    );
  return NextResponse.json(revision);
}
