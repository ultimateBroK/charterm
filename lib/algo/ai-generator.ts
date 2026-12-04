import { generateText } from "ai";
import { getModel } from "@/lib/ai/model";
import {
  ALGO_ENTRY_TRIGGERS,
  algoStrategySpecSchema,
  createDefaultStrategySpec,
  type AlgoEntryTriggerType,
  type AlgoHtfTimeframe,
  type AlgoSessionBucket,
  type AlgoStrategySpec,
  type AlgoTimeframe,
} from "./types";

export interface AiStrategyGenerationInput {
  prompt: string;
  symbol: string;
  timeframe: AlgoTimeframe;
  htfTimeframe?: AlgoHtfTimeframe;
  locale?: "vi" | "en";
}

export interface AiStrategyGenerationResult {
  spec: AlgoStrategySpec;
  rationaleVi: string;
  rationaleEn: string;
  mode: "llm" | "heuristic";
}

function buildHeuristicStrategy(input: AiStrategyGenerationInput): AiStrategyGenerationResult {
  const text = input.prompt.toLowerCase();
  const htf = input.htfTimeframe ?? "h1";
  const base = createDefaultStrategySpec(input.symbol, input.timeframe, htf);

  let trigger: AlgoEntryTriggerType = "liquidity_sweep_reversal";
  if (text.includes("fvg") || text.includes("imbalance") || text.includes("khoảng trống")) {
    trigger = "fvg_retest";
  } else if (text.includes("order block") || /\bob\b/.test(text) || text.includes("khối lệnh")) {
    trigger = "ob_retest";
  } else if (text.includes("choch") || text.includes("đảo chiều")) {
    trigger = "choch_reversal";
  } else if (text.includes("bos") || text.includes("pullback") || text.includes("thuận xu hướng")) {
    trigger = "bos_pullback";
  } else if (text.includes("pinbar") || text.includes("rút râu") || text.includes("wick")) {
    trigger = "pinbar_rejection";
  } else if (text.includes("engulf") || text.includes("nhấn chìm")) {
    trigger = "engulfing_at_structure";
  } else if (text.includes("breakout") || text.includes("phá vỡ") || text.includes("range")) {
    trigger = "range_breakout_retest";
  }

  const sessions: AlgoSessionBucket[] = [];
  if (text.includes("asia") || text.includes("á")) sessions.push("asia");
  if (text.includes("london") || text.includes("âu")) sessions.push("london");
  if (text.includes("ny") || text.includes("mỹ") || text.includes("new york")) sessions.push("ny_am");
  if (text.includes("ny pm")) sessions.push("ny_pm");

  const directionMode =
    text.includes("long only") || text.includes("chỉ mua") || text.includes("chỉ buy")
      ? "long_only"
      : text.includes("short only") || text.includes("chỉ bán") || text.includes("chỉ sell")
        ? "short_only"
        : "both";

  const rrMatch = text.match(/(\d+(?:\.\d+)?)\s*r\b/i);
  const tpRr = rrMatch ? Math.min(6, Math.max(1.2, Number(rrMatch[1]))) : 2.5;

  const htfBiasAlignment =
    htf !== "none" && !text.includes("no htf") && !text.includes("bỏ htf");
  const discountPremiumZone =
    text.includes("discount") || text.includes("premium") || text.includes("ote");
  const requireDisplacement =
    text.includes("displacement") || text.includes("xung lực") || text.includes("mạnh");
  const moveToBeAtTp1 = !text.includes("no be") && !text.includes("không dời sl");

  const spec: AlgoStrategySpec = {
    ...base,
    name: `${input.symbol.toUpperCase()} AI · ${trigger.replace(/_/g, " ")}`,
    description: input.prompt.trim().slice(0, 180) || base.description,
    directionMode,
    entry: {
      ...base.entry,
      trigger,
      fvgEntryMode: text.includes("50%") || text.includes("ce") ? "ce50" : "edge",
    },
    filters: {
      ...base.filters,
      htfBiasAlignment,
      discountPremiumZone,
      requireDisplacement,
      sessions: sessions.length > 0 ? sessions : ["london", "ny_am"],
    },
    exit: {
      ...base.exit,
      slMode: trigger === "fvg_retest" || trigger === "ob_retest" ? "zone_edge" : "swing",
      tpRr,
      tp1Rr: moveToBeAtTp1 ? 1.0 : null,
      tp1ClosePct: moveToBeAtTp1 ? 50 : 0,
      moveToBeAtTp1,
    },
  };

  return {
    spec,
    rationaleVi: `Đã chuyển ý tưởng thành chiến thuật Pure PA/SMC (${trigger}) với R:R 1:${tpRr}${htfBiasAlignment ? `, lọc bias ${htf.toUpperCase()}` : ""}${moveToBeAtTp1 ? ", tự dời SL về BE tại 1R" : ""}.`,
    rationaleEn: `Compiled idea into a Gate-6 Pure PA/SMC strategy (${trigger}) targeting ${tpRr}R${htfBiasAlignment ? ` aligned with ${htf.toUpperCase()} bias` : ""}${moveToBeAtTp1 ? ", auto-BE at 1R" : ""}.`,
    mode: "heuristic",
  };
}

