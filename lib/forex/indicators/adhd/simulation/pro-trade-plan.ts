import type { AdhdBar } from "../types";
import { getBarTime } from "../types";

export type ProTradeOptions = {
  slCalcMode?: "atr_trail" | "swing_hl" | "atr_mult";
  slLookback?: number;
  slAtrMult?: number;
  slExitMode?: "touch" | "close";
  enableBe?: boolean;
  enableTrailTp2?: boolean;
  tp3Action?: "exit_full" | "trail_runner";
  tp1Mult?: number;
  tp2Mult?: number;
  tp3Mult?: number;
};

export type ActiveTrade = {
  isActive: boolean;
  isLong: boolean;
  entryBar: number;
  entryTime: number;
  exitBar?: number;
  exitTime?: number;
  entryPrice: number;
  initSlPrice: number;
  slPrice: number;
  tp1Price: number;
  tp2Price: number;
  tp3Price: number;
  tp1Hit: boolean;
  tp2Hit: boolean;
  tp3Hit: boolean;
  beHit: boolean;
  slHit: boolean;
  realizedR?: number;
};

export type SignalPerformance = {
  totalSignals: number;
  tp1Hits: number;
  tp2Hits: number;
  tp3Hits: number;
  beHits: number;
  slHits: number;
  netR: number;
  winRate: number; // percentage
  tp2Rate: number;
  tp3Rate: number;
  beRate: number;
  slRate: number;
  credibility: "EXCELLENT" | "PROFITABLE" | "UNDERPERFORMING";
  credibilityVn: string;
};

export type SignalMarker = {
  time: number;
  type: "buy" | "sell";
  price: number;
  text: string;
  entry: number;
  sl: number;
  tp1: number;
  tp2: number;
  tp3: number;
};

export type TargetHitMarker = {
  time: number;
  type: "tp1" | "tp2" | "tp3" | "be" | "sl" | "rev_exit";
  price: number;
  text: string;
  tooltip?: string;
};

export type ProTradeSimulationResult = {
  activeTrade: ActiveTrade | null;
  performance: SignalPerformance;
  signalMarkers: SignalMarker[];
  targetHitMarkers: TargetHitMarker[];
};

/**
 * Port of Risk/Reward Trade Simulation & Performance Tracking
 * (indicator.pine lines 1199-1647 & 1649-1710)
 */
