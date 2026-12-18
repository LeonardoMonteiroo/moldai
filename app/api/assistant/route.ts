import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guard";
import { parseBody } from "@/lib/api/body";
import { apiError } from "@/lib/api/errors";
import { getProvider } from "@/lib/ai/provider/registry";
import { consume } from "@/lib/rate-limit/consume";
import { withWallet } from "@/lib/db/wallet";
import { debitWallet } from "@/lib/billing/wallet";
import { COSTS } from "@/lib/types";
import { reportError } from "@/lib/observability/report";

const bodySchema = z
  .object({
    messages: z
      .array(
        z.object({
          role: z.enum(["user", "assistant"]),
          content: z.string().trim().min(1).max(2400),
        }),
      )
      .min(1)
      .max(9),
  })
  .refine(({ messages }) => messages.at(-1)?.role === "user");
const replySchema = z.object({ reply: z.string().trim().min(1).max(2400) });
const tool = {
  name: "answer_patternmaking_question",
  description: "Responda à pergunta atual do usuário em português.",
  input_schema: {
    type: "object",
    properties: { reply: { type: "string" } },
    required: ["reply"],
    additionalProperties: false,
  },
};

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const body = await parseBody(request, bodySchema, 32768);
  if (body instanceof NextResponse) return body;
  const limit = await consume("assistant", user.id);
  if (!limit.allowed)
    return apiError("rate_limited", 429, {
      "Retry-After": String(limit.retryAfterSec),
    });

  try {
    return await withWallet(user.id, async (wallet) => {
      if (wallet.balance < COSTS.adjust) {
        return { result: apiError("insufficient_credits", 402), entries: [] };
      }
      const result = await getProvider().propose({
        systemStatic:
          "Você é o assistente do MoldAI, um CAD de moldes de vestuário. Ajude com modelagem, medidas, unidades, graduação, importação DXF e impressão PDF ou SVG. Responda em português. Esta conversa não recebe geometria nem acesso à conta. Para editar um molde, indique o balão Pedir à IA dentro do editor. Não alegue ter editado ou consultado arquivos e não invente recursos ou caminhos. Se faltarem medidas, pergunte.",
        systemDynamic: "",
        messages: body.messages,
        tool,
        toolChoice: tool.name,
        maxTokens: 1200,
      });
      const { reply } = replySchema.parse(result.toolInput);
      const entry = debitWallet(wallet, COSTS.adjust, "generate");
      return {
        result: NextResponse.json({ reply, balance: wallet.balance }),
        entries: [entry],
      };
    });
  } catch (error) {
    reportError("assistant", error, { userId: user.id });
    return apiError("request_failed", 503);
  }
}
