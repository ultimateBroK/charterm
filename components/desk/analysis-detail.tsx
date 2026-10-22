"use client";

import { useMemo, useState } from "react";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  MinusIcon,
  LayersIcon,
  TargetIcon,
  ShieldAlertIcon,
  ActivityIcon,
  BarChart2Icon,
  ZapIcon,
  ClockIcon,
  FlameIcon,
  CrosshairIcon,
  CheckCircle2Icon,
  ShieldCheckIcon,
  TimerIcon,
} from "lucide-react";

import { LevelsPanel } from "@/components/forex/levels-panel";
import { localizeBias, useI18n } from "@/lib/i18n";
import type { DeskSeriesIndicators } from "@/lib/desk/types";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { analyzePriceAction, type PriceActionAnalysis } from "@/lib/forex/price-action";
import { cn } from "@/lib/utils";

import { AiSignalCard } from "./ai-signal-card";
import { AiPredictionHistory } from "./ai-prediction-history";
import { DeskCard } from "./desk-card";

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function biasTone(b: string): "bull" | "bear" | "mix" | "neutral" {
  const s = b.toLowerCase();
  if (s.includes("bull")) return "bull";
  if (s.includes("bear")) return "bear";
  if (s.includes("mix") || s.includes("conflict")) return "mix";
  return "neutral";
}

function TonePill({
  label,
  value,
  tone,
}: {
  label?: string;
  value: string;
  tone?: "bull" | "bear" | "mix" | "neutral";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
        tone === "bull" && "border-bull/30 bg-bull/15 text-bull",
        tone === "bear" && "border-bear/30 bg-bear/15 text-bear",
        tone === "mix" && "border-warn/30 bg-warn/15 text-warn",
        (tone === "neutral" || !tone) &&
          "border-border/50 bg-muted/40 text-muted-foreground",
      )}
    >
      {label ? <span className="opacity-70 font-sans">{label}:</span> : null}
      <span>{value}</span>
    </span>
  );
}

function MiniMetric({ k, v, tone }: { k: string; v: string; tone?: "bull" | "bear" | "neutral" }) {
  return (
    <div className="rounded-lg border border-border/40 bg-background/80 px-2.5 py-1.5 font-mono text-xs">
      <div className="text-[9px] font-sans font-medium text-muted-foreground uppercase">
        {k}
      </div>
      <div
        className={cn(
          "font-bold mt-0.5",
          tone === "bull" && "text-bull",
          tone === "bear" && "text-bear",
          !tone && "text-foreground",
        )}
      >
        {v}
      </div>
    </div>
  );
}

type DetailTab = "structure" | "candle" | "levels";

/**
 * Tab 1: Cấu Trúc Thị Trường & Swings (Chương 3 Playbook)
 */
