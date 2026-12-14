# MoldAI

AI-powered 2D pattern editor (chat → GarmentSpec → sewing pieces): generate/adjust sewing patterns, grade sizes, and export to Audaces/Molde.me/plotter/PDF. Next.js 16 (App Router) + TypeScript, real auth (Auth.js v5 + Postgres/Prisma), per-account pattern persistence (Postgres/Prisma), and a real per-account Wallet + append-only Transaction ledger. Development keeps a mock checkout; production requires Stripe.

Shipped screens: the pattern editor (`/pattern/[id]`), the dashboard (`/`), account settings and credit management (`/settings`), the size-chart library (`/size-charts`), and saved atelier bases (`/slopers`).

## Prerequisites

- Node 22 (host flow) and/or Docker Desktop (containerized flow).
- `.env.local` at the repo root — copy `.env.example` as a starting point; it documents every variable inline. The required core is `OPENAI_API_KEY`, `AUTH_SECRET`, `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, and `DATABASE_URL` (host flow only — see below).
- **The production stack additionally needs `APP_URL` and `SMTP_HOST`** (plus `SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`SMTP_FROM` for a real SMTP server). `docker-compose.prod.yml` sets `NODE_ENV=production`, and in production both `verificationLink` and `sendMail` (`lib/mail/send.ts`) throw `MailUnavailableError` rather than silently falling back — so `npm run docker:prod` with either unset makes every `POST /api/signup` answer HTTP 503 `mail_unavailable`, and no account can be created. `docker-compose.prod.yml` inherits `env_file: .env.local` from the base compose file, so `.env.local` is the right place for both.

## Run with Docker (app + Postgres together)

```bash
npm run docker:up     # dev, hot reload — http://localhost:3000
npm run docker:prod   # production image (next start)
```

One command brings up the app and Postgres; the entrypoint applies migrations. Inside the container the app talks to Postgres at `db:5432` and Redis at `redis:6379`; secrets come from `.env.local` at runtime (never baked into the image, and also passed as `--env-file` so Compose can resolve the `${POSTGRES_PASSWORD}`/`${REDIS_PASSWORD}` placeholders in `docker-compose.yml` itself).

The dev stack (`npm run docker:up`) publishes `db`/`redis` to the host (`localhost:5433`/`localhost:6380`) for local inspection. **The production stack does not** — `docker-compose.prod.yml` resets both to no published ports, since a host-published database/cache on a public VPS is reachable from the internet regardless of any firewall rule (Docker's published ports bind `0.0.0.0` and bypass `ufw`). Production reaches both only over the compose network.

> After changing dependencies (`package.json`), recreate the anonymous `node_modules` volume: `docker compose down -v` (or `docker compose up --build --renew-anon-volumes`).

## Run on the host (without containerizing the app)

```bash
npm run db:up        # bring up Postgres + Redis (Docker), host ports 5433 / 6380
npm run db:migrate   # apply Prisma migrations
npm run dev          # app at http://localhost:3000
```

When `.env.local` contains an OpenAI key, `npm run dev`, `npm run start:local`, `npm run eval:ai` and `npm run benchmark:ai` take the OpenAI endpoint and models from that same file, ignoring inherited OpenAI settings. The default endpoint is the official OpenAI API. Use `npm start` for deployments with injected configuration.

Without Redis running, every rate-limit check hits its fail-open branch (`[rate-limit] … failing open` in the console) — signup/login stay functional but unthrottled. `db:up` starts both so the host flow isn't silently unprotected.

## Database inspection (DBHub MCP)

`Pattern.data` and `SizeChart.data` are JSON blob columns, so the real shape of persisted
data is invisible in `prisma/schema.prisma` — reading an actual row is the only way to
confirm a blob change didn't orphan existing data. The `moldai-db` MCP server (`.mcp.json`
plus `dbhub.toml`) exists for that, and it connects as a dedicated read-only role.

Create the role once, against the dev database. Generate a password first
(`openssl rand -hex 20`) and substitute it for `<password>` in both blocks below:

```bash
npm run db:up   # Postgres must be up first
docker exec -i moldai-db psql -U moldai -d moldai <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'moldai_ro') THEN
    CREATE ROLE moldai_ro LOGIN PASSWORD '<password>'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
  END IF;
END
$$;

GRANT CONNECT ON DATABASE moldai TO moldai_ro;
GRANT USAGE   ON SCHEMA   public TO moldai_ro;
GRANT SELECT  ON ALL TABLES IN SCHEMA public TO moldai_ro;
REVOKE CREATE ON SCHEMA public FROM moldai_ro;

-- Prisma migrations create tables as `moldai`; this keeps future ones readable
-- without re-running the GRANT above.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO moldai_ro;
SQL
```

