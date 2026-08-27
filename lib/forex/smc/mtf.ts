import type { OhlcBar } from "../analyze";
import { analyzeSmc } from "./run";
import type { PremiumDiscountResult } from "./premium-discount";

export type HtfBias = "bullish" | "bearish" | "neutral";

export type MtfStructureResult = {
  htf: {
    timeframe: string;
    bias: HtfBias;
    lastStructure?: {
      type: "bos" | "choch" | "mss";
      direction: "bull" | "bear";
      level: number;
    };
    premiumDiscount?: PremiumDiscountResult | null;
    nearestLevels: { support?: number; resistance?: number };
    last: number;
  };
  ltf: {
    timeframe: string;
    bias: HtfBias;
    lastStructure?: {
      type: "bos" | "choch" | "mss";
      direction: "bull" | "bear";
      level: number;
    };
    premiumDiscount?: PremiumDiscountResult | null;
    nearestLevels: { support?: number; resistance?: number };
    last: number;
    fvgActive: number;
    obActive: number;
  };
  confluence: "aligned_bull" | "aligned_bear" | "mixed" | "neutral";
  narrative: string;
};

function biasFrom(
  structure: Array<{ direction: "bull" | "bear" }>,
  pd: PremiumDiscountResult | null,
): HtfBias {
  const last = structure[0];
  if (last?.direction === "bull") return "bullish";
  if (last?.direction === "bear") return "bearish";
  if (pd) {
    if (pd.zone === "discount" && pd.position < 0.4) return "bullish";
    if (pd.zone === "premium" && pd.position > 0.6) return "bearish";
  }
  return "neutral";
}

/**
 * Multi-timeframe: HTF bias + LTF structure confluence.
 */
export function analyzeMtfStructure(options: {
  htfBars: OhlcBar[];
  ltfBars: OhlcBar[];
  htfTimeframe: string;
  ltfTimeframe: string;
  htfSwingLength?: number;
  ltfSwingLength?: number;
  decimals?: number;
}): MtfStructureResult {
  const decimals = options.decimals ?? 5;
  const htfSmc = analyzeSmc(options.htfBars, {
    swingLength: options.htfSwingLength ?? 5,
    decimals,
  });
  const ltfSmc = analyzeSmc(options.ltfBars, {
    swingLength: options.ltfSwingLength ?? 5,
    decimals,
  });

  const htfBias = biasFrom(htfSmc.structure, htfSmc.premiumDiscount);
  const ltfBias = biasFrom(ltfSmc.structure, ltfSmc.premiumDiscount);

  let confluence: MtfStructureResult["confluence"] = "neutral";
  if (htfBias === "bullish" && ltfBias === "bullish") confluence = "aligned_bull";
  else if (htfBias === "bearish" && ltfBias === "bearish")
    confluence = "aligned_bear";
  else if (htfBias === "neutral" && ltfBias === "neutral") confluence = "neutral";
  else confluence = "mixed";

  const htfLast = options.htfBars.at(-1)?.close ?? 0;
  const ltfLast = options.ltfBars.at(-1)?.close ?? 0;

  const narrative = [
    `HTF ${options.htfTimeframe.toUpperCase()} bias=${htfBias}`,
    htfSmc.structure[0]
      ? `HTF ${htfSmc.structure[0].type.toUpperCase()} ${htfSmc.structure[0].direction}@${htfSmc.structure[0].level}`
      : null,
    htfSmc.premiumDiscount
      ? `HTF ${htfSmc.premiumDiscount.zone} pos=${htfSmc.premiumDiscount.position}`
      : null,
    `LTF ${options.ltfTimeframe.toUpperCase()} bias=${ltfBias}`,
    ltfSmc.structure[0]
      ? `LTF ${ltfSmc.structure[0].type.toUpperCase()} ${ltfSmc.structure[0].direction}@${ltfSmc.structure[0].level}`
      : null,
    `confluence=${confluence}`,
  ]
    .filter(Boolean)
    .join(" | ");

  return {
    htf: {
      timeframe: options.htfTimeframe,
      bias: htfBias,
      lastStructure: htfSmc.structure[0]
        ? {
            type: htfSmc.structure[0].type,
            direction: htfSmc.structure[0].direction,
            level: htfSmc.structure[0].level,
          }
        : undefined,
      premiumDiscount: htfSmc.premiumDiscount,
      nearestLevels: htfSmc.nearestLevels,
      last: htfLast,
    },
    ltf: {
      timeframe: options.ltfTimeframe,
      bias: ltfBias,
      lastStructure: ltfSmc.structure[0]
        ? {
            type: ltfSmc.structure[0].type,
            direction: ltfSmc.structure[0].direction,
            level: ltfSmc.structure[0].level,
          }
        : undefined,
      premiumDiscount: ltfSmc.premiumDiscount,
      nearestLevels: ltfSmc.nearestLevels,
      last: ltfLast,
      fvgActive: ltfSmc.fvg.filter((f) => !f.mitigated).length,
      obActive: ltfSmc.orderBlocks.filter((o) => o.status === "active").length,
    },
    confluence,
    narrative,
  };
}
