/**
 * Key Levels & Order Flow + Trend Signals Pro [ADHD Pro Engine]
 * Pure TypeScript port of indicator.pine
 * 
 * Provides:
 * 1. Ehlers 2-pole SuperSmoother filter
 * 2. Wilder's ATR & True Range
 * 3. Twin Trend Volatility Engine & Trailing Stop Line
 * 4. ProTrade Risk/Reward Simulation (Entry, SL, TP1, TP2, TP3, BE, Net R, Win Rate)
 * 5. Anchored VWAP & StdDev Bands
 * 6. EMA Pack (EMA 21, 34, 89)
 * 7. Order Flow Session (POC, VAH, VAL, vPOC)
 * 8. SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB)
 * 9. HTF Key Levels (PDH/PDL, 2D H/L, PWH/PWL)
 * 10. ICT Killzones (Asia, London, NY AM, NY PM)
 * 11. MTF Trend Confluence Dashboard
 */

export type AdhdBar = {
  timestamp?: number;
  time?: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export function getBarTime(b: AdhdBar): number {
  if (typeof b.time === "number" && Number.isFinite(b.time)) {
    return b.time > 1e11 ? Math.floor(b.time / 1000) : b.time;
  }
  if (typeof b.timestamp === "number" && Number.isFinite(b.timestamp)) {
    return b.timestamp > 1e11 ? Math.floor(b.timestamp / 1000) : b.timestamp;
  }
  return 0;
}
/**
 * Daily session boundary aligned to 05:00 AM Vietnam time (UTC+7).
 * 05:00 AM VN time = 22:00 UTC previous day.
 * Shifting by +2 hours (+7200s) aligns 22:00 UTC to 00:00 UTC of the new day.
 */
export function getVnDayKey(tsSec: number): string {
  const shiftedMs = (tsSec + 2 * 3600) * 1000;
  return new Date(shiftedMs).toISOString().slice(0, 10);
}

export function getVnWeekKey(tsSec: number): string {
  const shiftedMs = (tsSec + 2 * 3600) * 1000;
  const d = new Date(shiftedMs);
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// =============================================================================
// 1. HELPERS & MATH FILTERS
// =============================================================================

/**
 * John Ehlers 2-Pole SuperSmoother Filter (indicator.pine lines 212-226)
 */
export function f_supersmoother(src: number[], length: number): number[] {
  const len = Math.max(length, 1);
  const a1 = Math.exp(-Math.SQRT2 * Math.PI / len);
  const b1 = 2.0 * a1 * Math.cos(Math.SQRT2 * Math.PI / len);
  const c2 = b1;
  const c3 = -a1 * a1;
  const c1 = 1.0 - c2 - c3;

  const n = src.length;
  const res = new Array<number>(n);
  let filt1 = 0;
  let filt2 = 0;

  for (let i = 0; i < n; i++) {
    const s = src[i] ?? 0;
    const s1 = i > 0 ? (src[i - 1] ?? s) : s;
    const f1 = i > 0 ? filt1 : s;
    const f2 = i > 1 ? filt2 : f1;
    const filt = c1 * (s + s1) * 0.5 + c2 * f1 + c3 * f2;
    filt2 = filt1;
    filt1 = filt;
    res[i] = Number.isFinite(filt) ? filt : s;
  }
  return res;
}

/**
 * Wilder's RMA-based Average True Range (matches Pine ta.atr)
 */
export function computeAtr(candles: AdhdBar[], length: number): number[] {
  const n = candles.length;
  if (n === 0) return [];
  const len = Math.max(1, length);

  const tr = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    if (i === 0) {
      tr[i] = c.high - c.low;
    } else {
      const prevC = candles[i - 1]!.close;
      tr[i] = Math.max(
        c.high - c.low,
        Math.abs(c.high - prevC),
        Math.abs(c.low - prevC)
      );
    }
  }

  const atr = new Array<number>(n);
  let prevAtr = tr[0]!;
  atr[0] = prevAtr;
  for (let i = 1; i < n; i++) {
    const curAtr = (tr[i]! + (len - 1) * prevAtr) / len;
    atr[i] = curAtr;
    prevAtr = curAtr;
  }
  return atr;
}

export function computeHighest(values: number[], len: number): number[] {
  const n = values.length;
  const res = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let maxV = values[i]!;
    const start = Math.max(0, i - len + 1);
    for (let j = start; j <= i; j++) {
      if (values[j]! > maxV) maxV = values[j]!;
    }
    res[i] = maxV;
  }
  return res;
}

export function computeLowest(values: number[], len: number): number[] {
  const n = values.length;
  const res = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let minV = values[i]!;
    const start = Math.max(0, i - len + 1);
    for (let j = start; j <= i; j++) {
      if (values[j]! < minV) minV = values[j]!;
    }
    res[i] = minV;
  }
  return res;
}

// =============================================================================
// 2. TREND SIGNALS PRO ENGINE & TRAILING STOP
// =============================================================================

export type TwinTrendOptions = {
  atrLen?: number;
  sensitivity?: number;
  source?: "close" | "hl2" | "hlc3";
  smoothFilter?: boolean;
  smoothLen?: number;
};

export type TwinTrendResult = {
  signalDirs: (1 | -1)[];
  trailStops: number[];
  macroLs: number[];
  macroSs: number[];
  fastLs: number[];
  fastSs: number[];
  atrValues: number[];
};

/**
 * Port of Twin Trend Volatility Engine (indicator.pine lines 1128-1186)
 * Combines Fast ATR band and Macro ATR band (x2 period, x1.5 mult)
 * to suppress false reversals in large trends.
 */
