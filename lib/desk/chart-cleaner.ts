import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
} from "@/components/charts/trading-chart";
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";

export type CleanLevelsOptions = {
  srLevels?: Array<{ price: number; kind: string }>;
  premiumDiscount?: {
    equilibrium: number;
    dealingRangeHigh?: number;
    dealingRangeLow?: number;
    levels?: {
      ote618?: number;
      ote705?: number;
      fib50?: number;
    };
  } | null;
  drawOnLiquidity?: {
    bsl?: { level: number; description?: string; side?: string };
    ssl?: { level: number; description?: string; side?: string };
  } | null;
  liquidity?: Array<{
    side: "buy_side" | "sell_side";
    level: number;
    swept: boolean;
  }> | null;
  pivot?: {
    history?: Array<{
      levels: Record<string, number>;
      startTs?: number;
      endTs?: number;
    }>;
    current?: Record<string, number>;
  } | null;
  currentPrice?: number;
  indicators: IndicatorVisibility;
};

/**
 * Builds a minimalist, uncluttered set of horizontal price levels according
 * to price-action-playbook-2026 (Max 4-5 total levels on chart).
 */
export function buildCleanLevels(options: CleanLevelsOptions): TradingLevel[] {
  const {
    srLevels,
    premiumDiscount,
    drawOnLiquidity,
    liquidity,
    pivot,
    currentPrice,
    indicators,
  } = options;

  const levels: TradingLevel[] = [];

  // 1. Dealing Range Equilibrium (EQ 50%) — purple dashed line
  if (indicators.range && premiumDiscount && Number.isFinite(premiumDiscount.equilibrium)) {
    levels.push({
      price: premiumDiscount.equilibrium,
      title: "EQ 50%",
      color: "rgba(167, 139, 250, 0.7)",
      dashed: true,
    });

    // Only show DR boundaries if price is directly challenging them (< 1.5% distance)
    if (
      currentPrice != null &&
      premiumDiscount.dealingRangeHigh != null &&
      Math.abs(premiumDiscount.dealingRangeHigh - currentPrice) / currentPrice < 0.015
    ) {
      levels.push({
        price: premiumDiscount.dealingRangeHigh,
        title: "DR-H",
        color: "rgba(167, 139, 250, 0.5)",
        dashed: true,
      });
    }
    if (
      currentPrice != null &&
      premiumDiscount.dealingRangeLow != null &&
      Math.abs(premiumDiscount.dealingRangeLow - currentPrice) / currentPrice < 0.015
    ) {
      levels.push({
        price: premiumDiscount.dealingRangeLow,
        title: "DR-L",
        color: "rgba(167, 139, 250, 0.5)",
        dashed: true,
      });
    }
  }

  // 2. Key S/R — Strict limit: Exactly 1 nearest Resistance above price & 1 nearest Support below price
  if (indicators.sr && srLevels && srLevels.length > 0) {
    if (currentPrice != null && Number.isFinite(currentPrice)) {
      const resistances = srLevels
        .filter((l) => l.kind === "resistance" || l.price >= currentPrice)
        .sort((a, b) => Math.abs(a.price - currentPrice) - Math.abs(b.price - currentPrice));
      const supports = srLevels
        .filter((l) => l.kind === "support" || l.price < currentPrice)
        .sort((a, b) => Math.abs(a.price - currentPrice) - Math.abs(b.price - currentPrice));

      if (resistances[0]) {
        levels.push({
          price: resistances[0].price,
          title: "Kháng cự",
          color: "rgba(244, 63, 94, 0.75)",
          dashed: true,
        });
      }
      if (supports[0]) {
        levels.push({
          price: supports[0].price,
          title: "Hỗ trợ",
          color: "rgba(16, 185, 129, 0.75)",
          dashed: true,
        });
      }
    } else {
      const firstRes = srLevels.find((l) => l.kind === "resistance");
      const firstSup = srLevels.find((l) => l.kind === "support");
      if (firstRes) {
        levels.push({
          price: firstRes.price,
          title: "Kháng cự",
          color: "rgba(244, 63, 94, 0.75)",
          dashed: true,
        });
      }
      if (firstSup) {
        levels.push({
          price: firstSup.price,
          title: "Hỗ trợ",
          color: "rgba(16, 185, 129, 0.75)",
          dashed: true,
        });
      }
    }
  }

  // 3. Liquidity Levels (BSL / SSL) — Clean horizontal levels instead of thick rectangular boxes
  if (indicators.liq) {
    let bslPrice: number | undefined = drawOnLiquidity?.bsl?.level;
    let sslPrice: number | undefined = drawOnLiquidity?.ssl?.level;

    if (bslPrice == null && liquidity && liquidity.length > 0) {
      const unsweptBuys = liquidity.filter((l) => !l.swept && l.side === "buy_side");
      if (currentPrice != null) {
        unsweptBuys.sort(
          (a, b) => Math.abs(a.level - currentPrice) - Math.abs(b.level - currentPrice),
        );
      }
      bslPrice = unsweptBuys[0]?.level;
    }

    if (sslPrice == null && liquidity && liquidity.length > 0) {
      const unsweptSells = liquidity.filter((l) => !l.swept && l.side === "sell_side");
      if (currentPrice != null) {
        unsweptSells.sort(
          (a, b) => Math.abs(a.level - currentPrice) - Math.abs(b.level - currentPrice),
        );
      }
      sslPrice = unsweptSells[0]?.level;
    }

    if (bslPrice != null && Number.isFinite(bslPrice)) {
      levels.push({
        price: bslPrice,
        title: "$$$ BSL",
        color: "rgba(244, 63, 94, 0.7)",
        dashed: true,
      });
    }

    if (sslPrice != null && Number.isFinite(sslPrice)) {
      levels.push({
        price: sslPrice,
        title: "$$$ SSL",
        color: "rgba(16, 185, 129, 0.7)",
        dashed: true,
      });
    }
  }

  // 4. Central Pivot (P only) — Never draw the full 7-line grid
  if (indicators.pivot && pivot) {
    let centralPivot: number | undefined;
    if (pivot.current?.pivot != null && Number.isFinite(pivot.current.pivot)) {
      centralPivot = pivot.current.pivot;
    } else if (pivot.history && pivot.history.length > 0) {
      const seg = pivot.history[pivot.history.length - 1];
      if (seg?.levels?.pivot != null && Number.isFinite(seg.levels.pivot)) {
        centralPivot = seg.levels.pivot;
      }
    }

    if (centralPivot != null) {
      levels.push({
        price: centralPivot,
        title: "Pivot P",
        color: "rgba(251, 140, 0, 0.7)",
        dashed: true,
      });
    }
  }

  // 5. Clutter Guard: Enforce strict ceiling of <= 5 levels total on the chart
  if (levels.length > 5) {
    const eqLevel = levels.find((l) => l.title.startsWith("EQ"));
    const others = levels.filter((l) => !l.title.startsWith("EQ"));

    if (currentPrice != null) {
      others.sort(
        (a, b) => Math.abs(a.price - currentPrice) - Math.abs(b.price - currentPrice),
      );
    }

    const maxOthers = eqLevel ? 4 : 5;
    const kept = others.slice(0, maxOthers);
    return eqLevel ? [eqLevel, ...kept] : kept;
  }

  return levels;
}

