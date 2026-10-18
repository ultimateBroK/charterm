import {
  analyzePriceAction,
  type PriceActionAnalysis,
} from "@/lib/forex/price-action";
import {
  detectPoiRejections,
  type PoiRejection,
  type PoiZone,
} from "@/lib/forex/poi-rejection";

import type {
  InterpretInput,
  Factor,
  FactorFamily,
} from "./interpret-schema";
import { FAMILY_BY_ID } from "./interpret-schema";

export type ConfluenceConfidence = "low" | "medium" | "high";

export function fmt(n: number, decimals: number): string {
  return n.toFixed(decimals);
}

export function distPct(from: number, to: number): number | null {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === 0) return null;
  return Number((((to - from) / from) * 100).toFixed(3));
}

/**
 * Deterministic multi-layer score — same inputs a discretionary trader
 * would cross-check. Weights are educational heuristics, not a black-box.
 */
export function scoreMarketConfluence(input: InterpretInput): {
  score: number;
  bull: number;
  bear: number;
  neutral: number;
  net: number;
  bullPct: number;
  bearPct: number;
  scorePct: number;
  factors: Factor[];
  available: string[];
  missing: string[];
  regime: "trending" | "ranging" | "mixed";
  familyAlignment: {
    alignedBull: number;
    alignedBear: number;
    nets: Record<string, number>;
  };
  poiRejections: PoiRejection[];
} {
  const isVi = input.locale !== "en";
  const { indicators: ind, smc, last, decimals } = input;
  const factors: Factor[] = [];
  const available: string[] = [];
  const missing: string[] = [];

  const push = (f: Omit<Factor, "family">) => {
    const factor: Factor = {
      ...f,
      family: FAMILY_BY_ID[f.id] ?? "momentum",
    };
    factors.push(factor);
    if (!available.includes(factor.id)) available.push(factor.id);
  };

  // --- Price Action ---
  const pa =
    input.priceAction ??
    (input.bars ? analyzePriceAction(input.bars, decimals) : null);
  if (pa) {
    if (pa.patterns.length > 0) {
      for (const pattern of pa.patterns) {
        push({
          id: "Price Action",
          side:
            pattern.type === "bullish"
              ? "bull"
              : pattern.type === "bearish"
                ? "bear"
                : "neutral",
          weight: pattern.strength === "strong" ? 1.6 : 1.2,
          detail: isVi ? pattern.detailVi : pattern.detail,
        });
      }
    } else {
      push({
        id: "Price Action",
        side: pa.lastCandle.isBullish ? "bull" : "bear",
        weight: 0.4,
        detail: isVi
          ? `Nến gần nhất ${pa.lastCandle.isBullish ? "Tăng" : "Giảm"} (thân ${Math.round((pa.lastCandle.body / (pa.lastCandle.range || 1)) * 100)}%)`
          : `Last bar ${pa.lastCandle.isBullish ? "bullish" : "bearish"} (body ${Math.round((pa.lastCandle.body / (pa.lastCandle.range || 1)) * 100)}%)`,
      });
    }

    if (pa.structure.bias !== "neutral") {
      push({
        id: "Price Action Structure",
        side: pa.structure.bias === "bullish" ? "bull" : "bear",
        weight: 1.4,
        detail: isVi ? pa.structure.descriptionVi : pa.structure.description,
      });
    } else {
      push({
        id: "Price Action Structure",
        side: "neutral",
        weight: 0.5,
        detail: isVi ? pa.structure.descriptionVi : pa.structure.description,
      });
    }
  } else missing.push("Price Action");

  // --- Price trend ---
  if (input.trend) {
    available.push("Trend");
    if (input.trend === "up") {
      push({
        id: "Trend",
        side: "bull",
        weight: 1,
        detail: isVi ? `Xu hướng giá tăng (${input.trend})` : `Price trend=${input.trend}`,
      });
    } else if (input.trend === "down") {
      push({
        id: "Trend",
        side: "bear",
        weight: 1,
        detail: isVi ? `Xu hướng giá giảm (${input.trend})` : `Price trend=${input.trend}`,
      });
    } else {
      push({
        id: "Trend",
        side: "neutral",
        weight: 0.5,
        detail: isVi ? "Giá đi ngang" : "Sideways price trend",
      });
    }
  } else missing.push("Trend");

  // --- Key S/R & Pivot Location ---
  if (ind?.pivot) {
    const p = ind.pivot.pivot;
    if (last > p) {
      push({
        id: "Pivot",
        side: "bull",
        weight: 0.6,
        detail: isVi ? `Giá trên Pivot ${fmt(p, decimals)}` : `Price above pivot ${fmt(p, decimals)}`,
      });
    } else if (last < p) {
      push({
        id: "Pivot",
        side: "bear",
        weight: 0.6,
        detail: isVi ? `Giá dưới Pivot ${fmt(p, decimals)}` : `Price below pivot ${fmt(p, decimals)}`,
      });
    } else {
      push({ id: "Pivot", side: "neutral", weight: 0.3, detail: isVi ? "Tại vị trí Pivot" : "At pivot" });
    }
  }

  if (ind?.sr && (ind.sr.supports?.length || ind.sr.resistances?.length)) {
    available.push("S/R");
    const nearS = ind.sr.supports?.[0];
    const nearR = ind.sr.resistances?.[0];
    const dS = nearS != null ? distPct(last, nearS) : null;
    const dR = nearR != null ? distPct(last, nearR) : null;
    push({
      id: "S/R",
      side: "neutral",
      weight: 0.4,
      detail: isVi
        ? `Hỗ trợ gần S=${nearS != null ? fmt(nearS, decimals) : "—"} (${dS ?? "—"}%) R=${nearR != null ? fmt(nearR, decimals) : "—"} (${dR ?? "—"}%)`
        : `Nearest S=${nearS != null ? fmt(nearS, decimals) : "—"} (${dS ?? "—"}%) R=${nearR != null ? fmt(nearR, decimals) : "—"} (${dR ?? "—"}%)`,
    });
  }

  const lastStruct = smc.structure[0];
  if (lastStruct) {
    const isMss = lastStruct.type === "mss";
    const isChoch = lastStruct.type === "choch";
    push({
      id: "Structure",
      side: lastStruct.direction === "bull" ? "bull" : "bear",
      weight: isMss ? 1.7 : isChoch ? 1.4 : 1.1,
      detail: isVi
        ? `Cấu trúc gần nhất ${lastStruct.type.toUpperCase()} ${lastStruct.direction === "bull" ? "Tăng" : "Giảm"} @${fmt(lastStruct.level, decimals)}${lastStruct.displacement ? " [Xung lực mạnh Displacement]" : ""}`
        : `Last ${lastStruct.type.toUpperCase()} ${lastStruct.direction} @${fmt(lastStruct.level, decimals)}${lastStruct.displacement ? " [Displacement]" : ""}`,
    });
  } else missing.push("Structure");

  const activeFvg = smc.fvg.filter((f) => !f.mitigated);
  if (activeFvg.length) {
    const bull = activeFvg.filter((f) => f.direction === "bull").length;
    const bear = activeFvg.filter((f) => f.direction === "bear").length;
    if (bull > bear) {
      push({
        id: "FVG",
        side: "bull",
        weight: 0.9,
        detail: isVi
          ? `${bull} FVG tăng vs ${bear} FVG giảm chưa lấp (CE 50%)`
          : `${bull} bull vs ${bear} bear unfilled FVG (CE 50%)`,
      });
    } else if (bear > bull) {
      push({
        id: "FVG",
        side: "bear",
        weight: 0.9,
        detail: isVi
          ? `${bear} FVG giảm vs ${bull} FVG tăng chưa lấp (CE 50%)`
          : `${bear} bear vs ${bull} bull unfilled FVG (CE 50%)`,
      });
    } else {
      push({
        id: "FVG",
        side: "neutral",
        weight: 0.4,
        detail: isVi ? "Các vùng FVG đan xen chưa lấp" : "Mixed unfilled FVGs",
      });
    }
  } else missing.push("FVG");

  const activeOb = smc.orderBlocks.filter(
    (o) => o.status === "active" || o.status === "breaker",
  );
  if (activeOb.length) {
    const bull = activeOb.filter((o) => o.direction === "bull" && o.status === "active").length;
    const bear = activeOb.filter((o) => o.direction === "bear" && o.status === "active").length;
    if (bull > bear) {
      push({
        id: "OB",
        side: "bull",
        weight: 1,
        detail: isVi ? `${bull} OB tăng hoạt động / ${bear} OB giảm (Mean Threshold 50%)` : `${bull} active bull OB / ${bear} bear (Mean Threshold 50%)`,
      });
    } else if (bear > bull) {
      push({
        id: "OB",
        side: "bear",
        weight: 1,
        detail: isVi ? `${bear} OB giảm hoạt động / ${bull} OB tăng (Mean Threshold 50%)` : `${bear} active bear OB / ${bull} bull (Mean Threshold 50%)`,
      });
    } else {
      push({
        id: "OB",
        side: "neutral",
        weight: 0.4,
        detail: isVi ? "Vùng OB cân bằng / Breaker OB" : "Balanced / breaker OBs",
      });
    }
  } else missing.push("OB");

  const liq = smc.liquidity.filter((l) => !l.swept);
  if (liq.length) {
    available.push("Liquidity");
    const bsl = liq.filter((l) => l.side === "buy_side");
    const ssl = liq.filter((l) => l.side === "sell_side");
    const nearestBsl = bsl.find((l) => l.level > last);
    const nearestSsl = ssl.find((l) => l.level < last);
    push({
      id: "Liquidity",
      side: "neutral",
      weight: 0.5,
      detail: isVi
        ? `Thanh khoản mở BSL (Đỉnh)×${bsl.length}${nearestBsl ? ` [@${fmt(nearestBsl.level, decimals)}]` : ""} | SSL (Đáy)×${ssl.length}${nearestSsl ? ` [@${fmt(nearestSsl.level, decimals)}]` : ""} — mục tiêu hút giá (DOL)`
        : `Open pools BSL (Highs)×${bsl.length}${nearestBsl ? ` [@${fmt(nearestBsl.level, decimals)}]` : ""} | SSL (Lows)×${ssl.length}${nearestSsl ? ` [@${fmt(nearestSsl.level, decimals)}]` : ""} — draw on liquidity (DOL)`,
    });
  } else missing.push("Liquidity");

  const pd = smc.premiumDiscount;
  if (pd) {
    if (pd.zone === "discount") {
      push({
        id: "Premium/Discount",
        side: "bull",
        weight: 1.3,
        detail: isVi
          ? `Vùng Giá rẻ Discount (${Math.round(pd.position * 100)}%) impulse=${pd.impulse ?? "—"} — ưu tiên Long`
          : `Discount zone (${Math.round(pd.position * 100)}%) impulse=${pd.impulse ?? "—"} — longs preferred if HTF allows`,
      });
    } else if (pd.zone === "premium") {
      push({
        id: "Premium/Discount",
        side: "bear",
        weight: 1.3,
        detail: isVi
          ? `Vùng Giá cao Premium (${Math.round(pd.position * 100)}%) impulse=${pd.impulse ?? "—"} — ưu tiên Short`
          : `Premium zone (${Math.round(pd.position * 100)}%) impulse=${pd.impulse ?? "—"} — shorts preferred if HTF allows`,
      });
    } else {
      push({
        id: "Premium/Discount",
        side: "neutral",
        weight: 0.5,
        detail: isVi
          ? `Gần vùng cân bằng Equilibrium (${Math.round(pd.position * 100)}%)`
          : `Near equilibrium (${Math.round(pd.position * 100)}%)`,
      });
    }
  } else missing.push("Premium/Discount");

  if (smc.mtf) {
    const htf = smc.mtf.htfBias?.toLowerCase() ?? "";
    const ltf = smc.mtf.ltfBias?.toLowerCase() ?? "";
    const htfBull = htf.includes("bull");
    const htfBear = htf.includes("bear");
    const ltfBull = ltf.includes("bull");
    const ltfBear = ltf.includes("bear");
    if (htfBull && ltfBull) {
      push({
        id: "MTF",
        side: "bull",
        weight: 2,
        detail: isVi
          ? `HTF ${smc.mtf.htfTimeframe} + LTF cùng xu hướng Tăng · đồng thuận=${smc.mtf.confluence}`
          : `HTF ${smc.mtf.htfTimeframe} + LTF aligned bull · confluence=${smc.mtf.confluence}`,
      });
    } else if (htfBear && ltfBear) {
      push({
        id: "MTF",
        side: "bear",
        weight: 2,
        detail: isVi
          ? `HTF ${smc.mtf.htfTimeframe} + LTF cùng xu hướng Giảm · đồng thuận=${smc.mtf.confluence}`
          : `HTF ${smc.mtf.htfTimeframe} + LTF aligned bear · confluence=${smc.mtf.confluence}`,
      });
    } else if (htfBull || htfBear) {
      push({
        id: "MTF",
        side: htfBull ? "bull" : "bear",
        weight: 1.2,
        detail: isVi
          ? `HTF ${htf} vs LTF ${ltf} — xung đột → ưu tiên chờ hoặc theo HTF`
          : `HTF ${htf} vs LTF ${ltf} — conflict → prefer wait or HTF-only pullback`,
      });
      if ((htfBull && ltfBear) || (htfBear && ltfBull)) {
        push({
          id: "MTF",
          side: "neutral",
          weight: 0.8,
          detail: isVi
            ? "Xung đột MTF — giảm độ tin cậy / chờ LTF đồng thuận lại"
            : "MTF conflict — lower confidence / wait for LTF realign",
        });
      }
    } else {
      push({
        id: "MTF",
        side: "neutral",
        weight: 0.6,
        detail: isVi
          ? `MTF chưa rõ htf=${smc.mtf.htfBias} ltf=${smc.mtf.ltfBias}`
          : `MTF unclear htf=${smc.mtf.htfBias} ltf=${smc.mtf.ltfBias}`,
      });
    }
  } else missing.push("MTF");

  // --- Session / killzone timing ---
  if (input.sessions) {
    const kz = input.sessions.activeKillzones ?? [];
    if (kz.length > 0) {
      push({
        id: "Sessions",
        side: "neutral",
        weight: 0.6,
        detail: isVi
          ? `Killzone hoạt động: ${kz.join(", ")} — thời điểm thanh khoản cao`
          : `Active killzones: ${kz.join(", ")} — high-liquidity timing`,
      });
    } else if (input.sessions.silverBulletActive) {
      push({
        id: "Sessions",
        side: "neutral",
        weight: 0.8,
        detail: isVi
          ? "Silver Bullet đang hoạt động — cửa sổ vào lệnh ưu tiên"
          : "Silver Bullet active — priority entry window",
      });
    } else {
      push({
        id: "Sessions",
        side: "neutral",
        weight: 0.3,
        detail: isVi
          ? "Ngoài killzone — thanh khoản mỏng, tín hiệu kém tin cậy"
          : "Outside killzones — thin liquidity, less reliable signals",
      });
    }
  }

  // --- POI rejection trigger ---
  let poiRejections: PoiRejection[] = [];
  const atrVal = pa?.lastCandle?.atr ?? ind?.classic?.atr?.value;
  if (input.bars && atrVal != null && atrVal > 0) {
    const zones: PoiZone[] = [
      ...smc.orderBlocks
        .filter((o) => o.status === "active" || o.status === "breaker")
        .map((o) => ({
          id: `ob-${o.direction}-${o.bottom}`,
          type: "ob" as const,
          direction: o.direction,
          top: o.top,
          bottom: o.bottom,
        })),
      ...smc.fvg
        .filter((f) => !f.mitigated)
        .map((f) => ({
          id: `fvg-${f.direction}-${f.bottom}`,
          type: "fvg" as const,
          direction: f.direction,
          top: f.top,
          bottom: f.bottom,
        })),
    ];
    const pdZones = smc.premiumDiscount;
    if (pdZones && pdZones.levels?.ote618 != null && pdZones.levels?.ote705 != null) {
      zones.push({
        id: "ote",
        type: "ote",
        direction: pdZones.impulse === "down" ? "bear" : "bull",
        top: Math.max(pdZones.levels.ote618, pdZones.levels.ote705),
        bottom: Math.min(pdZones.levels.ote618, pdZones.levels.ote705),
      });
    }
    poiRejections = detectPoiRejections(input.bars, zones, atrVal, {
      decimals,
    });
    const trigger =
      poiRejections.find((r) => r.rejected && r.strength === "strong") ??
      poiRejections.find((r) => r.rejected);
    if (trigger) {
      push({
        id: "POI Rejection",
        side: trigger.zone.direction === "bull" ? "bull" : "bear",
        weight: trigger.strength === "strong" ? 1.2 : 0.8,
        detail: isVi ? trigger.detailVi : trigger.detailEn,
      });
    }
  }

  // --- Structure-based market regime (Playbook Section 3.2) ---
  let regime: "trending" | "ranging" | "mixed" = "mixed";
  const htf = smc.mtf?.htfBias?.toLowerCase() ?? "";
  const ltf = smc.mtf?.ltfBias?.toLowerCase() ?? "";
  const paBias = pa?.structure?.bias;

  if (
    (htf.includes("bull") && ltf.includes("bull")) ||
    (htf.includes("bear") && ltf.includes("bear")) ||
    (paBias === "bullish" && (htf.includes("bull") || !htf)) ||
    (paBias === "bearish" && (htf.includes("bear") || !htf))
  ) {
    regime = "trending";
  } else if (
    paBias === "neutral" ||
    smc.premiumDiscount?.zone === "equilibrium" ||
    (htf.includes("neutral") && ltf.includes("neutral"))
  ) {
    regime = "ranging";
  }

  const familyNet = (): Map<FactorFamily, number> => {
    const m = new Map<FactorFamily, number>();
    for (const f of factors) {
      const delta =
        f.side === "bull" ? f.weight : f.side === "bear" ? -f.weight : 0;
      m.set(f.family, (m.get(f.family) ?? 0) + delta);
    }
    return m;
  };

  const structNet = familyNet().get("structure") ?? 0;
  // If market has clear structure, downgrade counter-structure candlesticks lacking POI rejection
  if (Math.abs(structNet) >= 2.0) {
    for (const f of factors) {
      if (f.family === "candlestick" && f.side !== "neutral") {
        const opposing = structNet > 0 ? f.side === "bear" : f.side === "bull";
        if (opposing && poiRejections.length === 0) {
          f.side = "neutral";
          f.weight = Math.min(f.weight, 0.4);
          f.detail += isVi
            ? " — nến ngược cấu trúc chính khi chưa có MSS/POI, hạ cấp"
            : " — counter-trend candle without POI confirmation, downgraded";
        }
      }
    }
  }

  if (regime === "ranging") {
    for (const f of factors) {
      if (f.side !== "neutral") {
        f.weight = Number((f.weight * 0.7).toFixed(2));
      }
    }
  }

  const famNets = familyNet();
  const alignedBull = [...famNets.values()].filter((n) => n >= 0.8).length;
  const alignedBear = [...famNets.values()].filter((n) => n <= -0.8).length;

  let bull = 0;
  let bear = 0;
  let neutral = 0;
  for (const f of factors) {
    if (f.side === "bull") bull += f.weight;
    else if (f.side === "bear") bear += f.weight;
    else neutral += f.weight;
  }

  const totalDir = bull + bear;
  const ratio = totalDir > 0 ? (bull - bear) / (totalDir + 0.5 * neutral) : 0;
  const clampedRatio = Math.max(-1, Math.min(1, ratio));
  const score = Math.round(50 + 50 * clampedRatio);

  const bullPct = totalDir > 0 ? Math.round((bull / totalDir) * 100) : 50;
  const bearPct = totalDir > 0 ? Math.round((bear / totalDir) * 100) : 50;
  const netNum = Number((bull - bear).toFixed(2));
  const scorePct = netNum >= 0 ? bullPct : bearPct;

  const avail = [...new Set(available)];
  const miss = [...new Set(missing)].filter((m) => !avail.includes(m));

  return {
    score,
    bull: Number(bull.toFixed(2)),
    bear: Number(bear.toFixed(2)),
    neutral: Number(neutral.toFixed(2)),
    net: netNum,
    bullPct,
    bearPct,
    scorePct,
    factors,
    available: avail,
    missing: miss,
    regime,
    familyAlignment: {
      alignedBull,
      alignedBear,
      nets: Object.fromEntries(famNets),
    },
    poiRejections,
  };
}