export function computeTwinTrendVolatility(
  candles: AdhdBar[],
  options?: TwinTrendOptions
): TwinTrendResult {
  const n = candles.length;
  if (n === 0) {
    return {
      signalDirs: [],
      trailStops: [],
      macroLs: [],
      macroSs: [],
      fastLs: [],
      fastSs: [],
      atrValues: [],
    };
  }

  const atrLen = Math.max(1, options?.atrLen ?? 10);
  const sensitivity = options?.sensitivity ?? 3.0;
  const sourceOpt = options?.source ?? "close";
  const smoothFilter = options?.smoothFilter ?? false;
  const smoothLen = Math.max(1, options?.smoothLen ?? 3);

  // Raw source series
  const rawSrc = new Array<number>(n);
  const highs = new Array<number>(n);
  const lows = new Array<number>(n);

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    highs[i] = c.high;
    lows[i] = c.low;
    if (sourceOpt === "hl2") {
      rawSrc[i] = (c.high + c.low) / 2;
    } else if (sourceOpt === "hlc3") {
      rawSrc[i] = (c.high + c.low + c.close) / 3;
    } else {
      rawSrc[i] = c.close;
    }
  }

  const sigSrcVal = smoothFilter
    ? f_supersmoother(rawSrc, smoothLen)
    : rawSrc;

  // ATR fast & macro
  const fastAtr = computeAtr(candles, atrLen);
  const macroLen = Math.max(2, atrLen * 2);
  const macroAtr = computeAtr(candles, macroLen);
  const macroMult = sensitivity * 1.5;

  const fastH = computeHighest(highs, atrLen);
  const fastL = computeLowest(lows, atrLen);
  const macroH = computeHighest(highs, macroLen);
  const macroL = computeLowest(lows, macroLen);

  const signalDirs = new Array<1 | -1>(n);
  const trailStops = new Array<number>(n);
  const macroLs = new Array<number>(n);
  const macroSs = new Array<number>(n);
  const fastLs = new Array<number>(n);
  const fastSs = new Array<number>(n);

  let ttFastLs = fastH[0]! - fastAtr[0]! * sensitivity;
  let ttFastSs = fastL[0]! + fastAtr[0]! * sensitivity;
  let ttFastDir: 1 | -1 = 1;

  let ttMacroLs = macroH[0]! - macroAtr[0]! * macroMult;
  let ttMacroSs = macroL[0]! + macroAtr[0]! * macroMult;
  let ttMacroDir: 1 | -1 = 1;

  let ttDir: 1 | -1 = 1;

  for (let i = 0; i < n; i++) {
    const sigDev = fastAtr[i]! * sensitivity;
    const mDev = macroAtr[i]! * macroMult;

    const fastLsRaw = fastH[i]! - sigDev;
    const fastSsRaw = fastL[i]! + sigDev;
    const macroLsRaw = macroH[i]! - mDev;
    const macroSsRaw = macroL[i]! + mDev;

    const prevFastLs = ttFastLs;
    const prevFastSs = ttFastSs;
    const prevMacroLs = ttMacroLs;
    const prevMacroSs = ttMacroSs;

    const prevSrc = i > 0 ? sigSrcVal[i - 1]! : sigSrcVal[i]!;

    // Update Fast stops
    ttFastLs = prevSrc > prevFastLs ? Math.max(fastLsRaw, prevFastLs) : fastLsRaw;
    ttFastSs = prevSrc < prevFastSs ? Math.min(fastSsRaw, prevFastSs) : fastSsRaw;

    if (sigSrcVal[i]! > prevFastSs) {
      ttFastDir = 1;
    } else if (sigSrcVal[i]! < prevFastLs) {
      ttFastDir = -1;
    }

    // Update Macro stops
    ttMacroLs = prevSrc > prevMacroLs ? Math.max(macroLsRaw, prevMacroLs) : macroLsRaw;
    ttMacroSs = prevSrc < prevMacroSs ? Math.min(macroSsRaw, prevMacroSs) : macroSsRaw;

    if (sigSrcVal[i]! > prevMacroSs) {
      ttMacroDir = 1;
    } else if (sigSrcVal[i]! < prevMacroLs) {
      ttMacroDir = -1;
    }

    // Twin trend consensus rule
    if (ttMacroDir === 1 && ttFastDir === 1) {
      ttDir = 1;
    } else if (ttMacroDir === -1 && ttFastDir === -1) {
      ttDir = -1;
    }

    signalDirs[i] = ttDir;
    trailStops[i] = ttDir === 1 ? ttMacroLs : ttMacroSs;
    macroLs[i] = ttMacroLs;
    macroSs[i] = ttMacroSs;
    fastLs[i] = ttFastLs;
    fastSs[i] = ttFastSs;
  }

  return {
    signalDirs,
    trailStops,
    macroLs,
    macroSs,
    fastLs,
    fastSs,
    atrValues: fastAtr,
  };
}

