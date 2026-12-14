# What this is, and current scope

> For the why behind these rules, see [`../decisions/overview.md`](../decisions/overview.md).
> For universal, cross-cutting rules, see the root [`CLAUDE.md`](../../CLAUDE.md).

MoldAI is an AI pattern-making product for clothing: chat with an AI to generate/adjust 2D sewing patterns, grade sizes, and export to Audaces/Molde.me/plotter/PDF. This repo is a Next.js app with a real backend:

- **Auth:** see [`auth.md`](auth.md).
- **Chat:** the [configured provider](ai-provider.md) defaults to OpenAI. It interprets the request and can ask a question, explain, decline or propose a `GarmentSpec`. The server validates the spec and drafts the pieces as described in [the generation flow](generation-flow.md).
- **Patterns:** persisted per account, many per account (the dashboard's list).
- **Billing:** a per-account `Wallet` and append-only `Transaction` ledger shared across patterns, described in [billing.md](billing.md). Production uses Stripe. Development defaults to a mock gateway unless `PAYMENT_PROVIDER=stripe` is set. The [sandbox check](../../README.md#stripe-sandbox) covers session creation and simulated webhook processing. Live delivery and payments remain unverified.

The default runtime requires `OPENAI_API_KEY`, `DATABASE_URL`, and `AUTH_SECRET` in `.env.local`. See [AI provider configuration](ai-provider.md) for model routing.

## Scope

**MVP (small-scale/personal-use production) is five subsystems, all shipped:**

- **Pattern editor** — `/pattern/[id]`. The single most complex screen. The paywall and the seam-conflict warning are implemented inline here — see [`export.md`](export.md), [`seams-and-assembly.md`](seams-and-assembly.md).
- **Dashboard** — the app's home, `/`.
- **Configurações do usuário / credit management** — `/settings`. No design-doc screen exists for it; it shipped as original design work.
- **Medidas e grades (scoped down)** — `/size-charts`. See [`size-charts.md`](size-charts.md).
- **Bases do ateliê** — `/slopers`. See [`slopers.md`](slopers.md).

**Shipped since, past that original five**: the public landing at `/`, `/planos`, the post-signup wizard `/onboarding`, version history at `/pattern/[id]/versions`, the export screen `/pattern/[id]/export`, and the DXF import flow `/import`. See [`screens.md`](screens.md) for all of the above.

**Design source of truth** for what's built vs. what's reference: see [`design-handoff.md`](design-handoff.md).