export type CleanBoxesOptions = {
  smcData?: {
    fvg?: Array<{
      direction: "bull" | "bear";
      top: number;
      bottom: number;
      ce?: number;
      mitigated: boolean;
      timestamp?: number;
      time?: string;
      index?: number;
    }>;
    orderBlocks?: Array<{
      direction: "bull" | "bear";
      top: number;
      bottom: number;
      meanThreshold?: number;
      status: "active" | "mitigated" | "breaker" | "invalidated";
      isBreaker?: boolean;
      timestamp?: number;
      time?: string;
      index?: number;
    }>;
  } | null;
  indicators: IndicatorVisibility;
  currentPrice?: number;
  findCandleIndex?: (ts?: number | string) => { index?: number; sec?: number };
};

/**
 * Builds clean active SMC boxes (Max 2 FVG and 2 OB).
 * Completely eliminates invalidated/mitigated boxes to prevent chart clutter.
 */
export function buildCleanBoxes(options: CleanBoxesOptions): TradingBox[] {
  const { smcData, indicators, currentPrice, findCandleIndex } = options;
  if (!smcData) return [];

  const boxes: TradingBox[] = [];

  const resolveIndex = (
    tsOrIndex?: number | string,
  ): { index?: number; sec?: number } => {
    if (typeof tsOrIndex === "number" && tsOrIndex >= 0 && tsOrIndex < 100000) {
      return { index: tsOrIndex };
    }
    if (findCandleIndex && tsOrIndex != null) {
      return findCandleIndex(tsOrIndex);
    }
    if (typeof tsOrIndex === "number" && tsOrIndex > 100000) {
      return { sec: tsOrIndex > 1e11 ? Math.floor(tsOrIndex / 1000) : tsOrIndex };
    }
    return {};
  };

  const byPriceProximity = <T extends { top: number; bottom: number }>(a: T, b: T) => {
    if (currentPrice == null) return 0;
    return (
      Math.abs((a.top + a.bottom) / 2 - currentPrice) -
      Math.abs((b.top + b.bottom) / 2 - currentPrice)
    );
  };

  // 1. FVG: Only unmitigated gaps. Max 1 bull below price and 1 bear above price (max 2 total)
  if (indicators.fvg && smcData.fvg && smcData.fvg.length > 0) {
    const activeFvgs = smcData.fvg.filter((f) => !f.mitigated);

    const bullFvgs = activeFvgs
      .filter((f) => f.direction === "bull")
      .sort(byPriceProximity);
    const bearFvgs = activeFvgs
      .filter((f) => f.direction === "bear")
      .sort(byPriceProximity);

    const selectedFvgs = [bullFvgs[0], bearFvgs[0]].filter(
      (f): f is NonNullable<typeof f> => f != null,
    );

    selectedFvgs.forEach((f, i) => {
      const isBull = f.direction === "bull";
      const start = resolveIndex(f.index ?? f.timestamp ?? f.time);

      boxes.push({
        id: `clean-fvg-${i}-${f.top}-${f.bottom}`,
        top: f.top,
        bottom: f.bottom,
        startBarIndex: start.index,
        startTime: start.sec,
        color: isBull ? "rgba(16, 185, 129, 0.06)" : "rgba(244, 63, 94, 0.06)",
        borderColor: isBull ? "rgba(16, 185, 129, 0.45)" : "rgba(244, 63, 94, 0.45)",
        label: "FVG",
        midline: true,
        midlineLabel: "CE 50%",
        midlineColor: isBull ? "rgba(16, 185, 129, 0.7)" : "rgba(244, 63, 94, 0.7)",
        extendRight: true,
        dashed: false,
        glassStyle: true,
        kind: "fvg",
      });
    });
  }

  // 2. Order Blocks: Only active blocks or breakers. Max 1 bull and 1 bear (max 2 total)
  if (indicators.ob && smcData.orderBlocks && smcData.orderBlocks.length > 0) {
    const activeObs = smcData.orderBlocks.filter(
      (ob) => ob.status === "active" || ob.status === "breaker" || ob.isBreaker,
    );

    const bullObs = activeObs
      .filter((ob) => ob.direction === "bull")
      .sort(byPriceProximity);
    const bearObs = activeObs
      .filter((ob) => ob.direction === "bear")
      .sort(byPriceProximity);

    const selectedObs = [bullObs[0], bearObs[0]].filter(
      (ob): ob is NonNullable<typeof ob> => ob != null,
    );

    selectedObs.forEach((ob, i) => {
      const isBull = ob.direction === "bull";
      const isBreaker = ob.isBreaker || ob.status === "breaker";
      const start = resolveIndex(ob.index ?? ob.timestamp ?? ob.time);

      const color = isBreaker
        ? "rgba(168, 85, 247, 0.06)"
        : isBull
          ? "rgba(16, 185, 129, 0.06)"
          : "rgba(244, 63, 94, 0.06)";

      const borderColor = isBreaker
        ? "rgba(168, 85, 247, 0.45)"
        : isBull
          ? "rgba(16, 185, 129, 0.45)"
          : "rgba(244, 63, 94, 0.45)";

      const midlineColor = isBreaker
        ? "rgba(168, 85, 247, 0.7)"
        : isBull
          ? "rgba(16, 185, 129, 0.7)"
          : "rgba(244, 63, 94, 0.7)";

      boxes.push({
        id: `clean-ob-${i}-${ob.top}-${ob.bottom}`,
        top: ob.top,
        bottom: ob.bottom,
        startBarIndex: start.index,
        startTime: start.sec,
        color,
        borderColor,
        label: isBreaker ? "Breaker" : "OB",
        midline: true,
        midlineLabel: "MT 50%",
        midlineColor,
        extendRight: true,
        dashed: isBreaker,
        glassStyle: true,
        kind: isBreaker ? "breaker" : "ob",
      });
    });
  }

  return boxes;
}