// =============================================================================
// 3. RISK/REWARD TRADE EXECUTION & PROJECTION SIMULATION
// =============================================================================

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
  options?: ProTradeOptions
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

  const slLookback = Math.max(2, options?.slLookback ?? 5);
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
        const realizedR = initRisk > 0 ? (curTrade.entryPrice - revExitPrice) / initRisk : 0;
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
      // Default ATR trailing stop distance
      let slPrice = trailStops[i] != null && Number.isFinite(trailStops[i])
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
        const realizedR = initRisk > 0 ? (revExitPrice - curTrade.entryPrice) / initRisk : 0;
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
          text: "Đảo Chiều\n🔄",
          tooltip: `Đóng Vị Thế Đảo Chiều (BUY -> SELL) | Lãi/Lỗ: ${realizedR >= 0 ? "+" : ""}${realizedR.toFixed(2)}R`,
        });
      }

      const entryPrice = c.close;
      let slPrice = trailStops[i] != null && Number.isFinite(trailStops[i])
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
        const longSlCond = slExitMode === "close" ? c.close <= curTrade.slPrice : c.low <= curTrade.slPrice;
        if (curTrade.isActive && !curTrade.slHit && !curTrade.beHit && longSlCond) {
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
        const shortSlCond = slExitMode === "close" ? c.close >= curTrade.slPrice : c.high >= curTrade.slPrice;
        if (curTrade.isActive && !curTrade.slHit && !curTrade.beHit && shortSlCond) {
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

  const isHighPerf = (statNetR >= 30.0 && winRate >= 40.0) || (winRate >= 60.0 && statNetR > 0);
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

// =============================================================================
// 4. ANCHORED VWAP & STDDEV BANDS
// =============================================================================

export type VwapResult = {
  vwap: Array<{ time: number; value: number }>;
  upperBand: Array<{ time: number; value: number }>;
  lowerBand: Array<{ time: number; value: number }>;
};

/**
 * Port of Anchored VWAP & StdDev Bands (indicator.pine lines 420-450)
 */
export function computeAnchoredVwap(
  candles: AdhdBar[],
  options?: { anchor?: "Daily" | "Weekly" | "Session"; stdevMult?: number }
): VwapResult {
  const n = candles.length;
  if (n === 0) {
    return { vwap: [], upperBand: [], lowerBand: [] };
  }

  const anchor = options?.anchor ?? "Daily";
  const stdevMult = options?.stdevMult ?? 1.5;

  const vwapOut: Array<{ time: number; value: number }> = [];
  const upperOut: Array<{ time: number; value: number }> = [];
  const lowerOut: Array<{ time: number; value: number }> = [];

  let cumVp = 0;
  let cumV = 0;
  let cumSq = 0;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const prevT = i > 0 ? getBarTime(candles[i - 1]!) : t;

    const curKey = anchor === "Weekly" ? getVnWeekKey(t) : getVnDayKey(t);
    const prevKey = anchor === "Weekly" ? getVnWeekKey(prevT) : getVnDayKey(prevT);
    const isReset = i === 0 || curKey !== prevKey;

    const price = (c.high + c.low + c.close) / 3;
    const vol = c.volume && Number.isFinite(c.volume) && c.volume > 0 ? c.volume : 1.0;

    if (isReset) {
      cumVp = price * vol;
      cumV = vol;
      cumSq = price * price * vol;
    } else {
      cumVp += price * vol;
      cumV += vol;
      cumSq += price * price * vol;
    }

    const vwapVal = cumV > 0 ? cumVp / cumV : price;
    const variance = cumV > 0 ? Math.max(cumSq / cumV - vwapVal * vwapVal, 0) : 0;
    const sd = Math.sqrt(variance);

    vwapOut.push({ time: t, value: Number(vwapVal.toFixed(5)) });
    upperOut.push({ time: t, value: Number((vwapVal + stdevMult * sd).toFixed(5)) });
    lowerOut.push({ time: t, value: Number((vwapVal - stdevMult * sd).toFixed(5)) });
  }

  return { vwap: vwapOut, upperBand: upperOut, lowerBand: lowerOut };
}

// =============================================================================
// 5. EXPONENTIAL MOVING AVERAGES (EMA 21 / 34 / 89)
// =============================================================================

export type EmaPackResult = {
  ema89: Array<{ time: number; value: number }>;
};

function computeEmaSeries(values: number[], times: number[], period: number): Array<{ time: number; value: number }> {
  const n = values.length;
  if (n === 0) return [];
  const res: Array<{ time: number; value: number }> = [];
  const k = 2 / (period + 1);
  let prevEma = values[0]!;
  res.push({ time: times[0]!, value: Number(prevEma.toFixed(5)) });

  for (let i = 1; i < n; i++) {
    const curVal = values[i]!;
    const curEma = curVal * k + prevEma * (1 - k);
    prevEma = curEma;
    res.push({ time: times[i]!, value: Number(curEma.toFixed(5)) });
  }
  return res;
}

/**
 * Port of EMA 21 / 34 / 89 Engine (indicator.pine lines 452-462)
 */
export function computeEmaPack(candles: AdhdBar[]): EmaPackResult {
  const n = candles.length;
  if (n === 0) {
    return { ema89: [] };
  }
  const closes = new Array<number>(n);
  const times = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    closes[i] = candles[i]!.close;
    times[i] = getBarTime(candles[i]!);
  }

  return {
    ema89: computeEmaSeries(closes, times, 89),
  };
}

// =============================================================================
// 6. ORDER FLOW ENGINE (POC, VAH, VAL, vPOC)
// =============================================================================

export type OrderFlowSession = {
  dateKey: string;
  poc: number;
  vah: number;
  val: number;
  startTime: number;
  endTime: number;
  totalVolume: number;
};

export type VirginPoc = {
  price: number;
  startTime: number;
  endTime: number;
  mitigated: boolean;
  mitigatedTime?: number;
};

export type OrderFlowResult = {
  currentSession: OrderFlowSession | null;
  historySessions: OrderFlowSession[];
  vpocs: VirginPoc[];
};

/**
 * Port of Order Flow Engine with Volume Profile 24 bins & Value Area calculation
 * (indicator.pine lines 464-574)
 */
