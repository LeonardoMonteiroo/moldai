export const ANALYTICS_COOKIE_NAME = "moldai_analytics_id";

/** Reads only the first-party analytics id; it never inspects auth cookies. */
export function readAnalyticsId(request: Request): string | undefined {
  const cookieHeader = request.headers.get("cookie") ?? "";
  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ANALYTICS_COOKIE_NAME}=`))
    ?.slice(ANALYTICS_COOKIE_NAME.length + 1);
}
