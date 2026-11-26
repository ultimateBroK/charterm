import type { BadgeVariant } from "@/components/panelui/badge";
import type { TradingCandle } from "@/lib/charts/types";
import { toUnixSeconds, type CandleDatum } from "@/lib/forex/candle";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { LiveCandle } from "@/lib/forex/candle-aggregator";
import { isCandleIntervalMarketClosed } from "@/lib/forex/market-schedule";
import {
  ICT_KILLZONES,
  convertNyWindowToVn,
  getNyDstInfo,
  isInSessionWindow,
  type SessionWindow,
} from "@/lib/forex/sessions";
import { SILVER_BULLET_WINDOWS, activeSilverBullets } from "@/lib/forex/sessions/silver-bullet";
import type {
  PlaybookStageReport,
  PlaybookStageStatus,
  PlaybookTelemetryReport,
} from "@/lib/playbook";
import { normalizeTimestampMs } from "@/lib/signals/signal-lifecycle";

export function formatPlaybookPrice(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return "n/a";
  return value.toFixed(Math.max(0, decimals));
}

export function statusToBadgeVariant(status: PlaybookStageStatus): BadgeVariant {
  if (status === "pass") return "success";
  if (status === "warn") return "warning";
  return "destructive";
}

export function statusTone(status: PlaybookStageStatus): string {
  if (status === "pass") return "border-bull/40 text-bull";
  if (status === "warn") return "border-warn/40 text-warn";
  return "border-bear/40 text-bear";
}

export function metricTone(tone?: "positive" | "warning" | "negative" | "neutral"): string {
  if (tone === "positive") return "text-bull";
  if (tone === "warning") return "text-warn";
  if (tone === "negative") return "text-bear";
  return "text-foreground";
}

function formatCandleLabel(timestampMs: number): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function toPlaybookCandleDatums(bars: OhlcBar[] | undefined): CandleDatum[] {
  if (!bars?.length) return [];
  return bars.map((bar) => ({
    t: formatCandleLabel(bar.timestamp),
    time: toUnixSeconds(bar.timestamp),
    timestamp: bar.timestamp,
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    isUp: bar.close >= bar.open,
  }));
}

export function toPlaybookTradingCandles(bars: OhlcBar[] | undefined): TradingCandle[] {
  if (!bars?.length) return [];
  return bars.map((bar) => ({
    time: toUnixSeconds(bar.timestamp),
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
  }));
}

