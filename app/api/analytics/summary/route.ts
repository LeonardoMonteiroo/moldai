import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { analyticsSummary } from "@/lib/analytics/summary";

function validToken(request: Request): boolean {
  const expected = process.env.ANALYTICS_ADMIN_TOKEN;
  const supplied = request.headers.get("x-analytics-token");
  if (!expected || !supplied) return false;
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return (
    expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes)
  );
}

function daysFrom(request: Request): number {
  const raw = new URL(request.url).searchParams.get("days");
  const parsed = raw ? Number(raw) : 30;
  if (!Number.isFinite(parsed)) return 30;
  return Math.min(365, Math.max(1, Math.floor(parsed)));
}

/**
 * Small operator-facing funnel report. It returns aggregate counts only: no
 * email, prompt, chat content, IP address or anonymous identifier leaves the
 * database. The route is disabled unless a server-only token is configured.
 */
export async function GET(request: Request) {
  if (!validToken(request)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const days = daysFrom(request);
  return NextResponse.json(await analyticsSummary(days));
}
