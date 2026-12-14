import { prisma } from "@/lib/db/prisma";

export const ANALYTICS_EVENTS = [
  "landing_viewed",
  "generation_response",
  "draft_created",
  "landing_cta_clicked",
  "signup_completed",
  "onboarding_completed",
  "pattern_created",
  "generation_started",
  "generation_succeeded",
  "generation_failed",
  "import_started",
  "import_completed",
  "adjustment_applied",
  "export_started",
  "export_completed",
  "export_failed",
  "paywall_shown",
  "checkout_started",
  "checkout_session_created",
  "checkout_completed",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

const EVENT_SET = new Set<string>(ANALYTICS_EVENTS);

export function isAnalyticsEventName(
  value: unknown,
): value is AnalyticsEventName {
  return typeof value === "string" && EVENT_SET.has(value);
}

type SafeValue = string | number | boolean | null;
export type AnalyticsMetadata = Record<string, SafeValue>;

function safeMetadata(value: unknown): AnalyticsMetadata | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const entries = Object.entries(value as Record<string, unknown>).slice(0, 20);
  const result: AnalyticsMetadata = {};
  for (const [key, item] of entries) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key)) continue;
    if (
      item === null ||
      typeof item === "string" ||
      typeof item === "number" ||
      typeof item === "boolean"
    ) {
      result[key] = typeof item === "string" ? item.slice(0, 120) : item;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/** Best-effort telemetry: metrics must never make a product action fail. */
export function trackEvent(input: {
  name: AnalyticsEventName;
  userId?: string;
  anonymousId?: string;
  path?: string;
  metadata?: AnalyticsMetadata;
}): void {
  // Tests and static build checks intentionally run without a database. In a
  // real deployment DATABASE_URL is mandatory, so this is a clean no-op only
  // for those non-runtime environments.
  if (!process.env.DATABASE_URL) return;
  void prisma.analyticsEvent
    .create({
      data: {
        name: input.name,
        userId: input.userId,
        anonymousId: input.anonymousId,
        path: input.path?.slice(0, 200),
        metadata: safeMetadata(input.metadata),
      },
    })
    .catch((error: unknown) => {
      console.error("[analytics] event write failed", error);
    });
}

export function sanitizeAnalyticsMetadata(
  value: unknown,
): AnalyticsMetadata | undefined {
  return safeMetadata(value);
}