export function computeOrderFlowSession(
  candles: AdhdBar[],
  options?: { anchor?: "Daily" | "Weekly"; vaPct?: number; maxVpoc?: number }
): OrderFlowResult {
  const n = candles.length;
  if (n === 0) {
    return { currentSession: null, historySessions: [], vpocs: [] };
  }

  const anchor = options?.anchor ?? "Daily";
  const vaRatio = (options?.vaPct ?? 70.0) / 100.0;
  const maxVpoc = options?.maxVpoc ?? 10;

  const historySessions: OrderFlowSession[] = [];
  const vpocs: VirginPoc[] = [];

  function calcVpLevels(highs: number[], lows: number[], closes: number[], vols: number[]) {
    const count = highs.length;
    if (count === 0) return null;
    let sMin = lows[0]!;
    let sMax = highs[0]!;
    for (let i = 1; i < count; i++) {
      if (lows[i]! < sMin) sMin = lows[i]!;
      if (highs[i]! > sMax) sMax = highs[i]!;
    }
    const sRng = sMax - sMin;
    const nBins = 24;
    if (sRng <= 0) return null;

    const binSz = sRng / nBins;
    const binsV = new Array<number>(nBins).fill(0);

    for (let b = 0; b < count; b++) {
      const tp = (highs[b]! + lows[b]! + closes[b]!) / 3.0;
      const bIdx = Math.min(Math.max(Math.floor((tp - sMin) / binSz), 0), nBins - 1);
      binsV[bIdx] += vols[b]!;
    }

    let maxBinV = -1;
    let pocIdx = 0;
    let totV = 0;
    for (let i = 0; i < nBins; i++) {
      totV += binsV[i]!;
      if (binsV[i]! > maxBinV) {
        maxBinV = binsV[i]!;
        pocIdx = i;
      }
    }

    const pPoc = sMin + (pocIdx + 0.5) * binSz;
    const targetV = totV * vaRatio;
    let collectedV = binsV[pocIdx]!;
    let upI = pocIdx;
    let dnI = pocIdx;

    for (let step = 0; step < nBins; step++) {
      if (collectedV >= targetV || (upI >= nBins - 1 && dnI <= 0)) {
        break;
      }
      const nextUpV = upI < nBins - 1 ? binsV[upI + 1]! : 0.0;
      const nextDnV = dnI > 0 ? binsV[dnI - 1]! : 0.0;
      if (nextUpV >= nextDnV && upI < nBins - 1) {
        upI += 1;
        collectedV += nextUpV;
      } else if (dnI > 0) {
        dnI -= 1;
        collectedV += nextDnV;
      } else if (upI < nBins - 1) {
        upI += 1;
        collectedV += nextUpV;
      }
    }

    const pVah = sMin + (upI + 1.0) * binSz;
    const pVal = sMin + dnI * binSz;

    return { poc: pPoc, vah: pVah, val: pVal, totV };
  }

  let sessHighs: number[] = [];
  let sessLows: number[] = [];
  let sessCloses: number[] = [];
  let sessVols: number[] = [];
  let sessStartTime = getBarTime(candles[0]!);
  let sessDateKey = anchor === "Weekly" ? getVnWeekKey(sessStartTime) : getVnDayKey(sessStartTime);

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const prevT = i > 0 ? getBarTime(candles[i - 1]!) : t;

    const curKey = anchor === "Weekly" ? getVnWeekKey(t) : getVnDayKey(t);
    const prevKey = anchor === "Weekly" ? getVnWeekKey(prevT) : getVnDayKey(prevT);
    const isReset = curKey !== prevKey;

    if (isReset && i > 0) {
      if (sessHighs.length > 0) {
        const prevLevels = calcVpLevels(sessHighs, sessLows, sessCloses, sessVols);
        if (prevLevels) {
          historySessions.push({
            dateKey: sessDateKey,
            poc: Number(prevLevels.poc.toFixed(5)),
            vah: Number(prevLevels.vah.toFixed(5)),
            val: Number(prevLevels.val.toFixed(5)),
            startTime: sessStartTime,
            endTime: t,
            totalVolume: Number(prevLevels.totV.toFixed(2)),
          });

          vpocs.push({
            price: Number(prevLevels.poc.toFixed(5)),
            startTime: sessStartTime,
            endTime: t,
            mitigated: false,
          });
          if (vpocs.length > maxVpoc) {
            vpocs.shift();
          }
        }
      }
      sessHighs = [];
      sessLows = [];
      sessCloses = [];
      sessVols = [];
      sessStartTime = t;
      sessDateKey = curKey;
    }

    sessHighs.push(c.high);
    sessLows.push(c.low);
    sessCloses.push(c.close);
    sessVols.push(c.volume && c.volume > 0 ? c.volume : 1.0);

    // Check vPOC mitigation
    for (const v of vpocs) {
      if (!v.mitigated) {
        if (c.low <= v.price && c.high >= v.price) {
          v.mitigated = true;
          v.mitigatedTime = t;
          v.endTime = t;
        } else {
          v.endTime = t;
        }
      }
    }
  }

  const curLevels = calcVpLevels(sessHighs, sessLows, sessCloses, sessVols);
  const currentSession: OrderFlowSession | null = curLevels
    ? {
        dateKey: sessDateKey,
        poc: Number(curLevels.poc.toFixed(5)),
        vah: Number(curLevels.vah.toFixed(5)),
        val: Number(curLevels.val.toFixed(5)),
        startTime: sessStartTime,
        endTime: getBarTime(candles[n - 1]!),
        totalVolume: Number(curLevels.totV.toFixed(2)),
      }
    : null;

  return { currentSession, historySessions, vpocs };
}

// =============================================================================
// 7. SMC: ORDER BLOCKS (OB) & BREAKER BLOCKS (BB)
// =============================================================================

export type SmcBlock = {
  top: number;
  bottom: number;
  mid: number;
  startTime: number;
  endTime: number;
  isBull: boolean;
  isBreaker: boolean;
  mitigated: boolean;
};

export type SmcOrderBlocksResult = {
  bullObs: SmcBlock[];
  bearObs: SmcBlock[];
  bullBbs: SmcBlock[];
  bearBbs: SmcBlock[];
};

/**
 * Port of SMC Order Blocks & Breaker Blocks Engine (indicator.pine lines 576-765)
 */
