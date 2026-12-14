import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

// Runs the existing deterministic fixture suite against several configured
// OpenAI models and keeps one report per model. It deliberately requires an
// explicit model list: benchmark calls spend real tokens and the operator
// must choose the cost/quality candidates intentionally.
const models = (process.env.AI_BENCHMARK_MODELS ?? "")
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);

if (models.length === 0) {
  console.error(
    "Set AI_BENCHMARK_MODELS to a comma-separated list before running, e.g. gpt-5.4-mini,gpt-5.2",
  );
  process.exit(1);
}

const benchmarkDir = resolve(__dirname, "../docs/reference/ai-eval/benchmarks");
const extraArgs = process.argv.slice(2);
const partial = extraArgs.includes("--only");
if (!partial && !extraArgs.includes("--full")) {
  throw new Error(
    "Explicitly select --full or --only <ids> before spending tokens.",
  );
}

for (const model of models) {
  console.log(`\n=== ${model} ===`);
  const safeModel = model.replace(/[^a-zA-Z0-9._-]+/g, "-");
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", resolve(__dirname, "ai-eval.ts"), ...extraArgs],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        LLM_PROVIDER: "openai",
        OPENAI_MODEL: model,
        AI_BENCHMARK_REPORT: resolve(
          benchmarkDir,
          safeModel + (partial ? ".sample.md" : ".md"),
        ),
      },
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log(`\nBenchmark reports written to ${benchmarkDir}`);
