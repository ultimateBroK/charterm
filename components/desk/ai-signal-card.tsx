"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronDownIcon,
  CrosshairIcon,
  Loader2Icon,
  ShieldAlertIcon,
  SparklesIcon,
  TargetIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  MinusIcon,
  LayersIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  BookmarkIcon,
  BookmarkCheckIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { InterpretSignalResult } from "@/lib/desk/interpret-schema";
import { resolveSignalTier } from "@/lib/desk/interpret-tiers";
import type { DeskSeriesIndicators } from "@/lib/desk/types";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import {
  createBacktestRecord,
  getBacktestRecords,
  formatConciseEntryZone,
} from "@/lib/desk/backtest";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { Alert, AlertTitle } from "@/components/reui/alert";
import { DeskCard } from "./desk-card";

type Props = {
  symbol: string;
  timeframe: string;
  last: number;
  decimals: number;
  bars?: Array<{ open: number; high: number; low: number; close: number }>;
  changePct?: number;
  trend?: string;
  indicators: DeskSeriesIndicators;
  smc: DeskSmcResponse;
};

function ConfidencePips({ level }: { level: "low" | "medium" | "high" }) {
  const n = level === "high" ? 3 : level === "medium" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn(
            "h-1.5 w-3 rounded-sm",
            i <= n ? "bg-current opacity-90" : "bg-current opacity-20",
          )}
        />
      ))}
    </span>
  );
}

function StanceDot({
  stance,
}: {
  stance: "bullish" | "bearish" | "neutral" | "mixed";
}) {
  return (
    <span
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        stance === "bullish" && "bg-bull",
        stance === "bearish" && "bg-bear",
        stance === "mixed" && "bg-warn",
        stance === "neutral" && "bg-muted-foreground/50",
      )}
    />
  );
}

const CACHE_KEY = "desk:ai_signal_cache_v4";
const MAX_CACHE_AGE_MS = 5 * 60 * 1000; // 5 minutes TTL
const MAX_PRICE_DRIFT = 0.0015; // 0.15% price drift max

const inMemoryCache = new Map<string, InterpretSignalResult>();

function formatDistanceBadge(entry: number, targetStr: string, symbol: string): string | null {
  const match = targetStr.match(/\d+(\.\d+)?/);
  if (!match || isNaN(entry) || entry <= 0) return null;
  const tgNum = parseFloat(match[0]);
  if (isNaN(tgNum)) return null;

  const diff = Math.abs(tgNum - entry);
  if (diff === 0) return null;

  const sym = symbol.toUpperCase();
  if (sym.includes("BTC") || sym.includes("ETH") || sym.includes("SOL") || entry > 10000) {
    return `$${diff.toFixed(1)}`;
  }
  if (sym.includes("XAU") || sym.includes("GOLD") || (entry > 1000 && entry <= 10000)) {
    return `$${diff.toFixed(2)}`;
  }
  if (sym.includes("JPY") || (entry > 50 && entry <= 1000)) {
    return `+${(diff * 100).toFixed(1)} pips`;
  }
  return `+${(diff * 10000).toFixed(1)} pips`;
}

function getCachedSignal(
  symbol: string,
  timeframe: string,
  locale: string,
): InterpretSignalResult | null {
  const key = `${symbol.toUpperCase()}_${timeframe.toLowerCase()}_${locale.toLowerCase()}`;

  // 1. Check in-memory cache first
  const mem = inMemoryCache.get(key);
  if (mem) {
    if (mem.fetchedAt) {
      const age = Date.now() - new Date(mem.fetchedAt).getTime();
      if (age <= 2 * 60 * 60 * 1000) {
        return mem;
      }
    } else {
      return mem;
    }
  }

  // 2. Check localStorage
  const keysToTry = [CACHE_KEY, "desk:ai_signal_cache_v2", "desk:ai_signal_cache_v1"];
  for (const k of keysToTry) {
    try {
      if (typeof window === "undefined") continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const store = JSON.parse(raw);
      const cached = store[key] as InterpretSignalResult | undefined;
      if (!cached) continue;

      // Check cache age (allow 2 hours TTL)
      if (cached.fetchedAt) {
        const age = Date.now() - new Date(cached.fetchedAt).getTime();
        if (age > 2 * 60 * 60 * 1000) {
          continue;
        }
      }

      inMemoryCache.set(key, cached);
      return cached;
    } catch {
      continue;
    }
  }
  return null;
}

function setCachedSignal(
  symbol: string,
  timeframe: string,
  locale: string,
  result: InterpretSignalResult,
) {
  const key = `${symbol.toUpperCase()}_${timeframe.toLowerCase()}_${locale.toLowerCase()}`;
  inMemoryCache.set(key, result);
  try {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(CACHE_KEY);
    const store = raw ? JSON.parse(raw) : {};
    store[key] = result;
    localStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    /* ignore */
  }
}

