import type { LlmProvider } from "./types";
import { anthropicProvider } from "./anthropic";
import { openaiCompatProvider } from "./openaiCompat";

export const PROVIDER_IDS = ["openai", "anthropic", "local"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

// OpenAI is the production default. `local` remains as a compatibility alias
// for the existing vLLM/eval workflow until that workflow is retired.
export const DEFAULT_PROVIDER_ID: ProviderId = "openai";

const PROVIDERS: Record<ProviderId, LlmProvider> = {
  openai: openaiCompatProvider,
  anthropic: anthropicProvider,
  local: openaiCompatProvider,
};

export function isProviderId(value: string): value is ProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value);
}

// Resolve at call time so provider changes take effect without a module reload.
export function getProvider(): LlmProvider {
  const raw = process.env.LLM_PROVIDER;
  if (raw && isProviderId(raw)) return PROVIDERS[raw];
  return PROVIDERS[DEFAULT_PROVIDER_ID];
}
