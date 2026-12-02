import type { SuiteBar } from "../types";
import { getBarTime, getVnDayKey } from "../types";
import type { IctKillzone } from "../sessions/ict-killzones";
import type { HtfLevels } from "../levels/htf-levels";

export type LiquidityPoolSource =
  | "eqh"
  | "eql"
  | "swing_high"
  | "swing_low"
  | "asia_high"
  | "asia_low"
  | "pdh"
  | "pdl";

export type LiquiditySweepStatus = "unswept" | "sweeping_live" | "swept" | "broken";

export type LiquiditySweepEvent = {
  id: string;
  side: "buy_side" | "sell_side";
  source: LiquidityPoolSource;
  level: number;
  originTime: number;
  originBarIndex: number;
  status: LiquiditySweepStatus;
  sweepTime?: number;
  sweepBarIndex?: number;
  sweepMode?: "wick_1bar" | "reclaim_2bar";
  /** Extreme wick price reached during the sweep (high for BSL, low for SSL) */
  sweepExtreme?: number;
  pierceDepth?: number;
  pierceAtrRatio?: number;
  members: number;
};

export type LiquiditySweepResult = {
  unsweptBsl: LiquiditySweepEvent[];
  unsweptSsl: LiquiditySweepEvent[];
  liveSweeps: LiquiditySweepEvent[];
  recentSweeps: LiquiditySweepEvent[];
  hasRecentLowSweep: boolean;
  hasRecentHighSweep: boolean;
  latestLowSweepExtreme?: number;
  latestHighSweepExtreme?: number;
  atr: number;
};

export type SlExposureWarning = {
  ticket: number;
  side: "BUY" | "SELL";
  currentSl: number;
  poolLevel: number;
  poolSource: LiquidityPoolSource;
  distanceAtr: number;
  suggestedSafeSl: number;
  reasonVi: string;
  reasonEn: string;
};

export type ComputeLiquiditySweepsOptions = {
  timeframe?: string;
  swingLen?: number;
  decimals?: number;
  atrValue?: number;
  killzones?: IctKillzone[];
  htf?: HtfLevels | null;
  isLiveBarUnclosed?: boolean;
  maxPoolsPerSide?: number;
  maxSweptEvents?: number;
};

type RawCandidatePool = {
  side: "buy_side" | "sell_side";
  source: LiquidityPoolSource;
  level: number;
  originTime: number;
  originBarIndex: number;
  confirmBarIndex: number;
  members: number;
};

const SOURCE_PRIORITY: Record<LiquidityPoolSource, number> = {
  eqh: 4,
  eql: 4,
  asia_high: 3,
  asia_low: 3,
  pdh: 2,
  pdl: 2,
  swing_high: 1,
  swing_low: 1,
};

function resolveSwingLength(options?: { swingLen?: number; timeframe?: string }): number {
  if (typeof options?.swingLen === "number" && Number.isFinite(options.swingLen)) {
    return Math.max(2, Math.round(options.swingLen));
  }
  const tf = options?.timeframe?.toLowerCase().trim() ?? "";
  if (tf === "m1" || tf === "m2" || tf === "m3" || tf === "m5" || tf === "m10" || tf === "m15") {
    return 5;
  }
  if (tf === "m30" || tf === "m45" || tf === "h1") {
    return 5;
  }
  return 6;
}

function computeAtrSeries(candles: SuiteBar[], period = 14): number[] {
  const n = candles.length;
  const out = new Array<number>(n).fill(0);
  if (n === 0) return out;
  let rolling = Math.max(0, candles[0]!.high - candles[0]!.low);
  out[0] = rolling;
  for (let i = 1; i < n; i++) {
    const c = candles[i]!;
    const prevClose = candles[i - 1]!.close;
    const tr = Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose),
    );
    rolling = i < period ? (rolling * i + tr) / (i + 1) : (rolling * (period - 1) + tr) / period;
    out[i] = rolling;
  }
  return out;
}

