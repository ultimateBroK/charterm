import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { generateAlgoStrategyFromPrompt } from "@/lib/algo/ai-generator";
import { ALGO_HTF_TIMEFRAMES, ALGO_TIMEFRAMES } from "@/lib/algo/types";

const aiGenSchema = z.object({
  prompt: z.string().min(2).max(1500),
  symbol: z.string().min(2).max(20).default("XAUUSD"),
  timeframe: z.enum(ALGO_TIMEFRAMES).default("m15"),
  htfTimeframe: z.enum(ALGO_HTF_TIMEFRAMES).default("h1"),
  locale: z.enum(["vi", "en"]).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = aiGenSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid AI generation request", "VALIDATION_ERROR", 400, parsed.error.flatten());
    }

    const generated = await generateAlgoStrategyFromPrompt(parsed.data);
    return apiSuccess(generated);
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "AI strategy generation failed",
      "AI_GEN_ERROR",
      500,
    );
  }
}