export function mergePlaybookLiveCandles(params: {
  baseCandles: OhlcBar[] | undefined;
  incoming: LiveCandle[];
  buffer: Map<number, OhlcBar>;
  symbol: string;
  stepMs: number;
  maxBars?: number;
}): { candles: OhlcBar[]; hasGap: boolean } {
  const { baseCandles, incoming, buffer, symbol, stepMs, maxBars = 180 } = params;
  const base = baseCandles ?? [];

  for (const tick of incoming) {
    const tsMs = normalizeTimestampMs(tick.time);
    if (
      tsMs <= 0 ||
      !Number.isFinite(tick.open) ||
      !Number.isFinite(tick.high) ||
      !Number.isFinite(tick.low) ||
      !Number.isFinite(tick.close)
    ) {
      continue;
    }
    const existing = buffer.get(tsMs);
    if (existing) {
      buffer.set(tsMs, {
        timestamp: tsMs,
        open: existing.open,
        high: Math.max(existing.high, tick.high, tick.close),
        low: Math.min(existing.low, tick.low, tick.close),
        close: tick.close,
      });
    } else {
      buffer.set(tsMs, {
        timestamp: tsMs,
        open: tick.open,
        high: Math.max(tick.open, tick.high, tick.close),
        low: Math.min(tick.open, tick.low, tick.close),
        close: tick.close,
      });
    }
  }

  if (base.length === 0) {
    return { candles: base, hasGap: false };
  }

  const lastBase = base[base.length - 1]!;
  const lastBaseTs = normalizeTimestampMs(lastBase.timestamp);

  // Drop buffered bars already superseded by server history
  for (const key of buffer.keys()) {
    if (key < lastBaseTs) {
      buffer.delete(key);
    }
  }

  const sortedBuffered = Array.from(buffer.values()).sort(
    (a, b) => a.timestamp - b.timestamp,
  );
  if (sortedBuffered.length === 0) {
    return { candles: base, hasGap: false };
  }

  const merged: OhlcBar[] = base.slice();
  let hasGap = false;
  const maxContiguousStep = stepMs * 1.5;

  for (const bar of sortedBuffered) {
    const prev = merged[merged.length - 1]!;
    const prevTs = normalizeTimestampMs(prev.timestamp);
    if (bar.timestamp === prevTs) {
      merged[merged.length - 1] = {
        timestamp: prevTs,
        open: prev.open,
        high: Math.max(prev.high, bar.high),
        low: Math.min(prev.low, bar.low),
        close: bar.close,
      };
    } else if (bar.timestamp > prevTs) {
      const dt = bar.timestamp - prevTs;
      if (dt <= maxContiguousStep || isCandleIntervalMarketClosed(symbol, prevTs + stepMs, stepMs)) {
        merged.push(bar);
      } else {
        // Missing intermediate bar(s) while market was open — avoid gluing a gapped candle;
        // signal caller to backfill via silent reload.
        hasGap = true;
        break;
      }
    }
  }

  return {
    candles: merged.length > maxBars ? merged.slice(-maxBars) : merged,
    hasGap,
  };
}

function formatClockHhMm(ts: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(ts));
}

function statusLabels(status: PlaybookStageStatus): { vi: string; en: string } {
  if (status === "pass") return { vi: "Đạt chuẩn", en: "Qualified" };
  if (status === "warn") return { vi: "Chờ xác nhận", en: "Wait for confirmation" };
  return { vi: "Chặn", en: "Blocked" };
}

function updateStageMetricsAndStatus(
  stage: PlaybookStageReport,
  status: PlaybookStageStatus,
  patchById: Record<string, { value: string; tone?: "positive" | "warning" | "negative" | "neutral" }>,
): PlaybookStageReport {
  const labels = statusLabels(status);
  return {
    ...stage,
    status,
    statusLabelVi: labels.vi,
    statusLabelEn: labels.en,
    metrics: stage.metrics.map((m) => {
      const p = patchById[m.id];
      return p ? { ...m, value: p.value, tone: p.tone ?? m.tone } : m;
    }),
  };
}

/**
 * Applies live streaming candle ticks and live wall-clock updates to visual stage telemetry
 * without mutating closed-bar `signal` or `confirmedBarTime` anchors.
 */
