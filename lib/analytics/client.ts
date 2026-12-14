import type { AnalyticsEventName, AnalyticsMetadata } from "./events";

/** Browser-side funnel event. It is intentionally fire-and-forget. */
export function trackClientEvent(
  name: AnalyticsEventName,
  metadata?: AnalyticsMetadata,
): void {
  // Some client-side stores and pure export helpers are exercised in the
  // Node test environment too. Telemetry must remain a no-op there, just as
  // it is when fetch is unavailable during a non-browser prerender.
  if (typeof window === "undefined" || typeof fetch !== "function") return;
  void fetch("/api/analytics/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, path: window.location.pathname, metadata }),
    keepalive: true,
  }).catch(() => {
    // Metrics are optional; never surface a telemetry failure to the user.
  });
}
