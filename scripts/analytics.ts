import { analyticsSummary } from "../lib/analytics/summary";
import { prisma } from "../lib/db/prisma";

async function main() {
  const days = Number(process.argv[2] ?? 30);
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    throw new Error("Informe um período de 1 a 365 dias.");
  }
  const { funnel, cohorts } = await analyticsSummary(days);
  console.log(`MoldAI · últimos ${days} dias`);
  console.table(funnel);
  const rows = {
    "Visita → cadastro": cohorts.visitorToSignup,
    "Cadastro → primeiro molde": cohorts.signupToDraft,
    "Cadastro → compra": cohorts.signupToPaid,
    "Retenção D7": cohorts.retention.d7,
    "Retenção D30": cohorts.retention.d30,
  };
  console.table(
    Object.entries(rows).map(([etapa, result]) => ({
      etapa,
      elegíveis: result.eligible,
      conversões: result.converted,
      taxa:
        result.rate === null
          ? "Sem dados"
          : result.rate.toLocaleString("pt-BR", {
              style: "percent",
              maximumFractionDigits: 1,
            }),
    })),
  );
}

main()
  .catch((error) => {
    console.error(
      error instanceof Error && error.message.startsWith("Informe um período")
        ? error.message
        : "Falha ao consultar as métricas. Confira o banco e as migrações.",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
