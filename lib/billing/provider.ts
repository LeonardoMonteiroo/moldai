/**
 * #6/#206: the one flag seam between the pre-existing mock purchase flow
 * and the real Stripe integration.
 *
 * Read at call time (not cached at module load) so a route handler always
 * sees the current process env, and so a test can flip
 * process.env.PAYMENT_PROVIDER between calls without re-importing anything.
 *
 * In development, anything other than the literal string "stripe" resolves
 * to "mock" so local work never charges a card. In production, an unset or
 * invalid value resolves to "stripe": a commercial deployment must never
 * silently simulate a successful purchase.
 * It also means a deployment still carrying PAYMENT_PROVIDER=asaas from
 * before #206 degrades to the harmless mock rather than half-booting a
 * gateway whose module no longer exists.
 */
export type PaymentProvider = "mock" | "stripe";

export function getPaymentProvider(): PaymentProvider {
  if (process.env.PAYMENT_PROVIDER === "stripe") return "stripe";
  return process.env.NODE_ENV === "production" ? "stripe" : "mock";
}