export function computeSmcOrderBlocks(
  candles: AdhdBar[],
  options?: { swingLen?: number; maxCount?: number }
): SmcOrderBlocksResult {
  const n = candles.length;
  if (n === 0) {
    return { bullObs: [], bearObs: [], bullBbs: [], bearBbs: [] };
  }

  const swingLen = Math.max(2, options?.swingLen ?? 5);
  const maxCount = Math.max(1, options?.maxCount ?? 3);

  const bullObs: SmcBlock[] = [];
  const bearObs: SmcBlock[] = [];
  const bullBbs: SmcBlock[] = [];
  const bearBbs: SmcBlock[] = [];

  let lastSh: number | null = null;
  let lastShBar: number | null = null;
  let lastSl: number | null = null;
  let lastSlBar: number | null = null;
  let shBroken = false;
  let slBroken = false;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const curTime = getBarTime(c);

    // Pivot detection
    if (i >= swingLen * 2) {
      const pIdx = i - swingLen;
      const pH = candles[pIdx]!.high;
      const pL = candles[pIdx]!.low;

      let isHigh = true;
      let isLow = true;
      for (let j = pIdx - swingLen; j <= pIdx + swingLen; j++) {
        if (j !== pIdx) {
          if (candles[j]!.high >= pH) isHigh = false;
          if (candles[j]!.low <= pL) isLow = false;
        }
      }

      if (isHigh) {
        lastSh = pH;
        lastShBar = pIdx;
        shBroken = false;
      }
      if (isLow) {
        lastSl = pL;
        lastSlBar = pIdx;
        slBroken = false;
      }
    }

    // Bullish OB creation on break of swing high
    if (lastSh != null && !shBroken && c.close > lastSh) {
      shBroken = true;
      const lookback = Math.min(Math.max(1, i - (lastShBar ?? i)), 30);
      let lowestP = c.low;
      let lowestOff = 0;
      for (let k = 0; k <= lookback && i - k >= 0; k++) {
        if (candles[i - k]!.low < lowestP) {
          lowestP = candles[i - k]!.low;
          lowestOff = k;
        }
      }
      const obCandle = candles[i - lowestOff]!;
      const obTop = Math.max(obCandle.open, obCandle.close, obCandle.high);
      const obBot = Math.min(obCandle.open, obCandle.close, obCandle.low);
      const mid = (obTop + obBot) / 2;

      bullObs.push({
        top: Number(obTop.toFixed(5)),
        bottom: Number(obBot.toFixed(5)),
        mid: Number(mid.toFixed(5)),
        startTime: getBarTime(obCandle),
        endTime: curTime,
        isBull: true,
        isBreaker: false,
        mitigated: false,
      });
      if (bullObs.length > maxCount) bullObs.shift();
    }

    // Bearish OB creation on break of swing low
    if (lastSl != null && !slBroken && c.close < lastSl) {
      slBroken = true;
      const lookback = Math.min(Math.max(1, i - (lastSlBar ?? i)), 30);
      let highestP = c.high;
      let highestOff = 0;
      for (let k = 0; k <= lookback && i - k >= 0; k++) {
        if (candles[i - k]!.high > highestP) {
          highestP = candles[i - k]!.high;
          highestOff = k;
        }
      }
      const obCandle = candles[i - highestOff]!;
      const obTop = Math.max(obCandle.open, obCandle.close, obCandle.high);
      const obBot = Math.min(obCandle.open, obCandle.close, obCandle.low);
      const mid = (obTop + obBot) / 2;

      bearObs.push({
        top: Number(obTop.toFixed(5)),
        bottom: Number(obBot.toFixed(5)),
        mid: Number(mid.toFixed(5)),
        startTime: getBarTime(obCandle),
        endTime: curTime,
        isBull: false,
        isBreaker: false,
        mitigated: false,
      });
      if (bearObs.length > maxCount) bearObs.shift();
    }

    // Handle lifecycle & conversion to Breakers
    for (let idx = bullObs.length - 1; idx >= 0; idx--) {
      const ob = bullObs[idx]!;
      if (!ob.mitigated) {
        if (c.close < ob.bottom) {
          ob.mitigated = true;
          // Converts to Bearish Breaker (-BB)
          bearBbs.push({
            top: ob.top,
            bottom: ob.bottom,
            mid: ob.mid,
            startTime: ob.startTime,
            endTime: curTime,
            isBull: false,
            isBreaker: true,
            mitigated: false,
          });
          if (bearBbs.length > maxCount) bearBbs.shift();
          bullObs.splice(idx, 1);
        } else {
          ob.endTime = curTime;
        }
      }
    }

    for (let idx = bearObs.length - 1; idx >= 0; idx--) {
      const ob = bearObs[idx]!;
      if (!ob.mitigated) {
        if (c.close > ob.top) {
          ob.mitigated = true;
          // Converts to Bullish Breaker (+BB)
          bullBbs.push({
            top: ob.top,
            bottom: ob.bottom,
            mid: ob.mid,
            startTime: ob.startTime,
            endTime: curTime,
            isBull: true,
            isBreaker: true,
            mitigated: false,
          });
          if (bullBbs.length > maxCount) bullBbs.shift();
          bearObs.splice(idx, 1);
        } else {
          ob.endTime = curTime;
        }
      }
    }

    // Breakers invalidation
    for (let idx = bullBbs.length - 1; idx >= 0; idx--) {
      const bb = bullBbs[idx]!;
      if (c.close < bb.bottom) {
        bullBbs.splice(idx, 1);
      } else {
        bb.endTime = curTime;
      }
    }

    for (let idx = bearBbs.length - 1; idx >= 0; idx--) {
      const bb = bearBbs[idx]!;
      if (c.close > bb.top) {
        bearBbs.splice(idx, 1);
      } else {
        bb.endTime = curTime;
      }
    }
  }

  return { bullObs, bearObs, bullBbs, bearBbs };
}

// =============================================================================
// 8. HIGHER TIMEFRAME (HTF) LEVELS ENGINE
// =============================================================================

export type HtfLevels = {
  pdh?: number;
  pdl?: number;
  d2High?: number;
  d2Low?: number;
  pwh?: number;
  pwl?: number;
};

/**
 * Port of Higher Timeframe Key Levels (indicator.pine lines 767-804)
 * PDH/PDL (Previous Day High/Low), 2D High/Low, PWH/PWL (Previous Week High/Low)
 */
