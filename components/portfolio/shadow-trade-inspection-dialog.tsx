"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { Sheet } from "@/components/panelui/sheet";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import type { ShadowTradeComparison } from "@/lib/desk/behavioral-bias-engine";
import type { MarketCounterfactualOutcome } from "@/lib/desk/market-counterfactual";
import type { TradeJournalEntry } from "@/lib/desk/trade-journal-storage";
import { useI18n } from "@/lib/i18n";
import {
  Activity,
  Scale,
  Brain,
  Clock,
  Copy,
  Check,
  ShieldAlert,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/common/formatting";
import { formatDateTimeRange, formatDateTimeSeparated, TZ_UTC } from "@/lib/time/display";
import { useDisplayTimezone } from "@/lib/time/use-display-timezone";
import { SvgReplayViewer } from "@/components/trading/dialogs/svg-replay-viewer";
import type { OhlcBar, PositionChartLevels } from "@/lib/telegram/chart-image";
import { MetricBadgeStrip } from "@/components/trading/dialogs/metric-badge-strip";
import {
  DirectionBadge,
  VolumeDisplay,
} from "@/components/trading/trading-atoms";

export interface ShadowTradeInspectionDialogProps {
  trade: Mt5HistoryTrade | null;
  comparison: ShadowTradeComparison | null;
  journalEntry?: TradeJournalEntry | null;
  initialCounterfactual?: MarketCounterfactualOutcome | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCounterfactualLoaded?: (ticket: number, counterfactual: MarketCounterfactualOutcome) => void;
}

export function ShadowTradeInspectionDialog({
  trade,
  comparison,
  journalEntry,
  initialCounterfactual = null,
  open,
  onOpenChange,
  onCounterfactualLoaded,
}: ShadowTradeInspectionDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const tz = useDisplayTimezone();

  const [loadingChart, setLoadingChart] = useState(false);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [bars, setBars] = useState<OhlcBar[] | null>(null);
  const [levels, setLevels] = useState<PositionChartLevels | null>(null);
  const [chartError, setChartError] = useState<string | null>(null);
  const [chartMeta, setChartMeta] = useState<{
    barSource?: string;
    resolvedOpenTimeUtc?: string;
    resolvedCloseTimeUtc?: string;
  } | null>(null);
  const [counterfactual, setCounterfactual] = useState<MarketCounterfactualOutcome | null>(
    initialCounterfactual ?? null
  );
  const [copied, setCopied] = useState(false);
  const [isFullscreenChart, setIsFullscreenChart] = useState(false);

  const onCounterfactualLoadedRef = useRef(onCounterfactualLoaded);
  onCounterfactualLoadedRef.current = onCounterfactualLoaded;
  const tradeRef = useRef(trade);
  tradeRef.current = trade;
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const initialCounterfactualRef = useRef(initialCounterfactual);
  initialCounterfactualRef.current = initialCounterfactual;

  useEffect(() => {
    if (!open) {
      setIsFullscreenChart(false);
    }
  }, [open, trade?.ticket]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreenChart) {
        e.stopPropagation();
        setIsFullscreenChart(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isFullscreenChart]);

  // Fetch SVG candle chart from backend (stable callback; never retriggers on parent state updates)
  const fetchChart = useCallback(async (signal?: AbortSignal) => {
    const activeTrade = tradeRef.current;
    if (!activeTrade) return;
    setLoadingChart(true);
    setChartError(null);

    try {
      const params = new URLSearchParams({
        ticket: String(activeTrade.ticket),
        symbol: activeTrade.symbol,
        type: activeTrade.type,
        openPrice: String(activeTrade.openPrice),
        closePrice: String(activeTrade.closePrice || activeTrade.openPrice),
        sl: String(activeTrade.sl || 0),
        tp: String(activeTrade.tp || 0),
        volume: String(activeTrade.volume),
        profit: String(activeTrade.profit),
        swap: String(activeTrade.swap || 0),
        commission: String(activeTrade.commission || 0),
        openTime: activeTrade.openTime || "",
        closeTime: activeTrade.closeTime || "",
        format: "json",
        language: localeRef.current,
      });

      const res = await fetch(`/api/mt5/trade-chart?${params.toString()}`, { signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Failed to generate chart`);
      }
      const data = await res.json();
      if (signal?.aborted) return;
      if (!data.success || (!data.svg && !Array.isArray(data.bars))) {
        throw new Error(data.error || "Failed to generate chart");
      }
      setSvgContent(data.svg ?? null);
      setBars(Array.isArray(data.bars) ? data.bars : null);
      setLevels(data.levels ?? null);
      if (data.resolvedOpenTimeUtc || data.barSource) {
        setChartMeta({
          barSource: data.barSource,
          resolvedOpenTimeUtc: data.resolvedOpenTimeUtc,
          resolvedCloseTimeUtc: data.resolvedCloseTimeUtc,
        });
      }
      if (data.counterfactual && data.barSource !== "synthetic") {
        setCounterfactual(data.counterfactual);
        onCounterfactualLoadedRef.current?.(activeTrade.ticket, data.counterfactual);
      } else {
        setCounterfactual(null);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      const msg = err instanceof Error ? err.message : String(err);
      setChartError(
        msg ||
          (localeRef.current === "vi"
            ? "Lỗi tải biểu đồ nến M30"
            : "Failed to load M30 candlestick chart")
      );
    } finally {
      if (!signal?.aborted) {
        setLoadingChart(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!open || !trade?.ticket) {
      setSvgContent(null);
      setBars(null);
      setLevels(null);
      setChartMeta(null);
      setCounterfactual(initialCounterfactualRef.current ?? null);
      setChartError(null);
      return;
    }
    const controller = new AbortController();
    setSvgContent(null);
    setBars(null);
    setLevels(null);
    setChartMeta(null);
    setCounterfactual(initialCounterfactualRef.current ?? null);
    setChartError(null);
    void fetchChart(controller.signal);
    return () => controller.abort();
  }, [open, trade?.ticket, fetchChart]);
  // Derived metrics
  const decimals = useMemo(() => {
    if (!trade) return 2;
    return getPriceDecimals(trade.symbol, trade.openPrice);
  }, [trade]);

  const isRevenge = comparison?.ruleViolated === "Revenge";
  const isFomo = comparison?.ruleViolated === "FOMO";
  const isEntryViolation = isRevenge || (isFomo && (comparison?.actualPnl ?? 0) < 0);

  const isProtective = !isEntryViolation && counterfactual?.verdict === "ProtectiveExit";
  const isCounterfactualEarlyExit = !isEntryViolation && counterfactual?.verdict === "EarlyExit";

  const effectiveRule: ShadowTradeComparison["ruleViolated"] = isEntryViolation
    ? (comparison?.ruleViolated ?? null)
    : (isProtective
        ? "ProtectiveExit"
        : (isCounterfactualEarlyExit
            ? "EarlyExit"
            : (comparison?.ruleViolated ?? null)));

  const isDisciplined = effectiveRule === null;

  const effectiveShadowPnl = isEntryViolation
    ? (comparison?.shadowPnl ?? 0)
    : (counterfactual?.shadowPnl !== undefined
        ? counterfactual.shadowPnl
        : (comparison?.shadowPnl ?? 0));

  const effectiveDeltaPnl = isEntryViolation
    ? (comparison?.deltaPnl ?? 0)
    : (counterfactual?.deltaPnl !== undefined
        ? counterfactual.deltaPnl
        : (comparison?.deltaPnl ?? 0));
  const shadowTargetNum = useMemo(() => {
    if (!trade || !comparison) return 0;
    if (isProtective && counterfactual) {
      return counterfactual.shadowExitPrice;
    }
    if (isDisciplined) {
      return counterfactual?.shadowExitPrice ?? trade.closePrice;
    }
    return getShadowTargetNumeric(trade, comparison);
  }, [trade, comparison, isProtective, isDisciplined, counterfactual]);

  const shadowTargetLabel = useMemo(() => {
    if (!trade || !comparison) return "";
    if (isProtective && counterfactual) {
      return counterfactual.shadowExitPrice.toFixed(decimals);
    }
    if (isDisciplined) {
      return shadowTargetNum.toFixed(decimals);
    }
    return getShadowTargetLabel(trade, comparison, decimals, isVi);
  }, [trade, comparison, decimals, isProtective, isDisciplined, counterfactual, shadowTargetNum, isVi]);

  const trackTargetNum = useMemo(() => {
    if (!trade || !comparison) return 0;
    if (isProtective && counterfactual) {
      return counterfactual.shadowExitPrice;
    }
    if (trade.tp && trade.tp > 0) {
      return trade.tp;
    }
    return getShadowTargetNumeric(trade, comparison);
  }, [trade, comparison, isProtective, counterfactual]);

  const trackTargetLabel = useMemo(() => {
    if (!trade || !comparison) return "";
    if (isProtective && counterfactual) {
      return counterfactual.shadowExitPrice.toFixed(decimals);
    }
    if (isRevenge) {
      return getShadowTargetLabel(trade, comparison, decimals, isVi);
    }
    return trackTargetNum.toFixed(decimals);
  }, [trade, comparison, isProtective, counterfactual, decimals, isRevenge, isVi, trackTargetNum]);

  const actualPips = useMemo(() => {
    if (!trade) return 0;
    return computePipDelta(trade.symbol, trade.openPrice, trade.closePrice, trade.type);
  }, [trade]);

  const shadowPips = useMemo(() => {
    if (!trade || !comparison) return 0;
    if (comparison.ruleViolated === "Revenge") return 0;
    return computePipDelta(trade.symbol, trade.openPrice, shadowTargetNum, trade.type);
  }, [trade, comparison, shadowTargetNum]);

  const deltaPips = useMemo(() => {
    if (!trade || !comparison) return 0;
    if (isEntryViolation) {
      return -actualPips;
    }
    if (isDisciplined) {
      return 0;
    }
    if (counterfactual?.pipsDifference !== undefined) {
      return counterfactual.pipsDifference;
    }
    return Number((shadowPips - actualPips).toFixed(1));
  }, [trade, comparison, isEntryViolation, isDisciplined, counterfactual, shadowPips, actualPips]);

  const slPips = useMemo(() => {
    if (!trade || !trade.sl || trade.sl <= 0) return 0;
    return computePipDelta(trade.symbol, trade.openPrice, trade.sl, trade.type);
  }, [trade]);

  const progressPercent = useMemo(() => {
    if (!trade || !comparison) return 0;
    if (isProtective) return 100;
    if (comparison.ruleViolated === "Revenge") return 0;
    const potentialMove = Math.abs(trackTargetNum - trade.openPrice);
    if (potentialMove <= 0) return 0;
    const actualCaptured = trade.type === "BUY"
      ? (trade.closePrice - trade.openPrice)
      : (trade.openPrice - trade.closePrice);
    return Math.max(0, Math.min(100, (actualCaptured / potentialMove) * 100));
  }, [trade, comparison, isProtective, trackTargetNum]);
  // Derived display timestamps (prefer resolved UTC times from backend chart alignment)
  const displayOpenTime = chartMeta?.resolvedOpenTimeUtc || trade?.openTime;
  const displayCloseTime = chartMeta?.resolvedCloseTimeUtc || trade?.closeTime;

  // Harmonize Delta tone, sign, labels, and text across heuristic and counterfactual modes
  const { deltaTone, deltaBadgeLabel, displayDeltaPnlStr, row3Title, row3StatusLabel } = useMemo(() => {
    return computeDialogDeltaPresentation({
      isProtective,
      isRevenge,
      effectiveRule,
      effectiveDeltaPnl,
      isVi,
    });
  }, [isProtective, isRevenge, effectiveRule, effectiveDeltaPnl, isVi]);

  const ruleText = useMemo(() => {
    if (!comparison) return "";
    return isProtective
      ? (isVi ? "Chốt bảo toàn vốn kịp thời trước khi thị trường đảo chiều dính SL" : "Protective exit executed before market reversal hit SL")
      : getRuleDisciplineText({ ...comparison, ruleViolated: effectiveRule }, isVi);
  }, [comparison, isProtective, effectiveRule, isVi]);

  // Copy inspection analysis to clipboard
  const handleCopyAnalysis = () => {
    if (!trade || !comparison) return;
    const lines = isVi
      ? [
          `# Phân Tích Chi Tiết Lệnh & Đối Soát Shadow Account`,
          `Lệnh: #${trade.ticket} ${trade.symbol} (${trade.type} ${trade.volume} Lot)`,
          `Thời gian: ${formatExecutionWindow(displayOpenTime, displayCloseTime, tz.iana, tz.label)}`,
          `- PnL Thực tế: ${formatCurrency(comparison.actualPnl)} (Giá đóng: ${trade.closePrice.toFixed(decimals)}, Giữ: ${comparison.actualDurationMin}m, ${actualPips >= 0 ? "+" : ""}${actualPips.toFixed(1)} pips)`,
          `- PnL Kỷ luật Shadow: ${formatCurrency(effectiveShadowPnl)} (Mục tiêu: ${shadowTargetLabel}, Chuẩn: ${comparison.shadowDurationMin}m, ${shadowPips >= 0 ? "+" : ""}${shadowPips.toFixed(1)} pips)`,
          `- Delta-PnL Chênh lệch: ${displayDeltaPnlStr} (${deltaPips >= 0 ? "+" : ""}${deltaPips.toFixed(1)} pips)`,
          `- Quy tắc áp dụng: ${ruleText}`,
          ``,
          `## 2. Đánh Giá Thiên Vị Tâm Lý`,
          `- Vi phạm: ${effectiveRule || "Không có (Tuân thủ kỷ luật)"}`,
          `- Tỷ lệ đạt mục tiêu TP: ${progressPercent.toFixed(1)}%`,
          `- Giải trình tâm lý: ${comparison.reasonVi}`,
          ...(journalEntry?.notes ? [`- Ghi chú nhật ký: "${journalEntry.notes}"`] : []),
        ]
      : [
          `# Shadow Trade Inspection & Behavioral Audit`,
          `Trade: #${trade.ticket} ${trade.symbol} (${trade.type} ${trade.volume} Lot)`,
          `Window: ${formatExecutionWindow(displayOpenTime, displayCloseTime, tz.iana, tz.label)}`,
          `- Actual PnL: ${formatCurrency(comparison.actualPnl)} (Close: ${trade.closePrice.toFixed(decimals)}, Hold: ${comparison.actualDurationMin}m, ${actualPips >= 0 ? "+" : ""}${actualPips.toFixed(1)} pips)`,
          `- Shadow PnL: ${formatCurrency(effectiveShadowPnl)} (Exit/Target: ${shadowTargetLabel}, Rule: ${comparison.shadowDurationMin === 0 ? "Skip" : `${comparison.shadowDurationMin}m`}, ${shadowPips >= 0 ? "+" : ""}${shadowPips.toFixed(1)} pips)`,
          `- Delta-PnL: ${displayDeltaPnlStr} (${deltaPips >= 0 ? "+" : ""}${deltaPips.toFixed(1)} pips)`,
          `- Discipline Rule: ${ruleText}`,
          ``,
          `## 2. Behavioral Forensic Audit`,
          `- Violation: ${effectiveRule || "None (Disciplined)"}`,
          `- TP Capture Progress: ${progressPercent.toFixed(1)}%`,
          `- Model assessment ${comparison.reasonEn}`,
          ...(journalEntry?.notes ? [`- Journal Notes: "${journalEntry.notes}"`] : []),
        ];

    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!trade || !comparison) return null;

  const isWinner = comparison.actualPnl > 0;
  return (
    <Sheet side="right" open={open} onOpenChange={onOpenChange}>
      <Sheet.Content
        detached={true}
        showClose={false}
        showGrabber={false}
        blur={false}
        className={cn(
          "w-[min(calc(100vw-1rem),1140px)] max-w-none h-full flex flex-col gap-0 p-0 rounded-2xl bg-card/96 dark:bg-black/95 backdrop-blur-xl border border-foreground/[0.16] dark:border-white/[0.16] overflow-hidden text-foreground shadow-none",
          isFullscreenChart && "sm:w-[calc(100vw-1.5rem)]"
        )}
      >
        <Sheet.Title className="sr-only">
          {isVi ? "Chi tiết đối soát lệnh" : "Shadow Trade Inspection"} #{trade.ticket}
        </Sheet.Title>

        {/* ── Calm AMOLED Cockpit Header ── */}
        <div className="px-3.5 sm:px-4 py-2.5 border-b border-foreground/[0.08] dark:border-white/[0.10] bg-transparent shrink-0 space-y-2 xl:space-y-0 xl:flex xl:items-center xl:justify-between xl:gap-2.5">
          {/* Row 1: Identity + Close */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex size-7 items-center justify-center rounded-full border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.045] dark:bg-white/[0.05] text-foreground/85 shrink-0">
                <Scale className="size-3.5" />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap xl:flex-nowrap min-w-0">
                <span className="text-sm font-bold text-foreground font-mono tracking-tight shrink-0">{trade.symbol}</span>
                <DirectionBadge type={trade.type} size="xs" />
                <VolumeDisplay volume={trade.volume} unit="Lot" size="xs" className="text-muted-foreground font-semibold shrink-0" />
                <span className="text-xs font-mono text-muted-foreground shrink-0">#{trade.ticket}</span>
                <span className="hidden sm:inline-flex items-center gap-1.5 shrink-0">
                  <RuleViolatedBadge rule={effectiveRule} isVi={isVi} />
                  {counterfactual && chartMeta?.barSource !== "synthetic" ? (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.06] text-foreground/75 whitespace-nowrap">
                      <span className="size-1.5 rounded-full bg-bull shrink-0" />
                      {isVi ? "Khớp nến" : "Verified"}
                    </span>
                  ) : chartMeta?.barSource === "synthetic" ? (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.06] text-muted-foreground whitespace-nowrap">
                      <span className="size-1.5 rounded-full bg-muted-foreground/60 shrink-0" />
                      {isVi ? "Mô phỏng" : "Synthetic"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.06] text-foreground/75 whitespace-nowrap">
                      <span className="size-1.5 rounded-full bg-info shrink-0" />
                      {isVi ? "Ước tính" : "Heuristic"}
                    </span>
                  )}
                </span>
              </div>
            </div>

            <Sheet.Close
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={isVi ? "Đóng" : "Close"}
                  className="size-8 rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] text-muted-foreground hover:text-foreground shrink-0 xl:hidden"
                />
              }
            >
              <X className="size-3.5" />
            </Sheet.Close>
          </div>

          {/* Mobile Row 2: Status badges (left) + Copy (right) */}
          <div className="flex sm:hidden items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <RuleViolatedBadge rule={effectiveRule} isVi={isVi} />
              {counterfactual && chartMeta?.barSource !== "synthetic" ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.06] text-foreground/75 whitespace-nowrap">
                  <span className="size-1.5 rounded-full bg-bull shrink-0" />
                  {isVi ? "Khớp nến" : "Verified"}
                </span>
              ) : chartMeta?.barSource === "synthetic" ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.06] text-muted-foreground whitespace-nowrap">
                  <span className="size-1.5 rounded-full bg-muted-foreground/60 shrink-0" />
                  {isVi ? "Mô phỏng" : "Synthetic"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.06] text-foreground/75 whitespace-nowrap">
                  <span className="size-1.5 rounded-full bg-info shrink-0" />
                  {isVi ? "Ước tính" : "Heuristic"}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={cn(
                  "px-2.5 py-0.5 rounded-full font-mono font-semibold text-micro tabular-nums whitespace-nowrap bg-foreground/[0.05] dark:bg-white/[0.06]",
                  deltaTone === "emerald"
                    ? "text-bull"
                    : deltaTone === "rose"
                    ? "text-bear"
                    : "text-foreground"
                )}
              >
                Δ {displayDeltaPnlStr}
              </span>
              <Button
                variant="secondary"
                size="icon-xs"
                onClick={handleCopyAnalysis}
                aria-label={isVi ? "Sao chép" : "Copy"}
                className="rounded-full"
              >
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              </Button>
            </div>
          </div>

          {/* Center: Execution Timing (Borderless tonal pill, desktop) */}
          <div className="hidden lg:inline-flex items-center gap-1.5 text-micro font-mono text-muted-foreground bg-foreground/[0.045] dark:bg-white/[0.05] px-3 py-1 rounded-full whitespace-nowrap shrink-0">
            <Clock className="size-3 text-muted-foreground/80 shrink-0" />
            <span>{formatExecutionWindow(displayOpenTime, displayCloseTime, tz.iana, tz.label)}</span>
            <span className="text-foreground/75">
              {comparison.actualDurationMin}m
              {comparison.shadowDurationMin !== comparison.actualDurationMin && (
                <span>/{comparison.shadowDurationMin === 0 ? "Skip" : `${comparison.shadowDurationMin}m`}</span>
              )}
            </span>
          </div>

          {/* Right: Monochrome Glass Delta Pill + Copy + Close (desktop/tablet) */}
          <div className="hidden sm:flex items-center gap-2 shrink-0 ml-auto xl:ml-0">
            <div className="px-3 py-1 rounded-full border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.04] dark:bg-white/[0.05] font-semibold text-xs tracking-tight flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-muted-foreground font-medium">{deltaBadgeLabel}</span>
              <span
                className={cn(
                  "font-mono tabular-nums",
                  deltaTone === "emerald"
                    ? "text-bull"
                    : deltaTone === "rose"
                    ? "text-bear"
                    : "text-foreground"
                )}
              >
                {displayDeltaPnlStr}
              </span>
              <span className="font-mono tabular-nums text-micro font-normal text-muted-foreground">
                ({deltaPips >= 0 ? `+${deltaPips.toFixed(1)}` : deltaPips.toFixed(1)}p)
              </span>
            </div>

            <Button
              variant="secondary"
              size="xs"
              onClick={handleCopyAnalysis}
              className="h-7 rounded-full px-3 text-micro font-semibold"
            >
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copied ? (isVi ? "Đã chép" : "Copied") : (isVi ? "Sao chép" : "Copy")}
            </Button>

            <Sheet.Close
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={isVi ? "Đóng" : "Close"}
                  className="size-7 rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] text-muted-foreground hover:text-foreground hidden xl:inline-flex"
                />
              }
            >
              <X className="size-3.5" />
            </Sheet.Close>
          </div>
        </div>

        {/* 2-Column AMOLED Cockpit Body */}
        <div className={cn(
          "grid grid-cols-1 gap-3 p-3 sm:p-4 min-h-0 flex-1 overflow-y-auto",
          isFullscreenChart ? "lg:grid-cols-1" : "lg:grid-cols-12 lg:overflow-hidden"
        )}>
          {/* Left column: Candlestick canvas and delta track */}
          <div className={cn(
            "flex flex-col h-auto lg:h-full lg:min-h-0 gap-3 shrink-0 lg:shrink",
            isFullscreenChart ? "col-span-1 lg:col-span-1" : "lg:col-span-7 xl:col-span-8"
          )}>
            {/* 4 Benchmark Price Metrics */}
            <MetricBadgeStrip
              columns={4}
              className="rounded-2xl border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.015] dark:bg-black p-2 gap-1.5 [&>div]:border-0 [&>div]:bg-foreground/[0.03] dark:[&>div]:bg-white/[0.035] [&>div]:rounded-xl [&_.truncate]:whitespace-normal [&_.uppercase]:normal-case [&_.uppercase]:tracking-normal [&_.uppercase]:text-micro"
              metrics={computeBenchmarkMetrics({
                trade,
                comparison,
                decimals,
                actualPips,
                shadowPips,
                slPips,
                shadowTargetLabel,
                effectiveShadowPnl,
                isProtective,
                isDisciplined,
                isWinner,
                isVi,
              })}
            />

            {/* Candlestick Canvas (SvgReplayViewer) */}
            <div
              className={cn(
                "w-full shrink-0 lg:shrink",
                isFullscreenChart
                  ? "h-[540px] sm:h-[620px] lg:h-auto lg:flex-1 lg:min-h-[520px]"
                  : "h-[360px] sm:h-[380px] lg:h-auto lg:flex-1 lg:min-h-[290px]",
              )}
            >
              <SvgReplayViewer
                title={isVi ? "Biểu đồ nến M30" : "M30 Candlestick Review"}
                svgContent={svgContent}
                bars={bars}
                levels={levels}
                shadowTargetPrice={!isEntryViolation && !isDisciplined && shadowTargetNum > 0 ? shadowTargetNum : null}
                shadowTargetLabel={isProtective ? "SHADOW SL" : "SHADOW TP"}
                decimals={decimals}
                loading={loadingChart}
                error={chartError}
                onReload={() => void fetchChart()}
                isFullscreen={isFullscreenChart}
                onToggleFullscreen={() => setIsFullscreenChart((prev) => !prev)}
                ticket={trade.ticket}
                symbol={trade.symbol}
                barSource={chartMeta?.barSource}
              />
            </div>
            {/* Execution Delta Visualizer */}
            <div className="rounded-2xl border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.015] dark:bg-black p-3.5 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Activity className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-micro font-semibold text-foreground/90 whitespace-normal">
                    {isProtective
                      ? (isVi ? "Thước Đo Bảo Toàn Vốn" : "Protective Capital Preservation")
                      : (isVi ? "Thước Đo Tiến Độ Ăn Sóng" : "Execution Delta Track")}
                  </span>
                </div>
                <span className="text-micro font-medium text-muted-foreground whitespace-nowrap shrink-0">
                  {isProtective ? (
                    <span className="text-bull font-semibold">
                      {isVi ? "Cứu tài khoản khỏi dính SL" : "Saved from SL"}
                    </span>
                  ) : isDisciplined && !isWinner ? (
                    <span>{isVi ? "Khớp SL theo kế hoạch" : "Closed at Planned SL"}</span>
                  ) : isDisciplined && isWinner && progressPercent >= 95 ? (
                    <span className="text-bull font-semibold">
                      {isVi ? "Đạt TP kế hoạch" : "Reached Planned TP"}
                    </span>
                  ) : (
                    <>
                      {isVi ? "Đạt: " : "Captured: "}
                      <span className="font-mono tabular-nums font-semibold text-foreground">
                        {progressPercent.toFixed(1)}%
                      </span>
                      {isVi ? " mục tiêu" : " of target"}
                    </>
                  )}
                </span>
              </div>
              {/* Progress Track: edge-clamped pin so text never overlaps bar */}
              <div className="relative pt-5 pb-4">
                {/* Actual Exit Marker pin (single horizontal line ABOVE track) */}
                <div
                  className={cn(
                    "absolute top-0 flex items-center gap-1.5 text-micro pointer-events-none whitespace-nowrap leading-none",
                    progressPercent <= 18
                      ? "left-0"
                      : progressPercent >= 82
                      ? "right-0"
                      : "-translate-x-1/2"
                  )}
                  style={
                    progressPercent > 18 && progressPercent < 82
                      ? { left: `${progressPercent}%` }
                      : undefined
                  }
                >
                  <span className="font-semibold text-foreground/90">
                    <span className="font-mono tabular-nums">{progressPercent.toFixed(1)}%</span> {isVi ? "Đóng" : "Exit"}
                  </span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {trade.closePrice.toFixed(decimals)}
                  </span>
                </div>

                {/* Background track bar */}
                <Progress
                  value={Math.max(2, Math.min(100, progressPercent))}
                  size="sm"
                  color={isProtective || progressPercent >= 95 ? "success" : "muted"}
                  trackClassName="h-1.5 bg-foreground/[0.08] dark:bg-white/[0.10]"
                  indicatorClassName={
                    isProtective || progressPercent >= 95
                      ? "bg-bull"
                      : "bg-foreground/75 dark:bg-white/80"
                  }
                />

                {/* Markers (BELOW track) */}
                <div className="absolute bottom-0 left-0 flex items-center gap-1 text-micro text-muted-foreground leading-none">
                  <span className="font-medium text-foreground/75">{isVi ? "Vào lệnh:" : "Entry:"}</span>
                  <span className="font-mono tabular-nums">{trade.openPrice.toFixed(decimals)}</span>
                </div>

                <div className="absolute bottom-0 right-0 flex items-center gap-1 text-micro text-muted-foreground leading-none">
                  <span className="font-medium text-foreground/75">
                    {isProtective ? "Shadow SL:" : isRevenge ? "Shadow:" : (isVi ? "Mục tiêu TP:" : "Target TP:")}
                  </span>
                  <span className={cn(!isRevenge && "font-mono tabular-nums")}>{trackTargetLabel}</span>
                </div>
              </div>
              {/* Quantitative commentary note */}
              <div className="px-3 py-2 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.035] text-micro text-foreground/90 leading-snug font-sans">
                {isProtective && (
                  <span className="text-bull font-medium">
                    {isVi
                      ? (counterfactual?.explanationVi || `Trader chốt lời tại ${trade.closePrice.toFixed(decimals)} trước khi thị trường đảo chiều cắn SL ${shadowTargetLabel}. Bạn đã giữ được ${formatCurrency(trade.profit)} tiền lãi và cứu tài khoản khỏi khoản lỗ ${formatCurrency(Math.abs(effectiveShadowPnl))} (Outperform Shadow +${formatCurrency(effectiveDeltaPnl)}).`)
                      : (counterfactual?.explanationEn || `Trader took profit at ${trade.closePrice.toFixed(decimals)} before market reversed and triggered SL at ${shadowTargetLabel}. Capital preserved with +${formatCurrency(trade.profit)} profit, saving ${formatCurrency(Math.abs(effectiveShadowPnl))} loss (Outperformed Shadow by +${formatCurrency(effectiveDeltaPnl)}).`)}
                  </span>
                )}
                {!isProtective && effectiveRule === "EarlyExit" && (
                  <span>
                    {isVi
                      ? `Trader đóng lệnh ở ${progressPercent.toFixed(1)}% biên độ, để rơi ${(100 - progressPercent).toFixed(1)}% lợi nhuận tiềm năng (+${deltaPips >= 0 ? deltaPips.toFixed(1) : Math.abs(deltaPips).toFixed(1)} pips / +${formatCurrency(Math.abs(effectiveDeltaPnl))}) do thoát non trước khi giá chạm mục tiêu thanh khoản.`
                      : `Trader exited position at ${progressPercent.toFixed(1)}% of planned range, leaving ${(100 - progressPercent).toFixed(1)}% potential profit (+${deltaPips >= 0 ? deltaPips.toFixed(1) : Math.abs(deltaPips).toFixed(1)} pips / +${formatCurrency(Math.abs(effectiveDeltaPnl))}) on the table due to premature manual closure.`}
                  </span>
                )}
                {comparison.ruleViolated === "Revenge" && (
                  <span>
                    {isVi
                      ? `Lệnh mở vội vã chỉ ít phút sau khi lệnh trước dính SL. Kỷ luật Shadow Benchmark loại bỏ lệnh này giúp bảo toàn ${formatCurrency(Math.abs(comparison.actualPnl))} vốn rủi ro.`
                      : `Impulsive re-entry initiated shortly following a stop loss. Disciplined shadow rule skipped this trade, preserving ${formatCurrency(Math.abs(comparison.actualPnl))} in capital.`}
                  </span>
                )}
                {comparison.ruleViolated === "Disposition" && (
                  <span>
                    {isVi
                      ? `Lệnh bị gồng lỗ kéo dài ${comparison.actualDurationMin}m (kế hoạch chuẩn ${comparison.shadowDurationMin}m). Trader không tuân thủ cắt lỗ cứng tại SL làm tổn thất sâu thêm.`
                      : `Position held into severe drawdown for ${comparison.actualDurationMin}m (benchmark cut at ${comparison.shadowDurationMin}m). Failure to enforce hard stop loss increased drawdown.`}
                  </span>
                )}
                {comparison.ruleViolated === "FOMO" && (
                  <span>
                    {isVi
                      ? "Lệnh đuổi giá ở vùng rủi ro cao sau khi nến đã mở rộng. Cần kiên nhẫn chờ hồi quy về POI trước khi mở vị thế."
                      : "Late entry chasing market expansion. Exercise patience for retracements into key POI discount pools."}
                  </span>
                )}
                {!comparison.ruleViolated && (
                  <span>
                    {isVi
                      ? "Không có quy tắc nào trong mô hình Shadow ghi nhận vi phạm ở lệnh này."
                      : "The Shadow rules flagged no violations for this trade."}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right column: Behavioral audit & prescription */}
          {!isFullscreenChart && (
            <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-3 overflow-visible lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5 shrink-0 lg:shrink">
              {/* 1. Comparative Execution Table */}
              <div className="rounded-2xl border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.015] dark:bg-black overflow-hidden shrink-0">
                <div className="px-3.5 py-2.5 border-b border-foreground/[0.07] dark:border-white/[0.08] bg-transparent flex items-center justify-between gap-2">
                  <span className="text-micro font-semibold text-foreground whitespace-normal">
                    {isVi ? "Bảng Đối Soát Chi Tiết" : "Comparative Execution Audit"}
                  </span>
                  <span className="text-micro text-muted-foreground whitespace-nowrap shrink-0">
                    {isVi ? "Thực tế vs Shadow" : "Actual vs Shadow"}
                  </span>
                </div>
                <div className="divide-y divide-foreground/[0.06] dark:divide-white/[0.06] text-xs">
                  <div className="px-3.5 py-2.5 grid xl:grid-cols-[1fr_2fr] items-center gap-2 hover:bg-foreground/[0.025] dark:hover:bg-white/[0.025] transition-colors">
                    <div className="text-muted-foreground font-sans text-micro whitespace-normal">
                      {isVi ? "1. Thực tế (Actual)" : "1. Actual Execution"}
                    </div>
                    <div className="flex flex-wrap justify-between items-center gap-2 text-right">
                      <span className={cn("font-mono font-bold tabular-nums", isWinner ? "text-bull" : "text-bear")}>
                        {formatCurrency(comparison.actualPnl)}
                      </span>
                      <span className="font-mono text-foreground/90 tabular-nums font-medium whitespace-normal">
                        {trade.closePrice.toFixed(decimals)}
                      </span>
                      <span className="font-mono text-muted-foreground tabular-nums text-micro">
                        {comparison.actualDurationMin}m
                      </span>
                    </div>
                  </div>

                  {/* Row 2: Shadow */}
                  <div className="px-3.5 py-2.5 grid xl:grid-cols-[1fr_2fr] items-center gap-2 hover:bg-foreground/[0.025] dark:hover:bg-white/[0.025] transition-colors">
                    <div className="font-sans text-muted-foreground text-micro whitespace-normal">
                      {isVi
                        ? (isProtective ? "2. Shadow (Dính SL)" : "2. Kỷ luật (Shadow)")
                        : (isProtective ? "2. Shadow (SL Hit)" : isDisciplined ? "2. Shadow Execution" : "2. Shadow Target")}
                    </div>
                    <div className="flex flex-wrap justify-between items-center gap-2 text-right">
                      <span
                        className={cn(
                          "font-mono font-bold tabular-nums",
                          effectiveShadowPnl > 0 ? "text-bull" : effectiveShadowPnl < 0 ? "text-bear" : "text-foreground"
                        )}
                      >
                        {formatCurrency(effectiveShadowPnl)}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-foreground/90 whitespace-normal">
                        {isProtective ? `SL ${shadowTargetLabel}` : shadowTargetLabel}
                      </span>
                      <span className="font-mono text-muted-foreground tabular-nums text-micro">
                        {comparison.shadowDurationMin === 0 ? "Skip" : `${comparison.shadowDurationMin}m`}
                      </span>
                    </div>
                  </div>

                  {/* Row 3: Delta-PnL */}
                  <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 xl:grid xl:grid-cols-[1fr_2fr] hover:bg-foreground/[0.025] dark:hover:bg-white/[0.025] transition-colors">
                    <div className="text-foreground/90 font-sans font-semibold text-micro whitespace-normal">
                      {row3Title}
                    </div>
                    <div className="flex flex-wrap justify-between items-center gap-2 text-right">
                      <span
                        className={cn(
                          "font-mono font-bold tabular-nums text-xs",
                          deltaTone === "emerald" ? "text-bull" : deltaTone === "rose" ? "text-bear" : "text-foreground"
                        )}
                      >
                        {displayDeltaPnlStr}
                      </span>
                      <span
                        className={cn(
                          "font-mono tabular-nums font-medium text-micro whitespace-normal",
                          deltaPips > 0 ? "text-bull" : deltaPips < 0 ? "text-bear" : "text-muted-foreground"
                        )}
                      >
                        {deltaPips >= 0 ? `+${deltaPips.toFixed(1)}p` : `${deltaPips.toFixed(1)}p`}
                      </span>
                      <span className="hidden sm:inline text-micro uppercase font-sans text-muted-foreground whitespace-nowrap">
                        {row3StatusLabel}
                      </span>
                    </div>
                  </div>
                  {/* Row 4: Rule */}
                  <div className="px-3.5 py-2.5 grid xl:grid-cols-[1fr_2fr] items-start gap-2 hover:bg-foreground/[0.025] dark:hover:bg-white/[0.025] transition-colors">
                    <div className="text-muted-foreground font-sans text-micro whitespace-normal">
                      {isVi ? "4. Quy tắc kỷ luật" : "4. Discipline Rule"}
                    </div>
                    <div className="text-foreground/90 font-sans text-micro leading-snug text-right">
                      {ruleText}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Behavioral Forensic Audit Card */}
              <div className="rounded-2xl border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.015] dark:bg-black p-3.5 space-y-3 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Brain className="size-3.5 text-muted-foreground shrink-0" />
                    <span className="text-micro font-semibold text-foreground whitespace-normal">
                      {isVi ? "Khám Nghiệm Thiên Vị" : "Behavioral Forensic Audit"}
                    </span>
                  </div>
                  <RuleViolatedBadge rule={effectiveRule} isVi={isVi} />
                </div>

                {/* Quantitative metrics row */}
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="p-2 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.04]">
                    <div className="text-micro text-muted-foreground font-sans">{isVi ? "Tiến độ TP" : "TP Progress"}</div>
                    <div className={cn("text-xs font-bold mt-0.5", isProtective ? "text-bull" : "font-mono tabular-nums text-foreground")}>
                      {isProtective ? (isVi ? "Bảo toàn" : "Saved") : `${progressPercent.toFixed(1)}%`}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.04]">
                    <div className="text-micro text-muted-foreground font-sans">Delta Pips</div>
                    <div className={cn("font-mono tabular-nums text-xs font-bold mt-0.5", deltaPips > 0 ? "text-bull" : deltaPips < 0 ? "text-bear" : "text-foreground")}>
                      {deltaPips >= 0 ? `+${deltaPips.toFixed(1)}` : deltaPips.toFixed(1)}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.04]">
                    <div className="text-micro text-muted-foreground font-sans">{isVi ? "Thời gian" : "Hold Ratio"}</div>
                    <div className="font-mono tabular-nums text-xs font-bold text-foreground mt-0.5 whitespace-nowrap">
                      {comparison.actualDurationMin}m/{comparison.shadowDurationMin === 0 ? "Skip" : `${comparison.shadowDurationMin}m`}
                    </div>
                  </div>
                </div>

                {/* Diagnostic Narrative */}
                <div className="space-y-1 text-xs">
                  <div className="text-micro font-semibold text-foreground/80 font-sans">
                    {isVi ? "Nhận xét theo mô hình" : "Model assessment"}
                  </div>
                  <p className="leading-snug font-sans text-muted-foreground text-micro">
                    {isProtective
                      ? (isVi ? counterfactual?.explanationVi : counterfactual?.explanationEn)
                      : (isVi ? comparison.reasonVi : comparison.reasonEn)}
                  </p>
                  {journalEntry?.notes && (
                    <div className="mt-1.5 pt-2 border-t border-foreground/[0.07] dark:border-white/[0.08] text-muted-foreground text-micro">
                      <span className="font-semibold text-foreground/90">{isVi ? "Nhật ký:" : "Notes:"} </span>
                      <span className="italic text-foreground/80">"{journalEntry.notes}"</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Context-Matched Actionable Prescription */}
              <div className="rounded-2xl border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.015] dark:bg-black p-3.5 space-y-2.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  <ShieldAlert className="size-3.5 text-muted-foreground shrink-0" />
                  <span className="text-micro font-semibold text-foreground">
                    {isVi ? "Kế Hoạch Khắc Phục" : "Actionable Prescription"}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  {getContextPrescriptions(effectiveRule, isVi).map((item) => (
                    <div
                      key={item.id}
                      className="px-3 py-2.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.035] space-y-0.5"
                    >
                      <div className="font-semibold text-caption text-foreground/90 flex items-center gap-1.5">
                        <span className={cn("size-1.5 rounded-full shrink-0", item.dotCls)} />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-micro text-muted-foreground leading-snug font-sans">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </Sheet.Content>
    </Sheet>
  );
}

function RuleViolatedBadge({
  rule,
  isVi,
}: {
  rule: ShadowTradeComparison["ruleViolated"];
  isVi: boolean;
}) {
  if (!rule) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.07] text-foreground/85">
        <span className="size-1.5 rounded-full bg-bull shrink-0" />
        {isVi ? "Kỷ luật" : "Disciplined"}
      </span>
    );
  }

  const map = {
    ProtectiveExit: {
      labelVi: "Bảo toàn vốn",
      labelEn: "Protective exit",
      dot: "bg-bull",
    },
    Revenge: {
      labelVi: "Đánh phục thù",
      labelEn: "Revenge trade",
      dot: "bg-bear",
    },
    EarlyExit: {
      labelVi: "Chốt non",
      labelEn: "Early exit",
      dot: "bg-warn",
    },
    FOMO: {
      labelVi: "Đuổi giá (FOMO)",
      labelEn: "FOMO entry",
      dot: "bg-info",
    },
    Disposition: {
      labelVi: "Gồng lỗ dài hạn",
      labelEn: "Disposition",
      dot: "bg-bear",
    },
    Anchoring: {
      labelVi: "Neo giá / SL",
      labelEn: "Anchoring bias",
      dot: "bg-warn",
    },
  };

  const item = map[rule];
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.07] text-foreground/85">
      <span className={cn("size-1.5 rounded-full shrink-0", item.dot)} />
      {isVi ? item.labelVi : item.labelEn}
    </span>
  );
}