function resolveEntryExecutionStatus(
  entryZone: string | undefined,
  invalidation: string | undefined,
  targets: string[] | undefined,
  signal: "buy" | "sell" | "wait",
  last: number,
  locale: string,
) {
  if (!entryZone || signal === "wait") return null;

  const matches = entryZone.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const nums = matches.map(Number).filter((n) => !isNaN(n));
  if (nums.length === 0) return null;

  const entryMin = Math.min(...nums);
  const entryMax = Math.max(...nums);

  const slNum = invalidation ? parseFloat(invalidation.match(/\d+(\.\d+)?/)?.[0] || "") : NaN;
  const t1Num = targets?.[0] ? parseFloat(targets[0].match(/\d+(\.\d+)?/)?.[0] || "") : NaN;

  // 1. Check Invalidated (SL hit)
  if (!isNaN(slNum)) {
    if ((signal === "buy" && last <= slNum) || (signal === "sell" && last >= slNum)) {
      return {
        status: "invalidated",
        label: locale === "vi" ? "🚫 ĐÃ CHẠM STOP LOSS (HỦY KẾ HOẠCH)" : "🚫 STOP LOSS HIT (INVALIDATED)",
        bannerClass: "border-warn/50 bg-warn/15 text-warn",
        desc: locale === "vi" ? "Giá hiện tại đã vượt qua ngưỡng Stop Loss. Không nên mở vị thế này." : "Price has crossed the Stop Loss level. Setup is invalidated.",
      };
    }
  }

  // 2. Check In-Zone (Sweet spot)
  if (last >= entryMin && last <= entryMax) {
    return {
      status: "in_zone",
      label: locale === "vi" ? "🟢 ĐANG TRONG VÙNG ENTRY ĐẸP (VÀO LỆNH NGAY)" : "🟢 IN SWEET ENTRY ZONE (ENTER NOW)",
      bannerClass: "border-bull/50 bg-bull/15 text-bull font-extrabold",
      desc: locale === "vi" ? "Giá thị trường đang nằm trực tiếp trong vùng giá kế hoạch. Thời điểm lý tưởng để khớp lệnh." : "Current price is directly inside the planned limit zone. Ideal entry window.",
    };
  }

  // 3. BUY Direction logic
  if (signal === "buy") {
    if (last < entryMin) {
      return {
        status: "pending",
        label: locale === "vi" ? "⏳ CHỜ PRICE RETEST / PULLBACK VỀ VÙNG MUA" : "⏳ AWAITING PULLBACK TO ENTRY ZONE",
        bannerClass: "border-info/40 bg-info/10 text-info font-bold",
        desc: locale === "vi" ? `Giá hiện tại đang thấp hơn vùng mua. Nên đặt lệnh Limit Chờ tại [${entryMin} - ${entryMax}].` : `Price is below entry zone. Recommended to place Limit Order in entry range.`,
      };
    }
    // last > entryMax -> Check if extended towards T1
    if (!isNaN(t1Num) && t1Num > entryMax) {
      const totalMove = t1Num - entryMax;
      const currentMove = last - entryMax;
      if (currentMove / totalMove > 0.3) {
        return {
          status: "extended",
          label: locale === "vi" ? "⚠️ GIÁ ĐÃ CHẠY QUÁ VỊ THẾ ĐẸP (KHÔNG MUA ĐUỔI - FOMO)" : "⚠️ MISSED SWEET ENTRY - PRICE EXTENDED",
          bannerClass: "border-warn/50 bg-warn/15 text-warn font-extrabold",
          desc: locale === "vi" ? `Giá đã tăng mạnh quá xa vùng Mua chuẩn. Tỉ lệ Risk:Reward không còn tốt, nên kiên nhẫn đứng ngoài chờ setup mới.` : `Price has moved significantly towards T1. R:R is no longer favorable. Avoid chasing market price.`,
        };
      }
    }
    return {
      status: "pending",
      label: locale === "vi" ? "⏳ CHỜ GIÁ HỒI VỀ VÙNG MUA" : "⏳ AWAITING ENTRY PULLBACK",
      bannerClass: "border-info/40 bg-info/10 text-info font-bold",
      desc: locale === "vi" ? "Nên đặt lệnh Mua Limit trong vùng Entry được tính toán." : "Consider placing a Buy Limit order in the planned entry zone.",
    };
  }

  // 4. SELL Direction logic
  if (signal === "sell") {
    if (last > entryMax) {
      return {
        status: "pending",
        label: locale === "vi" ? "⏳ CHỜ GIÁ RALLY / HỒI LÊN VÙNG BÁN" : "⏳ AWAITING RALLY TO ENTRY ZONE",
        bannerClass: "border-info/40 bg-info/10 text-info font-bold",
        desc: locale === "vi" ? `Giá hiện tại đang cao hơn vùng bán. Nên đặt lệnh Sell Limit Chờ tại [${entryMin} - ${entryMax}].` : `Price is above entry zone. Recommended to place Sell Limit Order in entry range.`,
      };
    }
    // last < entryMin -> Check if extended towards T1
    if (!isNaN(t1Num) && t1Num < entryMin) {
      const totalMove = entryMin - t1Num;
      const currentMove = entryMin - last;
      if (currentMove / totalMove > 0.3) {
        return {
          status: "extended",
          label: locale === "vi" ? "⚠️ GIÁ ĐÃ GIẢM SÂU QUÁ VỊ THẾ ĐẸP (KHÔNG BÁN ĐUỔI - FOMO)" : "⚠️ MISSED SWEET ENTRY - PRICE EXTENDED",
          bannerClass: "border-warn/50 bg-warn/15 text-warn font-extrabold",
          desc: locale === "vi" ? `Giá đã giảm sụt quá xa vùng Bán chuẩn. Tỉ lệ Risk:Reward không còn tốt, không nên bán đuổi theo thị trường.` : `Price has dropped significantly towards T1. R:R is no longer favorable. Avoid chasing market price.`,
        };
      }
    }
    return {
      status: "pending",
      label: locale === "vi" ? "⏳ CHỜ GIÁ HỒI LÊN VÙNG BÁN" : "⏳ AWAITING ENTRY RALLY",
      bannerClass: "border-info/40 bg-info/10 text-info font-bold",
      desc: locale === "vi" ? "Nên đặt lệnh Bán Limit trong vùng Entry được tính toán." : "Consider placing a Sell Limit order in the planned entry zone.",
    };
  }

  return null;
}

