import { prisma } from "@/lib/db/prisma";
import { cohortEvents, cohorts } from "@/lib/analytics/cohorts";

const FUNNEL = [
  "landing_viewed",
  "landing_cta_clicked",
  "signup_completed",
  "onboarding_completed",
  "pattern_created",
  "generation_succeeded",
  "draft_created",
  "adjustment_applied",
  "import_completed",
  "export_completed",
  "paywall_shown",
  "checkout_session_created",
  "checkout_completed",
] as const;

export async function analyticsSummary(days: number) {
  const now = Date.now();
  const since = new Date(now - days * 86_400_000);
  const rows = await prisma.analyticsEvent.groupBy({
    by: ["name"],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
  });
  const counts = Object.fromEntries(
    rows.map((row) => [row.name, row._count._all]),
  );
  const history = await prisma.analyticsEvent.findMany({
    where: {
      name: { in: cohortEvents },
      createdAt: { gte: new Date(since.getTime() - 31 * 86_400_000) },
    },
    select: { name: true, userId: true, anonymousId: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  return {
    window: { days, since: since.toISOString() },
    funnel: Object.fromEntries(FUNNEL.map((name) => [name, counts[name] ?? 0])),
    events: counts,
    cohorts: cohorts(history, since.getTime(), now),
  };
}
