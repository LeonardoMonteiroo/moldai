import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

// A project key must never inherit a different endpoint from the shell.
// Scope this override to local entrypoints. Deployments use injected env.
if (existsSync(".env.local")) {
  const local = parseEnv(readFileSync(".env.local", "utf8"));
  if (local.OPENAI_API_KEY) {
    for (const key of [
      "OPENAI_API_KEY",
      "OPENAI_BASE_URL",
      "OPENAI_MODEL",
      "OPENAI_DRAFT_MODEL",
      "OPENAI_FALLBACK_MODEL",
    ]) {
      if (local[key]) process.env[key] = local[key];
      else delete process.env[key];
    }
    process.env.OPENAI_BASE_URL ||= "https://api.openai.com/v1";
  }
}