export function applyLivePlaybookState(params: {
  report: PlaybookTelemetryReport;
  liveCandle?: LiveCandle | null;
  recentCandles?: OhlcBar[];
  nowMs?: number;
}): PlaybookTelemetryReport {
  const { report, liveCandle, recentCandles, nowMs } = params;
  const livePrice = liveCandle?.close ?? report.currentPrice;

  // Stage 1: live price position in dealing range + OTE check
  const s1 = report.stage1Structure;
  const rangeSpan = s1.dealingRangeHigh - s1.dealingRangeLow;
  const posPct =
    rangeSpan > 0
      ? Math.min(100, Math.max(0, Number((((livePrice - s1.dealingRangeLow) / rangeSpan) * 100).toFixed(1))))
      : s1.positionInRangePct;
  const zone: "discount" | "premium" | "equilibrium" =
    posPct <= 45 ? "discount" : posPct >= 55 ? "premium" : "equilibrium";
  const oteLow = Math.min(s1.ote618, s1.ote79);
  const oteHigh = Math.max(s1.ote618, s1.ote79);
  const inOteZone = livePrice >= oteLow && livePrice <= oteHigh;
  const nextStage1 = {
    ...s1,
    currentPrice: livePrice,
    positionInRangePct: posPct,
    zone,
    inOteZone,
  };

  // Stage 2: live POI distances + live sweep touch against BSL/SSL
  const s2 = report.stage2Poi;
  let hasSweep = s2.hasLiquiditySweep;
  let sweepType = s2.sweepType;
  let sweepDetailVi = s2.sweepDetailVi;
  let sweepDetailEn = s2.sweepDetailEn;
  if (liveCandle && !hasSweep) {
    if (s2.bslTarget > 0 && liveCandle.high > s2.bslTarget && liveCandle.close <= s2.bslTarget) {
      hasSweep = true;
      sweepType = "sweep_high";
      sweepDetailVi = "Nến đang chạy vừa quét BSL và rút chân xuống.";
      sweepDetailEn = "Live candle swept BSL and rejected back inside.";
    } else if (s2.sslTarget > 0 && liveCandle.low < s2.sslTarget && liveCandle.close >= s2.sslTarget) {
      hasSweep = true;
      sweepType = "sweep_low";
      sweepDetailVi = "Nến đang chạy vừa quét SSL và rút chân lên.";
      sweepDetailEn = "Live candle swept SSL and reclaimed back inside.";
    }
  }
  const nextStage2 = {
    ...s2,
    hasLiquiditySweep: hasSweep,
    sweepType,
    sweepDetailVi,
    sweepDetailEn,
    activeZones: s2.activeZones.map((z) => ({
      ...z,
      distancePoints: Number(Math.abs(livePrice - z.midpoint).toFixed(Math.max(1, report.decimals))),
    })),
  };

  // Stage 3: live forming candle anatomy
  const s3 = report.stage3Candle;
  let nextStage3 = s3;
  if (liveCandle) {
    const o = liveCandle.open;
    const h = Math.max(liveCandle.high, o, liveCandle.close);
    const l = Math.min(liveCandle.low, o, liveCandle.close);
    const c = liveCandle.close;
    const candleRange = Math.max(0, h - l);
    const upperWick = candleRange > 0 ? ((h - Math.max(o, c)) / candleRange) * 100 : 0;
    const lowerWick = candleRange > 0 ? ((Math.min(o, c) - l) / candleRange) * 100 : 0;
    const maxWick = Math.max(upperWick, lowerWick);
    const rangeToAtr = s3.atr14 > 0 ? Number((candleRange / s3.atr14).toFixed(2)) : s3.rangeToAtr;
    const regime: "compression" | "normal" | "displacement" =
      rangeToAtr >= 1.2 ? "displacement" : rangeToAtr < 0.5 ? "compression" : "normal";
    const closePos = candleRange > 0 ? (c - l) / candleRange : 0.5;
    const closeThird: "top_third" | "bottom_third" | "middle_third" =
      closePos >= 2 / 3 ? "top_third" : closePos <= 1 / 3 ? "bottom_third" : "middle_third";
    nextStage3 = {
      ...s3,
      open: o,
      high: h,
      low: l,
      close: c,
      range: candleRange,
      rangeToAtr,
      regime,
      regimeLabelVi:
        regime === "displacement"
          ? "Displacement: có dòng lệnh tổ chức"
          : regime === "compression"
            ? "Nén: chờ"
            : "Bình thường",
      regimeLabelEn:
        regime === "displacement"
          ? "Displacement: institutional order flow"
          : regime === "compression"
            ? "Compression: wait"
            : "Normal",
      closeThird,
      closeThirdLabelVi:
        closeThird === "top_third"
          ? "1/3 trên: buyer kiểm soát"
          : closeThird === "bottom_third"
            ? "1/3 dưới: seller kiểm soát"
            : "1/3 giữa: lưỡng lự",
      closeThirdLabelEn:
        closeThird === "top_third"
          ? "Top third: buyers in control"
          : closeThird === "bottom_third"
            ? "Bottom third: sellers in control"
            : "Middle third: indecision",
      upperWickPct: Number(upperWick.toFixed(1)),
      lowerWickPct: Number(lowerWick.toFixed(1)),
      maxWickPct: Number(maxWick.toFixed(1)),
      isPinbarRejection: maxWick >= 66.7,
    };
  }

  // Stage 4: live wall-clock VN/NY time + DST-aware killzone/Silver Bullet status
  const s4 = report.stage4Timing;
  const effectiveNow = nowMs ?? s4.timestamp;
  const nyDst = getNyDstInfo(effectiveNow);
  const liveKillzones = s4.killzones.map((kz) => {
    const def = ICT_KILLZONES.find((item) => item.id === kz.id);
    if (!def) return kz;
    const vnWin = convertNyWindowToVn(def.startMin, def.endMin, effectiveNow);
    return {
      ...kz,
      vnHours: vnWin.label,
      vnStartMin: vnWin.startMinVn,
      vnEndMin: vnWin.endMinVn,
      active: isInSessionWindow(effectiveNow, def as SessionWindow),
    };
  });
  const activeKz = liveKillzones.find((kz) => kz.active && kz.id !== "ny_lunch") ?? null;
  const liveBullets = activeSilverBullets(effectiveNow);
  const liveSilverBullets = s4.silverBullets.map((sb) => {
    const def = SILVER_BULLET_WINDOWS.find((item) => item.id === sb.id);
    return {
      ...sb,
      vnHours: def ? convertNyWindowToVn(def.startMinEt, def.endMinEt, effectiveNow).label : sb.vnHours,
      active: liveBullets.some((b) => b.id === sb.id),
    };
  });
  const activeSb = liveSilverBullets.find((sb) => sb.active) ?? null;
  const nextStage4 = {
    ...s4,
    timestamp: effectiveNow,
    vnTimeFormatted: formatClockHhMm(effectiveNow, "Asia/Ho_Chi_Minh"),
    nyTimeFormatted: formatClockHhMm(effectiveNow, "America/New_York"),
    nyDstAbbr: nyDst.abbr,
    isNyDst: nyDst.isDst,
    isInKillzone: Boolean(activeKz),
    activeKillzoneLabel: activeKz?.label ?? null,
    killzones: liveKillzones,
    isInSilverBullet: Boolean(activeSb),
    activeSilverBulletLabel: activeSb?.label ?? null,
    silverBullets: liveSilverBullets,
  };

  // Stage 5: live chase progress if a setup is active
  const s5 = report.stage5Setups;
  let nextStage5 = s5;
  if (
    report.signal.setup !== "none" &&
    report.signal.entryPrice != null &&
    report.signal.takeProfit1 != null &&
    report.signal.takeProfit1 !== report.signal.entryPrice
  ) {
    const moveToTp1 = report.signal.takeProfit1 - report.signal.entryPrice;
    const progress = ((livePrice - report.signal.entryPrice) / moveToTp1) * 100;
    const chasedPct = Math.min(150, Math.max(0, Number(progress.toFixed(1))));
    nextStage5 = {
      ...s5,
      chasedProgressPct: chasedPct,
      isChased: chasedPct > 65,
    };
  }

  // Stage 7: align sizing geometry with active/tracked signal when present (matches chart & top bar)
  const tracked = report.trackedSignal;
  const s7 = report.stage7Sizing;
  const nextStage7 =
    tracked && tracked.entryPrice > 0 && tracked.stopLoss > 0
      ? {
          ...s7,
          direction: tracked.stance,
          entryPrice: tracked.entryPrice,
          stopLoss: tracked.status === "TP1_HIT" ? tracked.activeStopLoss : tracked.stopLoss,
          stopDistance: Math.abs(tracked.entryPrice - tracked.stopLoss),
          takeProfit1: tracked.takeProfit1,
          takeProfit2: tracked.takeProfit2,
          rrRatio: tracked.status === "TP1_HIT" ? tracked.rrTp2 : tracked.rrTp1,
          recommendedLotSize: tracked.lotSize,
          riskPercent: tracked.riskPercent,
          riskUsd: Number(((report.accountBalance * tracked.riskPercent) / 100).toFixed(2)),
        }
      : s7;

  const nextStages = report.stages.map((st) => {
    if (st.stageNumber === 1) {
      return updateStageMetricsAndStatus(st, st.status, {
        range: {
          value: `${nextStage1.positionInRangePct}%`,
          tone: nextStage1.zone === "equilibrium" ? "warning" : "positive",
        },
      });
    }
    if (st.stageNumber === 2) {
      return updateStageMetricsAndStatus(st, st.status, {
        sweep: {
          value: nextStage2.hasLiquiditySweep ? nextStage2.sweepType : "none",
          tone: nextStage2.hasLiquiditySweep ? "positive" : "warning",
        },
      });
    }
    if (st.stageNumber === 3) {
      const s3Status: PlaybookStageStatus =
        nextStage3.regime === "displacement" || nextStage3.isPinbarRejection ? "pass" : "warn";
      const closeLabel =
        nextStage3.closeThird === "top_third"
          ? "Top 1/3"
          : nextStage3.closeThird === "bottom_third"
            ? "Bottom 1/3"
            : "Middle 1/3";
      return updateStageMetricsAndStatus(st, s3Status, {
        atr: {
          value: `${nextStage3.rangeToAtr}x`,
          tone:
            nextStage3.regime === "displacement"
              ? "positive"
              : nextStage3.regime === "compression"
                ? "warning"
                : "neutral",
        },
        close: { value: closeLabel, tone: "neutral" },
        wick: {
          value: `${nextStage3.maxWickPct.toFixed(1)}%`,
          tone: nextStage3.isPinbarRejection ? "positive" : "neutral",
        },
      });
    }
    if (st.stageNumber === 4) {
      const s4Status: PlaybookStageStatus = nextStage4.hasHighImpactNewsSoon
        ? "fail"
        : nextStage4.isInKillzone
          ? "pass"
          : "warn";
      return updateStageMetricsAndStatus(st, s4Status, {
        kz: {
          value: nextStage4.activeKillzoneLabel ?? "Outside",
          tone: nextStage4.isInKillzone ? "positive" : "warning",
        },
        sb: {
          value: nextStage4.activeSilverBulletLabel ?? "none",
          tone: nextStage4.isInSilverBullet ? "positive" : "neutral",
        },
      });
    }
    if (st.stageNumber === 5 && nextStage5 !== s5) {
      const s5Status: PlaybookStageStatus = nextStage5.isChased
        ? "fail"
        : report.signal.setup !== "none" && report.topVerdict.grade === "A"
          ? "pass"
          : "warn";
      return updateStageMetricsAndStatus(st, s5Status, {
        chase: {
          value: `${nextStage5.chasedProgressPct.toFixed(1)}%`,
          tone: nextStage5.isChased ? "negative" : "neutral",
        },
      });
    }
    if (st.stageNumber === 7 && nextStage7 !== s7) {
      const s7Status: PlaybookStageStatus = !(nextStage7.stopDistance > 0)
        ? "fail"
        : nextStage7.rrRatio >= 1.95
          ? "pass"
          : "warn";
      return updateStageMetricsAndStatus(st, s7Status, {
        rr: {
          value: nextStage7.rrRatio.toFixed(2),
          tone: nextStage7.rrRatio >= 1.95 ? "positive" : "negative",
        },
        lot: {
          value: String(nextStage7.recommendedLotSize),
          tone: "neutral",
        },
      });
    }
    return st;
  });

  return {
    ...report,
    currentPrice: livePrice,
    recentCandles: recentCandles ?? report.recentCandles,
    stage1Structure: nextStage1,
    stage2Poi: nextStage2,
    stage3Candle: nextStage3,
    stage4Timing: nextStage4,
    stage5Setups: nextStage5,
    stage7Sizing: nextStage7,
    stages: nextStages,
  };
}
