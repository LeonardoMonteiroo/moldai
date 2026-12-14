import { z } from "zod";

// #57: DATABASE_URL/AUTH_SECRET and an AI provider key are required in every
// environment -- a bare `npm run dev` needs a real DB connection and a real
// provider configuration just as much as production does. APP_URL/SMTP_HOST stay
// optional here and are required only in production (superRefine below),
// mirroring the existing NODE_ENV-gated checks in lib/mail/send.ts -- this
// schema now runs those same checks before the server accepts its first
// request, instead of on the first mail send.
const serverEnvSchema = z
  .object({
    NODE_ENV: z.string().optional(),
    DATABASE_URL: z.string().min(1),
    AUTH_SECRET: z.string().min(32),
    ANTHROPIC_API_KEY: z.string().min(1).optional(),
    OPENAI_API_KEY: z.string().min(1).optional(),
    // #269/#327: OpenAI is the default production provider. LLM_* remains a
    // compatibility surface for the local vLLM/eval workflow.
    LLM_PROVIDER: z.enum(["openai", "anthropic", "local"]).optional(),
    LLM_BASE_URL: z.string().url().optional(),
    LLM_MODEL: z.string().min(1).optional(),
    LLM_API_KEY: z.string().min(1).optional(),
    OPENAI_BASE_URL: z.string().url().optional(),
    OPENAI_MODEL: z.string().min(1).optional(),
    OPENAI_DRAFT_MODEL: z.string().trim().min(1).optional(),
    OPENAI_FALLBACK_MODEL: z.string().trim().min(1).optional(),
    // Optional operator-only access to the aggregate product funnel report.
    // When unset, the report route is unavailable rather than public.
    ANALYTICS_ADMIN_TOKEN: z.string().min(32).optional(),
    REDIS_URL: z.string().url().optional(),
    // #275: optional, no superRefine entry -- unset stays legal in every
    // environment including production, same as REDIS_URL/LLM_BASE_URL
    // above. This is the repo's first NEXT_PUBLIC_* var: it has to carry
    // that prefix because instrumentation-client.ts (the browser SDK) needs
    // it, which is also why the value is baked in at Docker BUILD time (see
    // the Dockerfile's ARG NEXT_PUBLIC_SENTRY_DSN) rather than only read at
    // runtime like every other var here. One var serves both the server and
    // browser SDKs on purpose -- see lib/observability/sentry.ts.
    NEXT_PUBLIC_SENTRY_DSN: z.string().url().optional(),
    // #276: all four optional, unset in every environment by default -- the
    // same shape LLM_*/NEXT_PUBLIC_SENTRY_DSN already have above. Production
    // must keep working unchanged if Langfuse tracing is never configured.
    // lib/observability/langfuse.ts treats "SECRET_KEY and PUBLIC_KEY both
    // present" as "tracing is on"; BASE_URL only overrides the SDK's own
    // Langfuse Cloud default, never required. TRACE_CONTENT is the LGPD
    // opt-in: prompt/response bodies (chat text) are only ever attached to a
    // trace when this is exactly "true" -- every other value, including
    // unset, keeps them off. Attached reference photos are never sent to a
    // trace regardless of this flag.
    LANGFUSE_SECRET_KEY: z.string().min(1).optional(),
    LANGFUSE_PUBLIC_KEY: z.string().min(1).optional(),
    LANGFUSE_BASE_URL: z.string().url().optional(),
    LANGFUSE_TRACE_CONTENT: z.enum(["true", "false"]).optional(),
    APP_URL: z.string().url().optional(),
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    const provider = env.LLM_PROVIDER ?? "openai";
    if (provider === "local" && !env.LLM_MODEL) {
      ctx.addIssue({
        code: "custom",
        path: ["LLM_MODEL"],
        message: "Local provider requires LLM_MODEL",
      });
    }
    if (provider === "openai" && !env.OPENAI_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["OPENAI_API_KEY"],
        message:
          "OPENAI_API_KEY is required when the OpenAI provider is active",
      });
    }
    if (provider === "anthropic" && !env.ANTHROPIC_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["ANTHROPIC_API_KEY"],
        message:
          "ANTHROPIC_API_KEY is required when the Anthropic provider is active",
      });
    }
    if (env.NODE_ENV !== "production") return;
    if (!env.APP_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_URL"],
        message:
          "APP_URL is required in production -- without it, verification/reset links mail as http://localhost:3000",
      });
    }
    if (!env.SMTP_HOST) {
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_HOST"],
        message:
          "SMTP_HOST is required in production -- without it, sendMail throws MailUnavailableError on every send",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class ServerEnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServerEnvError";
  }
}

// Pure -- takes the env record as a parameter instead of reading
// process.env itself, so instrumentation.ts's register() (the one real
// caller) and a test can run the identical validation without either one
// mutating or depending on the live process.env.
export function parseServerEnv(
  env: Record<string, string | undefined>,
): ServerEnv {
  const normalized = { ...env };
  for (const key of Object.keys(normalized)) {
    if (/^(OPENAI_|LLM_|ANTHROPIC_)/.test(key) && normalized[key] === "") {
      delete normalized[key];
    }
  }
  const result = serverEnvSchema.safeParse(normalized);
  if (result.success) return result.data;
  const lines = result.error.issues.map(
    (issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`,
  );
  throw new ServerEnvError(`Invalid server environment:\n${lines.join("\n")}`);
}
