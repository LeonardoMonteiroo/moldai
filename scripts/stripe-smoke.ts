import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import {
  loadStripeConfig,
  createCustomer,
  createCheckoutSession,
} from "../lib/billing/stripe";
import {
  PLAN_PRICE_CENTS,
  TOPUP_PRICE_CENTS,
  TOPUP_CREDITS,
} from "../lib/billing/plans";
import { prisma } from "../lib/db/prisma";
import { POST } from "../app/api/billing/webhook/route";

async function main() {
  const config = loadStripeConfig();
  assert(
    config && config.secretKey.startsWith("sk_test_"),
    "Test credentials required",
  );
  const db = new URL(process.env.DATABASE_URL ?? "");
  assert(
    ["localhost", "127.0.0.1", "[::1]"].includes(db.hostname) &&
      !db.searchParams.has("host"),
    "Local database required",
  );
  assert(process.env.NODE_ENV !== "production");
  const stripe = new Stripe(config.secretKey);
  assert.equal((await stripe.balance.retrieve()).livemode, false);
  const userId = "smoke_" + randomUUID();
  const email = userId + "@example.com";
  await prisma.user.create({ data: { id: userId, email } });
  try {
    const customerId = await createCustomer(config, {
      userId,
      email,
      name: "MoldAI sandbox",
    });
    try {
      for (const purchase of [
        { type: "topup" },
        { type: "subscribe", plan: "atelier", interval: "month" },
      ] as const) {
        const amountCents =
          purchase.type === "topup"
            ? TOPUP_PRICE_CENTS
            : PLAN_PRICE_CENTS.atelier;
        const session = await createCheckoutSession(config, {
          userId,
          customerId,
          amountCents,
          purchase,
          itemName: "MoldAI sandbox",
          successUrl: "http://localhost:3000/",
          cancelUrl: "http://localhost:3000/",
        });
        const checkout = await stripe.checkout.sessions.expire(session.id);
        assert.equal(checkout.status, "expired");
        assert.equal(checkout.livemode, false);
        assert.equal(checkout.amount_total, amountCents);
        assert.equal(checkout.currency, "brl");
        assert.equal(
          checkout.mode,
          purchase.type === "topup" ? "payment" : "subscription",
        );
        console.log(checkout.mode, "BRL checkout verified and expired");
        if (purchase.type !== "topup") continue;

        // Synthetic webhook only. No card, payment or remote webhook endpoint.
        const payload = JSON.stringify({
          id: "evt_" + userId,
          type: "checkout.session.async_payment_succeeded",
          data: {
            object: {
              mode: "payment",
              metadata: checkout.metadata,
              payment_intent: "pi_" + userId,
              payment_status: "paid",
            },
          },
        });
        const signature = stripe.webhooks.generateTestHeaderString({
          payload,
          secret: config.webhookSecret,
        });
        for (let i = 0; i < 2; i++) {
          const response = await POST(
            new Request("http://localhost/api/billing/webhook", {
              method: "POST",
              headers: { "stripe-signature": signature },
              body: payload,
            }),
          );
          assert.equal(response.status, 200);
          const wallet = await prisma.wallet.findUniqueOrThrow({
            where: { userId },
          });
          assert.equal(wallet.purchased, TOPUP_CREDITS);
        }
        assert.equal(
          await prisma.analyticsEvent.count({
            where: { userId, name: "checkout_completed" },
          }),
          1,
        );
        console.log(
          "Signed simulated webhook delivered twice, one credit and conversion",
        );
      }
    } finally {
      await stripe.customers.del(customerId);
    }
  } finally {
    await prisma.analyticsEvent.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId, email } });
  }
}

main()
  .catch((error) => {
    console.error(
      "Stripe smoke failed",
      error.name,
      error.code,
      error.cause?.code,
      error.stack
        ?.split("\n")
        .find((line: string) => line.includes("stripe-smoke.ts")),
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
