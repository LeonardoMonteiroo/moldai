import { NextResponse } from "next/server";
import { parseBody } from "@/lib/api/body";
import { requireUser } from "@/lib/auth/guard";
import {
  loadProductionWorkspace,
  patternNotFound,
  updateProductionWorkspace,
} from "@/lib/db/pattern";
import { productionCommandSchema } from "@/lib/production/model";

type Context = { params: Promise<{ id: string }> };
const headers = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request, { params }: Context) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const { id } = await params;
  const workspace = await loadProductionWorkspace(id, user.id);
  return workspace
    ? NextResponse.json(workspace, { headers })
    : patternNotFound();
}

export async function POST(request: Request, { params }: Context) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const { id } = await params;
  const command = await parseBody(request, productionCommandSchema, 1_300_000);
  if (command instanceof NextResponse) return command;
  const result = await updateProductionWorkspace(id, user.id, command);
  if (!result) return patternNotFound();
  if ("error" in result) {
    return NextResponse.json(
      { error: result.error },
      { status: result.error === "bad_body" ? 400 : 409, headers },
    );
  }
  return NextResponse.json(result.workspace, { headers });
}