function computePipDelta(
  symbol: string,
  openPrice: number,
  closePrice: number,
  type: "BUY" | "SELL"
): number {
  const diff = type === "BUY" ? closePrice - openPrice : openPrice - closePrice;
  const sym = symbol.toUpperCase();
  let pipSize = 0.0001;
  if (sym.includes("JPY")) pipSize = 0.01;
  else if (sym.includes("XAU") || sym.includes("GOLD")) pipSize = 0.1;
  else if (sym.includes("BTC") || sym.includes("ETH")) pipSize = 1.0;
  else if (sym.includes("US30") || sym.includes("NAS") || sym.includes("SPX")) pipSize = 1.0;
  return Number((diff / pipSize).toFixed(1));
}

function getPriceDecimals(symbol: string, price: number): number {
  const sym = symbol.toUpperCase();
  if (sym.includes("JPY") || sym.includes("XAU") || sym.includes("GOLD")) return 2;
  if (sym.includes("BTC") || sym.includes("ETH") || sym.includes("US30") || sym.includes("NAS") || sym.includes("SPX")) return 2;
  if (price < 10) return 4;
  return 2;
}

function getShadowTargetNumeric(trade: Mt5HistoryTrade, comp: ShadowTradeComparison): number {
  if (comp.ruleViolated === "Revenge") {
    return trade.openPrice;
  }
  if (trade.tp && trade.tp > 0) {
    return trade.tp;
  }
  if (trade.sl && trade.sl > 0 && comp.ruleViolated === "Disposition") {
    return trade.sl;
  }
  const diff = Math.abs(trade.closePrice - trade.openPrice) || (trade.openPrice * 0.005);
  return trade.type === "BUY" ? trade.openPrice + diff * 2 : trade.openPrice - diff * 2;
}