export function AiSignalCard({
  symbol,
  timeframe,
  last,
  decimals,
  bars,
  changePct,
  trend,
  indicators,
  smc,
}: Props) {
  const { t, locale } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InterpretSignalResult | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSavedRecordId(null);
    try {
      const res = await fetch("/api/desk/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          symbol,
          timeframe,
          last,
          decimals,
          bars,
          changePct,
          trend,
          locale,
          indicators: {
            ema: {
              ema21: indicators.ema.ema21,
              ema34: indicators.ema.ema34,
              ema89: indicators.ema.ema89,
              alignment: indicators.ema.alignment,
              priceVsEma: indicators.ema.priceVsEma,
              overlay: [],
            },
            classic: {
              ...indicators.classic,
              overlay: [],
            },
            pivot: indicators.pivot,
            sr: indicators.sr,
          },
          smc: {
            structure: smc.structure,
            fvg: smc.fvg,
            orderBlocks: smc.orderBlocks,
            liquidity: smc.liquidity,
            premiumDiscount: smc.premiumDiscount,
            nearestLevels: smc.nearestLevels,
            mtf: smc.mtf,
            modelBrief: smc.modelBrief,
            bars: smc.bars,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.hint || t.analyze.aiFailed);
      }
      const parsed = data as InterpretSignalResult;
      setResult(parsed);
      setCachedSignal(symbol, timeframe, locale, parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.analyze.aiFailed);
    } finally {
      setLoading(false);
    }
  }, [
    symbol,
    timeframe,
    last,
    decimals,
    changePct,
    trend,
    locale,
    indicators,
    smc,
    t.analyze.aiFailed,
  ]);

  // Restore cached signal or fallback to Backtest History when symbol, timeframe, or locale changes
  useEffect(() => {
    let cached = getCachedSignal(symbol, timeframe, locale);
    if (!cached) {
      // Fallback: Restore latest saved AI Signal record from Backtest History
      const records = getBacktestRecords();
      const match = records.find(
        (r) =>
          r.source === "ai_signal" &&
          r.symbol.toUpperCase() === symbol.toUpperCase() &&
          r.timeframe.toLowerCase() === timeframe.toLowerCase(),
      );
      if (match) {
        cached = {
          signal: match.signal,
          confidence: match.confidence,
          headline: match.headline,
          summary: match.summary || "",
          confluence: (match.reasons || []).map((r) => ({
            layer: "Backtest History",
            stance: match.signal === "buy" ? "bullish" : match.signal === "sell" ? "bearish" : "neutral",
            note: r,
          })),
          reasons: match.reasons || [],
          risks: match.risks || [],
          watchLevels: {
            support: match.stopLoss ? String(match.stopLoss) : undefined,
            resistance: match.takeProfit ? String(match.takeProfit) : undefined,
          },
          symbol: match.symbol,
          timeframe: match.timeframe,
          locale: locale as any,
          model: "AI High Confluence",
          tradePlan: {
            bias: match.headline,
            entryZone: match.entryZone,
            invalidation: match.invalidationText || (match.stopLoss ? String(match.stopLoss) : undefined),
            targets: match.targets,
          },
          dataUsed: ["Pure Price Action", "Candle Anatomy", "Swings & Key Levels"],
          fetchedAt: match.createdAt,
          last: match.priceAtSignal,
        };
      }
    }

    if (cached) {
      setResult(cached);
    } else {
      setResult(null);
    }
    setSavedRecordId(null);
    setError(null);
  }, [symbol, timeframe, locale]);

  // Sync saved status with backtest store whenever result updates
  useEffect(() => {
    if (result) {
      const records = getBacktestRecords();
      const existing = records.find(
        (r) =>
          r.symbol.toUpperCase() === symbol.toUpperCase() &&
          r.timeframe.toLowerCase() === timeframe.toLowerCase() &&
          r.headline === result.headline,
      );
      if (existing) {
        setSavedRecordId(existing.id);
      } else {
        setSavedRecordId(null);
      }
    } else {
      setSavedRecordId(null);
    }
  }, [result, symbol, timeframe]);

  const handleSaveToBacktest = useCallback(() => {
    if (!result) return;

    let numericEntry = last;
    if (result.tradePlan?.entryZone) {
      const match = result.tradePlan.entryZone.match(/\d+(\.\d+)?/);
      if (match) numericEntry = parseFloat(match[0]);
    }

    let numericSL: number | undefined;
    if (result.tradePlan?.invalidation) {
      const match = result.tradePlan.invalidation.match(/\d+(\.\d+)?/);
      if (match) numericSL = parseFloat(match[0]);
    }

    let numericTP: number | undefined;
    if (result.tradePlan?.targets?.[0]) {
      const match = result.tradePlan.targets[0].match(/\d+(\.\d+)?/);
      if (match) numericTP = parseFloat(match[0]);
    }

    const rec = createBacktestRecord({
      source: "ai_signal",
      symbol,
      timeframe,
      signal: result.signal,
      confidence: result.confidence,
      headline: result.headline,
      summary: result.summary,
      priceAtSignal: last,
      decimals,
      entryZone: result.tradePlan?.entryZone,
      entryPrice: numericEntry,
      stopLoss: numericSL,
      invalidationText: result.tradePlan?.invalidation,
      targets: result.tradePlan?.targets,
      takeProfit: numericTP,
      status: "pending",
      reasons: result.reasons,
      risks: result.risks,
      // Calibration snapshot: deterministic score + factor attribution data
      score: result.preScore?.score,
      factors: result.preScore?.factors?.map((f) => ({
        id: f.id,
        side: f.side,
        weight: f.weight,
        family: f.family,
      })),
    });

    setSavedRecordId(rec.id);
  }, [result, symbol, timeframe, last, decimals]);

  const signal = result?.signal;
  const signalMeta =
    signal === "buy"
      ? {
          label: t.analyze.signalBuy,
          short: t.analyze.signalBuyShort,
          icon: TrendingUpIcon,
          badge:
            "border-bull/40 bg-bull text-white shadow-[0_0_24px_-4px] shadow-bull/40",
          panel:
            "border-bull/35 bg-gradient-to-br from-bull/20 via-bull/5 to-transparent",
          accent: "text-bull",
          bar: "bg-bull",
        }
      : signal === "sell"
        ? {
            label: t.analyze.signalSell,
            short: t.analyze.signalSellShort,
            icon: TrendingDownIcon,
            badge:
              "border-bear/40 bg-bear text-white shadow-[0_0_24px_-4px] shadow-bear/40",
            panel:
              "border-bear/35 bg-gradient-to-br from-bear/20 via-bear/5 to-transparent",
            accent: "text-bear",
            bar: "bg-bear",
          }
        : {
            label: t.analyze.signalWait,
            short: t.analyze.signalWaitShort,
            icon: MinusIcon,
            badge:
              "border-warn/40 bg-warn text-black/90 shadow-[0_0_24px_-4px] shadow-warn/30",
            panel:
              "border-warn/30 bg-gradient-to-br from-warn/15 via-warn/5 to-transparent",
            accent: "text-warn",
            bar: "bg-warn",
          };

  const stanceLabel = (s: string) => {
    if (s === "bullish") return t.analyze.stanceBull;
    if (s === "bearish") return t.analyze.stanceBear;
    if (s === "mixed") return t.analyze.stanceMixed;
    return t.analyze.stanceNeutral;
  };

  const confLabel =
    result?.confidence === "high"
      ? t.analyze.confidenceHigh
      : result?.confidence === "medium"
        ? t.analyze.confidenceMedium
        : t.analyze.confidenceLow;

  const activeTier = result?.tierInfo
    ? result.tierInfo
    : result?.preScore
      ? resolveSignalTier(result.preScore.score)
      : null;

  const totalScore = result?.preScore
    ? result.preScore.bull + result.preScore.bear
    : 0;
  const bullPct =
    totalScore > 0 && result?.preScore
      ? Math.round((result.preScore.bull / totalScore) * 100)
      : null;

  const summarySentences = result?.summary
    ? result.summary
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <DeskCard
      title={t.analyze.aiTitle}
      description={t.analyze.aiDescription}
      flush
      variant="elevated"
      className={cn(
        result && !loading && signal === "buy" && "ring-1 ring-bull/25",
        result && !loading && signal === "sell" && "ring-1 ring-bear/25",
        result && !loading && signal === "wait" && "ring-1 ring-warn/20",
      )}
      action={
        <div className="flex items-center gap-2">
          {result && !loading ? (
            <Button
              size="sm"
              variant={savedRecordId ? "secondary" : "outline"}
              onClick={handleSaveToBacktest}
              disabled={!!savedRecordId}
              className={cn(
                "h-8 font-semibold text-[12px]",
                savedRecordId &&
                  "border-bull/40 bg-bull/15 text-bull hover:bg-bull/20",
              )}
            >
              {savedRecordId ? (
                <>
                  <BookmarkCheckIcon className="size-3.5" />
                  <span>{t.backtest.savedSignal}</span>
                </>
              ) : (
                <>
                  <BookmarkIcon className="size-3.5 text-primary" />
                  <span>{t.backtest.saveSignal}</span>
                </>
              )}
            </Button>
          ) : null}
          <Button
            size="sm"
            onClick={run}
            disabled={loading}
            className={cn(
              "h-8 font-semibold",
              result && signal === "buy" && "bg-bull/20 text-bull hover:bg-bull/30",
              result && signal === "sell" && "bg-bear/20 text-bear hover:bg-bear/30",
              result && signal === "wait" && "bg-warn/20 text-warn hover:bg-warn/30",
              !result && "bg-primary-soft text-primary hover:bg-primary/25",
            )}
          >
            {loading ? (
              <Loader2Icon className="size-3.5 animate-spin" />
            ) : (
              <SparklesIcon className="size-3.5" />
            )}
            <span>
              {loading
                ? t.analyze.aiLoading
                : result
                  ? t.analyze.aiRerun
                  : t.analyze.aiRun}
            </span>
          </Button>
        </div>
      }
    >
      {!result && !loading && !error ? (
        <div className="glass-inset rounded-xl border-dashed px-3 py-5 text-center space-y-2">
          <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CrosshairIcon className="size-5" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/25 px-2.5 py-0.5 text-[10.5px] font-bold text-primary">
            <span>⚡ Pure Price Action Engine 2026</span>
          </div>
          <p className="text-[13px] font-semibold text-foreground/90">
            {locale === "vi"
              ? "Bấm nút \"Phân tích tín hiệu AI\" để quét nến, cấu trúc và chấm điểm 9 tiêu chí A+ (Mục 9.2)"
              : t.analyze.aiIdleHint}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {locale === "vi"
              ? "Hệ thống đã loại bỏ hoàn toàn các chỉ báo trễ (RSI, MACD, EMA ribbons). Chỉ dùng thuần nến, vùng giá, thanh khoản và cửa sổ Killzone."
              : t.analyze.aiDisclaimer}
          </p>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-5">
          <Loader2Icon className="size-6 animate-spin text-primary" />
          <div>
            <p className="text-[14px] font-semibold text-foreground/90">
              {t.analyze.aiLoading}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t.analyze.aiLoadingHint}
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <ShieldAlertIcon className="size-4" />
          <AlertTitle>{error}</AlertTitle>
        </Alert>
      ) : null}

      {result && !loading ? (
        <div className="flex flex-col gap-3">
          {/* ESSENTIAL 1: HERO SIGNAL */}
          <div
            className={cn(
              "relative overflow-hidden rounded-xl border p-3.5 sm:p-4",
              signalMeta.panel,
            )}
          >
            <div
              className={cn(
                "pointer-events-none absolute -top-8 -right-6 size-32 rounded-full opacity-40 blur-2xl",
                signalMeta.bar,
              )}
            />
            <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex min-w-[5.5rem] flex-col items-center justify-center rounded-xl border px-3 py-2.5",
                    signalMeta.badge,
                  )}
                >
                  <signalMeta.icon className="mb-0.5 size-5" />
                  <span className="text-[18px] font-black tracking-tight">
                    {signalMeta.short}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "text-[13px] font-semibold tracking-tight",
                        signalMeta.accent,
                      )}
                    >
                      {activeTier
                        ? locale === "vi"
                          ? activeTier.badgeVi
                          : activeTier.badgeEn
                        : signalMeta.label}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border border-border/50 bg-background/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                        signalMeta.accent,
                      )}
                    >
                      {t.analyze.confidence}
                      <ConfidencePips level={result.confidence} />
                      {confLabel}
                    </span>
                    {result.jev?.available && result.jev.winProbability !== null ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-400">
                        <SparklesIcon className="size-3" />
                        {result.jev.model?.includes("Julia") ? "Julia 1" : "Jev"} Calibrated: {(result.jev.winProbability * 100).toFixed(0)}%
                        {result.jev.regime ? ` · ${result.jev.regime}` : ""}
                        {result.jev.qualityScore !== null ? ` (${result.jev.qualityScore}/100)` : ""}
                      </span>
                    ) : null}
                  </div>
                  <h4 className="mt-1 text-[16px] font-bold tracking-tight text-foreground sm:text-[17px]">
                    {result.headline}
                  </h4>
                  <p className="mt-1 text-[12px] tabular-nums text-muted-foreground">
                    {result.symbol} · {result.timeframe.toUpperCase()} ·{" "}
                    {last.toLocaleString(undefined, {
                      minimumFractionDigits: decimals,
                      maximumFractionDigits: decimals,
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {result.priceActionScorecard ? (
                  <div className="glass-inset shrink-0 rounded-lg px-2.5 py-2 text-center sm:min-w-[5.5rem]">
                    <div className="text-[9px] font-bold tracking-wide text-muted-foreground uppercase">
                      Scorecard
                    </div>
                    <div
                      className={cn(
                        "font-mono text-[18px] font-black tabular-nums my-0.5 leading-none",
                        result.priceActionScorecard.grade === "A" && "text-bull",
                        result.priceActionScorecard.grade === "B" && "text-warn",
                        result.priceActionScorecard.grade === "C" && "text-bear",
                      )}
                    >
                      Grade {result.priceActionScorecard.grade}
                      <span className="text-[11px] font-bold opacity-70"> ({result.priceActionScorecard.totalScore}/9)</span>
                    </div>
                    <div className="text-[8.5px] font-bold uppercase tracking-tight text-muted-foreground">
                      {result.priceActionScorecard.executable ? (locale === "vi" ? "Đạt chuẩn" : "Qualified") : (locale === "vi" ? "Bỏ qua" : "Skip")}
                    </div>
                  </div>
                ) : null}

                {result.preScore ? (
                  <div className="glass-inset shrink-0 rounded-lg px-3 py-2 text-center sm:min-w-[7.5rem]">
                    <div className="text-[9.5px] font-bold tracking-wide text-muted-foreground uppercase">
                      {t.analyze.deskScore}
                    </div>
                    <div
                      className={cn(
                        "font-mono text-[20px] font-black tabular-nums my-0.5 leading-none",
                        (result.preScore.score ?? 50) >= 55
                          ? "text-bull"
                          : (result.preScore.score ?? 50) <= 44
                            ? "text-bear"
                            : "text-warn",
                      )}
                    >
                      {result.preScore.score ?? 50}
                      <span className="text-[12px] font-bold opacity-60">/100</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[9px] tabular-nums text-muted-foreground font-medium">
                      <span className="text-bull font-bold">↑{result.preScore.bull}</span>
                      <span className="opacity-40">•</span>
                      <span className="text-bear font-bold">↓{result.preScore.bear}</span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* CHIA Ý TÓM TẮT (SUMMARY BREAKDOWN) */}
            {summarySentences.length > 0 ? (
              <div className="relative mt-3 space-y-1.5 border-t border-border/20 pt-2.5">
                {summarySentences.map((sentence, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-[12px] leading-relaxed text-foreground/90"
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-1.5 shrink-0 rounded-full",
                        signalMeta.bar,
                      )}
                    />
                    <span>{sentence}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* ESSENTIAL 2: TRADE PLAN (Target & Invalidation) */}
          {result.tradePlan ? (
            <div
              className={cn(
                "rounded-xl border p-4 shadow-sm transition-all",
                signal === "buy" && "border-bull/30 bg-bull/[0.03]",
                signal === "sell" && "border-bear/30 bg-bear/[0.03]",
                signal === "wait" && "border-border/50 bg-muted/20",
              )}
            >
              <div className="mb-3 flex items-center justify-between border-b border-border/40 pb-2.5">
                <div className="flex items-center gap-2 text-[12px] font-extrabold tracking-wider uppercase">
                  <TargetIcon className={cn("size-4", signalMeta.accent)} />
                  <span className={signalMeta.accent}>{t.analyze.tradePlan}</span>
                </div>
                <span className={cn(
                  "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide border shadow-2xs",
                  signal === "buy" && "bg-bull/15 text-bull border-bull/30",
                  signal === "sell" && "bg-bear/15 text-bear border-bear/30",
                  signal === "wait" && "bg-muted text-muted-foreground border-border/40"
                )}>
                  {signal === "buy" ? "BUY / LONG" : signal === "sell" ? "SELL / SHORT" : "NEUTRAL / WAIT"}
                </span>
              </div>

              {/* LIVE ENTRY STATUS BANNER (Detects in_zone, pending, extended/missed move, or invalidated) */}
              {(() => {
                const entryStatus = resolveEntryExecutionStatus(
                  result.tradePlan.entryZone,
                  result.tradePlan.invalidation,
                  result.tradePlan.targets,
                  signal || "wait",
                  last,
                  locale,
                );
                if (!entryStatus) return null;

                return (
                  <div className={cn("mb-3 rounded-lg border px-3.5 py-2.5 shadow-2xs font-sans", entryStatus.bannerClass)}>
                    <div className="text-[11px] font-black tracking-wide uppercase flex items-center gap-1.5">
                      {entryStatus.label}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium opacity-90 leading-snug">
                      {result.tradePlan.executionAdvice || entryStatus.desc}
                    </p>
                  </div>
                );
              })()}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2 rounded-lg bg-background/50 border border-border/40 p-2.5">
                  <div className="text-[9.5px] font-bold tracking-wider text-muted-foreground uppercase">
                    {t.analyze.planBias}
                  </div>
                  <p className="mt-0.5 text-[12.5px] font-semibold text-foreground leading-snug">
                    {result.tradePlan.bias}
                  </p>
                </div>

                {result.tradePlan.entryZone ? (
                  <div className={cn("glass-inset rounded-xl p-3 border border-border/40", (signal === "wait" || result.tradePlan.entryZone === "N/A") && "opacity-75 bg-muted/10")}>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                      <CrosshairIcon className="size-3.5 text-foreground/70" />
                      {t.analyze.planEntry}
                    </div>
                    <p className={cn("mt-1 font-mono text-[14px] font-black", (signal === "wait" || result.tradePlan.entryZone === "N/A") ? "text-muted-foreground font-semibold" : "text-foreground")}>
                      {signal === "wait" ? "N/A" : formatConciseEntryZone(result.tradePlan.entryZone)}
                    </p>
                  </div>
                ) : null}

                {result.tradePlan.invalidation ? (
                  <div className={cn("glass-inset rounded-xl p-3 border shadow-2xs", (signal === "wait" || result.tradePlan.invalidation === "N/A") ? "border-border/40 bg-muted/10 opacity-75" : "border-warn/40 bg-warn/10")}>
                    <div className="flex items-center justify-between text-[10px] font-bold tracking-wide uppercase mb-0.5">
                      <span className={cn("flex items-center gap-1.5", (signal === "wait" || result.tradePlan.invalidation === "N/A") ? "text-muted-foreground" : "text-warn")}>
                        <ShieldAlertIcon className={cn("size-3.5", (signal === "wait" || result.tradePlan.invalidation === "N/A") ? "text-muted-foreground" : "text-warn")} />
                        {locale === "vi" ? "CẮT LỖ (SL) / MỨC HỦY" : "STOP LOSS (SL) / INVALIDATION"}
                      </span>
                      {(() => {
                        if (signal === "wait" || result.tradePlan.invalidation === "N/A" || result.tradePlan.entryZone === "N/A") return null;
                        const slNum = parseFloat(result.tradePlan.invalidation.match(/\d+(\.\d+)?/)?.[0] || "");
                        const entryNum = parseFloat(result.tradePlan?.entryZone?.match(/\d+(\.\d+)?/)?.[0] || String(last));
                        if (isNaN(slNum) || isNaN(entryNum)) return null;
                        const slBadge = formatDistanceBadge(entryNum, String(slNum), symbol);
                        return slBadge ? <span className="text-[10px] text-warn font-mono font-extrabold">Risk: -{slBadge.replace("+", "")}</span> : null;
                      })()}
                    </div>
                    <p className={cn("mt-1 font-mono text-[14px] font-black leading-tight", (signal === "wait" || result.tradePlan.invalidation === "N/A") ? "text-muted-foreground font-semibold" : "text-warn")}>
                      {signal === "wait" ? "N/A" : result.tradePlan.invalidation}
                    </p>
                  </div>
                ) : null}

                {(() => {
                  if (signal === "wait" || !result.tradePlan.targets?.length) {
                    return (
                      <div className="sm:col-span-2 rounded-xl bg-background/40 border border-border/40 p-3.5 shadow-2xs text-center">
                        <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-warn uppercase mb-1">
                          <TargetIcon className="size-3.5" />
                          {t.analyze.planTargets} (T1 – T3): N/A
                        </div>
                        <p className="text-[11.5px] text-muted-foreground font-medium leading-relaxed">
                          {locale === "vi"
                            ? "Thị trường chưa có tín hiệu rõ ràng. Đứng ngoài quan sát (Stay flat), chưa kích hoạt mốc Chốt lời."
                            : "Market conditions are mixed or conflicting. Stay flat until a clear directional setup emerges."}
                        </p>
                      </div>
                    );
                  }

                  const entryNum = parseFloat(
                    result.tradePlan?.entryZone?.match(/\d+(\.\d+)?/)?.[0] || String(last),
                  );
                  const rawTargets = result.tradePlan.targets || [];
                  const f = (n: number) => n.toFixed(decimals);

                  const validNums = rawTargets
                    .map((t) => {
                      const match = t.match(/\d+(\.\d+)?/);
                      return match ? parseFloat(match[0]) : NaN;
                    })
                    .filter((n) => !isNaN(n));

                  const filtered =
                    signal === "buy"
                      ? validNums.filter((n) => n > last)
                      : signal === "sell"
                        ? validNums.filter((n) => n < last)
                        : validNums;

                  filtered.sort((a, b) => (signal === "buy" ? a - b : b - a));

                  const step =
                    entryNum > 10000
                      ? 500
                      : entryNum > 1000
                        ? 15
                        : entryNum > 100
                          ? 1.5
                          : 0.0025;

                  const t1 =
                    filtered[0] ??
                    (signal === "buy" ? entryNum + step : entryNum - step);
                  const t2 =
                    filtered[1] &&
                    (signal === "buy" ? filtered[1] > t1 : filtered[1] < t1)
                      ? filtered[1]
                      : signal === "buy"
                        ? t1 + step * 1.3
                        : t1 - step * 1.3;
                  const t3 =
                    filtered[2] &&
                    (signal === "buy" ? filtered[2] > t2 : filtered[2] < t2)
                      ? filtered[2]
                      : signal === "buy"
                        ? t2 + step * 1.8
                        : t2 - step * 1.8;

                  const displayTargets = [
                    rawTargets[0] && validNums.includes(parseFloat(rawTargets[0].match(/\d+(\.\d+)?/)?.[0] || ""))
                      ? rawTargets[0]
                      : f(t1),
                    rawTargets[1] && validNums.includes(parseFloat(rawTargets[1].match(/\d+(\.\d+)?/)?.[0] || ""))
                      ? rawTargets[1]
                      : f(t2),
                    rawTargets[2] && validNums.includes(parseFloat(rawTargets[2].match(/\d+(\.\d+)?/)?.[0] || ""))
                      ? rawTargets[2]
                      : f(t3),
                  ];

                  const slNum = parseFloat(result.tradePlan?.invalidation?.match(/\d+(\.\d+)?/)?.[0] || "");
                  const riskAmount = !isNaN(entryNum) && !isNaN(slNum) ? Math.abs(entryNum - slNum) : 0;

                  return (
                    <div className="sm:col-span-2 rounded-xl bg-background/50 border border-border/40 p-3 shadow-2xs">
                      <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-muted-foreground uppercase mb-2">
                        <span className="flex items-center gap-1.5 text-bull">
                          <TargetIcon className="size-3.5" />
                          {t.analyze.planTargets} (T1 – T3)
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          3 Levels
                        </span>
                      </div>

                      <div className="flex flex-col gap-2">
                        {displayTargets.map((tg, i) => {
                          const distBadge = formatDistanceBadge(entryNum, tg, symbol);
                          const tgNum = parseFloat(tg.match(/\d+(\.\d+)?/)?.[0] || "");
                          let rrBadge: string | null = null;
                          if (riskAmount > 0 && !isNaN(tgNum) && !isNaN(entryNum)) {
                            const reward = Math.abs(tgNum - entryNum);
                            rrBadge = `1:${(reward / riskAmount).toFixed(1)} RR`;
                          }

                          const labelsVi = [
                            "Mục tiêu ngắn (Scalp / Target 1)",
                            "Mục tiêu chính (Swing / Target 2)",
                            "Mục tiêu mở rộng (Extended / Target 3)",
                          ];
                          const labelsEn = [
                            "Conservative (Target 1)",
                            "Main Target (Target 2)",
                            "Extended Target (Target 3)",
                          ];
                          const labelText =
                            locale === "vi"
                              ? labelsVi[i] || `Mục tiêu ${i + 1}`
                              : labelsEn[i] || `Target ${i + 1}`;

                          return (
                            <div
                              key={i}
                              className={cn(
                                "group relative flex items-center justify-between rounded-lg px-3 py-2 text-xs font-mono transition-all border",
                                i === 0 && "border-bull/30 bg-bull/5 hover:bg-bull/10",
                                i === 1 && "border-bull/45 bg-bull/10 hover:bg-bull/15",
                                i >= 2 && "border-bull/60 bg-bull/15 hover:bg-bull/20 font-bold",
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={cn(
                                    "flex size-6 shrink-0 items-center justify-center rounded-md font-sans text-[11px] font-extrabold shadow-2xs",
                                    i === 0
                                      ? "bg-bull/20 text-bull border border-bull/30"
                                      : i === 1
                                        ? "bg-bull/30 text-bull border border-bull/40"
                                        : "bg-bull text-bull-foreground font-black",
                                  )}
                                >
                                  T{i + 1}
                                </span>
                                <div className="flex flex-col">
                                  <span className="text-[13px] font-bold text-foreground tracking-tight">
                                    {tg}
                                  </span>
                                  <span className="text-[9.5px] font-sans font-medium text-muted-foreground">
                                    {labelText}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {rrBadge ? (
                                  <span className="rounded-md bg-muted/80 px-2 py-0.5 text-[10px] font-bold text-muted-foreground border border-border/40 font-mono">
                                    {rrBadge}
                                  </span>
                                ) : null}
                                {distBadge ? (
                                  <span className="rounded-full bg-bull/15 px-2.5 py-0.5 text-[10.5px] font-bold text-bull border border-bull/25">
                                    {distBadge}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {result.tradePlan.management ? (
                  <div className="sm:col-span-2 rounded-lg bg-muted/40 p-2.5 text-[11px] leading-relaxed text-muted-foreground border border-border/30">
                    <span className="font-semibold text-foreground/90">
                      {t.analyze.planManage}:{" "}
                    </span>
                    {result.tradePlan.management}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* PURE PRICE ACTION 9-POINT SCORECARD (Section 9.2) */}
          {result.priceActionScorecard ? (
            <div className="rounded-xl border border-border/50 bg-background/60 p-3.5 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between border-b border-border/30 pb-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-black uppercase tracking-wider",
                      result.priceActionScorecard.grade === "A" && "bg-bull/15 text-bull border border-bull/30",
                      result.priceActionScorecard.grade === "B" && "bg-warn/15 text-warn border border-warn/30",
                      result.priceActionScorecard.grade === "C" && "bg-bear/15 text-bear border border-bear/30",
                    )}
                  >
                    Grade {result.priceActionScorecard.grade} · {result.priceActionScorecard.totalScore}/9 ĐIỂM
                  </span>
                  <span className="text-[11.5px] font-bold text-foreground">
                    {locale === "vi" ? "Bộ Tiêu Chí Vào Lệnh A+ (Mục 9.2)" : "9-Point A+ Playbook Checklist"}
                  </span>
                </div>
                <span className="text-[10px] font-mono font-semibold text-muted-foreground">
                  {result.priceActionScorecard.executable
                    ? (locale === "vi" ? `RỦI RO: ${result.priceActionScorecard.suggestedRiskPct}%` : `RISK: ${result.priceActionScorecard.suggestedRiskPct}%`)
                    : (locale === "vi" ? "BỎ LỆNH / ĐÓNG CHART" : "STAND ASIDE")}
                </span>
              </div>

              <p className="text-[11.5px] font-medium text-foreground/90 leading-snug">
                {locale === "vi" ? result.priceActionScorecard.actionVi : result.priceActionScorecard.actionEn}
              </p>

              <div className="grid gap-1.5 sm:grid-cols-2 pt-1">
                {result.priceActionScorecard.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-lg bg-muted/20 border border-border/30 px-2.5 py-1.5 text-[10.5px]"
                  >
                    <div className="flex items-start gap-1.5 min-w-0">
                      <span
                        className={cn(
                          "mt-0.5 shrink-0 size-3 rounded-full flex items-center justify-center text-[8px] font-bold",
                          item.score > 0
                            ? "bg-bull/20 text-bull"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {item.score > 0 ? "✓" : "×"}
                      </span>
                      <div className="min-w-0">
                        <span className="font-semibold text-foreground/90 truncate block">
                          {locale === "vi" ? item.nameVi : item.name}
                        </span>
                        <span className="text-muted-foreground text-[9.5px] truncate block">
                          {locale === "vi" ? item.reasonVi : item.reason}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono font-bold text-foreground">
                      {item.score}/{item.maxScore}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* COLLAPSIBLE DRAWER TOGGLE (Ngăn kéo chi tiết chỉ báo) */}
          <div className="border-t border-border/40 pt-2">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-border/50 bg-muted/20 px-3 py-2 text-left text-[12px] font-semibold text-foreground/90 transition-colors hover:bg-muted/40"
            >
              <div className="flex items-center gap-2">
                <LayersIcon className="size-3.5 text-primary" />
                <span>
                  {showDetails ? t.analyze.hideDetails : t.analyze.showDetails}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {result.preScore?.available?.length ? (
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    {result.preScore.available.length} layers
                  </span>
                ) : null}
                <ChevronDownIcon
                  className={cn(
                    "size-4 transition-transform duration-200",
                    showDetails && "rotate-180",
                  )}
                />
              </div>
            </button>
          </div>

          {/* COLLAPSED DRAWER CONTENT */}
          {showDetails ? (
            <div className="flex flex-col gap-3 rounded-xl border border-border/40 bg-muted/10 p-3">
              {/* CONFLUENCE LAYERS GRID */}
              {result.confluence?.length ? (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    <LayersIcon className="size-3" />
                    {t.analyze.confluence}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.confluence.map((c, i) => (
                      <div
                        key={`${c.layer}-${i}`}
                        className={cn(
                          "inline-flex max-w-full items-start gap-1.5 rounded-lg border px-2 py-1.5 text-[11px]",
                          c.stance === "bullish" &&
                            "border-bull/25 bg-bull/10 text-foreground",
                          c.stance === "bearish" &&
                            "border-bear/25 bg-bear/10 text-foreground",
                          c.stance === "mixed" &&
                            "border-warn/30 bg-warn/10 text-foreground",
                          c.stance === "neutral" &&
                            "border-border/50 bg-muted/30 text-foreground",
                        )}
                        title={c.note}
                      >
                        <StanceDot stance={c.stance} />
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-semibold">{c.layer}</span>
                            <span className="text-[9px] font-medium uppercase opacity-70">
                              {stanceLabel(c.stance)}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground">
                            {c.note}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* REASONS + RISKS */}
              <div className="grid gap-3 sm:grid-cols-2">
                {result.reasons?.length ? (
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold tracking-[0.08em] text-bull uppercase">
                      <CheckCircle2Icon className="size-3 text-bull" />
                      <span>{t.analyze.reasons}</span>
                    </div>
                    <div className="space-y-1.5">
                      {result.reasons.map((r, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 rounded-lg border border-bull/20 bg-bull/5 p-2 text-[12px] leading-relaxed text-foreground/90"
                        >
                          <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-bull" />
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {result.risks?.length ? (
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold tracking-[0.08em] text-warn uppercase">
                      <AlertTriangleIcon className="size-3 text-warn" />
                      <span>{t.analyze.risks}</span>
                    </div>
                    <div className="space-y-1.5">
                      {result.risks.map((r, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/10 p-2 text-[12px] leading-relaxed text-warn/95"
                        >
                          <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0 text-warn" />
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* WATCH LEVELS */}
              {result.watchLevels &&
              (result.watchLevels.support ||
                result.watchLevels.resistance ||
                result.watchLevels.note) ? (
                <div>
                  <div className="mb-1.5 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    {t.analyze.watchLevels}
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-3">
                    {result.watchLevels.support ? (
                      <div className="rounded-lg border border-bull/25 bg-bull/10 px-2.5 py-2">
                        <div className="text-[9px] tracking-wide text-bull/80 uppercase">
                          {t.smc.nearS}
                        </div>
                        <div className="font-mono text-[14px] font-bold text-bull">
                          {result.watchLevels.support}
                        </div>
                      </div>
                    ) : null}
                    {result.watchLevels.resistance ? (
                      <div className="rounded-lg border border-bear/25 bg-bear/10 px-2.5 py-2">
                        <div className="text-[9px] tracking-wide text-bear/80 uppercase">
                          {t.smc.nearR}
                        </div>
                        <div className="font-mono text-[14px] font-bold text-bear">
                          {result.watchLevels.resistance}
                        </div>
                      </div>
                    ) : null}
                    {result.watchLevels.note ? (
                      <div className="glass-inset rounded-lg px-2.5 py-2 sm:col-span-1">
                        <div className="text-[9px] tracking-wide text-muted-foreground uppercase">
                          Note
                        </div>
                        <div className="text-[12px] text-foreground/85">
                          {result.watchLevels.note}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* DATA FOOTPRINT */}
              <div className="flex flex-col gap-1.5 border-t border-border/30 pt-2">
                {result.dataUsed?.length ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[9px] font-medium tracking-wide text-muted-foreground uppercase">
                      {t.analyze.dataUsed}
                    </span>
                    {result.dataUsed.map((d) => (
                      <span
                        key={d}
                        className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                ) : null}
                {result.preScore?.missing?.length ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[9px] font-medium tracking-wide text-muted-foreground/70 uppercase">
                      {t.analyze.dataMissing}
                    </span>
                    {result.preScore.missing.slice(0, 8).map((d) => (
                      <span
                        key={d}
                        className="rounded-md bg-muted/40 px-1.5 py-0.5 text-[9px] text-muted-foreground/80"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                ) : null}
                <p className="text-[10px] leading-relaxed text-muted-foreground/80">
                  {t.analyze.aiDisclaimer}
                </p>
              </div>

              {/* DEBUG / PRE-SCORE FACTORS TOGGLE */}
              {result.preScore ? (
                <div className="border-t border-border/30 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDebug((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 text-left text-[11px] font-medium text-primary transition-colors hover:text-primary/80"
                  >
                    <span>
                      {locale === "vi"
                        ? "🔍 Kiểm tra hệ số tính toán (Debug Score)"
                        : "🔍 Inspect Confluence Factors (Debug Score)"}
                    </span>
                    <ChevronDownIcon
                      className={cn(
                        "size-3.5 transition-transform",
                        showDebug && "rotate-180",
                      )}
                    />
                  </button>
                  {showDebug ? (
                    <div className="glass-inset mt-2 flex flex-col gap-2 rounded-lg p-2.5 text-[11px]">
                      <div className="flex items-center justify-between border-b border-border/40 pb-1.5 font-mono">
                        <span>
                          Desk Score: <strong className="font-extrabold text-foreground">{result.preScore.score ?? 50}/100</strong> (Bull{" "}
                          <strong className="text-bull">
                            +{result.preScore.bull.toFixed(1)}
                          </strong>{" "}
                          vs Bear{" "}
                          <strong className="text-bear">
                            -{result.preScore.bear.toFixed(1)}
                          </strong>)
                        </span>
                        <span className="font-bold text-foreground">
                          Net: {result.preScore.net > 0 ? "+" : ""}
                          {result.preScore.net.toFixed(1)}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                          {locale === "vi"
                            ? "Chi tiết các hệ số cấu thành:"
                            : "Detailed factor breakdown:"}
                        </span>
                        {result.preScore.factors.map((f, idx) => (
                          <div
                            key={idx}
                            className="flex items-start justify-between gap-2 rounded px-1.5 py-1 text-[10px] odd:bg-muted/30"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "rounded px-1 text-[9px] font-bold uppercase",
                                  f.side === "bull" &&
                                    "bg-bull/15 text-bull",
                                  f.side === "bear" &&
                                    "bg-bear/15 text-bear",
                                  f.side === "neutral" &&
                                    "bg-muted text-muted-foreground",
                                )}
                              >
                                {f.side}
                              </span>
                              <span className="font-medium text-foreground/90">
                                {f.id}
                              </span>
                            </div>
                            <span className="text-right text-muted-foreground">
                              {f.detail} (w={f.weight})
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* SIGNAL STRENGTH TIER MATRIX */}
                      <div className="my-1.5 flex flex-col gap-1 rounded-md border border-border/40 bg-background/50 p-2">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-muted-foreground">
                          <span>
                            {locale === "vi"
                              ? "📊 Thang phân cấp độ mạnh tín hiệu (Desk Score Tiers):"
                              : "📊 Signal Strength Tiers:"}
                          </span>
                          {activeTier ? (
                            <span className="font-mono font-bold text-primary">
                              {locale === "vi"
                                ? activeTier.badgeVi
                                : activeTier.badgeEn}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1 flex flex-col gap-1 text-[10px]">
                          {[
                            {
                              score: "80 → 100",
                              nameVi: "🔥 MUA MẠNH",
                              nameEn: "🔥 STRONG BUY",
                              descVi: "Đồng thuận tăng rất mạnh (Trend + Swings + Candle Anatomy)",
                              descEn: "Very strong bull alignment (Trend + Swings + Candle Anatomy)",
                              active: (result.preScore.score ?? 50) >= 80,
                              color:
                                "border-bull/40 bg-bull/15 text-bull",
                            },
                            {
                              score: "65 → 79",
                              nameVi: "🟩 MUA VỪA",
                              nameEn: "🟩 MODERATE BUY",
                              descVi: "Đồng thuận tăng khá, ưu tiên Long khi pullback",
                              descEn: "Moderate bull confluence, prefer Long on dip",
                              active:
                                (result.preScore.score ?? 50) >= 65 &&
                                (result.preScore.score ?? 50) < 80,
                              color:
                                "border-bull/30 bg-bull/10 text-bull",
                            },
                            {
                              score: "55 → 64",
                              nameVi: "⚠️ MUA YẾU (CHỜ)",
                              nameEn: "⚠️ WEAK BUY (WAIT)",
                              descVi: "Lực tăng yếu, chưa đủ đồng thuận → NÊN CHỜ",
                              descEn: "Weak bull bias, thin edge → PREFER WAIT",
                              active:
                                (result.preScore.score ?? 50) >= 55 &&
                                (result.preScore.score ?? 50) < 65,
                              color:
                                "border-warn/30 bg-warn/10 text-warn",
                            },
                            {
                              score: "45 → 54",
                              nameVi: "⚖️ CHỜ / TRUNG TÍNH",
                              nameEn: "⚖️ NEUTRAL / CHOP",
                              descVi:
                                "Thị trường đi ngang hoặc các lớp chỉ báo chọi nhau",
                              descEn: "Range chop or opposing layers cancelling out",
                              active:
                                (result.preScore.score ?? 50) >= 45 &&
                                (result.preScore.score ?? 50) <= 54,
                              color:
                                "border-border bg-muted/40 text-muted-foreground",
                            },
                            {
                              score: "36 → 44",
                              nameVi: "⚠️ BÁN YẾU (CHỜ)",
                              nameEn: "⚠️ WEAK SELL (WAIT)",
                              descVi: "Lực giảm yếu, chưa đủ đồng thuận → NÊN CHỜ",
                              descEn: "Weak bear bias, thin edge → PREFER WAIT",
                              active:
                                (result.preScore.score ?? 50) >= 36 &&
                                (result.preScore.score ?? 50) <= 44,
                              color:
                                "border-warn/30 bg-warn/10 text-warn",
                            },
                            {
                              score: "21 → 35",
                              nameVi: "🟥 BÁN VỪA",
                              nameEn: "🟥 MODERATE SELL",
                              descVi: "Đồng thuận giảm khá, ưu tiên Short khi giá hồi",
                              descEn: "Moderate bear confluence, prefer Short on rally",
                              active:
                                (result.preScore.score ?? 50) >= 21 &&
                                (result.preScore.score ?? 50) <= 35,
                              color:
                                "border-bear/30 bg-bear/10 text-bear",
                            },
                            {
                              score: "0 → 20",
                              nameVi: "💥 BÁN MẠNH",
                              nameEn: "💥 STRONG SELL",
                              descVi: "Đồng thuận giảm rất mạnh (Trend + Swings + Candle Anatomy)",
                              descEn: "Very strong bear alignment (Trend + Swings + Candle Anatomy)",
                              active: (result.preScore.score ?? 50) <= 20,
                              color:
                                "border-bear/40 bg-bear/15 text-bear",
                            },
                          ].map((row, idx) => (
                            <div
                              key={idx}
                              className={cn(
                                "flex items-center justify-between rounded px-2 py-1 transition-all",
                                row.active
                                  ? `${row.color} font-bold shadow-xs ring-1 ring-primary/40`
                                  : "border border-border/20 bg-muted/10 text-muted-foreground/50 opacity-60",
                              )}
                            >
                              <div className="flex items-center gap-2">
                                <span className="w-16 shrink-0 font-mono text-[9px] font-bold">
                                  {row.score}
                                </span>
                                <span>
                                  {locale === "vi" ? row.nameVi : row.nameEn}
                                </span>
                              </div>
                              <span className="hidden text-[9px] font-normal text-muted-foreground sm:inline">
                                {locale === "vi" ? row.descVi : row.descEn}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="mt-1 flex items-center justify-between border-t border-border/40 pt-1.5 text-[9px] text-muted-foreground/70">
                        <span>Model: {result.model}</span>
                        <span>
                          Time: {new Date(result.fetchedAt).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* RAW TECH BRIEF TOGGLE */}
              {smc.modelBrief ? (
                <div className="border-t border-border/30 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowRaw((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 text-left text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <span>{t.analyze.rawTech}</span>
                    <ChevronDownIcon
                      className={cn(
                        "size-3.5 transition-transform",
                        showRaw && "rotate-180",
                      )}
                    />
                  </button>
                  {showRaw ? (
                    <pre className="glass-inset mt-1.5 max-h-40 overflow-auto rounded-lg px-2.5 py-2 font-mono text-[10px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
                      {smc.modelBrief}
                    </pre>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </DeskCard>
  );
}
