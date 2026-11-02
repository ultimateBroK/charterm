"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import type { ShadowTradeComparison } from "@/lib/desk/behavioral-bias-engine";
import type { MarketCounterfactualOutcome } from "@/lib/desk/market-counterfactual";
import type { TradeJournalEntry } from "@/lib/desk/trade-journal-storage";
import { useI18n } from "@/lib/i18n";
import {
  Scale,
  Brain,
  TrendingUp,
  TrendingDown,
  Clock,
  Target,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  BarChart3,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  X,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface ShadowTradeInspectionDialogProps {
  trade: Mt5HistoryTrade | null;
  comparison: ShadowTradeComparison | null;
  journalEntry?: TradeJournalEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShadowTradeInspectionDialog({
  trade,
  comparison,
  journalEntry,
  open,
  onOpenChange,
}: ShadowTradeInspectionDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [loadingChart, setLoadingChart] = useState(false);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [chartError, setChartError] = useState<string | null>(null);
  const [chartMeta, setChartMeta] = useState<{
    barSource?: string;
    resolvedOpenTimeUtc?: string;
    resolvedCloseTimeUtc?: string;
  } | null>(null);
  const [counterfactual, setCounterfactual] = useState<MarketCounterfactualOutcome | null>(null);
  const [copied, setCopied] = useState(false);
  const [isFullscreenChart, setIsFullscreenChart] = useState(false);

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

  // Fetch SVG candle chart from backend
  const fetchChart = useCallback(async () => {
    if (!trade) return;
    setLoadingChart(true);
    setChartError(null);

    try {
      const params = new URLSearchParams({
        ticket: String(trade.ticket),
        symbol: trade.symbol,
        type: trade.type,
        openPrice: String(trade.openPrice),
        closePrice: String(trade.closePrice || trade.openPrice),
        sl: String(trade.sl || 0),
        tp: String(trade.tp || 0),
        volume: String(trade.volume),
        profit: String(trade.profit),
        openTime: trade.openTime || "",
        closeTime: trade.closeTime || "",
        format: "json",
      });

      const res = await fetch(`/api/mt5/trade-chart?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Failed to generate chart`);
      }
      const data = await res.json();
      if (!data.success || !data.svg) {
        throw new Error(data.error || "Failed to generate SVG chart");
      }
      setSvgContent(data.svg);
      if (data.resolvedOpenTimeUtc) {
        setChartMeta({
          barSource: data.barSource,
          resolvedOpenTimeUtc: data.resolvedOpenTimeUtc,
          resolvedCloseTimeUtc: data.resolvedCloseTimeUtc,
        });
      }
      if (data.counterfactual) {
        setCounterfactual(data.counterfactual);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setChartError(msg || "Lỗi tải biểu đồ nến M30");
    } finally {
      setLoadingChart(false);
    }
  }, [trade]);

  useEffect(() => {
    if (open && trade) {
      setSvgContent(null);
      setChartMeta(null);
      setCounterfactual(null);
      setChartError(null);
      fetchChart();
    } else {
      setSvgContent(null);
      setChartMeta(null);
      setCounterfactual(null);
      setChartError(null);
    }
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
    return getShadowTargetNumeric(trade, comparison);
  }, [trade, comparison, isProtective, counterfactual]);

  const shadowTargetLabel = useMemo(() => {
    if (!trade || !comparison) return "";
    if (isProtective && counterfactual) {
      return `SL: ${counterfactual.shadowExitPrice.toFixed(decimals)}`;
    }
    return getShadowTargetLabel(trade, comparison, decimals);
  }, [trade, comparison, decimals, isProtective, counterfactual]);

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
    if (counterfactual?.pipsDifference !== undefined) {
      return counterfactual.pipsDifference;
    }
    return Number((shadowPips - actualPips).toFixed(1));
  }, [trade, comparison, isEntryViolation, counterfactual, shadowPips, actualPips]);

  const slPips = useMemo(() => {
    if (!trade || !trade.sl || trade.sl <= 0) return 0;
    return computePipDelta(trade.symbol, trade.openPrice, trade.sl, trade.type);
  }, [trade]);

  const progressPercent = useMemo(() => {
    if (!trade || !comparison) return 0;
    if (isProtective) return 100;
    if (comparison.ruleViolated === "Revenge") return 0;
    const potentialMove = Math.abs(shadowTargetNum - trade.openPrice);
    if (potentialMove <= 0) return 0;
    const actualCaptured = trade.type === "BUY"
      ? (trade.closePrice - trade.openPrice)
      : (trade.openPrice - trade.closePrice);
    return Math.max(0, Math.min(100, (actualCaptured / potentialMove) * 100));
  }, [trade, comparison, isProtective, shadowTargetNum]);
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
    const lines = [
      `# Phân Tích Chi Tiết Lệnh & Đối Soát Shadow Account`,
      `Lệnh: #${trade.ticket} ${trade.symbol} (${trade.type} ${trade.volume} Lot)`,
      `Thời gian: ${displayOpenTime ? formatDateString(displayOpenTime) : "N/A"} ➔ ${formatDateString(displayCloseTime)}`,
      `- PnL Thực tế: ${formatMoney(comparison.actualPnl)} (Giá đóng: ${trade.closePrice.toFixed(decimals)}, Giữ: ${comparison.actualDurationMin}m, ${actualPips >= 0 ? "+" : ""}${actualPips.toFixed(1)} pips)`,
      `- PnL Kỷ luật Shadow: ${formatMoney(effectiveShadowPnl)} (Mục tiêu: ${shadowTargetLabel}, Chuẩn: ${comparison.shadowDurationMin}m, ${shadowPips >= 0 ? "+" : ""}${shadowPips.toFixed(1)} pips)`,
      `- Delta-PnL Chênh lệch: ${displayDeltaPnlStr} (${deltaPips >= 0 ? `+` : ""}${deltaPips.toFixed(1)} pips)`,
      `- Quy tắc áp dụng: ${ruleText}`,
      ``,
      `## 2. Đánh Giá Thiên Vị Tâm Lý`,
      `- Vi phạm: ${comparison.ruleViolated || "Không có (Tuân thủ kỷ luật)"}`,
      `- Tỷ lệ đạt mục tiêu TP: ${progressPercent.toFixed(1)}%`,
      `- Giải trình tâm lý: ${isVi ? comparison.reasonVi : comparison.reasonEn}`,
      ...(journalEntry?.notes ? [`- Ghi chú nhật ký: "${journalEntry.notes}"`] : []),
    ];

    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!trade || !comparison) return null;

  const isWinner = comparison.actualPnl > 0;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "w-[96vw] max-w-[96vw] sm:max-w-[96vw] flex flex-col p-0 border border-border/80 bg-background/98 dark:bg-black/98 backdrop-blur-2xl rounded-2xl shadow-2xl overflow-hidden text-foreground transition-all duration-300",
          isFullscreenChart
            ? "xl:max-w-[98vw] h-[95vh] max-h-[96vh]"
            : "xl:max-w-7xl h-[90vh] max-h-[92vh]"
        )}
      >
        <DialogTitle className="sr-only">
          {isVi ? "Chi tiết đối soát lệnh" : "Shadow Trade Inspection"} #{trade.ticket}
        </DialogTitle>

        {/* ── Institutional Cockpit Banner (Header) ── */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border/40 bg-muted/30 shrink-0 gap-4 flex-wrap lg:flex-nowrap">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-lg border shrink-0",
                deltaTone === "emerald"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  : deltaTone === "rose"
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                  : "bg-muted/40 border-border/60 text-muted-foreground"
              )}
            >
              <Scale className="h-4 w-4" />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono text-muted-foreground">#{trade.ticket}</span>
              <span className="text-sm font-bold text-foreground font-mono tracking-tight">{trade.symbol}</span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border",
                  trade.type === "BUY"
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                )}
              >
                {trade.type} {trade.volume} Lot
              </span>
              <RuleViolatedBadge rule={effectiveRule} isVi={isVi} />
            </div>
          </div>

          {/* Center: Execution Timing */}
          <div className="hidden md:flex items-center gap-2 text-xs font-mono text-muted-foreground bg-muted/40 px-3 py-1 rounded-md border border-border/50">
            <Clock className="h-3.5 w-3.5 text-muted-foreground/70" />
            <span>{displayOpenTime ? formatDateString(displayOpenTime) : "N/A"}</span>
            <span className="text-muted-foreground/50">➔</span>
            <span>{formatDateString(displayCloseTime)}</span>
            <span className="text-muted-foreground/80 ml-1">
              ({comparison.actualDurationMin}m {isVi ? "thực tế" : "hold"}
              {comparison.shadowDurationMin !== comparison.actualDurationMin && (
                <span className="text-muted-foreground"> / {comparison.shadowDurationMin}m {isVi ? "chuẩn" : "rule"}</span>
              )}
              )
            </span>
          </div>

          {/* Right: Delta Badge + Actions + Close */}
          <div className="flex items-center gap-2.5">
            {/* High-visibility Delta-PnL Badge */}
            <div
              className={cn(
                "px-3 py-1 rounded-lg border font-mono font-bold text-xs tracking-tight flex items-center gap-1.5",
                deltaTone === "emerald"
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                  : deltaTone === "rose"
                  ? "bg-rose-500/15 border-rose-500/40 text-rose-400"
                  : "bg-muted/40 border-border/60 text-muted-foreground"
              )}
            >
              <span>{deltaBadgeLabel}</span>
              <span>{displayDeltaPnlStr}</span>
              <span className="text-[10px] font-normal opacity-80">
                ({deltaPips >= 0 ? `+${deltaPips.toFixed(1)}` : deltaPips.toFixed(1)}p)
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyAnalysis}
              className="h-8 px-2.5 border-border/60 bg-muted/30 text-xs text-foreground/90 hover:text-emerald-400 hover:border-emerald-500/40 hover:bg-muted/60"
            >
              {copied ? <Check className="h-3.5 w-3.5 mr-1.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
              {copied ? (isVi ? "Đã chép" : "Copied") : (isVi ? "Sao chép đối soát" : "Copy Audit")}
            </Button>

            <DialogClose asChild>
              <button
                type="button"
                className="h-8 w-8 rounded-lg border border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground hover:bg-muted/60 flex items-center justify-center transition-colors"
              >
                <X className="h-4 w-4" />
                <span className="sr-only">Close</span>
              </button>
            </DialogClose>
          </div>
        </div>

        {/* ── 2-Column Institutional Cockpit Body ── */}
        <div className={cn(
          "grid grid-cols-1 gap-5 p-5 min-h-0 flex-1 overflow-y-auto",
          isFullscreenChart ? "lg:grid-cols-1" : "lg:grid-cols-12 lg:overflow-hidden"
        )}>
          {/* ══════════════════════════════════════════════════════════════
              LEFT COLUMN: High-Res 16:9 Candlestick Canvas & Delta Track
              ══════════════════════════════════════════════════════════════ */}
          <div className={cn(
            "flex flex-col h-auto lg:h-full lg:min-h-0 gap-3 shrink-0 lg:shrink",
            isFullscreenChart ? "col-span-1 lg:col-span-1" : "lg:col-span-7 xl:col-span-8"
          )}>
            {/* Top Bar: Replay Title + 4 Benchmark Price Chips */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 flex-wrap">
                <BarChart3 className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider font-mono">
                  {trade.symbol} M30 Candlestick Review
                </span>
                {chartMeta?.barSource && (
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-mono font-medium border",
                      chartMeta.barSource === "gate"
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : chartMeta.barSource === "mt"
                        ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                        : "bg-muted/50 text-muted-foreground border-border/50"
                    )}
                  >
                    {chartMeta.barSource === "gate"
                      ? "Gate TradFi M30 (Live Market Feed)"
                      : chartMeta.barSource === "mt"
                      ? "MT5 Server Feed (M30)"
                      : isVi
                      ? "Nến Tái Hiện Lịch Sử (M30)"
                      : "Synthetic M30 Replay"}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Chip 1: Entry */}
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 text-[11px] font-mono text-cyan-300">
                  <span className="h-2 w-2 rounded-full bg-cyan-400" />
                  <span>Entry: <b className="text-cyan-100">{trade.openPrice.toFixed(decimals)}</b></span>
                </div>

                {/* Chip 2: Actual Exit */}
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-rose-500/30 bg-rose-500/10 text-[11px] font-mono text-rose-300">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  <span>
                    Actual Exit: <b className="text-rose-100">{trade.closePrice.toFixed(decimals)}</b>
                    {" "}<span className="text-[10px] text-muted-foreground">({actualPips >= 0 ? "+" : ""}{actualPips.toFixed(1)}p | {formatMoney(trade.profit)})</span>
                  </span>
                </div>

                {/* Chip 3: Shadow Target / Benchmark */}
                <div className={cn(
                  "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-mono",
                  isProtective
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                )}>
                  <span className={cn("h-2 w-2 rounded-full", isProtective ? "bg-rose-500" : "bg-emerald-400")} />
                  <span>
                    {isProtective ? "Shadow (SL Hit): " : "Shadow Target: "}
                    <b className={isProtective ? "text-rose-100" : "text-emerald-100"}>{shadowTargetLabel}</b>
                    {" "}<span className="text-[10px] text-muted-foreground">({shadowPips >= 0 ? "+" : ""}{shadowPips.toFixed(1)}p | {formatMoney(effectiveShadowPnl)})</span>
                  </span>
                </div>
                {/* Chip 4: Planned SL */}
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-border/60 bg-muted/40 text-[11px] font-mono text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/60" />
                  <span>
                    SL: <b className="text-foreground">{trade.sl && trade.sl > 0 ? trade.sl.toFixed(decimals) : "None"}</b>
                    {trade.sl && trade.sl > 0 && <span className="text-[10px] text-muted-foreground/70"> ({slPips.toFixed(1)}p)</span>}
                  </span>
                </div>

                {/* Fullscreen / Maximize Toggle Button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFullscreenChart((prev) => !prev)}
                  className="h-7 px-2.5 text-[11px] font-mono border-border/60 bg-muted/40 text-foreground hover:bg-emerald-500/15 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors shadow-xs"
                  title={isFullscreenChart ? (isVi ? "Thu nhỏ về 2 cột" : "Exit full frame") : (isVi ? "Mở rộng full khung biểu đồ" : "Maximize chart")}
                >
                  {isFullscreenChart ? <Minimize2 className="h-3 w-3 mr-1" /> : <Maximize2 className="h-3 w-3 mr-1" />}
                  <span>{isFullscreenChart ? (isVi ? "Thu nhỏ" : "Split View") : (isVi ? "Full khung" : "Full Frame")}</span>
                </Button>

                {/* Reload Button */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={fetchChart}
                  className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted/50"
                >
                  <RefreshCw className={cn("h-3 w-3 mr-1", loadingChart && "animate-spin")} />
                  {isVi ? "Tải lại" : "Reload"}
                </Button>
              </div>
            </div>

            {/* Candlestick Canvas (Native 16:9 Vector SVG Container) */}
            <div className={cn(
              "w-full rounded-2xl border border-border/40 bg-black relative flex items-center justify-center overflow-hidden shadow-inner shrink-0 lg:shrink transition-all duration-300",
              isFullscreenChart
                ? "h-[540px] sm:h-[620px] lg:h-auto lg:flex-1 lg:min-h-[580px]"
                : "h-[360px] sm:h-[420px] lg:h-auto lg:flex-1 lg:min-h-[380px]"
            )}>
              {loadingChart && (
                <div className="flex flex-col items-center gap-2 p-8 text-muted-foreground text-xs">
                  <RefreshCw className="h-5 w-5 animate-spin text-emerald-400" />
                  <span>{isVi ? "Đang kết xuất biểu đồ nến M30 và các mức giá đối soát..." : "Rendering M30 candlestick review..."}</span>
                </div>
              )}

              {chartError && !loadingChart && (
                <div className="flex flex-col items-center gap-2 p-8 text-muted-foreground text-xs text-center max-w-md">
                  <AlertTriangle className="h-5 w-5 text-amber-400" />
                  <span>{chartError}</span>
                  <div className="w-full mt-2 p-3 rounded-lg bg-muted/40 border border-border/60 text-left font-mono text-[11px] space-y-1">
                    <div className="text-foreground font-semibold">{isVi ? "Tóm tắt mức giá đối chiếu:" : "Price level summary:"}</div>
                    <div className="flex justify-between"><span>Entry:</span> <span className="text-cyan-400">{trade.openPrice.toFixed(decimals)}</span></div>
                    <div className="flex justify-between"><span>Actual Close:</span> <span className="text-rose-400">{trade.closePrice.toFixed(decimals)}</span></div>
                    {trade.sl && <div className="flex justify-between"><span>Planned SL:</span> <span className="text-muted-foreground">{trade.sl.toFixed(decimals)}</span></div>}
                    {trade.tp && <div className="flex justify-between"><span>Planned TP:</span> <span className="text-emerald-400">{trade.tp.toFixed(decimals)}</span></div>}
                  </div>
                </div>
              )}

              {svgContent && !loadingChart && (
                <div
                  className="w-full h-full flex items-center justify-center overflow-hidden [&_svg]:w-full [&_svg]:h-full [&_svg]:block"
                  dangerouslySetInnerHTML={{ __html: svgContent }}
                />
              )}
            </div>

            {/* Execution Delta Visualizer */}
            <div className="glass-surface rounded-2xl border border-border/40 p-3.5 sm:p-4 space-y-2.5 shrink-0 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground/90 font-mono">
                    {isProtective
                      ? (isVi ? "Thước Đo Bảo Toàn Vốn (Protective Capital Track)" : "Protective Capital Preservation Track")
                      : (isVi ? "Thước Đo Tiến Độ Ăn Sóng (Execution Delta Track)" : "Execution Delta Track")}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-muted-foreground">
                  {isProtective ? (
                    <span className="text-emerald-400 font-bold">
                      {isVi ? "Cứu tài khoản khỏi dính SL" : "Saved from SL"}
                    </span>
                  ) : (
                    <>
                      {isVi ? "Tiến độ đạt: " : "Captured: "}
                      <span className={progressPercent > 50 ? "text-emerald-400" : "text-amber-400"}>
                        {progressPercent.toFixed(1)}%
                      </span>
                      {isVi ? " mục tiêu kế hoạch" : " of target range"}
                    </>
                  )}
                </span>
              </div>
              {/* Progress Track */}
              <div className="relative pt-6 pb-5">
                {/* Actual Exit Marker pin (ABOVE track) */}
                <div
                  className="absolute top-0 -translate-x-1/2 flex flex-col items-center text-[10px] font-mono pointer-events-none"
                  style={{ left: `${Math.max(4, Math.min(96, progressPercent))}%` }}
                >
                  <span className="font-bold text-amber-400 whitespace-nowrap">
                    ▲ {progressPercent.toFixed(1)}% Exit
                  </span>
                  <span className="text-muted-foreground whitespace-nowrap text-[9px]">{trade.closePrice.toFixed(decimals)}</span>
                </div>

                {/* Background track bar */}
                <div className="h-2.5 w-full rounded-full bg-muted/60 overflow-hidden relative border border-border/40">
                  <div
                    className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-cyan-500 via-emerald-500 to-emerald-400"
                    style={{ width: `${Math.max(2, Math.min(100, progressPercent))}%` }}
                  />
                </div>

                {/* Markers (BELOW track) */}
                <div className="absolute bottom-0 left-0 flex items-center gap-1 text-[10px] font-mono text-cyan-400">
                  <span className="font-bold">Entry:</span>
                  <span className="text-muted-foreground">{trade.openPrice.toFixed(decimals)}</span>
                </div>

                <div className="absolute bottom-0 right-0 flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                  <span className="font-bold">Target TP:</span>
                  <span className="text-muted-foreground">{shadowTargetLabel}</span>
                </div>
              </div>
              {/* Quantitative commentary note */}
              <div className="p-2.5 rounded-lg border border-border/60 bg-muted/30 text-xs text-foreground/90 leading-relaxed font-sans">
                {isProtective && (
                  <span className="text-emerald-300 font-medium">
                    {isVi
                      ? (counterfactual?.explanationVi || `Trader chốt lời tại ${trade.closePrice.toFixed(decimals)} trước khi thị trường đảo chiều cắn SL ${shadowTargetLabel}. Bạn đã giữ được ${formatMoney(trade.profit)} tiền lãi và cứu tài khoản khỏi khoản lỗ ${formatMoney(Math.abs(effectiveShadowPnl))} (Outperform Shadow +${formatMoney(effectiveDeltaPnl)}).`)
                      : (counterfactual?.explanationEn || `Trader took profit at ${trade.closePrice.toFixed(decimals)} before market reversed and triggered SL at ${shadowTargetLabel}. Capital preserved with +${formatMoney(trade.profit)} profit, saving -$${formatMoney(Math.abs(effectiveShadowPnl))} loss (Outperformed Shadow by +${formatMoney(effectiveDeltaPnl)}).`)}
                  </span>
                )}
                {!isProtective && comparison.ruleViolated === "EarlyExit" && (
                  <span>
                    {isVi
                      ? `Trader đóng lệnh ở ${progressPercent.toFixed(1)}% biên độ, để rơi ${(100 - progressPercent).toFixed(1)}% lợi nhuận tiềm năng (+${deltaPips >= 0 ? deltaPips.toFixed(1) : "0.0"} pips / +${formatMoney(comparison.deltaPnl)}) do thoát non trước khi giá chạm mục tiêu thanh khoản.`
                      : `Trader exited position at ${progressPercent.toFixed(1)}% of planned range, leaving ${(100 - progressPercent).toFixed(1)}% potential profit (+${deltaPips >= 0 ? deltaPips.toFixed(1) : "0.0"} pips / +${formatMoney(comparison.deltaPnl)}) on the table due to premature manual closure.`}
                  </span>
                )}
                {comparison.ruleViolated === "Revenge" && (
                  <span>
                    {isVi
                      ? `Lệnh mở vội vã chỉ ít phút sau khi lệnh trước dính SL. Kỷ luật Shadow Benchmark loại bỏ lệnh này giúp bảo toàn ${formatMoney(Math.abs(comparison.actualPnl))} vốn rủi ro.`
                      : `Impulsive re-entry initiated shortly following a stop loss. Disciplined shadow rule skipped this trade, preserving ${formatMoney(Math.abs(comparison.actualPnl))} in capital.`}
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
                      ? "Lệnh được thực thi kỷ luật và đóng đúng kế hoạch TP/SL định sẵn. Không phát hiện vi phạm tâm lý."
                      : "Trade executed strictly to plan and closed at defined parameters. Zero behavioral violations detected."}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════
              RIGHT COLUMN: Forensic Behavioral Intel & Prescription Dossier
              ══════════════════════════════════════════════════════════════ */}
          {!isFullscreenChart && (
            <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-4 overflow-visible lg:overflow-y-auto pr-1 shrink-0 lg:shrink">
              {/* 1. Comparative Execution Table */}
              <div className="glass-surface rounded-2xl border border-border/40 overflow-hidden shadow-xs shrink-0">
                <div className="px-4 py-2.5 border-b border-border/40 bg-muted/40 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground/90 font-mono">
                    {isVi ? "Bảng Đối Soát Chi Tiết" : "Comparative Execution Audit"}
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    Actual vs Shadow
                  </span>
                </div>
                <div className="divide-y divide-border/25 text-xs font-mono">
                  <div className="p-3 grid grid-cols-12 items-center gap-2 hover:bg-muted/30 transition-colors">
                    <div className="col-span-5 text-muted-foreground font-sans">
                      {isVi ? "1. Thực tế (Actual)" : "1. Actual Execution"}
                    </div>
                    <div className="col-span-7 flex items-center justify-between">
                      <span className={cn("font-bold tabular-nums", isWinner ? "text-emerald-400" : "text-rose-400")}>
                        {formatMoney(comparison.actualPnl)}
                      </span>
                      <span className="text-foreground/90 tabular-nums font-semibold">
                        {trade.closePrice.toFixed(decimals)}
                      </span>
                      <span className="text-muted-foreground tabular-nums text-[11px]">
                        {comparison.actualDurationMin}m
                      </span>
                    </div>
                  </div>

                  {/* Row 2: Shadow */}
                  <div className={cn(
                    "p-3 grid grid-cols-12 items-center gap-2 hover:bg-muted/30 transition-colors",
                    isProtective ? "bg-rose-500/[0.04]" : "bg-emerald-500/[0.02]"
                  )}>
                    <div className={cn("col-span-5 font-sans font-medium", isProtective ? "text-rose-400" : "text-emerald-400")}>
                      {isVi
                        ? (isProtective ? "2. Shadow thực tế (Dính SL)" : "2. Kỷ luật (Shadow)")
                        : (isProtective ? "2. Shadow (SL Hit)" : "2. Shadow Target")}
                    </div>
                    <div className="col-span-7 flex items-center justify-between">
                      <span className={cn("font-bold tabular-nums", isProtective ? "text-rose-400" : "text-emerald-400")}>
                        {formatMoney(effectiveShadowPnl)}
                      </span>
                      <span className={cn("tabular-nums font-semibold", isProtective ? "text-rose-300" : "text-emerald-400")}>
                        {shadowTargetLabel}
                      </span>
                      <span className="text-muted-foreground tabular-nums text-[11px]">
                        {comparison.shadowDurationMin}m
                      </span>
                    </div>
                  </div>

                  {/* Row 3: Delta-PnL */}
                  <div className="p-3 grid grid-cols-12 items-center gap-2 hover:bg-muted/30 transition-colors bg-cyan-500/[0.03]">
                    <div className="col-span-5 text-cyan-400 font-sans font-semibold">
                      {isVi ? (isProtective ? "3. Lợi thế tạo ra (Alpha)" : "3. Delta-PnL") : "3. Delta-PnL"}
                    </div>
                    <div className="col-span-7 flex items-center justify-between">
                      <span
                        className={cn(
                          "font-bold tabular-nums text-sm",
                          deltaTone === "emerald" ? "text-emerald-400" : deltaTone === "rose" ? "text-rose-400" : "text-muted-foreground"
                        )}
                      >
                        {displayDeltaPnlStr}
                      </span>
                      <span className="text-cyan-400 tabular-nums font-semibold text-xs">
                        {deltaPips >= 0 ? `+${deltaPips.toFixed(1)}p` : `${deltaPips.toFixed(1)}p`}
                      </span>
                      <span className="text-[10px] uppercase font-sans text-muted-foreground">
                        {row3StatusLabel}
                      </span>
                    </div>
                  </div>
                  {/* Row 4: Rule */}
                  <div className="p-3 grid grid-cols-12 items-center gap-2 hover:bg-muted/30 transition-colors">
                    <div className="col-span-5 text-muted-foreground font-sans">
                      {isVi ? "4. Quy tắc kỷ luật" : "4. Discipline Rule"}
                    </div>
                    <div className="col-span-7 text-foreground/90 font-sans text-[11px] leading-snug">
                      {ruleText}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Behavioral Forensic Audit Card */}
              <div className="glass-surface rounded-2xl border border-purple-500/25 bg-purple-500/5 p-4 space-y-3 shadow-xs shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Brain className="h-4 w-4 text-purple-400" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-purple-200 font-mono">
                      {isVi ? "Khám Nghiệm Thiên Vị Tâm Lý" : "Behavioral Forensic Audit"}
                    </span>
                  </div>
                  <RuleViolatedBadge rule={effectiveRule} isVi={isVi} />
                </div>

                {/* Quantitative metrics row */}
                <div className="grid grid-cols-3 gap-2 py-1 text-center font-mono">
                  <div className="p-2 rounded-lg bg-muted/40 border border-border/50">
                    <div className="text-[10px] text-muted-foreground uppercase font-sans">{isVi ? "Tiến độ TP" : "TP Progress"}</div>
                    <div className={cn("text-sm font-bold mt-0.5", isProtective ? "text-emerald-400" : "text-foreground")}>
                      {isProtective ? "SAVED" : `${progressPercent.toFixed(1)}%`}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/40 border border-border/50">
                    <div className="text-[10px] text-muted-foreground uppercase font-sans">{isVi ? "Delta Pips" : "Delta Pips"}</div>
                    <div className={cn("text-sm font-bold mt-0.5", deltaPips >= 0 ? "text-emerald-400" : "text-rose-400")}>
                      {deltaPips >= 0 ? `+${deltaPips.toFixed(1)}` : deltaPips.toFixed(1)}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/40 border border-border/50">
                    <div className="text-[10px] text-muted-foreground uppercase font-sans">{isVi ? "Thời gian" : "Hold Ratio"}</div>
                    <div className="text-xs font-bold text-foreground mt-1">{comparison.actualDurationMin}m / {comparison.shadowDurationMin}m</div>
                  </div>
                </div>

                {/* Diagnostic Narrative */}
                <div className="space-y-1.5 text-xs">
                  <div className="text-[11px] font-semibold text-purple-300 font-sans">
                    {isVi ? "Cội Nguồn Tâm Lý Tài Chính Học Hành Vi:" : "Behavioral Finance Root Cause:"}
                  </div>
                  <p className="leading-relaxed font-sans text-foreground/90 text-[11px]">
                    {isProtective
                      ? (isVi ? counterfactual?.explanationVi : counterfactual?.explanationEn)
                      : (isVi ? comparison.reasonVi : comparison.reasonEn)}
                  </p>
                  {journalEntry?.notes && (
                    <div className="mt-2 pt-2 border-t border-purple-500/20 text-muted-foreground text-[11px]">
                      <span className="font-semibold text-foreground/90">{isVi ? "Ghi chú nhật ký trader:" : "Trader Journal Notes:"} </span>
                      <span className="italic text-foreground/80">"{journalEntry.notes}"</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Actionable Prescription Dossier */}
              <div className="glass-surface rounded-2xl border border-border/40 p-4 space-y-3 shadow-xs shrink-0">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-emerald-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground/90 font-mono">
                    {isVi ? "Kế Hoạch Khắc Phục Thực Chiến" : "Actionable Prescription"}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-lg border border-border/50 bg-muted/30 space-y-1">
                    <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {isVi ? "1. Không Can Thiệp Sớm (Set & Forget)" : "1. Predefined Execution (Set & Forget)"}
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-normal font-sans">
                      {isVi
                        ? "Cài sẵn SL/TP tự động theo phân tích H1/M30 và rời màn hình biểu đồ M1/M5 để tránh bị cảm xúc vi mô chi phối."
                        : "Pre-set hard SL/TP on higher timeframe structure and avoid micro-managing on M1/M5 noise."}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg border border-border/50 bg-muted/30 space-y-1">
                    <div className="font-semibold text-cyan-400 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                      {isVi ? "2. Chốt Lời Bán Phần (1R Partials + BE)" : "2. 1R Partials + Breakeven Runner"}
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-normal font-sans">
                      {isVi
                        ? "Khi giá đạt 1R, chốt 50% khối lượng và dời SL về hòa vốn. Cho 50% còn lại chạy tự do đến TP2."
                        : "Take 50% off at 1R, move SL to breakeven, and let the remaining position target major liquidity."}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg border border-border/50 bg-muted/30 space-y-1">
                    <div className="font-semibold text-amber-400 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      {isVi ? "3. Cooldown 15 Phút Sau Lệnh Dính SL" : "3. 15-Minute Post-Loss Cooldown"}
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-normal font-sans">
                      {isVi
                        ? "Bắt buộc rời màn hình tối thiểu 15 phút sau bất kỳ lệnh cắt lỗ nào để thanh lọc dopamine và tránh đánh phục thù."
                        : "Mandatory 15-minute screen cooldown following any stopped-out trade to prevent revenge re-entries."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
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
      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
        {isVi ? "KỶ LUẬT" : "DISCIPLINED"}
      </span>
    );
  }

  const map = {
    ProtectiveExit: {
      labelVi: "BẢO TOÀN VỐN",
      labelEn: "PROTECTIVE EXIT",
      cls: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
    },
    Revenge: {
      labelVi: "ĐÁNH PHỤC THÙ",
      labelEn: "REVENGE TRADE",
      cls: "bg-rose-500/20 text-rose-300 border border-rose-500/30",
    },
    EarlyExit: {
      labelVi: "CHỐT NON",
      labelEn: "EARLY EXIT",
      cls: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    },
    FOMO: {
      labelVi: "ĐUỔI GIÁ (FOMO)",
      labelEn: "FOMO ENTRY",
      cls: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
    },
    Disposition: {
      labelVi: "GỒNG LỖ DÀI HẠN",
      labelEn: "DISPOSITION (RUNAWAY)",
      cls: "bg-purple-500/20 text-purple-300 border-purple-500/30",
    },
    Anchoring: {
      labelVi: "NEO GIÁ / CHỐI BỎ SL",
      labelEn: "ANCHORING BIAS",
      cls: "bg-orange-500/20 text-orange-300 border-orange-500/30",
    },
  };

  const item = map[rule];
  return (
    <span className={cn("px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border", item.cls)}>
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

function getShadowTargetLabel(trade: Mt5HistoryTrade, comp: ShadowTradeComparison, decimals: number): string {
  if (comp.ruleViolated === "Revenge") {
    return "Skipped (Bỏ lệnh)";
  }
  const num = getShadowTargetNumeric(trade, comp);
  return num.toFixed(decimals);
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

export function formatDateString(str?: string | null): string {
  if (!str) return "N/A";
  try {
    const trimmed = str.trim();
    // String with explicit UTC Z or offset
    if (trimmed.includes("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
      }
    }
    // Naive MT5 broker time without timezone (e.g. "2026-10-28T12:16:12" or "2026-10-28 12:16:12")
    // Standard MT5 broker server offset is UTC+3 (EEST summer) / UTC+2 (EET winter)
    const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
    if (match) {
      const [, y, m, d, hh, mm, ss] = match.map((v) => parseInt(v, 10));
      // Fallback: subtract 3 hours to convert MT5 broker server time to UTC
      const utcMs = Date.UTC(y, m - 1, d, hh, mm, ss) - 3 * 3600 * 1000;
      const dateObj = new Date(utcMs);
      return dateObj.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
    }
    const d = new Date(trimmed);
    if (isNaN(d.getTime())) return str;
    return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
  } catch {
    return str;
  }
}

function formatMoney(amount: number): string {
  if (amount < 0) {
    return `-$${Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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
      displayDeltaPnlStr: `+${formatMoney(Math.abs(effectiveDeltaPnl))}`,
      row3Title: isVi ? "3. Lợi thế tạo ra (Alpha)" : "3. Trader Alpha (Saved)",
      row3StatusLabel: isVi ? "Bảo toàn (Thắng)" : "Saved",
    };
  }

  if (isRevenge) {
    if (effectiveDeltaPnl > 0) {
      return {
        deltaTone: "emerald",
        deltaBadgeLabel: isVi ? "Bảo toàn:" : "Saved:",
        displayDeltaPnlStr: `+${formatMoney(effectiveDeltaPnl)}`,
        row3Title: isVi ? "3. Tiết kiệm do bỏ lệnh" : "3. Saved via Discipline",
        row3StatusLabel: isVi ? "Bảo toàn" : "Saved",
      };
    } else if (effectiveDeltaPnl < 0) {
      return {
        deltaTone: "rose",
        deltaBadgeLabel: isVi ? "Bỏ lệnh kỷ luật:" : "Skipped Lucky Win:",
        displayDeltaPnlStr: formatMoney(effectiveDeltaPnl),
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
        displayDeltaPnlStr: formatMoney(effectiveDeltaPnl),
        row3Title: isVi ? "3. Lợi nhuận bỏ lỡ (Leak)" : "3. Missed Profit (Leak)",
        row3StatusLabel: isVi ? "Bỏ lỡ" : "Leak",
      };
    } else {
      // From Heuristic (shadowPnl - actualPnl): Positive potential profit
      return {
        deltaTone: "emerald",
        deltaBadgeLabel: isVi ? "Tiềm năng:" : "Potential:",
        displayDeltaPnlStr: `+${formatMoney(effectiveDeltaPnl)}`,
        row3Title: isVi ? "3. Tiềm năng đạt TP" : "3. Potential Target Delta",
        row3StatusLabel: isVi ? "Tiềm năng" : "Potential",
      };
    }
  }

  if (effectiveRule === "Anchoring") {
    return {
      deltaTone: "emerald",
      deltaBadgeLabel: isVi ? "Bảo toàn SL:" : "Hard SL Saved:",
      displayDeltaPnlStr: `+${formatMoney(Math.abs(effectiveDeltaPnl))}`,
      row3Title: isVi ? "3. Tiết kiệm nếu cắt tại SL" : "3. Preserved via Hard SL",
      row3StatusLabel: isVi ? "Bảo toàn" : "Preserved",
    };
  }

  if (effectiveDeltaPnl > 0) {
    return {
      deltaTone: "emerald",
      deltaBadgeLabel: "Delta-PnL:",
      displayDeltaPnlStr: `+${formatMoney(effectiveDeltaPnl)}`,
      row3Title: "3. Delta-PnL",
      row3StatusLabel: isVi ? "Lợi thế" : "Surplus",
    };
  } else if (effectiveDeltaPnl < 0) {
    return {
      deltaTone: "rose",
      deltaBadgeLabel: isVi ? "Bỏ lỡ:" : "Delta-PnL:",
      displayDeltaPnlStr: formatMoney(effectiveDeltaPnl),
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
