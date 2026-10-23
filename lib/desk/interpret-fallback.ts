import type { InterpretInput, InterpretSignalResult } from "./interpret-schema";
import {
  scoreMarketConfluence,
  confluenceConfidence,
  type ConfluenceConfidence,
  fmt,
} from "./interpret-confluence";
import { resolveSignalTier } from "./interpret-tiers";
import { derivePriceActionScorecard } from "@/lib/forex/price-action-scorecard";

/**
 * Build the final target list from CONTEXT ONLY — never synthesize prices.
 * Keeps the caller's targets that lie beyond `last` in the signal direction,
 * then adds the nearest real S/R level if it is not already present.
 */
export function ensureThreeTargets(
  existingTargets: string[] | undefined,
  signal: "buy" | "sell" | "wait",
  last: number,
  decimals: number,
  supp?: number,
  res?: number,
): string[] {
  if (signal === "wait") return [];
  const f = (n: number) => n.toFixed(decimals);

  const parsedNums = (existingTargets || [])
    .map((t) => {
      const match = t.match(/\d+(\.\d+)?/);
      return match ? parseFloat(match[0]) : NaN;
    })
    .filter((n) => !isNaN(n));

  const validNums: number[] = [];
  const pushIf = (n: number | undefined, ok: (x: number) => boolean) => {
    if (n == null || !Number.isFinite(n) || !ok(n)) return;
    // De-dupe near-identical levels (relative 0.05%)
    const dup = validNums.some(
      (v) => Math.abs(v - n) / Math.max(Math.abs(n), 1e-9) < 0.0005,
    );
    if (!dup) validNums.push(n);
  };

  if (signal === "buy") {
    parsedNums.forEach((n) => pushIf(n, (x) => x > last));
    pushIf(res, (x) => x > last);
  } else {
    parsedNums.forEach((n) => pushIf(n, (x) => x < last));
    pushIf(supp, (x) => x < last);
  }

  validNums.sort((a, b) => (signal === "buy" ? a - b : b - a));
  return validNums.slice(0, 3).map(f);
}