export function simulateProTradePlan(
  candles: AdhdBar[],
  signalDirs: (1 | -1)[],
  trailStops: number[],
  options?: ProTradeOptions,
): ProTradeSimulationResult {
  const n = candles.length;
  if (n === 0 || signalDirs.length === 0) {
    return {
      activeTrade: null,
      performance: {
        totalSignals: 0,
        tp1Hits: 0,
        tp2Hits: 0,
        tp3Hits: 0,
        beHits: 0,
        slHits: 0,
        netR: 0,
        winRate: 0,
        tp2Rate: 0,
        tp3Rate: 0,
        beRate: 0,
        slRate: 0,
        credibility: "UNDERPERFORMING",
        credibilityVn: "⭐ CẦN TỐI ƯU",
      },
      signalMarkers: [],
      targetHitMarkers: [],
    };
  }

  const tp1Mult = options?.tp1Mult ?? 1.0;
  const tp2Mult = options?.tp2Mult ?? 2.0;
  const tp3Mult = options?.tp3Mult ?? 3.0;
  const enableBe = options?.enableBe ?? true;
  const enableTrailTp2 = options?.enableTrailTp2 ?? true;
  const tp3Action = options?.tp3Action ?? "exit_full";
  const slExitMode = options?.slExitMode ?? "touch";

  let statTotal = 0;
  let statTp1 = 0;
  let statTp2 = 0;
  let statTp3 = 0;
  let statBe = 0;
  let statSl = 0;
  let statNetR = 0;

  const signalMarkers: SignalMarker[] = [];
  const targetHitMarkers: TargetHitMarker[] = [];

  let curTrade: ActiveTrade | null = null;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const curTime = getBarTime(c);
    const dir = signalDirs[i]!;
    const prevDir = i > 0 ? signalDirs[i - 1]! : dir;

    const rawBuy = dir === 1 && prevDir === -1;
    const rawSell = dir === -1 && prevDir === 1;

    // --- Process Buy Signal ---
    if (rawBuy) {
      if (curTrade && curTrade.isActive && !curTrade.isLong) {
        const revExitPrice = c.close;
        const initRisk = Math.abs(curTrade.initSlPrice - curTrade.entryPrice);
        const realizedR =
          initRisk > 0 ? (curTrade.entryPrice - revExitPrice) / initRisk : 0;
        if (!curTrade.tp1Hit && !curTrade.slHit && !curTrade.beHit) {
          if (realizedR < 0) statSl += 1;
          statNetR += realizedR;
        }
        curTrade.isActive = false;
        curTrade.exitBar = i;
        curTrade.exitTime = curTime;
        curTrade.realizedR = realizedR;
        targetHitMarkers.push({
          time: curTime,
          type: "rev_exit",
          price: c.high,
          text: "🔄\nĐảo Chiều",
          tooltip: `Đóng Vị Thế Đảo Chiều (SELL -> BUY) | Lãi/Lỗ: ${realizedR >= 0 ? "+" : ""}${realizedR.toFixed(2)}R`,
        });
      }

      const entryPrice = c.close;
      let slPrice =
        trailStops[i] != null && Number.isFinite(trailStops[i])
          ? trailStops[i]!
          : entryPrice - (c.high - c.low);
      if (slPrice >= entryPrice) {
        slPrice = entryPrice - Math.max(c.high - c.low, entryPrice * 0.003);
      }
      const risk = entryPrice - slPrice;
      const tp1Price = entryPrice + risk * tp1Mult;
      const tp2Price = entryPrice + risk * tp2Mult;
      const tp3Price = entryPrice + risk * tp3Mult;

      curTrade = {
        isActive: true,
        isLong: true,
        entryBar: i,
        entryTime: curTime,
        entryPrice,
        initSlPrice: slPrice,
        slPrice,
        tp1Price,
        tp2Price,
        tp3Price,
        tp1Hit: false,
        tp2Hit: false,
        tp3Hit: false,
        beHit: false,
        slHit: false,
      };
      statTotal += 1;
      signalMarkers.push({
        time: curTime,
        type: "buy",
        price: c.low,
        text: "Buy",
        entry: entryPrice,
        sl: slPrice,
        tp1: tp1Price,
        tp2: tp2Price,
        tp3: tp3Price,
      });
    }

    // --- Process Sell Signal ---
    if (rawSell) {
      if (curTrade && curTrade.isActive && curTrade.isLong) {
        const revExitPrice = c.close;
        const initRisk = Math.abs(curTrade.entryPrice - curTrade.initSlPrice);
        const realizedR =
          initRisk > 0 ? (revExitPrice - curTrade.entryPrice) / initRisk : 0;
        if (!curTrade.tp1Hit && !curTrade.slHit && !curTrade.beHit) {
          if (realizedR < 0) statSl += 1;
          statNetR += realizedR;
        }
        curTrade.isActive = false;
        curTrade.exitBar = i;
        curTrade.exitTime = curTime;
        curTrade.realizedR = realizedR;
        targetHitMarkers.push({
          time: curTime,
          type: "rev_exit",
          price: c.low,
          text: "🔄\nĐảo Chiều",
          tooltip: `Đóng Vị Thế Đảo Chiều (BUY -> SELL) | Lãi/Lỗ: ${realizedR >= 0 ? "+" : ""}${realizedR.toFixed(2)}R`,
        });
      }

      const entryPrice = c.close;
      let slPrice =
        trailStops[i] != null && Number.isFinite(trailStops[i])
          ? trailStops[i]!
          : entryPrice + (c.high - c.low);
      if (slPrice <= entryPrice) {
        slPrice = entryPrice + Math.max(c.high - c.low, entryPrice * 0.003);
      }
      const risk = slPrice - entryPrice;
      const tp1Price = entryPrice - risk * tp1Mult;
      const tp2Price = entryPrice - risk * tp2Mult;
      const tp3Price = entryPrice - risk * tp3Mult;

      curTrade = {
        isActive: true,
        isLong: false,
        entryBar: i,
        entryTime: curTime,
        entryPrice,
        initSlPrice: slPrice,
        slPrice,
        tp1Price,
        tp2Price,
        tp3Price,
        tp1Hit: false,
        tp2Hit: false,
        tp3Hit: false,
        beHit: false,
        slHit: false,
      };
      statTotal += 1;
      signalMarkers.push({
        time: curTime,
        type: "sell",
        price: c.high,
        text: "Sell",
        entry: entryPrice,
        sl: slPrice,
        tp1: tp1Price,
        tp2: tp2Price,
        tp3: tp3Price,
      });
    }

    // --- Track TP / SL Progression for Active Trade ---
    if (curTrade && curTrade.isActive && !rawBuy && !rawSell) {
      if (curTrade.isLong) {
        // TP1
        if (!curTrade.tp1Hit && c.high >= curTrade.tp1Price) {
          curTrade.tp1Hit = true;
          statTp1 += 1;
          statNetR += tp1Mult;
          if (enableBe) {
            curTrade.slPrice = curTrade.entryPrice;
          }
          targetHitMarkers.push({
            time: curTime,
            type: "tp1",
            price: c.high,
            text: "TP1\n•",
            tooltip: `🎯 Đạt TP1 (+1R: ${curTrade.tp1Price})`,
          });
        }
        // TP2
        if (!curTrade.tp2Hit && c.high >= curTrade.tp2Price) {
          curTrade.tp2Hit = true;
          statTp2 += 1;
          statNetR += tp2Mult - tp1Mult;
          if (enableTrailTp2) {
            curTrade.slPrice = curTrade.tp1Price;
          }
          targetHitMarkers.push({
            time: curTime,
            type: "tp2",
            price: c.high,
            text: "TP2\n•",
            tooltip: `🎯 Đạt TP2 (+2R: ${curTrade.tp2Price})`,
          });
        }
        // TP3
        if (!curTrade.tp3Hit && c.high >= curTrade.tp3Price) {
          curTrade.tp3Hit = true;
          statTp3 += 1;
          statNetR += tp3Mult - tp2Mult;
          if (tp3Action === "exit_full") {
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = curTime;
          } else if (trailStops[i] != null) {
            curTrade.slPrice = Math.max(curTrade.slPrice, trailStops[i]!);
          }
          targetHitMarkers.push({
            time: curTime,
            type: "tp3",
            price: c.high,
            text: "TP3\n•",
            tooltip: `🎯 Đạt TP3 (+3R: ${curTrade.tp3Price})`,
          });
        }

        // Runner update
        if (curTrade.isActive && curTrade.tp3Hit && trailStops[i] != null) {
          curTrade.slPrice = Math.max(curTrade.slPrice, trailStops[i]!);
        }

        // Check SL / BE
        const longSlCond =
          slExitMode === "close"
            ? c.close <= curTrade.slPrice
            : c.low <= curTrade.slPrice;
        if (
          curTrade.isActive &&
          !curTrade.slHit &&
          !curTrade.beHit &&
          longSlCond
        ) {
          if (curTrade.tp1Hit) {
            curTrade.beHit = true;
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = curTime;
            statBe += 1;
            targetHitMarkers.push({
              time: curTime,
              type: "be",
              price: c.low,
              text: "BE\n🛑",
              tooltip: "🛡️ Bảo Toàn Hòa Vốn (BE Exit)",
            });
          } else {
            curTrade.slHit = true;
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = curTime;
            statSl += 1;
            statNetR -= 1.0;
            targetHitMarkers.push({
              time: curTime,
              type: "sl",
              price: c.low,
              text: "SL\n🛑",
              tooltip: `🛑 Chạm Dừng Lỗ (SL Hit: ${curTrade.slPrice})`,
            });
          }
        }
      } else {
        // Short trade
        // TP1
        if (!curTrade.tp1Hit && c.low <= curTrade.tp1Price) {
          curTrade.tp1Hit = true;
          statTp1 += 1;
          statNetR += tp1Mult;
          if (enableBe) {
            curTrade.slPrice = curTrade.entryPrice;
          }
          targetHitMarkers.push({
            time: curTime,
            type: "tp1",
            price: c.low,
            text: "•\nTP1",
            tooltip: `🎯 Đạt TP1 (+1R: ${curTrade.tp1Price})`,
          });
        }
        // TP2
        if (!curTrade.tp2Hit && c.low <= curTrade.tp2Price) {
          curTrade.tp2Hit = true;
          statTp2 += 1;
          statNetR += tp2Mult - tp1Mult;
          if (enableTrailTp2) {
            curTrade.slPrice = curTrade.tp1Price;
          }
          targetHitMarkers.push({
            time: curTime,
            type: "tp2",
            price: c.low,
            text: "•\nTP2",
            tooltip: `🎯 Đạt TP2 (+2R: ${curTrade.tp2Price})`,
          });
        }
        // TP3
        if (!curTrade.tp3Hit && c.low <= curTrade.tp3Price) {
          curTrade.tp3Hit = true;
          statTp3 += 1;
          statNetR += tp3Mult - tp2Mult;
          if (tp3Action === "exit_full") {
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = curTime;
          } else if (trailStops[i] != null) {
            curTrade.slPrice = Math.min(curTrade.slPrice, trailStops[i]!);
          }
          targetHitMarkers.push({
            time: curTime,
            type: "tp3",
            price: c.low,
            text: "•\nTP3",
            tooltip: `🎯 Đạt TP3 (+3R: ${curTrade.tp3Price})`,
          });
        }

        // Runner update
        if (curTrade.isActive && curTrade.tp3Hit && trailStops[i] != null) {
          curTrade.slPrice = Math.min(curTrade.slPrice, trailStops[i]!);
        }

        // Check SL / BE
        const shortSlCond =
          slExitMode === "close"
            ? c.close >= curTrade.slPrice
            : c.high >= curTrade.slPrice;
        if (
          curTrade.isActive &&
          !curTrade.slHit &&
          !curTrade.beHit &&
          shortSlCond
        ) {
          if (curTrade.tp1Hit) {
            curTrade.beHit = true;
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = curTime;
            statBe += 1;
            targetHitMarkers.push({
              time: curTime,
              type: "be",
              price: c.high,
              text: "🛑\nBE",
              tooltip: "🛡️ Bảo Toàn Hòa Vốn (BE Exit)",
            });
          } else {
            curTrade.slHit = true;
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = curTime;
            statSl += 1;
            statNetR -= 1.0;
            targetHitMarkers.push({
              time: curTime,
              type: "sl",
              price: c.high,
              text: "🛑\nSL",
              tooltip: `🛑 Chạm Dừng Lỗ (SL Hit: ${curTrade.slPrice})`,
            });
          }
        }
      }
    }
  }

  const winRate = statTotal > 0 ? (statTp1 / statTotal) * 100 : 0;
  const tp2Rate = statTotal > 0 ? (statTp2 / statTotal) * 100 : 0;
  const tp3Rate = statTotal > 0 ? (statTp3 / statTotal) * 100 : 0;
  const beRate = statTotal > 0 ? (statBe / statTotal) * 100 : 0;
  const slRate = statTotal > 0 ? (statSl / statTotal) * 100 : 0;

  const isHighPerf =
    (statNetR >= 30.0 && winRate >= 40.0) || (winRate >= 60.0 && statNetR > 0);
  const isModPerf = statNetR > 0 || winRate >= 45.0;

  const credibility = isHighPerf
    ? "EXCELLENT"
    : isModPerf
      ? "PROFITABLE"
      : "UNDERPERFORMING";

  const credibilityVn = isHighPerf
    ? "⭐⭐⭐ XUẤT SẮC"
    : isModPerf
      ? "⭐⭐ HIỆU QUẢ"
      : "⭐ CẦN TỐI ƯU";

  return {
    activeTrade: curTrade,
    performance: {
      totalSignals: statTotal,
      tp1Hits: statTp1,
      tp2Hits: statTp2,
      tp3Hits: statTp3,
      beHits: statBe,
      slHits: statSl,
      netR: Number(statNetR.toFixed(1)),
      winRate: Number(winRate.toFixed(1)),
      tp2Rate: Number(tp2Rate.toFixed(1)),
      tp3Rate: Number(tp3Rate.toFixed(1)),
      beRate: Number(beRate.toFixed(1)),
      slRate: Number(slRate.toFixed(1)),
      credibility,
      credibilityVn,
    },
    signalMarkers,
    targetHitMarkers,
  };
}
