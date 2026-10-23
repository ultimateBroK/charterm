"use client";

import { useMemo } from "react";
import { localizeBias, useI18n } from "@/lib/i18n";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { cn } from "@/lib/utils";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  FlameIcon,
  MinusIcon,
  SparklesIcon,
  ZapIcon,
  ShieldCheckIcon,
  TimerIcon,
} from "lucide-react";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { derivePriceActionScorecard } from "@/lib/forex/price-action-scorecard";

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

type Props = {
  symbol: string;
  timeframe: string;
  last: number;
  changePct: number;
  trend: "up" | "down" | "sideways" | string;
  decimals: number;
  bars?: number;
  cached?: boolean;
  smc?: DeskSmcResponse | null;
  candleData?: Array<{ open: number; high: number; low: number; close: number; time?: number }>;
  className?: string;
};

/**
 * Pure Price Action Executive Summary Cards Banner for /analyze page.
 * Implements Section 2 (Candle Anatomy), Section 3 (Market Structure), and Section 9 (Scorecard).
 */
export function AnalyzeHero({
  symbol,
  timeframe,
  last,
  changePct,
  trend,
  decimals,
  bars,
  cached,
  smc,
  candleData,
  className,
}: Props) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const up = changePct >= 0;

  const confirmedCandles = useMemo(() => {
    if (!candleData || candleData.length === 0) return [];
    return candleData.length > 1 ? candleData.slice(0, -1) : candleData;
  }, [candleData]);

  const pa = useMemo(() => {
    if (confirmedCandles.length > 0) {
      return analyzePriceAction(confirmedCandles);
    }
    return null;
  }, [confirmedCandles]);
  const scorecard = useMemo(() => {
    const signal = trend === "up" ? "buy" : trend === "down" ? "sell" : "wait";
    return derivePriceActionScorecard(
      {
        last,
        priceAction: pa,
        smc,
      },
      signal,
    );
  }, [last, pa, smc, trend]);

  const mtf = smc?.mtf;
  const biasHint = mtf
    ? localizeBias(mtf.confluence, t.bias)
    : trend === "up"
      ? t.trend.up
      : trend === "down"
        ? t.trend.down
        : t.trend.sideways;

  // Candle Anatomy Details
  const lastCandle = pa?.lastCandle;
  const closeThird = lastCandle?.closeThird ?? "middle_third";
  const topPattern = pa?.patterns && pa.patterns.length > 0 ? pa.patterns[0] : null;

  return (
    <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {/* Card 1: Pure Price Action Real-Time Price */}
      <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/[0.14] via-primary/[0.03] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-primary flex items-center gap-1">
            <SparklesIcon className="size-3 text-primary" /> Pure Price Action
          </span>
          <span className="font-mono text-[10px] uppercase font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-md">
            {symbol} · {timeframe.toUpperCase()}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-black font-mono tracking-tight text-foreground tabular-nums">
            {fmt(last, decimals)}
          </span>
          <span
            className={cn(
              "inline-flex items-center text-xs font-bold font-mono px-1.5 py-0.5 rounded-md border",
              up
                ? "text-bull bg-bull/10 border-bull/20"
                : "text-bear bg-bear/10 border-bear/20",
            )}
          >
            {up ? <ArrowUpIcon className="size-3 mr-0.5" /> : <ArrowDownIcon className="size-3 mr-0.5" />}
            {up ? "+" : ""}{changePct.toFixed(2)}%
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          {bars ?? 0} {t.snapshot.bars} {cached ? `· ${t.snapshot.cache}` : `· ${isVi ? "Trực tiếp" : "Live"}`}
        </div>
      </div>

      {/* Card 2: Market Trend & Swings Structure (Chương 3 Playbook) */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          trend === "up"
            ? "bg-gradient-to-br from-bull/[0.14] via-bull/[0.04] to-transparent"
            : trend === "down"
              ? "bg-gradient-to-br from-bear/[0.14] via-bear/[0.04] to-transparent"
              : "bg-gradient-to-br from-warn/[0.06] via-background/40 to-transparent",
        )}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <ZapIcon className="size-3 text-bull" /> {isVi ? "Cấu Trúc Swings" : "Swings Structure"}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase border",
              trend === "up"
                ? "bg-bull/10 text-bull border-bull/20"
                : trend === "down"
                  ? "bg-bear/10 text-bear border-bear/20"
                  : "bg-muted text-muted-foreground border-border/40",
            )}
          >
            {trend === "up" ? <ArrowUpIcon className="size-3" /> : trend === "down" ? <ArrowDownIcon className="size-3" /> : <MinusIcon className="size-3" />}
            {trend === "up" ? (isVi ? "Uptrend (HH/HL)" : "Uptrend (HH/HL)") : trend === "down" ? (isVi ? "Downtrend (LH/LL)" : "Downtrend (LH/LL)") : (isVi ? "Biên Độ (Ranging)" : "Ranging")}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-lg font-black text-foreground capitalize truncate">
            {pa?.structure ? (isVi ? pa.structure.descriptionVi : pa.structure.description) : biasHint}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          {mtf ? `${isVi ? "Đa khung HTF" : "HTF Bias"}: ${mtf.htfTimeframe.toUpperCase()} (${localizeBias(mtf.htfBias, t.bias)})` : (isVi ? "Đỉnh/đáy cấu trúc hiện tại" : "Current swing structure")}
        </div>
      </div>

      {/* Card 3: Candle Anatomy & Momentum (Chương 2 Playbook) */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          closeThird === "top_third"
            ? "bg-gradient-to-br from-bull/[0.12] via-bull/[0.03] to-transparent"
            : closeThird === "bottom_third"
              ? "bg-gradient-to-br from-bear/[0.12] via-bear/[0.03] to-transparent"
              : "bg-gradient-to-br from-warn/[0.08] via-background/40 to-transparent",
        )}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <FlameIcon className="size-3 text-info" /> {isVi ? "Giải Phẫu Nến" : "Candle Anatomy"}
            <span className="text-[8.5px] font-normal text-muted-foreground/60 lowercase">({isVi ? "nến đóng" : "confirmed"})</span>
          </span>
          <span
            className={cn(
              "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase",
              closeThird === "top_third"
                ? "bg-bull/10 text-bull border-bull/20"
                : closeThird === "bottom_third"
                  ? "bg-bear/10 text-bear border-bear/20"
                  : "bg-warn/10 text-warn border-warn/20",
            )}
          >
            {closeThird === "top_third"
              ? (isVi ? "Đóng 1/3 Đỉnh" : "Top 1/3 Close")
              : closeThird === "bottom_third"
                ? (isVi ? "Đóng 1/3 Đáy" : "Bottom 1/3 Close")
                : (isVi ? "Đóng 1/3 Giữa" : "Middle Close")}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-lg font-black font-mono text-foreground truncate">
            {topPattern ? (isVi ? topPattern.nameVi : topPattern.name) : (lastCandle ? `${isVi ? "Thân nến" : "Body"} ${Math.round((lastCandle.body / (lastCandle.range || 1)) * 100)}%` : "—")}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5 flex items-center gap-1">
          {lastCandle?.isDisplacement ? (
            <>
              <ZapIcon className="size-3 text-amber-400 shrink-0" />
              <span>{isVi ? "Xung lực lớn (> 1.2 ATR)" : "High Displacement (> 1.2 ATR)"}</span>
            </>
          ) : lastCandle?.isCompression ? (
            <>
              <TimerIcon className="size-3 text-cyan-400 shrink-0" />
              <span>{isVi ? "Nén biến động (< 0.5 ATR)" : "Compression (< 0.5 ATR)"}</span>
            </>
          ) : (
            <span>{`${isVi ? "Biên độ nến" : "Range"}: ${lastCandle?.relativeAtr?.toFixed(1) ?? "1.0"}x ATR`}</span>
          )}
        </div>
      </div>

      {/* Card 4: Kỷ Luật Vào Lệnh A+ (9 Tiêu Chí Mục 9.2 Playbook) */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          scorecard.grade === "A"
            ? "bg-gradient-to-br from-bull/[0.16] via-bull/[0.04] to-transparent border-bull/30"
            : scorecard.grade === "B"
              ? "bg-gradient-to-br from-warn/[0.14] via-warn/[0.04] to-transparent border-warn/30"
              : "bg-gradient-to-br from-muted/[0.2] via-background/40 to-transparent",
        )}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 text-primary">
            <ShieldCheckIcon className="size-3" /> {isVi ? "Bộ Lọc Vào Lệnh A+" : "A+ Scorecard"}
            <span className="text-[8.5px] font-normal text-muted-foreground/60 lowercase">({isVi ? "nến đóng" : "confirmed"})</span>
          </span>
          <span
            className={cn(
              "text-[10px] font-bold font-mono px-2 py-0.5 rounded-md border",
              scorecard.grade === "A"
                ? "bg-bull/20 text-bull border-bull/30"
                : scorecard.grade === "B"
                  ? "bg-warn/20 text-warn border-warn/30"
                  : "bg-muted text-muted-foreground border-border/40",
            )}
          >
            {scorecard.grade === "A"
              ? (isVi ? "Hạng A+ (Đạt)" : "Grade A+ (Ready)")
              : scorecard.grade === "B"
                ? (isVi ? "Hạng B (Bỏ Lệnh)" : "Grade B (Skip)")
                : (isVi ? "Hạng C (Đóng Chart)" : "Grade C (Disqualify)")}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-2xl font-black font-mono text-foreground tabular-nums">
            {scorecard.totalScore} / {scorecard.maxPossibleScore} {isVi ? "Điểm" : "Pts"}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground/90 mt-1.5 truncate">
          {scorecard.executable
            ? (isVi ? "Khuyến nghị rủi ro: 0.5% - 1.0%" : "Execute with 0.5% - 1.0% risk")
            : (isVi ? "Kỷ luật: Kiên nhẫn chờ, không FOMO" : "Wait for A+ setup, no FOMO")}
        </div>
      </div>
    </div>
  );
}