function getShadowTargetLabel(
  trade: Mt5HistoryTrade,
  comp: ShadowTradeComparison,
  decimals: number,
  isVi = false
): string {
  if (comp.ruleViolated === "Revenge") {
    return isVi ? "Bỏ lệnh" : "Skipped";
  }
  const num = getShadowTargetNumeric(trade, comp);
  return num.toFixed(decimals);
}

function getContextPrescriptions(
  rule: ShadowTradeComparison["ruleViolated"],
  isVi: boolean
): Array<{ id: string; title: string; desc: string; titleCls: string; dotCls: string }> {
  if (rule === "ProtectiveExit") {
    return [
      {
        id: "protect-1",
        title: isVi ? "1. Giữ nguyên quy trình thoát khi mất cấu trúc" : "1. Keep Structure-Invalidation Exit",
        desc: isVi
          ? "Thoát sớm khi nến đảo chiều phá cấu trúc M15/M30 giúp bảo toàn vốn trước khi quét SL."
          : "Exiting early on M15/M30 structure breakdown preserved capital ahead of SL sweep.",
        titleCls: "text-bull",
        dotCls: "bg-bull",
      },
      {
        id: "protect-2",
        title: isVi ? "2. Ghi nhận điều kiện đảo chiều vào Journal" : "2. Tag Reversal Trigger in Journal",
        desc: isVi
          ? "Lưu mẫu hình đảo chiều vừa gặp để tách biệt thoát bảo toàn hợp lý với chốt non cảm tính."
          : "Log the invalidation cue to distinguish rational protection from emotional early exits.",
        titleCls: "text-info",
        dotCls: "bg-info",
      },
    ];
  }
  if (rule === "Revenge") {
    return [
      {
        id: "rev-1",
        title: isVi ? "1. Cooldown bắt buộc 15 phút sau lệnh SL" : "1. Mandatory 15m Post-Loss Cooldown",
        desc: isVi
          ? "Khóa vào lệnh mới ít nhất 15 phút sau khi dính SL để reset tâm lý và tránh vào lệnh gỡ."
          : "Lock new executions for 15 minutes after any stop-out to reset emotional state.",
        titleCls: "text-warn",
        dotCls: "bg-warn",
      },
      {
        id: "rev-2",
        title: isVi ? "2. Giới hạn rủi ro cố định (Không nhồi lot)" : "2. Fixed Risk Sizing (No Lot Scaling)",
        desc: isVi
          ? "Giữ nguyên mức 0.25%–0.50% equity ở lệnh kế tiếp; chỉ mở lại khi có setup hạng A+ mới."
          : "Maintain 0.25%–0.50% risk on the next trade; wait for a fresh A+ setup.",
        titleCls: "text-info",
        dotCls: "bg-info",
      },
    ];
  }
  if (rule === "EarlyExit") {
    return [
      {
        id: "early-1",
        title: isVi ? "1. Chốt 50% tại 1R + Dời SL hòa vốn" : "1. 1R Partials + Breakeven Runner",
        desc: isVi
          ? "Khi giá đạt 1R, chốt một nửa và dời SL về BE để phần còn lại chạy tự nhiên đến TP."
          : "Take 50% at 1R and move SL to breakeven so the remaining position can reach TP.",
        titleCls: "text-info",
        dotCls: "bg-info",
      },
      {
        id: "early-2",
        title: isVi ? "2. Set & Forget theo khung H1/M30" : "2. Predefined Execution (Set & Forget)",
        desc: isVi
          ? "Tránh canh từng nến M1/M5 sau khi đặt SL/TP theo cấu trúc thanh khoản chính."
          : "Avoid micro-managing M1/M5 noise once structural SL and TP are placed.",
        titleCls: "text-bull",
        dotCls: "bg-bull",
      },
    ];
  }
  if (rule === "Disposition" || rule === "Anchoring") {
    return [
      {
        id: "disp-1",
        title: isVi ? "1. Tuyệt đối không nới SL khi sai cấu trúc" : "1. Hard 1R Stop Loss (No Widening)",
        desc: isVi
          ? "Giữ cứng SL tại mức vô hiệu hóa ban đầu; chấp nhận lỗ chuẩn 1R thay vì gồng kéo dài."
          : "Respect the initial invalidation SL and take the planned 1R loss without holding.",
        titleCls: "text-warn",
        dotCls: "bg-warn",
      },
      {
        id: "disp-2",
        title: isVi ? "2. Đặt cảnh báo cấu trúc ngược chiều" : "2. Set Structure Invalidation Alert",
        desc: isVi
          ? "Đóng lệnh ngay khi nến H1/M15 đóng cửa phá vùng bảo vệ thay vì chờ giá hồi."
          : "Exit immediately when H1/M15 closes beyond invalidation instead of hoping for recovery.",
        titleCls: "text-info",
        dotCls: "bg-info",
      },
    ];
  }
  if (rule === "FOMO") {
    return [
      {
        id: "fomo-1",
        title: isVi ? "1. Chỉ vào lệnh Limit tại vùng POI / FVG" : "1. Limit Orders at Discount POIs Only",
        desc: isVi
          ? "Không dùng Market đuổi nến đã mở rộng; chờ giá hồi quy về vùng thanh khoản tối ưu."
          : "Do not chase expansion candles; wait for retracements into planned POIs.",
        titleCls: "text-info",
        dotCls: "bg-info",
      },
      {
        id: "fomo-2",
        title: isVi ? "2. Kiểm tra checklist trước khi bấm lệnh" : "2. Pre-Entry Checklist Gate",
        desc: isVi
          ? "Xác nhận R:R ≥ 2:1 và điểm SL rõ ràng trước khi vào lệnh để tránh lệnh panic."
          : "Verify R:R ≥ 2:1 and clear SL placement before execution.",
        titleCls: "text-bull",
        dotCls: "bg-bull",
      },
    ];
  }
  return [
    {
      id: "clean-1",
      title: isVi ? "1. Duy trì thực thi đúng Playbook" : "1. Maintain Playbook Adherence",
      desc: isVi
        ? "Lệnh tuân thủ chặt chẽ SL/TP và khối lượng chuẩn; tiếp tục giữ kỷ luật ở chuỗi lệnh kế."
        : "Execution followed planned SL/TP and sizing rules; replicate this process consistently.",
      titleCls: "text-bull",
      dotCls: "bg-bull",
    },
  ];
}

