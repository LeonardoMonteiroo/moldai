import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/guard";
import { readJsonObject } from "@/lib/api/body";
import { apiError } from "@/lib/api/errors";
import { consume } from "@/lib/rate-limit/consume";
import { seedPatternState } from "@/lib/editor/state";
import { recordChecklistEvent } from "@/lib/db/account";
import { createPatternFromState } from "@/lib/db/pattern";
import { documentSchema, projectCad } from "@/lib/cad/document";
import { MAX_PATTERN_NAME_LENGTH } from "@/lib/types";

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const limited = await consume("create", user.id);
  if (!limited.allowed)
    return apiError("rate_limited", 429, {
      "Retry-After": String(limited.retryAfterSec),
    });
  const body = await readJsonObject(request, 4 * 1024 * 1024);
  if (body instanceof NextResponse) return body;
  const parsed = documentSchema.safeParse(body.document);
  if (
    !parsed.success ||
    !parsed.data.panels.length ||
    JSON.stringify(body).includes("\\u0000")
  )
    return apiError("bad_body", 400);
  const document = parsed.data;
  const state = seedPatternState(await getTranslations("PatternData"));
  if (typeof body.name === "string" && body.name.trim())
    state.pattern.name = body.name.trim().slice(0, MAX_PATTERN_NAME_LENGTH);
  state.pattern = { ...state.pattern, ...projectCad(document), version: 1 };
  state.cad = { document, revision: 1, sourceVersion: 1 };
  const id = await createPatternFromState(user.id, state);
  await recordChecklistEvent(user.id, "imported").catch(() => {});
  return NextResponse.json({ id });
}