export type CleanMarkersOptions = {
  structureEvents?: Array<{
    type: "bos" | "choch" | "mss";
    direction: "bull" | "bear";
    level: number;
    displacement?: boolean;
    hasFvg?: boolean;
    time?: string;
    brokenTime?: string;
    brokenIndex?: number;
    timestamp?: number;
  }> | null;
  indicators: IndicatorVisibility;
  candleData: TradingCandle[];
};

/**
 * Builds clean structure event markers (BOS / CHoCH / MSS) directly on candle bars.
 * Limited to the 3-4 most recent events according to Price Action 2026.
 */
export function buildCleanMarkers(options: CleanMarkersOptions): TradingMarker[] {
  const { structureEvents, indicators, candleData } = options;
  if (!indicators.structure || !structureEvents || structureEvents.length === 0 || candleData.length === 0) {
    return [];
  }

  // Helper to map event time/index to closest candle timestamp
  const findCandleTime = (
    brokenTime?: string,
    brokenIndex?: number,
    time?: string,
    timestamp?: number,
  ): number => {
    if (brokenIndex != null && brokenIndex >= 0 && brokenIndex < candleData.length) {
      return candleData[brokenIndex]!.time;
    }

    let targetSec: number | undefined;
    if (brokenTime) {
      const p = Date.parse(brokenTime);
      if (!isNaN(p)) targetSec = Math.floor(p / 1000);
    } else if (timestamp != null) {
      targetSec = timestamp > 1e11 ? Math.floor(timestamp / 1000) : timestamp;
    } else if (time) {
      const p = Date.parse(time);
      if (!isNaN(p)) targetSec = Math.floor(p / 1000);
    }

    if (targetSec == null) {
      return candleData[candleData.length - 1]!.time;
    }

    // Binary search for closest candle
    let low = 0;
    let high = candleData.length - 1;
    if (targetSec <= candleData[0]!.time) return candleData[0]!.time;
    if (targetSec >= candleData[high]!.time) return candleData[high]!.time;

    while (low <= high) {
      const mid = (low + high) >> 1;
      const t = candleData[mid]!.time;
      if (t === targetSec) return t;
      if (t < targetSec) low = mid + 1;
      else high = mid - 1;
    }

    const tLow = candleData[Math.max(0, high)]!.time;
    const tHigh = candleData[Math.min(candleData.length - 1, low)]!.time;
    return Math.abs(tLow - targetSec) <= Math.abs(tHigh - targetSec) ? tLow : tHigh;
  };

  // Limit to at most the 3 most recent structure events
  const recentEvents = structureEvents.slice(-3);
  const markers: TradingMarker[] = [];

  for (const s of recentEvents) {
    const time = findCandleTime(s.brokenTime, s.brokenIndex, s.time, s.timestamp);
    const isBull = s.direction === "bull";

    if (s.type === "mss") {
      markers.push({
        time,
        position: isBull ? "belowBar" : "aboveBar",
        shape: isBull ? "arrowUp" : "arrowDown",
        color: "#38bdf8",
        text: isBull ? "MSS ↑" : "MSS ↓",
      });
    } else if (s.type === "bos") {
      markers.push({
        time,
        position: isBull ? "belowBar" : "aboveBar",
        shape: "square",
        color: isBull ? "#10b981" : "#ef4444",
        text: "BOS",
      });
    } else if (s.type === "choch") {
      markers.push({
        time,
        position: isBull ? "belowBar" : "aboveBar",
        shape: "circle",
        color: "#f59e0b",
        text: "CHoCH",
      });
    }
  }

  // Lightweight Charts requires markers sorted by time ascending
  return markers.sort((a, b) => a.time - b.time);
}