function PriceActionStructurePanel({
  pa,
  smc,
  decimals,
  isVi,
}: {
  pa: PriceActionAnalysis | null;
  smc: DeskSmcResponse | null;
  decimals: number;
  isVi: boolean;
}) {
  const mtf = smc?.mtf;
  const pd = smc?.premiumDiscount;
  const struct = pa?.structure;

  return (
    <div className="space-y-3.5">
      {/* High-level trend confluence pill row */}
      {mtf ? (
        <div className="flex flex-wrap items-center gap-2">
          <TonePill
            label={isVi ? `Khung Lớn HTF (${mtf.htfTimeframe.toUpperCase()})` : `HTF Context (${mtf.htfTimeframe.toUpperCase()})`}
            value={mtf.htfBias.toUpperCase()}
            tone={biasTone(mtf.htfBias)}
          />
          <TonePill
            label={isVi ? "Khung Hiện Tại LTF" : "LTF Context"}
            value={mtf.ltfBias.toUpperCase()}
            tone={biasTone(mtf.ltfBias)}
          />
          <TonePill
            label={isVi ? "Độ Đồng Thuận" : "Confluence"}
            value={mtf.confluence.toUpperCase()}
            tone={biasTone(mtf.confluence)}
          />
        </div>
      ) : null}

      {/* Swings summary card */}
      <div className="rounded-xl border border-border/50 bg-muted/20 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ZapIcon className="size-4 text-primary" />
            <span className="text-xs font-bold text-foreground">
              {isVi ? "Trạng Thái Cấu Trúc Swings" : "Swings Market State"}
            </span>
          </div>
          <span className="text-xs font-mono font-bold text-primary">
            {struct ? (isVi ? struct.descriptionVi : struct.description) : (isVi ? "Đang cập nhật" : "Updating")}
          </span>
        </div>

        {/* 3 Market States Grid according to Playbook Section 3.2 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
          <div
            className={cn(
              "rounded-lg border p-2.5 space-y-1 transition-all",
              struct?.higherHighs && struct?.higherLows
                ? "border-bull/40 bg-bull/10 text-bull font-bold ring-1 ring-bull/30"
                : "border-border/40 bg-background/50 text-muted-foreground",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider">
                1. Xu Hướng Tăng (Uptrend)
              </span>
              {struct?.higherHighs && struct?.higherLows ? <CheckCircle2Icon className="size-3.5 text-bull" /> : null}
            </div>
            <p className="text-[10.5px] font-normal leading-tight opacity-90">
              {isVi ? "Đỉnh cao dần (HH) + Đáy cao dần (HL). Chỉ mua khi hồi về hỗ trợ." : "HH + HL. Only buy on pullbacks to support."}
            </p>
          </div>

          <div
            className={cn(
              "rounded-lg border p-2.5 space-y-1 transition-all",
              struct?.lowerHighs && struct?.lowerLows
                ? "border-bear/40 bg-bear/10 text-bear font-bold ring-1 ring-bear/30"
                : "border-border/40 bg-background/50 text-muted-foreground",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider">
                2. Xu Hướng Giảm (Downtrend)
              </span>
              {struct?.lowerHighs && struct?.lowerLows ? <CheckCircle2Icon className="size-3.5 text-bear" /> : null}
            </div>
            <p className="text-[10.5px] font-normal leading-tight opacity-90">
              {isVi ? "Đỉnh thấp dần (LH) + Đáy thấp dần (LL). Chỉ bán khi hồi về kháng cự." : "LH + LL. Only sell on pullbacks to resistance."}
            </p>
          </div>

          <div
            className={cn(
              "rounded-lg border p-2.5 space-y-1 transition-all",
              !((struct?.higherHighs && struct?.higherLows) || (struct?.lowerHighs && struct?.lowerLows))
                ? "border-warn/40 bg-warn/10 text-warn font-bold ring-1 ring-warn/30"
                : "border-border/40 bg-background/50 text-muted-foreground",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider">
                3. Đi Ngang / Nén (Range)
              </span>
              {!((struct?.higherHighs && struct?.higherLows) || (struct?.lowerHighs && struct?.lowerLows)) ? <CheckCircle2Icon className="size-3.5 text-warn" /> : null}
            </div>
            <p className="text-[10.5px] font-normal leading-tight opacity-90">
              {isVi ? "Đỉnh đáy không đồng thuận. Đánh ở biên hoặc kiên nhẫn chờ break." : "Mixed swings. Fade boundaries or wait for break."}
            </p>
          </div>
        </div>

        {/* Swings Coordinates Table */}
        {pd ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <MiniMetric k={isVi ? "Đỉnh Swing High" : "Swing High"} v={fmt(pd.dealingRangeHigh, decimals)} tone="bear" />
            <MiniMetric k={isVi ? "Mức Cân Bằng (Mid)" : "Equilibrium"} v={fmt(pd.equilibrium, decimals)} />
            <MiniMetric k={isVi ? "Đáy Swing Low" : "Swing Low"} v={fmt(pd.dealingRangeLow, decimals)} tone="bull" />
            <MiniMetric
              k={isVi ? "Biên Độ Swing" : "Swing Range"}
              v={`${((pd.dealingRangeHigh - pd.dealingRangeLow) / (decimals >= 4 ? 0.0001 : 1)).toFixed(0)} pips`}
            />
          </div>
        ) : null}
      </div>

      {/* Narrative summary box */}
      {pa?.summaryVi ? (
        <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-3 text-xs text-foreground/90 leading-relaxed font-sans flex items-start gap-2">
          <ActivityIcon className="size-4 text-primary shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-primary mr-1.5">{isVi ? "Đánh giá Price Action:" : "Price Action Read:"}</span>
            {isVi ? pa.summaryVi : pa.summary}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Tab 2: Giải Phẫu Cây Nến & Bẫy Giá (Chương 2 & Mục 4.4 Playbook)
 */
function PriceActionCandlePanel({
  pa,
  decimals,
  isVi,
}: {
  pa: PriceActionAnalysis | null;
  decimals: number;
  isVi: boolean;
}) {
  const lastCandle = pa?.lastCandle;
  const sweeps = pa?.sweeps ?? [];
  const patterns = pa?.patterns ?? [];

  const bodyPct = lastCandle && lastCandle.range > 0
    ? Math.round((lastCandle.body / lastCandle.range) * 100)
    : 0;
  const upperPct = lastCandle && lastCandle.range > 0
    ? Math.round((lastCandle.upperShadow / lastCandle.range) * 100)
    : 0;
  const lowerPct = lastCandle && lastCandle.range > 0
    ? Math.round((lastCandle.lowerShadow / lastCandle.range) * 100)
    : 0;

  return (
    <div className="space-y-3.5">
      {/* Current candle breakdown card */}
      <div className="rounded-xl border border-border/50 bg-muted/20 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FlameIcon className="size-4 text-info" />
            <span className="text-xs font-bold text-foreground">
              {isVi ? "Giải Phẫu Cây Nến Hiện Tại" : "Current Bar Anatomy"}
            </span>
          </div>
          <span
            className={cn(
              "px-2 py-0.5 rounded text-[10.5px] font-bold uppercase border",
              lastCandle?.closeThird === "top_third"
                ? "bg-bull/15 text-bull border-bull/30"
                : lastCandle?.closeThird === "bottom_third"
                  ? "bg-bear/15 text-bear border-bear/30"
                  : "bg-warn/15 text-warn border-warn/30",
            )}
          >
            {lastCandle?.closeThird === "top_third"
              ? (isVi ? "Đóng 1/3 Đỉnh (Phe Mua Kiểm Soát)" : "Top 1/3 Close (Buyers Control)")
              : lastCandle?.closeThird === "bottom_third"
                ? (isVi ? "Đóng 1/3 Đáy (Phe Bán Kiểm Soát)" : "Bottom 1/3 Close (Sellers Control)")
                : (isVi ? "Đóng 1/3 Giữa (Cân Bằng / Lưỡng Lự)" : "Middle 1/3 Close (Indecision)")}
          </span>
        </div>

        {/* Candle proportions visualization */}
        {lastCandle ? (
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
              <span>{isVi ? "Bóng trên:" : "Upper Wick:"} {upperPct}%</span>
              <span>{isVi ? "Thân nến:" : "Body:"} {bodyPct}% ({lastCandle.isBullish ? (isVi ? "Tăng" : "Bullish") : (isVi ? "Giảm" : "Bearish")})</span>
              <span>{isVi ? "Bóng dưới:" : "Lower Wick:"} {lowerPct}%</span>
            </div>
            <div className="h-3 w-full rounded-full overflow-hidden flex bg-muted/40 border border-border/40">
              <div style={{ width: `${upperPct}%` }} className="bg-muted-foreground/40" title={isVi ? "Bóng trên" : "Upper Wick"} />
              <div
                style={{ width: `${bodyPct}%` }}
                className={lastCandle.isBullish ? "bg-bull" : "bg-bear"}
                title={isVi ? "Thân nến" : "Body"}
              />
              <div style={{ width: `${lowerPct}%` }} className="bg-muted-foreground/40" title={isVi ? "Bóng dưới" : "Lower Wick"} />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground pt-1">
              <span>{isVi ? "Biên độ:" : "Range:"} {fmt(lastCandle.range, decimals)}</span>
              <span>
                ATR(14): {fmt(lastCandle.atr, decimals)} ({lastCandle.relativeAtr.toFixed(1)}x ATR)
              </span>
              <span className={cn("font-bold inline-flex items-center gap-1", lastCandle.isDisplacement ? "text-bull" : lastCandle.isCompression ? "text-warn" : "text-muted-foreground")}>
                {lastCandle.isDisplacement ? (
                  <>
                    <ZapIcon className="size-3 text-amber-400 shrink-0" />
                    <span>{isVi ? "Displacement (Xung Lực)" : "High Displacement"}</span>
                  </>
                ) : lastCandle.isCompression ? (
                  <>
                    <TimerIcon className="size-3 text-cyan-400 shrink-0" />
                    <span>{isVi ? "Compression (Nén Hẹp)" : "Compression"}</span>
                  </>
                ) : (
                  <span>{isVi ? "Bình Thường" : "Normal"}</span>
                )}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Detected Price Action Candlestick Patterns */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-foreground">
          <span>{isVi ? "Mẫu Hình Nến Hành Động Giá Phát Hiện" : "Detected Candlestick Patterns"}</span>
          <span className="text-[10px] font-mono text-muted-foreground">{patterns.length} Mẫu</span>
        </div>

        {patterns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 p-4 text-center text-xs text-muted-foreground">
            {isVi ? "Chưa xuất hiện mẫu hình nến đặc biệt (Pinbar, Engulfing, Marubozu). Đang vận động bình thường." : "No distinct candlestick patterns detected. Market moving normally."}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {patterns.map((p, idx) => (
              <div
                key={`pat-${idx}`}
                className={cn(
                  "rounded-xl border p-2.5 flex flex-col justify-between space-y-1.5 transition-all",
                  p.type === "bullish"
                    ? "border-bull/30 bg-bull/[0.06]"
                    : p.type === "bearish"
                      ? "border-bear/30 bg-bear/[0.06]"
                      : "border-border/40 bg-muted/20",
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "text-xs font-bold",
                      p.type === "bullish" ? "text-bull" : p.type === "bearish" ? "text-bear" : "text-foreground",
                    )}
                  >
                    {isVi ? p.nameVi : p.name}
                  </span>
                  <span
                    className={cn(
                      "text-[9px] font-mono uppercase px-1.5 py-0.2 rounded font-bold border",
                      p.strength === "strong"
                        ? "bg-primary/20 text-primary border-primary/30"
                        : "bg-muted text-muted-foreground border-border/40",
                    )}
                  >
                    {p.strength}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground font-sans leading-tight">
                  {isVi ? p.detailVi : p.detail}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Liquidity Sweeps / False Breakouts (Mục 4.4 Playbook) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-foreground">
          <div className="flex items-center gap-1.5">
            <CrosshairIcon className="size-3.5 text-warn" />
            <span>{isVi ? "Bẫy Giá & Quét Thanh Khoản (Sweeps / False Breaks)" : "Liquidity Sweeps & Rejections"}</span>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground">{sweeps.length} Pha Quét</span>
        </div>

        {sweeps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 p-4 text-center text-xs text-muted-foreground">
            {isVi ? "Chưa có bẫy quét giá (Sweep) gần đây. Giá đang tôn trọng các mức cản đỉnh/đáy." : "No recent liquidity sweeps. Price respecting boundary levels."}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {sweeps.map((sw, idx) => (
              <div
                key={`sw-${idx}`}
                className={cn(
                  "rounded-xl border p-2.5 space-y-1",
                  sw.type === "sweep_high"
                    ? "border-bear/30 bg-bear/[0.05]"
                    : "border-bull/30 bg-bull/[0.05]",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className={cn("text-xs font-bold", sw.type === "sweep_high" ? "text-bear" : "text-bull")}>
                    {sw.type === "sweep_high" ? (isVi ? "Quét Đỉnh (Sweep High)" : "Sweep High") : (isVi ? "Quét Đáy (Sweep Low)" : "Sweep Low")}
                  </span>
                  <span className="font-mono text-xs font-bold text-foreground">
                    @{fmt(sw.level, decimals)}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground font-sans leading-tight">
                  {isVi ? sw.detailVi : sw.detail}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Tab 3: Mức Cản Trọng Tâm & Đệm Dừng Lỗ ATR (Chương 4 & 5 Playbook)
 */
function PriceActionLevelsPanel({
  indicators,
  decimals,
  isVi,
}: {
  indicators: DeskSeriesIndicators;
  decimals: number;
  isVi: boolean;
}) {
  const atrVal = indicators.atr?.value;
  const supports = indicators.sr?.supports ?? [];
  const resistances = indicators.sr?.resistances ?? [];

  return (
    <div className="space-y-3.5">
      {/* ATR SL Buffer Calculator according to Section 5.2 */}
      {atrVal != null && atrVal > 0 ? (
        <div className="rounded-xl border border-primary/30 bg-primary/[0.04] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <ShieldCheckIcon className="size-4" />
              <span>{isVi ? "Quy Tắc Đệm Dừng Lỗ An Toàn Theo ATR (Mục 5.2 Playbook)" : "Safe ATR Stop-Loss Buffer (Playbook 5.2)"}</span>
            </div>
            <span className="font-mono text-xs font-bold text-foreground">
              ATR(14): {fmt(atrVal, decimals)}
            </span>
          </div>
          <p className="text-[11.5px] text-muted-foreground leading-relaxed">
            {isVi
              ? "Quy tắc: Không bao giờ đặt SL sát đỉnh/đáy râu nến (dễ bị broker spread giãn và săn thanh khoản). Luôn cộng thêm đệm 0.2 – 0.5 ATR ngoài râu nến."
              : "Rule: Never place SL exactly at wick tips. Always add 0.2 - 0.5 ATR buffer outside wicks to avoid spread widens and stop hunts."}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-xs">
            <MiniMetric k={isVi ? "Đệm 0.2 ATR (Tối Thiểu)" : "0.2 ATR Buffer"} v={`+${fmt(atrVal * 0.2, decimals)}`} />
            <MiniMetric k={isVi ? "Đệm 0.35 ATR (Chuẩn)" : "0.35 ATR Buffer"} v={`+${fmt(atrVal * 0.35, decimals)}`} />
            <MiniMetric k={isVi ? "Đệm 0.5 ATR (Phiên Biến Động)" : "0.5 ATR Buffer"} v={`+${fmt(atrVal * 0.5, decimals)}`} />
          </div>
        </div>
      ) : null}

      {/* Key Horizontal Levels: Supports & Resistances */}
      {supports.length > 0 || resistances.length > 0 || indicators.pivot ? (
        <LevelsPanel
          pivot={indicators.pivot}
          supports={supports}
          resistances={resistances}
          atr={indicators.atr}
          decimals={decimals}
          className="shadow-none border-0 p-0 bg-transparent"
        />
      ) : (
        <p className="text-xs text-muted-foreground">
          {isVi ? "Chưa có mức cản kỹ thuật cho cặp tiền này." : "No technical levels available for this pair."}
        </p>
      )}
    </div>
  );
}

export function AnalysisDetail({
  indicators,
  smc,
  last,
  decimals,
  bars,
  changePct,
  trend,
}: {
  indicators: DeskSeriesIndicators;
  smc: DeskSmcResponse | null;
  last: number;
  decimals: number;
  bars?: Array<{ open: number; high: number; low: number; close: number; time?: number }>;
  changePct?: number;
  trend?: string;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [tab, setTab] = useState<DetailTab>("structure");

  const pa = useMemo(() => {
    if (bars && bars.length > 0) {
      return analyzePriceAction(bars);
    }
    return null;
  }, [bars]);

  const tabList: Array<{ id: DetailTab; label: string }> = [
    { id: "structure", label: isVi ? "Cấu Trúc & Swings" : "Structure & Swings" },
    { id: "candle", label: isVi ? "Giải Phẫu Nến & Bẫy Giá" : "Candle Anatomy & Sweeps" },
    { id: "levels", label: isVi ? "Mức Cản & Đệm ATR" : "Key Levels & Risk" },
  ];

  return (
    <div className="flex flex-col gap-3 sm:gap-3.5">
      {smc ? (
        <AiSignalCard
          symbol={smc.symbol}
          timeframe={smc.timeframe}
          last={last}
          decimals={decimals}
          bars={bars}
          changePct={changePct}
          trend={trend}
          indicators={indicators}
          smc={smc}
        />
      ) : null}

      <AiPredictionHistory currentSymbol={smc?.symbol} />

      <DeskCard
        title={isVi ? "Bảng Phân Tích Pure Price Action" : "Pure Price Action Deep Dive"}
        description={isVi ? "Phân tích chuyển động giá thuần túy theo cấu trúc, giải phẫu nến và mức cản có số." : "Structured analysis of raw price movement, candle anatomy, and key levels."}
        flush
        action={
          <div
            className="glass-chip flex max-w-full flex-wrap rounded-xl p-1 gap-1"
            role="tablist"
          >
            {tabList.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={tab === x.id}
                onClick={() => setTab(x.id)}
                className={cn(
                  "rounded-lg px-3 py-1 text-xs font-bold transition-all",
                  tab === x.id
                    ? "bg-background text-foreground shadow-sm ring-1 ring-border"
                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
                )}
              >
                {x.label}
              </button>
            ))}
          </div>
        }
      >
        {tab === "structure" ? (
          <PriceActionStructurePanel
            pa={pa}
            smc={smc}
            decimals={decimals}
            isVi={isVi}
          />
        ) : null}

        {tab === "candle" ? (
          <PriceActionCandlePanel
            pa={pa}
            decimals={decimals}
            isVi={isVi}
          />
        ) : null}

        {tab === "levels" ? (
          <PriceActionLevelsPanel
            indicators={indicators}
            decimals={decimals}
            isVi={isVi}
          />
        ) : null}
      </DeskCard>
    </div>
  );
}