export function computeHtfLevels(candles: AdhdBar[]): HtfLevels {
  const n = candles.length;
  if (n === 0) return {};

  type DayBucket = { key: string; high: number; low: number };
  type WeekBucket = { key: string; high: number; low: number };

  const days: DayBucket[] = [];
  const weeks: WeekBucket[] = [];

  let curDay: DayBucket | null = null;
  let curWeek: WeekBucket | null = null;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const dayKey = getVnDayKey(t);
    const weekKey = getVnWeekKey(t);

    if (!curDay || curDay.key !== dayKey) {
      if (curDay) days.push(curDay);
      curDay = { key: dayKey, high: c.high, low: c.low };
    } else {
      curDay.high = Math.max(curDay.high, c.high);
      curDay.low = Math.min(curDay.low, c.low);
    }

    if (!curWeek || curWeek.key !== weekKey) {
      if (curWeek) weeks.push(curWeek);
      curWeek = { key: weekKey, high: c.high, low: c.low };
    } else {
      curWeek.high = Math.max(curWeek.high, c.high);
      curWeek.low = Math.min(curWeek.low, c.low);
    }
  }

  const prevDay = days.length > 0 ? days[days.length - 1] : curDay;
  const twoDayAgo = days.length > 1 ? days[days.length - 2] : prevDay;
  const prevWeek = weeks.length > 0 ? weeks[weeks.length - 1] : curWeek;

  return {
    pdh: prevDay ? Number(prevDay.high.toFixed(5)) : undefined,
    pdl: prevDay ? Number(prevDay.low.toFixed(5)) : undefined,
    d2High: twoDayAgo ? Number(twoDayAgo.high.toFixed(5)) : undefined,
    d2Low: twoDayAgo ? Number(twoDayAgo.low.toFixed(5)) : undefined,
    pwh: prevWeek ? Number(prevWeek.high.toFixed(5)) : undefined,
    pwl: prevWeek ? Number(prevWeek.low.toFixed(5)) : undefined,
  };
}

// =============================================================================
// 9. ICT KILLZONES SESSIONS
// =============================================================================

export type IctKillzone = {
  name: "Asia" | "London" | "NY AM" | "NY PM";
  startTime: number;
  endTime: number;
  high: number;
  low: number;
  range: number;
};

/**
 * Port of ICT Killzone Sessions Engine (indicator.pine lines 806-866)
 * Asia (20:00 - 00:00 NY), London (02:00 - 05:00 NY), NY AM (08:30 - 11:00 NY), NY PM (13:30 - 16:00 NY)
 */
export function computeIctKillzones(candles: AdhdBar[]): IctKillzone[] {
  const n = candles.length;
  if (n === 0) return [];

  const sessions: IctKillzone[] = [];
  let curKz: IctKillzone | null = null;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const d = new Date(t * 1000);

    // NY time offset: standard time UTC-5 (EDT UTC-4).
    // Use Intl to get exact NY hour & minute
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    const parts = formatter.formatToParts(d);
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10);
    const minute = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
    const totalMin = hour * 60 + minute;

    let activeName: IctKillzone["name"] | null = null;
    // Asia: 20:00 - 00:00 (1200 to 1440 min)
    if (totalMin >= 20 * 60 || totalMin < 0) {
      activeName = "Asia";
    }
    // London: 02:00 - 05:00 (120 to 300 min)
    else if (totalMin >= 2 * 60 && totalMin < 5 * 60) {
      activeName = "London";
    }
    // NY AM: 08:30 - 11:00 (510 to 660 min)
    else if (totalMin >= 8 * 60 + 30 && totalMin < 11 * 60) {
      activeName = "NY AM";
    }
    // NY PM: 13:30 - 16:00 (810 to 960 min)
    else if (totalMin >= 13 * 60 + 30 && totalMin < 16 * 60) {
      activeName = "NY PM";
    }

    if (activeName) {
      if (!curKz || curKz.name !== activeName || (t - curKz.endTime) > 3600 * 6) {
        if (curKz) sessions.push(curKz);
        curKz = {
          name: activeName,
          startTime: t,
          endTime: t,
          high: c.high,
          low: c.low,
          range: Number((c.high - c.low).toFixed(5)),
        };
      } else {
        curKz.endTime = t;
        curKz.high = Math.max(curKz.high, c.high);
        curKz.low = Math.min(curKz.low, c.low);
        curKz.range = Number((curKz.high - curKz.low).toFixed(5));
      }
    } else {
      if (curKz) {
        sessions.push(curKz);
        curKz = null;
      }
    }
  }

  if (curKz) sessions.push(curKz);
  return sessions.slice(-10); // Keep most recent 10 sessions
}

// =============================================================================
// 10. MULTI-TIMEFRAME TREND CONFLUENCE DASHBOARD
// =============================================================================

export type MtfTimeframeStatus = {
  tf: string;
  name: string;
  isBull: boolean;
};

export type MtfDashboardResult = {
  bullCount: number;
  totalCount: number;
  scorePct: number;
  ratingText: string;
  ratingColor: string;
  ratingBg: string;
  isHighConfluence: boolean;
  timeframes: MtfTimeframeStatus[];
  ema89Trend?: {
    emaValue: number;
    lastPrice: number;
    isAbove: boolean;
    diffPct: number;
  };
  hasConflict?: boolean;
  conflictMessage?: string;
  htfBias?: "bull" | "bear" | "neutral";
  suggestedTf?: string;
};

export type MtfDashboardOptions = {
  lookback?: number;
  sensitivity?: number;
  timeframe?: string;
  htfBars?: Array<{ timestamp?: number; time?: number; open: number; high: number; low: number; close: number; volume?: number }>;
  h4Bars?: Array<{ timestamp?: number; time?: number; open: number; high: number; low: number; close: number; volume?: number }>;
  h1Bars?: Array<{ timestamp?: number; time?: number; open: number; high: number; low: number; close: number; volume?: number }>;
  m5Bars?: Array<{ timestamp?: number; time?: number; open: number; high: number; low: number; close: number; volume?: number }>;
  decimals?: number;
};

function aggregateBars(bars: AdhdBar[], periodSec: number): AdhdBar[] {
  if (bars.length === 0 || periodSec <= 0) return [];
  const groups = new Map<number, AdhdBar[]>();

  for (const bar of bars) {
    const t = getBarTime(bar);
    const bucket = Math.floor(t / periodSec) * periodSec;
    const list = groups.get(bucket);
    if (list) list.push(bar);
    else groups.set(bucket, [bar]);
  }

  const out: AdhdBar[] = [];
  const sortedBuckets = [...groups.keys()].sort((a, b) => a - b);
  for (const bucket of sortedBuckets) {
    const group = groups.get(bucket);
    if (!group || group.length === 0) continue;
    const first = group[0]!;
    const last = group[group.length - 1]!;
    let high = first.high;
    let low = first.low;
    let volume = 0;
    for (const g of group) {
      if (g.high > high) high = g.high;
      if (g.low < low) low = g.low;
      if (typeof g.volume === "number") volume += g.volume;
    }
    out.push({
      time: bucket,
      open: first.open,
      high,
      low,
      close: last.close,
      volume,
    });
  }
  return out;
}