/**
 * Translates natural language strategy descriptions into a validated Gate-6 AlgoStrategySpec.
 * Uses DeepSeek / LM Studio when configured, with automatic deterministic fallback.
 */
export async function generateAlgoStrategyFromPrompt(
  input: AiStrategyGenerationInput,
): Promise<AiStrategyGenerationResult> {
  const hasDeepSeek = Boolean(process.env.DEEPSEEK_API_KEY?.trim());
  const hasLmStudio = Boolean(process.env.LMSTUDIO_BASE_URL?.trim());

  if (!hasDeepSeek && !hasLmStudio) {
    return buildHeuristicStrategy(input);
  }

  try {
    const model = hasDeepSeek
      ? getModel("deepseek", process.env.DEEPSEEK_MODEL || "deepseek-chat", process.env.DEEPSEEK_API_KEY!)
      : getModel("lmstudio", process.env.LMSTUDIO_MODEL || "local-model", process.env.LMSTUDIO_API_KEY || "lm-studio");

    const systemPrompt = `You are a quantitative Pure Price Action & SMC strategy architect.
Convert the user's request into a strict JSON object with keys:
- "spec": valid AlgoStrategySpec using ONLY these entry triggers: ${ALGO_ENTRY_TRIGGERS.join(", ")}.
  symbol="${input.symbol.toUpperCase()}", timeframe="${input.timeframe}", htfTimeframe="${input.htfTimeframe ?? "h1"}".
  Never suggest RSI, MACD, Bollinger, or lagging indicators.
- "rationaleVi": concise 1-sentence Vietnamese explanation.
- "rationaleEn": concise 1-sentence English explanation.
Respond with JSON only, no markdown fences.`;

    const { text } = await generateText({
      model,
      system: systemPrompt,
      prompt: input.prompt,
      temperature: 0.2,
    });

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return buildHeuristicStrategy(input);
    }

    const parsed = JSON.parse(jsonMatch[0]) as {
      spec?: unknown;
      rationaleVi?: string;
      rationaleEn?: string;
    };
    const validated = algoStrategySpecSchema.safeParse(parsed.spec);
    if (!validated.success) {
      return buildHeuristicStrategy(input);
    }

    return {
      spec: validated.data,
      rationaleVi: parsed.rationaleVi || "Đã tạo chiến thuật Pure PA/SMC bằng AI.",
      rationaleEn: parsed.rationaleEn || "Generated Pure PA/SMC strategy via AI.",
      mode: "llm",
    };
  } catch {
    return buildHeuristicStrategy(input);
  }
}
