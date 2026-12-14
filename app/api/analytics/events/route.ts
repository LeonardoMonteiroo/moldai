import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { readJsonObject } from "@/lib/api/body";
import {
  isAnalyticsEventName,
  sanitizeAnalyticsMetadata,
  trackEvent,
} from "@/lib/analytics/events";
import {
  ANALYTICS_COOKIE_NAME,
  readAnalyticsId,
} from "@/lib/analytics/identity";

const browserEvents = new Set([
  "landing_viewed",
  "landing_cta_clicked",
  "import_started",
  "export_started",
  "export_completed",
  "export_failed",
  "paywall_shown",
]);

export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (body instanceof NextResponse) return body;
  if (!isAnalyticsEventName(body.name) || !browserEvents.has(body.name)) {
    return NextResponse.json({ error: "invalid_event" }, { status: 400 });
  }

  const session = await auth();
  if (!body.name.startsWith("landing_") && !session?.user?.id) {
    return new NextResponse(null, { status: 401 });
  }
  const existing = readAnalyticsId(request);
  const anonymousId = existing || crypto.randomUUID();

  const metadata = sanitizeAnalyticsMetadata(body.metadata);
  trackEvent({
    name: body.name,
    userId: session?.user?.id,
    anonymousId,
    path: body.name.startsWith("landing_") ? "/" : undefined,
    metadata: Object.fromEntries(
      Object.entries(metadata ?? {}).filter(
        ([key, value]) =>
          ["format", "action", "placement"].includes(key) &&
          typeof value === "string" &&
          /^[a-z0-9_-]{1,32}$/i.test(value),
      ),
    ),
  });

  const response = new NextResponse(null, { status: 204 });
  if (!existing) {
    response.cookies.set(ANALYTICS_COOKIE_NAME, anonymousId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return response;
}