Then point the MCP server at it. `dbhub.toml` is safe to commit because it holds only a
variable reference (`${MOLDAI_DEV_DSN}`), never the credential — DBHub interpolates it
from the process environment at config load, so the value lives in your shell:

```powershell
[Environment]::SetEnvironmentVariable('MOLDAI_DEV_DSN',
  'postgres://moldai_ro:<password>@localhost:5433/moldai?sslmode=disable', 'User')
```

Restart the terminal **and** Claude Code afterwards — the variable is read at launch, so
reconnecting via `/mcp` alone won't pick it up. If either the variable or Postgres is
missing, DBHub exits non-zero before the stdio handshake and Claude Code reports only
`CONNECTION_CLOSED`; run the command from `.mcp.json` by hand to see the real error.

Read-only is enforced at two layers on Postgres (DBHub sets
`default_transaction_read_only` and wraps every execution in `BEGIN READ ONLY`, which
also blocks DDL). The `moldai_ro` grants above are the third layer, so a DBHub
misconfiguration still cannot write.

## Login

Create an account at `/signup`, then confirm it via the verification link — in the Docker dev stack, that mail lands in Mailpit at `http://localhost:8025`.

## Tests and build

```bash
npm test             # vitest (doesn't need Postgres running)
npm run build        # production build + TypeScript check
node --env-file=.env.local --import tsx scripts/ai-benchmark.ts --only "blouse-v-long,edit-tshirt-sleeve"
node --env-file=.env.local --import tsx scripts/ai-benchmark.ts --full # paid, all AI_BENCHMARK_MODELS
npm run smoke:prod   # brings up the production stack and does a real login (auth smoke test)
npm run smoke        # just the login checker, against a server already running (SMOKE_URL=...)
```

`smoke` runs the full login flow (CSRF → credentials → session) and requires a valid session at the end — it catches regressions a plain "home responded 200" check wouldn't (e.g. the `trustHost`/`UntrustedHost` issue that only breaks in production). Both `smoke` and `smoke:prod` require `SMOKE_EMAIL`/`SMOKE_PASSWORD` (see `.env.example`) pointed at a real account created through `/signup` and confirmed — there's no seed script — and the script fails fast with a named error if either is unset.

## Architecture

See `CLAUDE.md` for the architecture decisions. Auth, users, patterns, and billing (a real Wallet + Transaction ledger) are real (Postgres/Prisma); development may use the mock gateway, while production requires Stripe.

Run `npm run analytics -- 30` locally for aggregate metrics from the configured
database (1–365 days). No HTTP endpoint or admin token is needed for the CLI.
Product funnel metrics are stored in `AnalyticsEvent` without chat content. Set
`ANALYTICS_ADMIN_TOKEN` to a server-only random token and query
`GET /api/analytics/summary?days=30` with the `x-analytics-token` header to see
aggregate acquisition, activation, usage, paywall, and checkout counts.
The `cohorts` section deduplicates visitors by cookie and signups by user.
Activation requires a first draft or completed import, including drafts flagged
for seam review. A blank project or clarification alone does not count.
Rates are fractions, or null when nobody qualifies. D7 and D30 measure a draft,
import, adjustment or export during hours 168–192 and 720–744 after signup.
Each retention cohort covers the requested number of days, shifted back by
8 or 31 days so every signup has a complete observation window.

### DXF reconstruction check

Run `node --import tsx scripts/ai-import-eval.ts --custom` for an offline round
trip from a synthetic 68 cm skirt through DXF export, layer detection and
measurement. Omit `--custom` for the 60 cm base case. To include paid vision
and editing, set `LLM_PROVIDER=openai`, `OPENAI_BASE_URL=https://api.openai.com/v1`
and your API key in the local environment and run
`node --env-file=.env.local --import ./scripts/local-openai.mjs --import tsx scripts/ai-import-eval.ts --custom --paid`.
This simulates labeling the panel and waistband, confirming the detected
length, then shortening the skirt by 5 cm. The check compares bounding boxes
in centimeters, not every point of the outline or physical fit.

### Stripe sandbox

Run `node --env-file=.env.local --import tsx scripts/stripe-smoke.ts` with a
local migrated database and Stripe test credentials. This creates and expires
two sandbox sessions (one-off and monthly), replays a simulated signed payment
twice against the local route and checks the wallet and analytics. It deletes
its temporary customer and database fixtures. Stripe retains test history.
It does not submit a card or verify remote delivery.

For delivery tests, forward Stripe test events to the running app with
`stripe listen --forward-to localhost:3000/api/billing/webhook` and use that
listener's signing secret as `STRIPE_WEBHOOK_SECRET` in the local server.
For hosted environments, register the HTTPS route `/api/billing/webhook` in
the matching Stripe environment and use that endpoint's own signing secret.
Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`invoice.paid` and `charge.refunded`. Verify a sandbox purchase increments
the wallet once and a subscription activates on the paid invoice.
