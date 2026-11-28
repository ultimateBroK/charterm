import { generateText, Output, zodSchema } from "ai";
import {
  getChatModel,
  getDeepSeekProviderOptions,
} from "@/lib/ai/model";
import type { Locale } from "@/lib/i18n/locale";

import type {
  InterpretInput,
  InterpretSignalResult,
} from "./interpret-schema";
import { InterpretSignalSchema } from "./interpret-schema";
import { resolveSignalTier } from "./interpret-tiers";
import {
  scoreMarketConfluence,
  confluenceConfidence,
  compactContext,
  TRADER_PLAYBOOK,
} from "./interpret-confluence";
import {
  ensureThreeTargets,
  buildFallbackSignal,
} from "./interpret-fallback";
import { evaluateJevSignal } from "@/lib/signals/jev-bridge";
import { derivePriceActionScorecard } from "@/lib/forex/price-action-scorecard";
export type { InterpretInput, InterpretSignalResult } from "./interpret-schema";

export async function interpretDeskAnalysis(
  input: InterpretInput,
): Promise<InterpretSignalResult> {
  const locale: Locale = input.locale === "en" ? "en" : "vi";
  const pre = scoreMarketConfluence(input);
  const tierInfo = resolveSignalTier(pre.score);
  const ctx = compactContext(input, pre);
  const lang =
    locale === "vi"
      ? "Tiếng Việt, giọng trader desk rõ ràng; thuật ngữ có thể dùng kèm giải thích ngắn trong ngoặc."
      : "Clear trading-desk English; jargon OK if briefly glossed.";

  const system = `You are a senior forex education desk. Produce a multi-layer TRADE SIGNAL card.

${TRADER_PLAYBOOK}

CRITICAL RULE FOR WAIT SIGNALS: If signal is 'wait', set tradePlan.entryZone to 'N/A' and tradePlan.invalidation to 'N/A' because no active trade order or risk is taken when staying flat.

Language for all user-facing strings: ${lang}
Educational / heuristic ONLY — not investment advice, no profit guarantees.`;

  try {
    const model = getChatModel();
    const [genResult, jevResult] = await Promise.all([
      generateText({
        model,
        output: Output.object({ schema: zodSchema(InterpretSignalSchema) }),
        system,
        prompt: `Build a trader-style signal from this desk snapshot. Link layers; respect dataInventory.missing; use preScore as scaffold then apply playbook overrides.\n\n${JSON.stringify(ctx, null, 2)}`,
        providerOptions: getDeepSeekProviderOptions(false),
        temperature: 0,
      }),
      evaluateJevSignal({
        symbol: input.symbol,
        timeframe: input.timeframe,
        stance: tierInfo.signal,
        lastPrice: input.last,
        confluenceScore: pre.score,
        tier: tierInfo.tier,
        smc: {
          bias: input.smc?.mtf?.ltfBias ?? input.smc?.mtf?.htfBias ?? null,
          zone: input.smc?.premiumDiscount?.zone ?? null,
          lastStructure: input.smc?.structure?.[input.smc.structure.length - 1]?.type ?? null,
        },
        sessions: {
          killzones: input.sessions?.activeKillzones,
          silverBullet: input.sessions?.silverBulletActive,
        },
      }).catch((err) => ({
        available: false,
        decision: null,
        winProbability: null,
        regime: null,
        regimeConfidence: null,
        qualityScore: null,
        reason: String(err),
      })),
    ]);
    const { output: object } = genResult;

    const alignedSignal: "buy" | "sell" | "wait" = tierInfo.signal;

    const finalSignal =
      object.signal === "wait"
        ? "wait"
        : Math.abs(pre.net) >= 1.5
          ? alignedSignal
          : object.signal;

    const finalConfidence =
      finalSignal === "wait"
        ? (object.confidence ?? "low")
        : Math.abs(pre.net) >= 1.5
          ? confluenceConfidence(pre)
          : object.confidence;

    const finalTierInfo =
      finalSignal === "wait"
        ? resolveSignalTier(50)
        : tierInfo;

    const rawSupp = input.indicators?.sr?.supports?.find((s) => s < input.last);
    const rawRes = input.indicators?.sr?.resistances?.find((r) => r > input.last);

    const targets = ensureThreeTargets(
      object.tradePlan?.targets,
      finalSignal,
      input.last,
      input.decimals,
      rawSupp,
      rawRes,
    );

    const tradePlan = object.tradePlan
      ? {
          ...object.tradePlan,
          entryZone: finalSignal === "wait" ? "N/A" : (object.tradePlan.entryZone || "N/A"),
          invalidation: finalSignal === "wait" ? "N/A" : (object.tradePlan.invalidation || "N/A"),
          targets: finalSignal === "wait" ? [] : targets,
        }
      : {
          bias:
            finalSignal === "buy"
              ? "Long bias on support pullback"
              : finalSignal === "sell"
                ? "Short bias on resistance rally"
                : "Stay flat",
          entryZone: "N/A",
          invalidation: "N/A",
          targets: [],
        };

    let rrRatio: number | undefined = undefined;
    let entryNum: number | undefined = undefined;
    let slNum: number | undefined = undefined;
    let tpNum: number | undefined = undefined;

    if (tradePlan) {
      if (typeof tradePlan.entryZone === "string") {
        const m = tradePlan.entryZone.match(/\d+(?:\.\d+)?/g);
        if (m && m.length >= 1) entryNum = Number(m[0]);
      }
      if (typeof tradePlan.invalidation === "string") {
        const m = tradePlan.invalidation.match(/\d+(?:\.\d+)?/g);
        if (m && m.length >= 1) slNum = Number(m[0]);
      }
      if (tradePlan.targets && tradePlan.targets.length > 0) {
        const m = String(tradePlan.targets[0]).match(/\d+(?:\.\d+)?/g);
        if (m && m.length >= 1) tpNum = Number(m[0]);
      }
      if (entryNum !== undefined && slNum !== undefined && tpNum !== undefined) {
        const risk = Math.abs(entryNum - slNum);
        const reward = Math.abs(tpNum - entryNum);
        if (risk > 0) {
          rrRatio = Number((reward / risk).toFixed(2));
        }
      }
    }

    return {
      ...object,
      signal: finalSignal,
      confidence: finalConfidence,
      tradePlan,
      symbol: input.symbol,
      timeframe: input.timeframe,
      last: input.last,
      locale,
      fetchedAt: new Date().toISOString(),
      model: process.env.DEEPSEEK_MODEL ?? "deepseek-flash",
      tierInfo: finalTierInfo,
      priceActionScorecard: derivePriceActionScorecard(input, finalSignal, rrRatio, {
        entryPrice: entryNum,
        stopLoss: slNum,
        takeProfit: tpNum,
      }),
      preScore: {
        score: pre.score,
        bull: pre.bull,
        bear: pre.bear,
        neutral: pre.neutral,
        net: pre.net,
        bullPct: pre.bullPct,
        bearPct: pre.bearPct,
        scorePct: pre.scorePct,
        factors: pre.factors,
        available: pre.available,
        missing: pre.missing,
      },
      jev: jevResult.available ? jevResult : undefined,
    };
  } catch (err) {
    console.warn("[interpretDeskAnalysis] Upstream model failed, using deterministic fallback:", err);
    return buildFallbackSignal(input, pre);
  }
}