/**
 * Port of Multi-Timeframe Dashboard (indicator.pine lines 1713-1893)
 * Scans 10 timeframes: 1m, 3m, 5m, 15m, 30m, 1H, 2H, 4H, 8H, 1D
 */
export function computeMtfDashboard(
  candles: AdhdBar[],
  options?: MtfDashboardOptions
): MtfDashboardResult {
  const n = candles.length;
  if (n === 0) {
    return {
      bullCount: 5,
      totalCount: 10,
      scorePct: 50,
      ratingText: "⚪ PHÂN KỲ / SIDEWAY",
      ratingColor: "#00E5FF",
      ratingBg: "#162E35",
      isHighConfluence: false,
      timeframes: [],
    };
  }

  const closes = candles.map((c) => c.close);
  const lastClose = closes[n - 1]!;

  const TF_SECONDS: Record<string, number> = {
    m1: 60,
    "1m": 60,
    "1": 60,
    m3: 180,
    "3m": 180,
    "3": 180,
    m5: 300,
    "5m": 300,
    "5": 300,
    m15: 900,
    "15m": 900,
    "15": 900,
    m30: 1800,
    "30m": 1800,
    "30": 1800,
    h1: 3600,
    "1h": 3600,
    "60": 3600,
    h2: 7200,
    "2h": 7200,
    "120": 7200,
    h4: 14400,
    "4h": 14400,
    "240": 14400,
    h8: 28800,
    "8h": 28800,
    "480": 28800,
    d1: 86400,
    "1d": 86400,
    d: 86400,
    w1: 604800,
    "1w": 604800,
    w: 604800,
  };

  let barSec = options?.timeframe ? TF_SECONDS[options.timeframe.toLowerCase()] : undefined;
  if (!barSec && n > 1) {
    const t0 = getBarTime(candles[0]!);
    const tn = getBarTime(candles[n - 1]!);
    if (tn > t0) {
      barSec = Math.max(60, Math.round((tn - t0) / (n - 1)));
    }
  }
  barSec = barSec || 900;

  const ema89Series = computeEmaSeries(closes, candles.map((c) => getBarTime(c)), 89);
  const lastEma89 = ema89Series.length > 0 ? ema89Series[ema89Series.length - 1]!.value : lastClose;
  const isAboveEma89 = lastClose >= lastEma89;
  const ema89DiffPct = lastEma89 > 0 ? Number((((lastClose - lastEma89) / lastEma89) * 100).toFixed(2)) : 0;

  const chartTwinTrend = computeTwinTrendVolatility(candles);
  const chartTwinDir = chartTwinTrend.signalDirs[chartTwinTrend.signalDirs.length - 1] ?? (isAboveEma89 ? 1 : -1);

  const SCALES = [
    { tf: "1", name: "1m", sec: 60 },
    { tf: "3", name: "3m", sec: 180 },
    { tf: "5", name: "5m", sec: 300 },
    { tf: "15", name: "15m", sec: 900 },
    { tf: "30", name: "30m", sec: 1800 },
    { tf: "60", name: "1H", sec: 3600 },
    { tf: "120", name: "2H", sec: 7200 },
    { tf: "240", name: "4H", sec: 14400 },
    { tf: "480", name: "8H", sec: 28800 },
    { tf: "D", name: "1D", sec: 86400 },
  ];
  const mapToAdhdBars = (
    raw?: Array<{ timestamp?: number; time?: number; open: number; high: number; low: number; close: number; volume?: number }>
  ): AdhdBar[] => {
    if (!raw || raw.length === 0) return [];
    return raw.map((b) => ({
      time: getBarTime(b),
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    }));
  };

  const m5B = options?.m5Bars?.length ? mapToAdhdBars(options.m5Bars) : (barSec === 300 ? candles : undefined);
  const h1B = options?.h1Bars?.length ? mapToAdhdBars(options.h1Bars) : (barSec === 3600 ? candles : undefined);
  const h4B = options?.h4Bars?.length ? mapToAdhdBars(options.h4Bars) : (barSec === 14400 ? candles : undefined);
  const d1B = options?.htfBars?.length ? mapToAdhdBars(options.htfBars) : (barSec >= 86400 ? candles : undefined);

  const getTwinTrendDir = (bars?: AdhdBar[]): number => {
    if (!bars || bars.length < 5) return 0;
    if (bars.length < 15) {
      const last = bars[bars.length - 1]!;
      const first = bars[0]!;
      return last.close >= first.open ? 1 : -1;
    }
    const tt = computeTwinTrendVolatility(bars);
    return tt.signalDirs[tt.signalDirs.length - 1] ?? (bars[bars.length - 1]!.close >= bars[0]!.open ? 1 : -1);
  };

  const timeframes: MtfTimeframeStatus[] = [];
  let bullCount = 0;

  for (const s of SCALES) {
    let isBull = false;

    if (s.sec <= 300) {
      // 1m, 3m, 5m (Micro group)
      if (Math.abs(s.sec - barSec) < barSec * 0.25) {
        isBull = chartTwinDir === 1;
      } else {
        const baseBars = m5B && m5B.length >= 5 ? m5B : (candles && barSec <= 300 ? candles : null);
        if (baseBars) {
          isBull = getTwinTrendDir(baseBars) === 1;
        } else {
          isBull = candles[n - 1]!.close >= candles[0]!.close;
        }
      }
    } else if (s.sec <= 1800) {
      // 15m, 30m
      const baseBars = m5B && m5B.length >= 10 ? m5B : (candles && barSec <= 1800 && barSec >= 300 ? candles : null);
      if (baseBars) {
        const agg = aggregateBars(baseBars, s.sec);
        isBull = agg.length >= 5 ? getTwinTrendDir(agg) === 1 : (h1B && h1B.length >= 5 ? getTwinTrendDir(h1B) === 1 : getTwinTrendDir(baseBars) === 1);
      } else if (h1B && h1B.length >= 5) {
        isBull = getTwinTrendDir(h1B) === 1;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 3600) {
      const baseBars = h1B && h1B.length >= 5 ? h1B : (candles && barSec === 3600 ? candles : null);
      if (baseBars) {
        isBull = getTwinTrendDir(baseBars) === 1;
      } else if (candles && barSec < 3600) {
        const aggH1 = aggregateBars(candles, 3600);
        isBull = aggH1.length >= 5 ? getTwinTrendDir(aggH1) === 1 : candles[n - 1]!.close >= candles[0]!.close;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 7200) {
      // 2H
      if (barSec === 7200) {
        isBull = chartTwinDir === 1;
      } else if (h1B && h1B.length >= 10) {
        const agg2h = aggregateBars(h1B, 7200);
        isBull = agg2h.length >= 5 ? getTwinTrendDir(agg2h) === 1 : getTwinTrendDir(h1B) === 1;
      } else if (h4B && h4B.length >= 5) {
        isBull = getTwinTrendDir(h4B) === 1;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 14400) {
      // 4H
      if (barSec === 14400) {
        isBull = chartTwinDir === 1;
      } else if (h4B && h4B.length >= 5) {
        isBull = getTwinTrendDir(h4B) === 1;
      } else if (h1B && h1B.length >= 20) {
        const aggH4 = aggregateBars(h1B, 14400);
        isBull = aggH4.length >= 5 ? getTwinTrendDir(aggH4) === 1 : candles[n - 1]!.close >= candles[0]!.close;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 28800) {
      // 8H
      if (barSec === 28800) {
        isBull = chartTwinDir === 1;
      } else if (h4B && h4B.length >= 10) {
        const agg8h = aggregateBars(h4B, 28800);
        isBull = agg8h.length >= 5 ? getTwinTrendDir(agg8h) === 1 : getTwinTrendDir(h4B) === 1;
      } else if (d1B && d1B.length >= 5) {
        isBull = getTwinTrendDir(d1B) === 1;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    } else if (s.sec === 86400) {
      // 1D
      if (barSec >= 86400) {
        isBull = chartTwinDir === 1;
      } else if (d1B && d1B.length >= 5) {
        isBull = getTwinTrendDir(d1B) === 1;
      } else {
        isBull = candles[n - 1]!.close >= candles[0]!.close;
      }
    }

    if (isBull) bullCount += 1;
    timeframes.push({
      tf: s.tf,
      name: s.name,
      isBull,
    });
  }

  // Pure MTF Consensus Rating
  const scorePct = bullCount * 10;
  let ratingText = "";
  let ratingColor = "";
  let ratingBg = "";

  if (bullCount >= 8) {
    ratingText = `🟢 SIÊU TĂNG (${scorePct}%)`;
    ratingBg = "#133816";
    ratingColor = "#00E676";
  } else if (bullCount >= 6) {
    ratingText = `🟢 TĂNG (${scorePct}%)`;
    ratingBg = "#065F46";
    ratingColor = "#34D399";
  } else if (bullCount <= 2) {
    ratingText = `🔴 SIÊU GIẢM (${100 - scorePct}%)`;
    ratingBg = "#4A0E0E";
    ratingColor = "#FF5252";
  } else if (bullCount <= 4) {
    ratingText = `🔴 GIẢM (${100 - scorePct}%)`;
    ratingBg = "#7F1D1D";
    ratingColor = "#F87171";
  } else {
    ratingText = "⚪ PHÂN KỲ / SIDEWAY";
    ratingBg = "#162E35";
    ratingColor = "#00E5FF";
  }

  const HTF_NAMES: Record<string, true> = {
    "1H": true,
    "2H": true,
    "4H": true,
    "8H": true,
    "1D": true,
  };
  let htfBullCount = 0;
  for (const t of timeframes) {
    if (HTF_NAMES[t.name] && t.isBull) htfBullCount++;
  }
  // Check signal conflict between active chart timeframe and HTF consensus
  const htfBias: "bull" | "bear" | "neutral" = htfBullCount >= 3 ? "bull" : htfBullCount <= 2 ? "bear" : "neutral";
  const currentBadge = timeframes.find((t) => {
    const scaleSec = TF_SECONDS[t.name.toLowerCase()] ?? TF_SECONDS[t.tf.toLowerCase()];
    return scaleSec && Math.abs(scaleSec - barSec) < barSec * 0.25;
  });

  let hasConflict = false;
  let conflictMessage: string | undefined = undefined;
  let suggestedTf: string | undefined = undefined;

  if (currentBadge && htfBias !== "neutral") {
    if (htfBias === "bear" && currentBadge.isBull) {
      hasConflict = true;
      conflictMessage = `Khung ${currentBadge.name} (Tăng) lệch pha HTF (Giảm)`;
      suggestedTf = "4H";
    } else if (htfBias === "bull" && !currentBadge.isBull) {
      hasConflict = true;
      conflictMessage = `Khung ${currentBadge.name} (Giảm) lệch pha HTF (Tăng)`;
      suggestedTf = "4H";
    }
  }

  const isHighConfluence = (scorePct >= 75 || scorePct <= 25) && !hasConflict;
  const decimals = options?.decimals ?? 2;
  return {
    bullCount,
    totalCount: 10,
    scorePct,
    ratingText,
    ratingColor,
    ratingBg,
    isHighConfluence,
    timeframes,
    ema89Trend: {
      emaValue: Number(lastEma89.toFixed(decimals)),
      lastPrice: Number(lastClose.toFixed(decimals)),
      isAbove: isAboveEma89,
      diffPct: ema89DiffPct,
    },
    hasConflict,
    conflictMessage,
    htfBias,
    suggestedTf,
  };
}