function isIntradayKillzoneTf(timeframe?: string): boolean {
  if (!timeframe) return true;
  const tf = timeframe.toLowerCase().trim();
  return (
    tf === "m1" ||
    tf === "m2" ||
    tf === "m3" ||
    tf === "m5" ||
    tf === "m10" ||
    tf === "m15" ||
    tf === "m30"
  );
}

function findFirstBarAfterTime(candles: SuiteBar[], targetTimeSec: number): number {
  let lo = 0;
  let hi = candles.length - 1;
  let ans = candles.length;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (getBarTime(candles[mid]!) > targetTimeSec) {
      ans = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return ans;
}

/**
 * Pure Price Action Liquidity Pool & Stop-Hunt Sweep Engine:
 * - Tracks EQH/EQL clusters, major Swing Highs/Lows, Asia Session H/L, and PDH/PDL.
 * - Distinguishes stop-hunt sweeps (1-bar wick rejection & 2-bar reclaim) from true breakouts (BOS).
 * - Flags live intra-bar liquidity raids ("sweeping_live") before candle close.
 */
export function computeLiquiditySweeps(
  candles: SuiteBar[],
  options?: ComputeLiquiditySweepsOptions,
): LiquiditySweepResult {
  const n = candles.length;
  const decimals = options?.decimals ?? 5;
  const round = (v: number) => Number(v.toFixed(decimals));
  const maxPoolsPerSide = Math.max(1, options?.maxPoolsPerSide ?? 2);
  const maxSweptEvents = Math.max(1, options?.maxSweptEvents ?? 4);

  if (n < 6) {
    return {
      unsweptBsl: [],
      unsweptSsl: [],
      liveSweeps: [],
      recentSweeps: [],
      hasRecentLowSweep: false,
      hasRecentHighSweep: false,
      atr: options?.atrValue ?? 0,
    };
  }

  const atrSeries = computeAtrSeries(candles, 14);
  const lastAtr =
    atrSeries[n - 1] && atrSeries[n - 1]! > 0
      ? atrSeries[n - 1]!
      : (options?.atrValue ?? 0);
  const safeAtr =
    lastAtr > 0
      ? lastAtr
      : Math.max(1e-5, Math.abs(candles[n - 1]!.high - candles[n - 1]!.low));

  const swingLen = resolveSwingLength(options);
  const swingHighs: Array<{ index: number; level: number; time: number }> = [];
  const swingLows: Array<{ index: number; level: number; time: number }> = [];

  // 1. Confirmed swing pivots (strictly no-lookahead: confirmed at i + swingLen)
  const lastPivotIdx = n - 1 - swingLen;
  for (let i = swingLen; i <= lastPivotIdx; i++) {
    const pH = candles[i]!.high;
    const pL = candles[i]!.low;
    let isHigh = true;
    let isLow = true;
    for (let j = i - swingLen; j <= i + swingLen; j++) {
      if (j === i) continue;
      if (candles[j]!.high >= pH) isHigh = false;
      if (candles[j]!.low <= pL) isLow = false;
      if (!isHigh && !isLow) break;
    }
    const pTime = getBarTime(candles[i]!);
    if (isHigh) swingHighs.push({ index: i, level: pH, time: pTime });
    if (isLow) swingLows.push({ index: i, level: pL, time: pTime });
  }

  const rawPools: RawCandidatePool[] = [];
  const eqTol = safeAtr * 0.22;

  // 2. Equal Highs (EQH) & Equal Lows (EQL) clusters
  const usedHighIdx = new Set<number>();
  for (let i = 0; i < swingHighs.length; i++) {
    const a = swingHighs[i]!;
    if (usedHighIdx.has(a.index)) continue;
    const group = [a];
    for (let j = i + 1; j < swingHighs.length; j++) {
      const b = swingHighs[j]!;
      if (usedHighIdx.has(b.index) || b.index - a.index < 2) continue;
      if (Math.abs(b.level - a.level) <= eqTol) {
        group.push(b);
      }
    }
    if (group.length >= 2) {
      for (const g of group) usedHighIdx.add(g.index);
      const lastMember = group[group.length - 1]!;
      rawPools.push({
        side: "buy_side",
        source: "eqh",
        level: round(Math.max(...group.map((g) => g.level))),
        originTime: group[0]!.time,
        originBarIndex: group[0]!.index,
        confirmBarIndex: lastMember.index + swingLen,
        members: group.length,
      });
    }
  }

  const usedLowIdx = new Set<number>();
  for (let i = 0; i < swingLows.length; i++) {
    const a = swingLows[i]!;
    if (usedLowIdx.has(a.index)) continue;
    const group = [a];
    for (let j = i + 1; j < swingLows.length; j++) {
      const b = swingLows[j]!;
      if (usedLowIdx.has(b.index) || b.index - a.index < 2) continue;
      if (Math.abs(b.level - a.level) <= eqTol) {
        group.push(b);
      }
    }
    if (group.length >= 2) {
      for (const g of group) usedLowIdx.add(g.index);
      const lastMember = group[group.length - 1]!;
      rawPools.push({
        side: "sell_side",
        source: "eql",
        level: round(Math.min(...group.map((g) => g.level))),
        originTime: group[0]!.time,
        originBarIndex: group[0]!.index,
        confirmBarIndex: lastMember.index + swingLen,
        members: group.length,
      });
    }
  }

  // 3. Individual Major Swing Highs / Lows (not already absorbed into EQH/EQL)
  for (const sh of swingHighs) {
    if (usedHighIdx.has(sh.index)) continue;
    rawPools.push({
      side: "buy_side",
      source: "swing_high",
      level: round(sh.level),
      originTime: sh.time,
      originBarIndex: sh.index,
      confirmBarIndex: sh.index + swingLen,
      members: 1,
    });
  }
  for (const sl of swingLows) {
    if (usedLowIdx.has(sl.index)) continue;
    rawPools.push({
      side: "sell_side",
      source: "swing_low",
      level: round(sl.level),
      originTime: sl.time,
      originBarIndex: sl.index,
      confirmBarIndex: sl.index + swingLen,
      members: 1,
    });
  }

  // 4. Asia Session High / Low (key intraday liquidity targets)
  if (options?.killzones && isIntradayKillzoneTf(options.timeframe)) {
    const asiaSessions = options.killzones.filter((kz) => kz.name === "Asia").slice(-4);
    for (const kz of asiaSessions) {
      const afterIdx = findFirstBarAfterTime(candles, kz.endTime);
      if (afterIdx >= n) continue;
      const anchorIdx = Math.max(0, afterIdx - 1);
      rawPools.push(
        {
          side: "buy_side",
          source: "asia_high",
          level: round(kz.high),
          originTime: kz.endTime,
          originBarIndex: anchorIdx,
          confirmBarIndex: anchorIdx,
          members: 1,
        },
        {
          side: "sell_side",
          source: "asia_low",
          level: round(kz.low),
          originTime: kz.endTime,
          originBarIndex: anchorIdx,
          confirmBarIndex: anchorIdx,
          members: 1,
        },
      );
    }
  }

  // 5. Previous Day High / Low (PDH / PDL) anchored to actual start of current trading day
  if (options?.htf) {
    const todayKey = getVnDayKey(getBarTime(candles[n - 1]!));
    let dayStartIdx = n - 1;
    while (dayStartIdx > 0 && getVnDayKey(getBarTime(candles[dayStartIdx - 1]!)) === todayKey) {
      dayStartIdx--;
    }
    const anchorIdx =
      dayStartIdx > 0 ? dayStartIdx : Math.max(0, n - Math.min(48, Math.floor(n / 2)));
    const anchorTime = getBarTime(candles[anchorIdx]!);
    if (typeof options.htf.pdh === "number" && Number.isFinite(options.htf.pdh)) {
      rawPools.push({
        side: "buy_side",
        source: "pdh",
        level: round(options.htf.pdh),
        originTime: anchorTime,
        originBarIndex: anchorIdx,
        confirmBarIndex: anchorIdx,
        members: 1,
      });
    }
    if (typeof options.htf.pdl === "number" && Number.isFinite(options.htf.pdl)) {
      rawPools.push({
        side: "sell_side",
        source: "pdl",
        level: round(options.htf.pdl),
        originTime: anchorTime,
        originBarIndex: anchorIdx,
        confirmBarIndex: anchorIdx,
        members: 1,
      });
    }
  }

  // 6. Evaluate pool lifecycle (unswept | sweeping_live | swept | broken)
  const isUnclosed = Boolean(options?.isLiveBarUnclosed);
  const evaluated: LiquiditySweepEvent[] = [];

  for (const pool of rawPools) {
    let status: LiquiditySweepStatus = "unswept";
    let sweepTime: number | undefined;
    let sweepBarIndex: number | undefined;
    let sweepMode: "wick_1bar" | "reclaim_2bar" | undefined;
    let sweepExtreme: number | undefined;
    let pierceDepth: number | undefined;
    let pierceAtrRatio: number | undefined;

    for (let k = pool.confirmBarIndex + 1; k < n; k++) {
      const bar = candles[k]!;
      const barTime = getBarTime(bar);
      const barAtr = Math.max(atrSeries[k] ?? safeAtr, 1e-6);
      const minPierce = barAtr * 0.04;
      const maxReclaimOvershoot = barAtr * 0.65;
      const isLiveCandle = isUnclosed && k === n - 1;

      if (pool.side === "buy_side") {
        if (bar.high > pool.level + minPierce) {
          if (isLiveCandle) {
            status = "sweeping_live";
            sweepTime = barTime;
            sweepBarIndex = k;
            sweepExtreme = round(bar.high);
            pierceDepth = round(bar.high - pool.level);
            pierceAtrRatio = Number((pierceDepth / barAtr).toFixed(2));
            break;
          }
          if (bar.close <= pool.level) {
            status = "swept";
            sweepMode = "wick_1bar";
            sweepTime = barTime;
            sweepBarIndex = k;
            sweepExtreme = round(bar.high);
            pierceDepth = round(bar.high - pool.level);
            pierceAtrRatio = Number((pierceDepth / barAtr).toFixed(2));
            break;
          }
          const nextBar = k + 1 < n ? candles[k + 1] : undefined;
          const nextIsClosed = nextBar && !(isUnclosed && k + 1 === n - 1);
          if (
            nextIsClosed &&
            bar.close - pool.level <= maxReclaimOvershoot &&
            nextBar.close <= pool.level
          ) {
            status = "swept";
            sweepMode = "reclaim_2bar";
            sweepTime = getBarTime(nextBar);
            sweepBarIndex = k + 1;
            const ext = Math.max(bar.high, nextBar.high);
            sweepExtreme = round(ext);
            pierceDepth = round(ext - pool.level);
            pierceAtrRatio = Number((pierceDepth / barAtr).toFixed(2));
            break;
          }
          status = "broken";
          break;
        }
      } else {
        if (bar.low < pool.level - minPierce) {
          if (isLiveCandle) {
            status = "sweeping_live";
            sweepTime = barTime;
            sweepBarIndex = k;
            sweepExtreme = round(bar.low);
            pierceDepth = round(pool.level - bar.low);
            pierceAtrRatio = Number((pierceDepth / barAtr).toFixed(2));
            break;
          }
          if (bar.close >= pool.level) {
            status = "swept";
            sweepMode = "wick_1bar";
            sweepTime = barTime;
            sweepBarIndex = k;
            sweepExtreme = round(bar.low);
            pierceDepth = round(pool.level - bar.low);
            pierceAtrRatio = Number((pierceDepth / barAtr).toFixed(2));
            break;
          }
          const nextBar = k + 1 < n ? candles[k + 1] : undefined;
          const nextIsClosed = nextBar && !(isUnclosed && k + 1 === n - 1);
          if (
            nextIsClosed &&
            pool.level - bar.close <= maxReclaimOvershoot &&
            nextBar.close >= pool.level
          ) {
            status = "swept";
            sweepMode = "reclaim_2bar";
            sweepTime = getBarTime(nextBar);
            sweepBarIndex = k + 1;
            const ext = Math.min(bar.low, nextBar.low);
            sweepExtreme = round(ext);
            pierceDepth = round(pool.level - ext);
            pierceAtrRatio = Number((pierceDepth / barAtr).toFixed(2));
            break;
          }
          status = "broken";
          break;
        }
      }
    }

    evaluated.push({
      id: `liq-${pool.source}-${pool.originTime}-${pool.level}`,
      side: pool.side,
      source: pool.source,
      level: pool.level,
      originTime: pool.originTime,
      originBarIndex: pool.originBarIndex,
      status,
      sweepTime,
      sweepBarIndex,
      sweepMode,
      sweepExtreme,
      pierceDepth,
      pierceAtrRatio,
      members: pool.members,
    });
  }

  // 7. Deduplicate nearby pools on same side & status (keep vertical stack clean)
  const dedupTol = safeAtr * 0.55;
  const dedupedUnswept: LiquiditySweepEvent[] = [];
  const unsweptCandidates = evaluated
    .filter((e) => e.status === "unswept")
    .sort((a, b) => {
      const priDiff = SOURCE_PRIORITY[b.source] - SOURCE_PRIORITY[a.source];
      return priDiff !== 0 ? priDiff : b.originTime - a.originTime;
    });

  for (const item of unsweptCandidates) {
    const clash = dedupedUnswept.some(
      (ex) => ex.side === item.side && Math.abs(ex.level - item.level) <= dedupTol,
    );
    if (!clash) dedupedUnswept.push(item);
  }

  const lastPrice = candles[n - 1]!.close;

  const unsweptBsl = dedupedUnswept
    .filter((e) => e.side === "buy_side" && e.level > lastPrice)
    .sort((a, b) => a.level - b.level)
    .slice(0, maxPoolsPerSide);

  const unsweptSsl = dedupedUnswept
    .filter((e) => e.side === "sell_side" && e.level < lastPrice)
    .sort((a, b) => b.level - a.level)
    .slice(0, maxPoolsPerSide);

  // Deduplicate live & swept events occurring on the same sweep bar or clustered in chop
  const liveSweeps: LiquiditySweepEvent[] = [];
  for (const item of evaluated.filter((e) => e.status === "sweeping_live")) {
    if (
      !liveSweeps.some(
        (ex) => ex.side === item.side && Math.abs(ex.level - item.level) <= dedupTol,
      )
    ) {
      liveSweeps.push(item);
    }
  }

  const minSweepBarSpacing = 12;
  const recentLookbackCutoff = Math.max(0, n - 120);
  const sweptSorted = evaluated
    .filter(
      (e) =>
        e.status === "swept" &&
        e.sweepTime != null &&
        (e.sweepBarIndex ?? 0) >= recentLookbackCutoff,
    )
    .sort((a, b) => {
      const timeDiff = (b.sweepTime ?? 0) - (a.sweepTime ?? 0);
      if (timeDiff !== 0) return timeDiff;
      return SOURCE_PRIORITY[b.source] - SOURCE_PRIORITY[a.source];
    });

  const selectedSweeps: LiquiditySweepEvent[] = [];
  let bslCount = 0;
  let sslCount = 0;
  const perSideCap = Math.max(1, Math.ceil(maxSweptEvents / 2));

  for (const item of sweptSorted) {
    if (selectedSweeps.length >= maxSweptEvents) break;
    if (item.side === "buy_side" && bslCount >= perSideCap) continue;
    if (item.side === "sell_side" && sslCount >= perSideCap) continue;
    const tooClose = selectedSweeps.some(
      (ex) =>
        ex.side === item.side &&
        Math.abs((ex.sweepBarIndex ?? 0) - (item.sweepBarIndex ?? 0)) < minSweepBarSpacing,
    );
    if (tooClose) continue;
    selectedSweeps.push(item);
    if (item.side === "buy_side") bslCount++;
    else sslCount++;
  }
  const recentSweeps = selectedSweeps;

  const lastClosedIdx = isUnclosed ? n - 2 : n - 1;
  const recentClosedThreshold = Math.max(0, lastClosedIdx - 2);
  const recentClosedLow = recentSweeps.find(
    (s) => s.side === "sell_side" && (s.sweepBarIndex ?? -1) >= recentClosedThreshold,
  );
  const recentClosedHigh = recentSweeps.find(
    (s) => s.side === "buy_side" && (s.sweepBarIndex ?? -1) >= recentClosedThreshold,
  );

  return {
    unsweptBsl,
    unsweptSsl,
    liveSweeps,
    recentSweeps,
    hasRecentLowSweep: Boolean(recentClosedLow),
    hasRecentHighSweep: Boolean(recentClosedHigh),
    latestLowSweepExtreme: recentClosedLow?.sweepExtreme,
    latestHighSweepExtreme: recentClosedHigh?.sweepExtreme,
    atr: safeAtr,
  };
}

/**
 * Checks whether open MT5 positions have Stop Losses placed too close to or inside
 * an unswept liquidity pool (prime stop-hunt target).
 */
export function checkPositionSlExposure(params: {
  positions: Array<{ ticket: number; type: "BUY" | "SELL"; sl?: number; openPrice: number }>;
  sweeps: LiquiditySweepResult;
  decimals?: number;
}): SlExposureWarning[] {
  const { positions, sweeps, decimals = 2 } = params;
  if (!positions.length || !(sweeps.atr > 0)) return [];

  const atr = sweeps.atr;
  const warnings: SlExposureWarning[] = [];

  for (const pos of positions) {
    const sl = pos.sl ?? 0;
    if (!(sl > 0)) continue;

    if (pos.type === "BUY") {
      // Dangerous if BUY SL sits just above or tight at an unswept SSL pool
      const exposed = sweeps.unsweptSsl.find(
        (pool) => sl >= pool.level - atr * 0.15 && sl <= pool.level + atr * 0.45,
      );
      if (exposed) {
        const distAtr = Number((Math.abs(sl - exposed.level) / atr).toFixed(2));
        const safeSl = Number((exposed.level - atr * 0.25).toFixed(decimals));
        warnings.push({
          ticket: pos.ticket,
          side: "BUY",
          currentSl: sl,
          poolLevel: exposed.level,
          poolSource: exposed.source,
          distanceAtr: distAtr,
          suggestedSafeSl: safeSl,
          reasonVi: `SL lệnh BUY #${pos.ticket} (${sl.toFixed(decimals)}) nằm sát vùng SSL ${exposed.level.toFixed(decimals)} — dễ bị quét râu! Nên dời dưới ${safeSl.toFixed(decimals)}.`,
          reasonEn: `BUY #${pos.ticket} SL (${sl.toFixed(decimals)}) sits exposed near SSL ${exposed.level.toFixed(decimals)} — consider moving below ${safeSl.toFixed(decimals)}.`,
        });
      }
    } else {
      // Dangerous if SELL SL sits just below or tight at an unswept BSL pool
      const exposed = sweeps.unsweptBsl.find(
        (pool) => sl <= pool.level + atr * 0.15 && sl >= pool.level - atr * 0.45,
      );
      if (exposed) {
        const distAtr = Number((Math.abs(sl - exposed.level) / atr).toFixed(2));
        const safeSl = Number((exposed.level + atr * 0.25).toFixed(decimals));
        warnings.push({
          ticket: pos.ticket,
          side: "SELL",
          currentSl: sl,
          poolLevel: exposed.level,
          poolSource: exposed.source,
          distanceAtr: distAtr,
          suggestedSafeSl: safeSl,
          reasonVi: `SL lệnh SELL #${pos.ticket} (${sl.toFixed(decimals)}) nằm sát vùng BSL ${exposed.level.toFixed(decimals)} — dễ bị quét râu! Nên dời trên ${safeSl.toFixed(decimals)}.`,
          reasonEn: `SELL #${pos.ticket} SL (${sl.toFixed(decimals)}) sits exposed near BSL ${exposed.level.toFixed(decimals)} — consider moving above ${safeSl.toFixed(decimals)}.`,
        });
      }
    }
  }

  return warnings;
}