export function confluenceConfidence(pre: {
  regime: "trending" | "ranging" | "mixed";
  familyAlignment: { alignedBull: number; alignedBear: number };
}): ConfluenceConfidence {
  const aligned = Math.max(
    pre.familyAlignment.alignedBull,
    pre.familyAlignment.alignedBear,
  );
  const opposed = Math.min(
    pre.familyAlignment.alignedBull,
    pre.familyAlignment.alignedBear,
  );
  if (aligned >= 3 && opposed <= 1 && pre.regime !== "ranging") return "high";
  if (aligned >= 2) return "medium";
  return "low";
}

export function compactContext(
  input: InterpretInput,
  pre: ReturnType<typeof scoreMarketConfluence>
) {
  const isVi = input.locale !== "en";
  const pa =
    input.priceAction ??
    (input.bars ? analyzePriceAction(input.bars, input.decimals) : null);
  const { indicators: ind, smc, decimals, last } = input;
  const f = (n: number) => fmt(n, decimals);

  const activeFvg = smc.fvg.filter((x) => !x.mitigated).slice(0, 5);
  const activeOb = smc.orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 5);
  const liq = smc.liquidity.filter((l) => !l.swept).slice(0, 5);
  const struct = smc.structure.slice(0, 6);
  const pd = smc.premiumDiscount;
  const c = ind?.classic;

  const atr = pa?.lastCandle?.atr ?? c?.atr?.value ?? null;
  const levelDist = (price: number | null | undefined) => {
    if (price == null) return null;
    const pct = distPct(last, price);
    const atrMult =
      atr != null && atr > 0
        ? Number((Math.abs(price - last) / atr).toFixed(2))
        : null;
    return {
      price: f(price),
      distPct: pct,
      atrAway: atrMult,
    };
  };

  return {
    meta: {
      symbol: input.symbol,
      timeframe: input.timeframe,
      last: f(last),
      changePct: input.changePct,
      trend: input.trend,
      bars: smc.bars ?? null,
    },
    macroAndMarketState: {
      sessions: input.sessions ?? null,
      calendar: input.calendar ?? null,
      correlations: input.correlations ?? null,
    },
    dataInventory: {
      available: pre.available,
      missing: pre.missing,
      factorCount: pre.factors.length,
    },
    preScore: {
      bull: pre.bull,
      bear: pre.bear,
      net: pre.net,
      regime: pre.regime,
      familyAlignment: pre.familyAlignment,
      hint:
        pre.net >= 1.5
          ? "scaffold_lean_long"
          : pre.net <= -1.5
            ? "scaffold_lean_short"
            : "scaffold_wait_or_low_edge",
      factors: pre.factors.map((x) => ({
        layer: x.id,
        side: x.side,
        weight: x.weight,
        detail: x.detail,
      })),
    },
    layers: {
      volatilityAtr: atr != null ? { atr: f(atr), stopBufferRef: f(atr * 1.2) } : null,
      pivot: ind?.pivot
        ? {
            method: ind.pivot.method,
            anchor: ind.pivot.anchor,
            P: f(ind.pivot.pivot),
            R1: f(ind.pivot.r1),
            R2: f(ind.pivot.r2),
            R3: f(ind.pivot.r3),
            S1: f(ind.pivot.s1),
            S2: f(ind.pivot.s2),
            S3: f(ind.pivot.s3),
            distToP: levelDist(ind.pivot.pivot),
            distToR1: levelDist(ind.pivot.r1),
            distToS1: levelDist(ind.pivot.s1),
          }
        : null,
      swingSR: {
        supports: ind?.sr?.supports ? ind.sr.supports.slice(0, 3).map((x) => levelDist(x)) : [],
        resistances: ind?.sr?.resistances ? ind.sr.resistances.slice(0, 3).map((x) => levelDist(x)) : [],
      },
      mtf: smc.mtf
        ? {
            htf: smc.mtf.htfTimeframe,
            htfBias: smc.mtf.htfBias,
            ltfBias: smc.mtf.ltfBias,
            confluence: smc.mtf.confluence,
            htfZone: smc.mtf.htfZone,
            htfLastStructure: smc.mtf.htfLastStructure
              ? `${smc.mtf.htfLastStructure.type} ${smc.mtf.htfLastStructure.direction} @${f(smc.mtf.htfLastStructure.level)}`
              : null,
            ltfLastStructure: smc.mtf.ltfLastStructure
              ? `${smc.mtf.ltfLastStructure.type} ${smc.mtf.ltfLastStructure.direction} @${f(smc.mtf.ltfLastStructure.level)}`
              : null,
          }
        : null,
      premiumDiscount: pd
        ? {
            zone: pd.zone,
            positionPct: Math.round(pd.position * 100),
            impulse: pd.impulse,
            eq: f(pd.equilibrium),
            high: f(pd.dealingRangeHigh),
            low: f(pd.dealingRangeLow),
            ote618: f(pd.levels.ote618),
            ote705: f(pd.levels.ote705),
            fib50: f(pd.levels.fib50),
            distToEq: levelDist(pd.equilibrium),
            distToOte: levelDist(pd.levels.ote618),
          }
        : null,
      nearest: {
        support: levelDist(smc.nearestLevels.support),
        resistance: levelDist(smc.nearestLevels.resistance),
      },
      structure: struct.map(
        (s) => `${s.type} ${s.direction} @${f(s.level)}`,
      ),
      fvg: activeFvg.map(
        (z) =>
          `${z.direction} ${f(z.bottom)}–${f(z.top)} mid=${f((z.top + z.bottom) / 2)}`,
      ),
      orderBlocks: activeOb.map(
        (o) =>
          `${o.direction} ${o.status} ${f(o.bottom)}–${f(o.top)}`,
      ),
      liquidity: liq.map(
        (l) =>
          `${l.side === "buy_side" ? "BSL" : "SSL"} @${f(l.level)} x${l.members} distPct=${distPct(last, l.level)}`,
      ),
      poiRejections: pre.poiRejections
        .filter((r) => r.rejected)
        .slice(0, 3)
        .map((r) => (isVi ? r.detailVi : r.detailEn)),
      priceAction: pa
        ? {
            patterns: pa.patterns.map((p) => ({
              name: isVi ? p.nameVi : p.name,
              type: p.type,
              detail: isVi ? p.detailVi : p.detail,
            })),
            structure: {
              bias: pa.structure.bias,
              detail: isVi ? pa.structure.descriptionVi : pa.structure.description,
            },
            summary: isVi ? pa.summaryVi : pa.summary,
          }
        : null,
    },
    smcModelBrief: smc.modelBrief?.slice(0, 1200) ?? null,
  };
}