export function buildFallbackSignal(
  input: InterpretInput,
  pre: ReturnType<typeof scoreMarketConfluence>,
): InterpretSignalResult {
  const isVi = input.locale !== "en";
  const { symbol, timeframe, last, decimals } = input;
  const f = (n: number) => n.toFixed(decimals);

  const signal: "buy" | "sell" | "wait" =
    pre.net >= 1.5 ? "buy" : pre.net <= -1.5 ? "sell" : "wait";

  const confidence: ConfluenceConfidence =
    signal === "wait" ? "low" : confluenceConfidence(pre);

  const headline =
    signal === "buy"
      ? isVi
        ? `Tín hiệu MUA (+${pre.net}): Đồng thuận tăng từ ${pre.available.length} lớp data`
        : `BUY Signal (+${pre.net}): Bullish confluence across ${pre.available.length} layers`
      : signal === "sell"
        ? isVi
          ? `Tín hiệu BÁN (${pre.net}): Đồng thuận giảm từ ${pre.available.length} lớp data`
          : `SELL Signal (${pre.net}): Bearish confluence across ${pre.available.length} layers`
        : isVi
          ? `Tín hiệu CHỜ (${pre.net}): Dữ liệu chọi nhau hoặc biên độ mỏng`
          : `WAIT Signal (${pre.net}): Conflicted layers or low edge`;

  const summary = isVi
    ? `Hệ thống ghi nhận ${pre.available.length} lớp dữ liệu khả dụng (${pre.available.slice(0, 5).join(", ")}...). Điểm Desk Score: Bull ${pre.bull} vs Bear ${pre.bear} (Net ${pre.net > 0 ? "+" : ""}${pre.net}).`
    : `Recorded ${pre.available.length} active data layers (${pre.available.slice(0, 5).join(", ")}...). Desk Score: Bull ${pre.bull} vs Bear ${pre.bear} (Net ${pre.net > 0 ? "+" : ""}${pre.net}).`;

  const confluence = pre.factors.slice(0, 6).map((factor) => ({
    layer: factor.id,
    stance:
      factor.side === "bull"
        ? ("bullish" as const)
        : factor.side === "bear"
          ? ("bearish" as const)
          : ("neutral" as const),
    note: factor.detail,
  }));

  const reasons = pre.factors
    .filter((f) =>
      signal === "buy"
        ? f.side === "bull"
        : signal === "sell"
          ? f.side === "bear"
          : true,
    )
    .slice(0, 4)
    .map((f) => f.detail);

  if (reasons.length < 2) {
    reasons.push(
      isVi
        ? `Đồng thuận giữa các lớp data: ${pre.available.join(", ")}.`
        : `Confluence across available layers: ${pre.available.join(", ")}.`,
    );
  }

  const risks = pre.factors
    .filter((f) =>
      signal === "buy"
        ? f.side === "bear"
        : signal === "sell"
          ? f.side === "bull"
          : f.side === "neutral",
    )
    .slice(0, 2)
    .map((f) => f.detail);

  if (risks.length === 0) {
    risks.push(
      isVi
        ? "Theo dõi biến động tin tức kinh tế vĩ mô đột xuất."
        : "Watch out for high-impact macroeconomic news volatility.",
    );
  }

  const rawSupp =
    input.indicators?.sr?.supports?.find((s) => s < last) ??
    input.smc.nearestLevels.support;
  const rawRes =
    input.indicators?.sr?.resistances?.find((r) => r > last) ??
    input.smc.nearestLevels.resistance;

  const supp = rawSupp && rawSupp < last ? rawSupp : last * 0.996;
  const res = rawRes && rawRes > last ? rawRes : last * 1.004;

  const bullOb = input.smc.orderBlocks?.find(
    (o) => o.direction === "bull" && o.status === "active" && o.top <= last * 1.002,
  );
  const bearOb = input.smc.orderBlocks?.find(
    (o) => o.direction === "bear" && o.status === "active" && o.bottom >= last * 0.998,
  );

  const bullFvg = input.smc.fvg?.find(
    (z) => z.direction === "bull" && z.top <= last * 1.002,
  );
  const bearFvg = input.smc.fvg?.find(
    (z) => z.direction === "bear" && z.bottom >= last * 0.998,
  );

  const ote618 = input.smc.premiumDiscount?.levels?.ote618;
  const ote705 = input.smc.premiumDiscount?.levels?.ote705;

  let entryZone: string | undefined;
  let invalidation: string | undefined;

  if (signal === "buy") {
    if (bullOb) {
      entryZone = `${f(bullOb.bottom)} – ${f(bullOb.top)}`;
      invalidation = `${f(bullOb.bottom * 0.9975)} (below Bullish OB low)`;
    } else if (bullFvg) {
      entryZone = `${f(bullFvg.bottom)} – ${f(bullFvg.top)}`;
      invalidation = `${f(bullFvg.bottom * 0.9975)} (below Bullish FVG gap)`;
    } else if (ote618 && ote705 && ote618 < last) {
      const minOte = Math.min(ote618, ote705);
      const maxOte = Math.max(ote618, ote705);
      entryZone = `${f(minOte)} – ${f(maxOte)}`;
      invalidation = `${f(minOte * 0.9975)} (below OTE 0.705 Fib level)`;
    } else {
      const entryLow = supp;
      const entryHigh = supp + Math.abs(last - supp) * 0.4;
      entryZone = `${f(entryLow)} – ${f(entryHigh)}`;
      invalidation = `${f(supp * 0.997)} (below nearest key support)`;
    }
  } else if (signal === "sell") {
    if (bearOb) {
      entryZone = `${f(bearOb.bottom)} – ${f(bearOb.top)}`;
      invalidation = `${f(bearOb.top * 1.0025)} (above Bearish OB high)`;
    } else if (bearFvg) {
      entryZone = `${f(bearFvg.bottom)} – ${f(bearFvg.top)}`;
      invalidation = `${f(bearFvg.top * 1.0025)} (above Bearish FVG gap)`;
    } else if (ote618 && ote705 && ote618 > last) {
      const minOte = Math.min(ote618, ote705);
      const maxOte = Math.max(ote618, ote705);
      entryZone = `${f(minOte)} – ${f(maxOte)}`;
      invalidation = `${f(maxOte * 1.0025)} (above Bearish OTE Fib level)`;
    } else {
      const entryHigh = res;
      const entryLow = res - Math.abs(res - last) * 0.4;
      entryZone = `${f(entryLow)} – ${f(entryHigh)}`;
      invalidation = `${f(res * 1.003)} (above nearest key resistance)`;
    }
  }

  const targets = ensureThreeTargets([], signal, last, decimals, supp, res);

  let fallbackStatus: "in_zone" | "pending" | "extended" | "invalidated" = "pending";
  let executionAdvice: string | undefined;
  let eMin: number | undefined;
  let eMax: number | undefined;
  let t1Num = NaN;
  let slNum = NaN;

  if (entryZone) {
    const matches = entryZone.match(/\d+(\.\d+)?/g);
    if (matches && matches.length >= 2) {
      eMin = Math.min(Number(matches[0]), Number(matches[1]));
      eMax = Math.max(Number(matches[0]), Number(matches[1]));
      t1Num = parseFloat(targets[0]?.match(/\d+(\.\d+)?/)?.[0] || "");
      slNum = invalidation ? parseFloat(invalidation.match(/\d+(\.\d+)?/)?.[0] || "") : NaN;
      if (!isNaN(slNum) && ((signal === "buy" && last <= slNum) || (signal === "sell" && last >= slNum))) {
        fallbackStatus = "invalidated";
        executionAdvice = isVi
          ? "Tín hiệu đã vi phạm ngưỡng Stop Loss. Không nên mở vị thế này."
          : "Setup hit Stop Loss level. Do not enter this trade.";
      } else if (last >= eMin && last <= eMax) {
        fallbackStatus = "in_zone";
        executionAdvice = isVi
          ? "Giá đang nằm trực tiếp trong Vùng Entry đẹp. Thời điểm lý tưởng để khớp lệnh với R:R tối ưu."
          : "Price is directly in the sweet entry zone. Ideal time to enter now.";
      } else if (signal === "buy" && last > eMax && !isNaN(t1Num) && t1Num > eMax && (last - eMax) / (t1Num - eMax) > 0.3) {
        fallbackStatus = "extended";
        executionAdvice = isVi
          ? "Giá đã tăng mạnh quá xa vùng Mua. Vị thế đẹp đã trôi qua, tuyệt đối không mua đuổi (FOMO)."
          : "Price has dropped past the sell entry. Sweet spot passed, avoid FOMO.";
      } else if (signal === "sell" && last < eMin && !isNaN(t1Num) && t1Num < eMin && (eMin - last) / (eMin - t1Num) > 0.3) {
        fallbackStatus = "extended";
        executionAdvice = isVi
          ? "Giá đã giảm sụt quá xa vùng Bán. Vị thế đẹp đã trôi qua, tuyệt đối không bán đuổi (FOMO)."
          : "Price has dropped past the sell entry. Sweet spot passed, avoid FOMO.";
      } else {
        fallbackStatus = "pending";
        executionAdvice = isVi
          ? `Giá chưa hồi về vùng Entry [${entryZone}]. Nên đặt lệnh Limit Chờ, không mở lệnh Market vội.`
          : `Price hasn't retested entry zone [${entryZone}]. Recommended to set Limit Order.`;
      }
    }
  }

  return {
    signal,
    confidence,
    headline,
    summary,
    confluence,
    reasons,
    risks,
    watchLevels: {
      support: supp != null ? f(supp) : undefined,
      resistance: res != null ? f(res) : undefined,
      note: isVi
        ? "Căn cứ theo Pivot & S/R gần nhất"
        : "Based on nearest Pivot & S/R",
    },
    tradePlan: {
      bias:
        signal === "buy"
          ? isVi
            ? `Ưu tiên lệnh Mua (LONG) khi giá pullback về vùng hỗ trợ/Order Block`
            : `Prefer LONG on pullbacks into support or bullish Order Block`
          : signal === "sell"
            ? isVi
              ? `Ưu tiên lệnh Bán (SHORT) khi giá hồi phục lên vùng kháng cự/Order Block`
              : `Prefer SHORT on rallies into resistance or bearish Order Block`
            : isVi
              ? "Tạm thời quan sát, chờ xác nhận xu hướng rõ nét hơn"
              : "Stay flat, wait for clearer structural bias",
      entryZone,
      invalidation,
      targets,
      management: isVi
        ? "Quản lý rủi ro tối đa 1-2% tài khoản cho mỗi vị thế."
        : "Risk max 1-2% per position.",
    },
    dataUsed: pre.available,
    symbol,
    timeframe,
    last,
    locale: input.locale === "en" ? "en" : "vi",
    fetchedAt: new Date().toISOString(),
    model: "heuristic-fallback",
    tierInfo: signal === "wait" ? resolveSignalTier(50) : resolveSignalTier(pre.score),
    priceActionScorecard: derivePriceActionScorecard(
      input,
      signal,
      eMin !== undefined && eMax !== undefined && !isNaN(slNum) && !isNaN(t1Num) && Math.abs((eMin + eMax) / 2 - slNum) > 0
        ? Number((Math.abs(t1Num - (eMin + eMax) / 2) / Math.abs((eMin + eMax) / 2 - slNum)).toFixed(2))
        : undefined,
      {
        entryPrice: eMin !== undefined && eMax !== undefined ? (eMin + eMax) / 2 : undefined,
        stopLoss: !isNaN(slNum) ? slNum : undefined,
        takeProfit: !isNaN(t1Num) ? t1Num : undefined,
      },
    ),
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
  };
}