function getRuleDisciplineText(comp: ShadowTradeComparison, isVi: boolean): string {
  if (comp.ruleViolated === "ProtectiveExit") {
    return isVi
      ? "Chốt bảo toàn vốn kịp thời trước khi thị trường đảo chiều dính SL"
      : "Protective exit executed before market reversal hit SL";
  }
  if (comp.ruleViolated === "EarlyExit") {
    return isVi
      ? "Chạm TP Liquidity Pool (Giữ vị thế đến vùng thanh khoản đối diện)"
      : "Target Liquidity Pool (Hold position to planned TP pool)";
  }
  if (comp.ruleViolated === "Revenge") {
    return isVi
      ? "Cooldown 15m (Bỏ lệnh vào vội sau khi dính SL)"
      : "15m Cooldown (Skip impulsive entries post-loss)";
  }
  if (comp.ruleViolated === "Disposition") {
    return isVi
      ? "Cắt lỗ cứng tại SL 1R (Không nới hoặc gồng lỗ)"
      : "Hard 1R Stop Loss (Never hold beyond planned SL)";
  }
  if (comp.ruleViolated === "FOMO") {
    return isVi
      ? "Chờ hồi quy về POI Discount (Không đuổi sóng Expansion)"
      : "Wait for Discount POI (Do not chase market expansion)";
  }
  if (comp.ruleViolated === "Anchoring") {
    return isVi
      ? "Tôn trọng cấu trúc mới (Hủy bỏ định kiến cũ)"
      : "Respect Current Market Structure (Discard invalid bias)";
  }
  return isVi ? "Tuân thủ chặt chẽ kế hoạch giao dịch" : "Follow pre-defined trade plan";
}