export const TRADER_PLAYBOOK = `
You think like a senior Pure Price Action desk trader following "Price Action Playbook 2026" — NO lagging indicators (no RSI, MACD, EMA crosses, Bollinger).

CORE PRICE ACTION PRINCIPLE:
"Pattern không sinh lời, vị trí mới sinh lời. Nghĩa của nến đến từ vị trí tương tác với vùng giá."
Ask 3 questions before every idea: (1) Thị trường đang đi hướng nào? (2) Vùng giá nào quan trọng? (3) Ngay tại vùng đó giá đang làm gì?

TOP-DOWN MULTI-TIMEFRAME ANALYSIS (Playbook Section 3.4):
1) HTF (D1 / H4): Bias định hướng, dealing range, vùng thanh khoản lớn BSL/SSL. Không vào lệnh tại đây.
2) Intermediate (H4 / H1): 3–7 vùng giá trọng yếu (Key S/R, Order Block, FVG, Số tròn, PDH/PDL).
3) LTF Trigger (M15 / M5): Điểm vào lệnh có xác nhận nến (Pin bar, Engulfing), MSS có xung lực (displacement), quản lý lệnh.

5 PURE PRICE ACTION PILLARS:
1) Cấu trúc (Structure): Higher Highs/Lows vs Lower Highs/Lows. BOS (tiếp diễn), CHoCH (cảnh báo đổi chiều), MSS (đổi cấu trúc mạnh kèm displacement để lại FVG).
2) Vị trí (Location): Dealing range & Premium/Discount. Ưu tiên MUA ở Discount (<50% EQ, OTE 0.618–0.79). Ưu tiên BÁN ở Premium (>50% EQ). Tuyệt đối không mua đuổi ở Premium.
3) Vùng POI & Thanh khoản (POI & Liquidity):
   - Order Block (OB): nến ngược chiều trước nhịp đẩy; vô hiệu khi nến đóng xuyên >50% thân (Mean Threshold).
   - Fair Value Gap (FVG): khoảng trống 3 nến; Consequent Encroachment (CE) 50% là vùng limit đẹp nhất.
   - BSL/SSL Liquidity Sweeps: Quét đỉnh/đáy rồi đóng nến rút râu trở lại. Cần MSS xác nhận trước khi vào lệnh.
4) Giải phẫu nến (Candlestick Anatomy):
   - Pin bar / Rejection: râu nến ≥ 2/3 range cắm vào vùng POI.
   - Engulfing: thân bao trọn nến trước tại vùng POI.
   - Displacement: nến thân lớn > 1.2x ATR. Compression: nến nhỏ < 0.5x ATR.
   - Vị trí đóng cửa: trong 1/3 biên độ (top 1/3 = phe mua kiểm soát, bottom 1/3 = phe bán kiểm soát).
5) Thời điểm & Phiên (Timing & Killzones):
   - Cửa sổ ưu tiên: London Open (13h–16h VN), NY AM (19h–22h VN), Silver Bullet (14h–15h, 21h–22h VN).
   - Đứng ngoài 15–30 phút trước/sau tin lớn (CPI, NFP, FOMC).

QUY TẮC RỦI RO & QUẢN TRỊ LỆNH (Mục 8 & 9):
- Invalidation trước, Stop Loss sau, Sizing cuối cùng: Đặt SL ngoài cấu trúc/vùng POI + đệm spread.
- R:R tối thiểu ≥ 2.0R tới vùng thanh khoản đối ứng. Dưới 2R thì BỎ LỆNH.
- Cấm nhồi lệnh DCA khi giá đi ngược.
- Thang điểm 9 tiêu chí A+: Chỉ vào lệnh khi đạt ≥ 7/9 điểm. 5–6 điểm = B trade (bỏ qua/chờ). < 5 điểm = Không giao dịch.
`.trim();