function parseInspectionUtcDate(str?: string | null): Date | null {
  if (!str) return null;
  try {
    const trimmed = str.trim();
    // String with explicit UTC Z or offset
    if (trimmed.includes("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) return d;
    }
    // Naive MT5 broker time without timezone (e.g. "2026-10-28T12:16:12" or "2026-10-28 12:16:12")
    // Standard MT5 broker server offset is UTC+3 (EEST summer) / UTC+2 (EET winter)
    const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
    if (match) {
      const [, y, m, d, hh, mm, ss] = match.map((v) => parseInt(v, 10));
      // Fallback: subtract 3 hours to convert MT5 broker server time to UTC
      const utcMs = Date.UTC(y, m - 1, d, hh, mm, ss) - 3 * 3600 * 1000;
      const dateObj = new Date(utcMs);
      if (!isNaN(dateObj.getTime())) return dateObj;
    }
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export function formatDateString(
  str?: string | null,
  timeZone: string = TZ_UTC,
  tzLabel: string = "UTC",
): string {
  if (!str) return "N/A";
  const d = parseInspectionUtcDate(str);
  if (!d) return str;
  return `${formatDateTimeSeparated(d, { timeZone, separator: " " })} ${tzLabel}`;
}

export function formatExecutionWindow(
  openStr?: string | null,
  closeStr?: string | null,
  timeZone: string = TZ_UTC,
  tzLabel: string = "UTC",
): string {
  const openDate = parseInspectionUtcDate(openStr);
  const closeDate = parseInspectionUtcDate(closeStr);
  if (openDate && closeDate) {
    return formatDateTimeRange(openDate, closeDate, { timeZone, suffix: tzLabel })
      .replace(/ · /g, " ")
      .replace(/ → /g, " - ");
  }
  if (closeDate) return formatDateString(closeStr, timeZone, tzLabel);
  if (openDate) return formatDateString(openStr, timeZone, tzLabel);
  return "N/A";
}
export function computeBenchmarkMetrics(params: {
  trade: Mt5HistoryTrade;
  comparison: ShadowTradeComparison;
  decimals: number;
  actualPips: number;
  shadowPips: number;
  slPips: number;
  shadowTargetLabel: string;
  effectiveShadowPnl: number;
  isProtective: boolean;
  isDisciplined: boolean;
  isWinner: boolean;
  isVi: boolean;
}) {
  const {
    trade,
    comparison,
    decimals,
    actualPips,
    shadowPips,
    slPips,
    shadowTargetLabel,
    effectiveShadowPnl,
    isProtective,
    isDisciplined,
    isWinner,
    isVi,
  } = params;

  return [
    {
      id: "entry",
      label: isVi ? "Giá vào" : "Entry",
      value: trade.openPrice.toFixed(decimals),
      tone: "default" as const,
    },
    {
      id: "actual-exit",
      label: isVi ? "Giá đóng thực tế" : "Actual Exit",
      value: trade.closePrice.toFixed(decimals),
      subValue: (
        <span className={cn("font-mono tabular-nums", isWinner ? "text-bull" : "text-bear")}>
          {`${actualPips >= 0 ? "+" : ""}${actualPips.toFixed(1)}p | ${formatCurrency(comparison.actualPnl)}`}
        </span>
      ),
      tone: "default" as const,
    },
    {
      id: "shadow-target",
      label: isProtective
        ? (isVi ? "Shadow dính SL" : "Shadow SL Hit")
        : isDisciplined
        ? (isVi ? "Giá Shadow" : "Shadow Exit")
        : (isVi ? "Mục tiêu Shadow" : "Shadow Target"),
      value: shadowTargetLabel,
      subValue: (
        <span className={cn("font-mono tabular-nums", effectiveShadowPnl > 0 ? "text-bull" : effectiveShadowPnl < 0 ? "text-bear" : "text-muted-foreground")}>
          {`${shadowPips >= 0 ? "+" : ""}${shadowPips.toFixed(1)}p | ${formatCurrency(effectiveShadowPnl)}`}
        </span>
      ),
      tone: "default" as const,
    },
    {
      id: "planned-sl",
      label: isVi ? "SL kế hoạch" : "Planned SL",
      value: trade.sl && trade.sl > 0 ? trade.sl.toFixed(decimals) : (isVi ? "Không đặt" : "None"),
      subValue: trade.sl && trade.sl > 0 ? `${slPips.toFixed(1)}p` : undefined,
      tone: "muted" as const,
    },
  ];
}

export function computeDialogDeltaPresentation(params: {
  isProtective: boolean;
  isRevenge: boolean;
  effectiveRule: ShadowTradeComparison["ruleViolated"];
  effectiveDeltaPnl: number;
  isVi: boolean;
}): {
  deltaTone: "emerald" | "rose" | "zinc";
  deltaBadgeLabel: string;
  displayDeltaPnlStr: string;
  row3Title: string;
  row3StatusLabel: string;
} {
  const { isProtective, isRevenge, effectiveRule, effectiveDeltaPnl, isVi } = params;

  if (isProtective) {
    return {
      deltaTone: "emerald",
      deltaBadgeLabel: isVi ? "Bảo toàn:" : "Saved:",
      displayDeltaPnlStr: `+${formatCurrency(Math.abs(effectiveDeltaPnl))}`,
      row3Title: isVi ? "3. Lợi thế tạo ra (Alpha)" : "3. Trader Alpha (Saved)",
      row3StatusLabel: isVi ? "Bảo toàn (Thắng)" : "Saved",
    };
  }

  if (isRevenge) {
    if (effectiveDeltaPnl > 0) {
      return {
        deltaTone: "emerald",
        deltaBadgeLabel: isVi ? "Bảo toàn:" : "Saved:",
        displayDeltaPnlStr: `+${formatCurrency(effectiveDeltaPnl)}`,
        row3Title: isVi ? "3. Tiết kiệm do bỏ lệnh" : "3. Saved via Discipline",
        row3StatusLabel: isVi ? "Bảo toàn" : "Saved",
      };
    } else if (effectiveDeltaPnl < 0) {
      return {
        deltaTone: "rose",
        deltaBadgeLabel: isVi ? "Bỏ lệnh kỷ luật:" : "Skipped Lucky Win:",
        displayDeltaPnlStr: formatCurrency(effectiveDeltaPnl),
        row3Title: isVi ? "3. Delta-PnL (Kỷ luật)" : "3. Delta-PnL (Discipline)",
        row3StatusLabel: isVi ? "Bỏ qua" : "Skipped",
      };
    }
    return {
      deltaTone: "zinc",
      deltaBadgeLabel: "Delta-PnL:",
      displayDeltaPnlStr: "$0.00",
      row3Title: "3. Delta-PnL",
      row3StatusLabel: isVi ? "Tuân thủ" : "Disciplined",
    };
  }

  if (effectiveRule === "EarlyExit") {
    if (effectiveDeltaPnl < 0) {
      // From Counterfactual (actualPnl - shadowPnl): Negative missed profit
      return {
        deltaTone: "rose",
        deltaBadgeLabel: isVi ? "Bỏ lỡ:" : "Missed:",
        displayDeltaPnlStr: formatCurrency(effectiveDeltaPnl),
        row3Title: isVi ? "3. Lợi nhuận bỏ lỡ (Leak)" : "3. Missed Profit (Leak)",
        row3StatusLabel: isVi ? "Bỏ lỡ" : "Leak",
      };
    } else {
      // From Heuristic (shadowPnl - actualPnl): Positive potential profit
      return {
        deltaTone: "emerald",
        deltaBadgeLabel: isVi ? "Tiềm năng:" : "Potential:",
        displayDeltaPnlStr: `+${formatCurrency(effectiveDeltaPnl)}`,
        row3Title: isVi ? "3. Tiềm năng đạt TP" : "3. Potential Target Delta",
        row3StatusLabel: isVi ? "Tiềm năng" : "Potential",
      };
    }
  }

  if (effectiveRule === "Anchoring") {
    return {
      deltaTone: "emerald",
      deltaBadgeLabel: isVi ? "Bảo toàn SL:" : "Hard SL Saved:",
      displayDeltaPnlStr: `+${formatCurrency(Math.abs(effectiveDeltaPnl))}`,
      row3Title: isVi ? "3. Tiết kiệm nếu cắt tại SL" : "3. Preserved via Hard SL",
      row3StatusLabel: isVi ? "Bảo toàn" : "Preserved",
    };
  }

  if (effectiveDeltaPnl > 0) {
    return {
      deltaTone: "emerald",
      deltaBadgeLabel: "Delta-PnL:",
      displayDeltaPnlStr: `+${formatCurrency(effectiveDeltaPnl)}`,
      row3Title: "3. Delta-PnL",
      row3StatusLabel: isVi ? "Lợi thế" : "Surplus",
    };
  } else if (effectiveDeltaPnl < 0) {
    return {
      deltaTone: "rose",
      deltaBadgeLabel: isVi ? "Bỏ lỡ:" : "Delta-PnL:",
      displayDeltaPnlStr: formatCurrency(effectiveDeltaPnl),
      row3Title: "3. Delta-PnL",
      row3StatusLabel: isVi ? "Bỏ lỡ" : "Leak",
    };
  }

  return {
    deltaTone: "zinc",
    deltaBadgeLabel: "Delta-PnL:",
    displayDeltaPnlStr: "$0.00",
    row3Title: "3. Delta-PnL",
    row3StatusLabel: isVi ? "Tuân thủ" : "Disciplined",
  };
}
