"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";
import {
  getJournalEntries,
  type TradeJournalEntry,
} from "@/lib/desk/trade-journal-storage";
import {
  analyzeBehavioralBiases,
  SAMPLE_BEHAVIORAL_TRADES,
  SAMPLE_BEHAVIORAL_JOURNAL,
  type BehavioralAuditReport,
  type ShadowTradeComparison,
} from "@/lib/desk/behavioral-bias-engine";
import { ShadowTradeInspectionDialog } from "./shadow-trade-inspection-dialog";
import { useI18n } from "@/lib/i18n";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { Button } from "@/components/ui/button";
import {
  Brain,
  Scale,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Copy,
  Check,
  Zap,
  Clock,
  AlertTriangle,
  Flame,
  Target,
  FlaskConical,
  Lightbulb,
  Info,
  ChevronRight,
  Filter,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AreaChart } from "@/components/panelui/area-chart";
import { parseDateMs } from "@/lib/desk/behavioral-bias-engine";
import { formatCurrency } from "@/lib/common/formatting";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import {
  DirectionBadge,
  PnlDisplay,
  VolumeDisplay,
} from "@/components/trading/trading-atoms";
type DataSourceMode = "live" | "demo";
type ViolationFilter = "all" | "violations-only" | "EarlyExit" | "Revenge" | "FOMO" | "Disposition" | "Anchoring" | "ProtectiveExit";

export function ShadowAuditDashboard() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { autoRefreshSec } = useMt5AutoRefresh();

  // Data source toggle: Live MT5 + Journal vs Demo Fixture
  const [sourceMode, setSourceMode] = useState<DataSourceMode>("live");
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [violationFilter, setViolationFilter] = useState<ViolationFilter>("all");
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [inspectionOpen, setInspectionOpen] = useState<boolean>(false);
  const [showMethodology, setShowMethodology] = useState<boolean>(false);
  const [showCoachRecs, setShowCoachRecs] = useState<boolean>(false);

  // MT5 state
  const [account, setAccount] = useState<Mt5AccountSummary | null>(null);
  const [liveHistory, setLiveHistory] = useState<Mt5HistoryTrade[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [journalEntries, setJournalEntries] = useState<Record<number, TradeJournalEntry>>({});

  // Reload journal reflection entries from storage
  const reloadJournal = useCallback(() => {
    setJournalEntries(getJournalEntries());
  }, []);

  useEffect(() => {
    reloadJournal();
    const handleUpdate = () => reloadJournal();
    window.addEventListener("trade-journal-updated", handleUpdate);
    return () => window.removeEventListener("trade-journal-updated", handleUpdate);
  }, [reloadJournal]);

  // Fetch live account data
  const fetchLiveData = useCallback(async (isManual = false) => {
    if (isManual) setLoading(true);
    try {
      const res = await fetch(`/api/mt5/account?autoRefreshSec=${autoRefreshSec}`);
      if (res.ok) {
        const data = await res.json();
        if (data.account) setAccount(data.account);
        if (Array.isArray(data.history)) setLiveHistory(data.history);
      }
    } catch (err) {
      console.error("[ShadowAudit] Failed to fetch MT5 history:", err);
    } finally {
      setLoading(false);
    }
  }, [autoRefreshSec]);

  useEffect(() => {
    fetchLiveData();
  }, [fetchLiveData]);

  // Active dataset depending on mode
  const { trades, entries } = useMemo(() => {
    if (sourceMode === "demo" || (liveHistory.length === 0 && !loading)) {
      return {
        trades: SAMPLE_BEHAVIORAL_TRADES,
        entries: SAMPLE_BEHAVIORAL_JOURNAL,
      };
    }
    return {
      trades: liveHistory,
      entries: journalEntries,
    };
  }, [sourceMode, liveHistory, journalEntries, loading]);

  // Run behavioral bias quantitative engine
  const report: BehavioralAuditReport = useMemo(() => {
    return analyzeBehavioralBiases(trades, entries);
  }, [trades, entries]);

  // Selected trade for inspection dialog
  const selectedTrade = useMemo(() => {
    if (!selectedTicket) return null;
    return trades.find((t) => t.ticket === selectedTicket) || null;
  }, [selectedTicket, trades]);

  const selectedComparison = useMemo(() => {
    if (!selectedTicket) return null;
    return report.comparisons.find((c) => c.ticket === selectedTicket) || null;
  }, [selectedTicket, report.comparisons]);

  const selectedJournal = useMemo(() => {
    if (!selectedTicket) return null;
    return entries[selectedTicket] || null;
  }, [selectedTicket, entries]);

  const handleRowClick = (ticket: number) => {
    setSelectedTicket(ticket);
    setInspectionOpen(true);
  };

  // Filtered comparisons
  const counterfactualCurve = useMemo(() => {
    const sorted = [...report.comparisons].sort(
      (a, b) => parseDateMs(a.closeTime) - parseDateMs(b.closeTime),
    );
    let actual = 0;
    let shadow = 0;
    return sorted.map((comparison, index) => {
      actual += comparison.actualPnl;
      shadow += comparison.shadowPnl;
      return {
        label: String(index + 1),
        actual: Math.round(actual * 100) / 100,
        shadow: Math.round(shadow * 100) / 100,
      };
    });
  }, [report.comparisons]);

  const filteredComparisons = useMemo(() => {
    if (violationFilter === "all") return report.comparisons;
    if (violationFilter === "violations-only") {
      return report.comparisons.filter((c) => c.ruleViolated !== null);
    }
    return report.comparisons.filter((c) => c.ruleViolated === violationFilter);
  }, [report.comparisons, violationFilter]);

  // Copy Markdown audit report
  const handleCopyReport = () => {
    const lines: string[] = [
      `# Institutional Behavioral Bias & Shadow Audit Report`,
      `Date: ${new Date().toISOString()}`,
      `Dataset: ${sourceMode === "demo" ? "HKUDS Vibe-Trading Demo Fixture" : "MT5 Live & Journal"}`,
      ``,
      `## Executive Summary`,
      `- Delta-PnL (Emotional Leak): $${report.summary.deltaTotalPnl.toFixed(2)}`,
      `- Actual PnL: $${report.summary.actualTotalPnl.toFixed(2)} | Shadow Benchmark: $${report.summary.shadowTotalPnl.toFixed(2)}`,
      `- Discipline Score: ${report.biasMetrics.overallDisciplineScore}/100 (${report.summary.disciplineRate}% Compliance)`,
      `- Total Trades Analyzed: ${report.summary.totalTrades} (${report.summary.violationCount} Violations)`,
      ``,
      `## 4 Core Behavioral Biases`,
      `- Disposition Effect Ratio: ${report.biasMetrics.disposition.ratio}x (Severity: ${report.biasMetrics.disposition.severity})`,
      `- Revenge Trading Incidents: ${report.biasMetrics.revenge.incidentCount} (${report.biasMetrics.revenge.lotEscalationCount} Lot Escalations)`,
      `- FOMO Momentum Chasing: ${report.biasMetrics.fomo.fomoTradeCount} trades (Score: ${report.biasMetrics.fomo.score}/100)`,
      `- Anchoring / Invalidation Bias: ${report.biasMetrics.anchoring.anchoredTradeCount} trades (Score: ${report.biasMetrics.anchoring.score}/100)`,
      ``,
      `## AI Behavioral Coach Prescriptions`,
      ...report.recommendations.map(
        (r, i) => `${i + 1}. **${isVi ? r.titleVi : r.titleEn}**: ${isVi ? r.descVi : r.descEn}`
      ),
    ];

    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2500);
  };

  const isDemo = sourceMode === "demo" || (liveHistory.length === 0 && !loading);

  return (
    <div className="space-y-2.5">
      {/* ── Control Header ── */}
      <div className="glass-surface relative overflow-hidden rounded-2xl border border-border/40 p-2.5 sm:p-3 shadow-[var(--glass-hairline-specular)] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-primary/10 border border-primary/25 text-primary shadow-[var(--glass-hairline-specular)] shrink-0">
            <Brain className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-semibold text-foreground uppercase tracking-wider truncate">
                {isVi ? "Shadow Account & Khám Thiên Vị Tâm Lý" : "Shadow Account & Behavioral Bias Audit"}
              </h2>
              <span className="rounded px-1.5 py-0.5 text-[10px] font-mono font-medium bg-primary/10 text-primary border border-primary/20 shrink-0">
                HKUDS / VIBE-TRADING QUANT
              </span>
            </div>
            <p className="hidden sm:block text-xs text-muted-foreground truncate">
              {isVi
                ? "Mô phỏng tài khoản bóng (Delta-PnL) đo lường chính xác số tiền bạn để rơi do 4 thiên vị tâm lý tài chính."
                : "Shadow Account simulator measuring exact Delta-PnL leaked across 4 behavioral finance biases."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {/* Data Source Selector */}
          <div className="flex items-center bg-muted/40 border border-border/40 rounded-lg p-0.5 shadow-[var(--glass-hairline-specular)]">
            <button
              onClick={() => setSourceMode("live")}
              className={cn(
                "px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer border",
                sourceMode === "live"
                  ? "border-primary/50 bg-primary/15 text-primary shadow-[0_0_12px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40"
              )}
            >
              {isVi ? "MT5 Live & Nhật Ký" : "MT5 Live & Journal"}
            </button>
            <button
              onClick={() => setSourceMode("demo")}
              className={cn(
                "px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1 border",
                sourceMode === "demo"
                  ? "border-primary/50 bg-primary/15 text-primary shadow-[0_0_12px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40"
              )}
            >
              <FlaskConical className="h-3 w-3" />
              {isVi ? "Mẫu Nghiên Cứu" : "Quant Fixture"}
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchLiveData(true)}
            className="h-7.5 sm:h-8 border-border/40 text-xs bg-muted/40 hover:bg-muted/70 text-foreground/90 shadow-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5 sm:mr-1.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">{isVi ? "Làm mới" : "Refresh"}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyReport}
            className="h-7.5 sm:h-8 border-bull/30 text-xs text-bull bg-bull/5 hover:bg-bull/15 shadow-[var(--glass-hairline-specular)]"
          >
            {copiedReport ? <Check className="h-3.5 w-3.5 sm:mr-1.5" /> : <Copy className="h-3.5 w-3.5 sm:mr-1.5" />}
            <span className="hidden sm:inline">{copiedReport ? (isVi ? "Đã sao chép!" : "Copied!") : (isVi ? "Xuất Báo Cáo" : "Export Audit")}</span>
          </Button>
        </div>
      </div>

      {/* Quant Realism & Transparency Notice (Compact Strip + Expandable Details) */}
      <div className="flex flex-col gap-1.5 px-3 py-2 rounded-xl border border-sky-500/25 bg-sky-500/5 text-xs text-muted-foreground shadow-[var(--glass-hairline-specular)]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <Info className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span className="font-semibold text-foreground text-xs">
              {isVi ? "Minh Bạch Số Liệu & Cơ Chế Định Lượng Quant" : "Quant Realism & Methodology Transparency"}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 font-bold">
              {report.summary.replayVerifiedCount} {isVi ? "Đã kiểm chứng nến" : "Replay Verified"}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 font-bold">
              {report.summary.heuristicCount} {isVi ? "Ước tính kỷ luật" : "Heuristic"}
            </span>
            {isDemo && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border border-warn/40 bg-warn/10 text-warn font-bold">
                {isVi ? "Dữ liệu mẫu HKUDS" : "HKUDS Demo Fixture"}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowMethodology((v) => !v)}
            className="text-[11px] font-mono font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>{showMethodology ? (isVi ? "Thu gọn" : "Hide") : (isVi ? "Chi tiết cơ chế" : "Methodology")}</span>
            <ChevronRight className={cn("h-3 w-3 transition-transform", showMethodology && "rotate-90")} />
          </button>
        </div>
        {showMethodology && (
          <p className="text-[11px] text-muted-foreground/90 leading-relaxed pt-1 border-t border-sky-500/20">
            {isVi
              ? "Delta-PnL phân tách minh bạch giữa: (1) Đã kiểm chứng nến thị trường (Replay Verified): Sử dụng dữ liệu nến M5/M15 hậu thoát lệnh để xác minh giá có chạm TP thật hay cắn SL; (2) Ước tính kỷ luật lý thuyết (Heuristic Model): Sử dụng biên độ bảo thủ (+1.05x cho chốt non, 0 cho Revenge/FOMO) thể hiện giá trị vốn được bảo toàn nhờ tuân thủ nguyên tắc kỷ luật, không phải lợi nhuận cam kết."
              : "Delta-PnL transparently distinguishes between: (1) Replay Verified: Real M5/M15 post-exit candles verify whether market reached TP or stopped out; (2) Heuristic Model: Conservative discipline buffer (+1.05x for early exit, 0 for Revenge/FOMO) representing capital preserved through discipline, not guaranteed speculative returns."}
          </p>
        )}
      </div>

      {/* ── Section 1: Executive KPI Banner ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {/* Delta-PnL Watermark */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-bull/40 bg-gradient-to-br from-bull/[0.1] to-transparent p-2.5 sm:p-3 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-bull/60 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {isVi ? "Delta-PnL Bỏ Lỡ Do Tâm Lý" : "Delta-PnL Leaked"}
            </span>
            <div className="size-5 sm:size-6 rounded-md bg-bull/15 text-bull flex items-center justify-center shrink-0">
              <Scale className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-lg sm:text-2xl font-black font-mono tracking-tight text-bull tabular-nums">
              +{formatCurrency(report.summary.deltaTotalPnl)}
            </span>
          </div>
          <div className="mt-1.5 border-t border-border/30 pt-1.5">
            <p className="text-[10px] sm:text-[11px] text-muted-foreground line-clamp-1">
              {isVi
                ? "Lợi nhuận ròng tăng thêm nếu giao dịch theo kỷ luật Shadow."
                : "Net PnL gained under strict Shadow execution rules."}
            </p>
          </div>
        </div>

        {/* Actual vs Shadow Comparison */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {isVi ? "Thực Tế ⇄ Shadow Benchmark" : "Actual ⇄ Shadow PnL"}
            </span>
            <div className="size-5 sm:size-6 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <TrendingUp className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs sm:text-sm font-mono gap-1">
            <div>
              <div className="text-[10px] text-muted-foreground uppercase">{isVi ? "Thực tế" : "Actual"}</div>
              <span className={cn("font-bold text-sm sm:text-base tabular-nums", report.summary.actualTotalPnl >= 0 ? "text-bull" : "text-bear")}>
                {formatCurrency(report.summary.actualTotalPnl)}
              </span>
            </div>
            <div className="text-muted-foreground/60 font-bold text-xs">➔</div>
            <div>
              <div className="text-[10px] text-muted-foreground uppercase">{isVi ? "Kỷ luật Shadow" : "Shadow"}</div>
              <span className="font-bold text-sm sm:text-base text-bull tabular-nums">
                {formatCurrency(report.summary.shadowTotalPnl)}
              </span>
            </div>
          </div>
          <div className="mt-1.5 border-t border-border/30 pt-1.5">
            <p className="text-[10px] sm:text-[11px] text-muted-foreground font-mono truncate">
              {isVi ? `Chênh lệch: +${formatCurrency(report.summary.deltaTotalPnl)}` : `Spread: +${formatCurrency(report.summary.deltaTotalPnl)}`}
            </p>
          </div>
        </div>

        {/* Discipline Score */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-info/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {isVi ? "Điểm Kỷ Luật Tổ Chức" : "Discipline Score"}
            </span>
            <div className="size-5 sm:size-6 rounded-md bg-info/15 text-info flex items-center justify-center shrink-0">
              <Target className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
            <span
              className={cn(
                "text-lg sm:text-2xl font-black font-mono tracking-tight tabular-nums",
                report.biasMetrics.overallDisciplineScore >= 80
                  ? "text-bull"
                  : report.biasMetrics.overallDisciplineScore >= 60
                  ? "text-warn"
                  : "text-bear"
              )}
            >
              {report.biasMetrics.overallDisciplineScore}
              <span className="text-xs text-muted-foreground font-normal">/100</span>
            </span>
            <span className="text-[11px] font-mono text-muted-foreground">
              ({report.summary.disciplineRate}%)
            </span>
          </div>
          <div className="mt-1.5 border-t border-border/30 pt-1.5">
            <div className="h-1.5 w-full bg-secondary/50 border border-border/25 rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  report.biasMetrics.overallDisciplineScore >= 80
                    ? "bg-bull"
                    : report.biasMetrics.overallDisciplineScore >= 60
                    ? "bg-warn"
                    : "bg-bear"
                )}
                style={{ width: `${report.biasMetrics.overallDisciplineScore}%` }}
              />
            </div>
          </div>
        </div>

        {/* Total Violations */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-bear/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
              {isVi ? "Số Lệnh Vi Phạm Quy Tắc" : "Rule Violations"}
            </span>
            <div className="size-5 sm:size-6 rounded-md bg-bear/15 text-bear flex items-center justify-center shrink-0">
              <AlertTriangle className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-lg sm:text-2xl font-black font-mono tracking-tight text-bear tabular-nums">
              {report.summary.violationCount}
            </span>
            <span className="text-xs text-muted-foreground font-mono">
              / {report.summary.totalTrades} {isVi ? "lệnh" : "trades"}
            </span>
          </div>
          <div className="mt-1.5 border-t border-border/30 pt-1.5">
            <p className="text-[10px] sm:text-[11px] text-muted-foreground line-clamp-1">
              {isVi ? "Bao gồm Revenge, Chốt non, Gồng lỗ, FOMO." : "Includes Revenge, Early Exits, Holding, FOMO."}
            </p>
          </div>
        </div>
      </div>

      {counterfactualCurve.length > 1 ? (
        <section className="rounded-2xl border border-border bg-card p-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isVi ? "Đường vốn thực tế và Shadow" : "Actual vs shadow equity"}
            </h3>
            <p className="text-[11px] text-muted-foreground">
              {isVi ? "PnL tích lũy theo lệnh đã đóng" : "Cumulative PnL across closed trades"}
            </p>
          </div>
          <AreaChart
            data={counterfactualCurve}
            xDataKey="label"
            curve="monotone"
            aspectRatio={4.2}
            aria-label={isVi ? "Đường vốn thực tế và Shadow" : "Actual versus shadow equity"}
          >
            <AreaChart.Grid opacity={0.3} />
            <AreaChart.XAxis ticks={6} />
            <AreaChart.YAxis ticks={4} format={(value) => `$${Math.round(value)}`} />
            <AreaChart.ReferenceLine y={0} color="var(--muted-foreground)" />
            <AreaChart.Area dataKey="actual" color="var(--bull)" />
            <AreaChart.Area dataKey="shadow" color="var(--info)" />
            <AreaChart.Tooltip
              labels={{
                actual: isVi ? "Thực tế" : "Actual",
                shadow: "Shadow",
              }}
              formatValue={(value) => `$${Number(value).toFixed(2)}`}
            />
          </AreaChart>
        </section>
      ) : null}

      {/* ── Section 2: 4 Core Behavioral Biases Radar Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {/* Bias 1: Disposition Effect */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 space-y-1.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-5 rounded bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Clock className="h-3 w-3" />
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-foreground truncate">
                {isVi ? "Gồng Lỗ / Chốt Lời" : "Disposition Effect"}
              </span>
            </div>
            <SeverityBadge severity={report.biasMetrics.disposition.severity} isVi={isVi} />
          </div>
          <div className="flex items-baseline justify-between pt-0.5 font-mono gap-1 flex-wrap">
            <span className="text-base sm:text-lg font-bold text-foreground tabular-nums">
              {report.biasMetrics.disposition.ratio}x
            </span>
            <span className="text-[10px] sm:text-xs text-muted-foreground">
              {report.biasMetrics.disposition.avgLossDurationMin}m {isVi ? "lỗ" : "loss"} / {report.biasMetrics.disposition.avgWinDurationMin}m {isVi ? "thắng" : "win"}
            </span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground leading-snug border-t border-border/25 pt-1.5 line-clamp-2">
            {isVi ? report.biasMetrics.disposition.detailVi : report.biasMetrics.disposition.detailEn}
          </p>
        </div>

        {/* Bias 2: Revenge Trading */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 space-y-1.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-bear/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-5 rounded bg-bear/15 text-bear flex items-center justify-center shrink-0">
                <Flame className="h-3 w-3" />
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-foreground truncate">
                {isVi ? "Đánh Phục Thù (Revenge)" : "Revenge Trading"}
              </span>
            </div>
            <SeverityBadge severity={report.biasMetrics.revenge.severity} isVi={isVi} />
          </div>
          <div className="flex items-baseline justify-between pt-0.5 font-mono gap-1 flex-wrap">
            <span className="text-base sm:text-lg font-bold text-foreground tabular-nums">
              {report.biasMetrics.revenge.incidentCount} {isVi ? "lần" : "hits"}
            </span>
            <span className="text-[10px] sm:text-xs text-muted-foreground">
              {report.biasMetrics.revenge.lotEscalationCount} {isVi ? "nhồi lot" : "lot scales"}
            </span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground leading-snug border-t border-border/25 pt-1.5 line-clamp-2">
            {isVi ? report.biasMetrics.revenge.detailVi : report.biasMetrics.revenge.detailEn}
          </p>
        </div>

        {/* Bias 3: FOMO & Chasing */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 space-y-1.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-info/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-5 rounded bg-info/15 text-info flex items-center justify-center shrink-0">
                <Zap className="h-3 w-3" />
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-foreground truncate">
                {isVi ? "Đu Đỉnh / Đáy (FOMO)" : "FOMO Chasing"}
              </span>
            </div>
            <SeverityBadge severity={report.biasMetrics.fomo.severity} isVi={isVi} />
          </div>
          <div className="flex items-baseline justify-between pt-0.5 font-mono gap-1 flex-wrap">
            <span className="text-base sm:text-lg font-bold text-foreground tabular-nums">
              {report.biasMetrics.fomo.fomoTradeCount} {isVi ? "lệnh" : "trades"}
            </span>
            <span className="text-[10px] sm:text-xs text-muted-foreground">
              Score: {report.biasMetrics.fomo.score}/100
            </span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground leading-snug border-t border-border/25 pt-1.5 line-clamp-2">
            {isVi ? report.biasMetrics.fomo.detailVi : report.biasMetrics.fomo.detailEn}
          </p>
        </div>

        {/* Bias 4: Anchoring */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-2.5 sm:p-3 space-y-1.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="size-5 rounded bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="h-3 w-3" />
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-foreground truncate">
                {isVi ? "Neo Giá (Anchoring)" : "Anchoring Bias"}
              </span>
            </div>
            <SeverityBadge severity={report.biasMetrics.anchoring.severity} isVi={isVi} />
          </div>
          <div className="flex items-baseline justify-between pt-0.5 font-mono gap-1 flex-wrap">
            <span className="text-base sm:text-lg font-bold text-foreground tabular-nums">
              {report.biasMetrics.anchoring.anchoredTradeCount} {isVi ? "lệnh" : "trades"}
            </span>
            <span className="text-[10px] sm:text-xs text-muted-foreground">
              Score: {report.biasMetrics.anchoring.score}/100
            </span>
          </div>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground leading-snug border-t border-border/25 pt-1.5 line-clamp-2">
            {isVi ? report.biasMetrics.anchoring.detailVi : report.biasMetrics.anchoring.detailEn}
          </p>
        </div>
      </div>

      {/* ── Section 3: AI Behavioral Coach Recommendations (Collapsible Strip) ── */}
      <div className="glass-surface relative overflow-hidden rounded-2xl border border-border/40 p-2.5 sm:p-3 shadow-[var(--glass-hairline-specular)] transition-all duration-300 hover:border-border/80">
        <button
          type="button"
          onClick={() => setShowCoachRecs((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-6 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Lightbulb className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider truncate">
              {isVi ? "Khuyến Nghị Cải Thiện Kỷ Luật Từ AI Quant Coach" : "AI Behavioral Coach Prescriptions"}
            </h3>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-primary/15 text-primary border border-primary/30 shrink-0">
              {report.recommendations.length}
            </span>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground hover:text-foreground flex items-center gap-1 shrink-0">
            <span>{showCoachRecs ? (isVi ? "Thu gọn" : "Collapse") : (isVi ? "Xem khuyến nghị" : "View prescriptions")}</span>
            <ChevronRight className={cn("h-3.5 w-3.5 transition-transform", showCoachRecs && "rotate-90")} />
          </span>
        </button>

        {showCoachRecs && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2.5 mt-2.5 border-t border-border/30">
            {report.recommendations.map((rec) => (
              <div
                key={rec.id}
                className={cn(
                  "p-2.5 rounded-xl border text-xs space-y-1 transition-colors",
                  rec.severity === "danger"
                    ? "border-rose-500/30 bg-rose-500/5 text-rose-300"
                    : rec.severity === "warning"
                    ? "border-amber-500/30 bg-amber-500/5 text-amber-300"
                    : "border-border/40 bg-card/40 text-foreground/90"
                )}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span>{isVi ? rec.titleVi : rec.titleEn}</span>
                  <span
                    className={cn(
                      "text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-full border",
                      rec.severity === "danger"
                        ? "bg-rose-500/20 text-rose-300 border-rose-500/30"
                        : rec.severity === "warning"
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                        : "bg-muted/60 text-muted-foreground border-border/40"
                    )}
                  >
                    {rec.severity}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {isVi ? rec.descVi : rec.descEn}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Section 4: Side-by-Side Trade Comparator (Actual vs Shadow) ── */}
      <div className="glass-surface relative overflow-hidden rounded-2xl border border-border/40 shadow-[var(--glass-hairline-specular)] transition-all duration-300 hover:border-border/80">
        {/* Table Filter Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 sm:p-3.5 border-b border-border/40 bg-muted/30">
          <div className="flex items-center gap-2">
            <div className="size-6 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Scale className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {isVi ? "Bảng So Sánh Lệnh: Thực Tế ⇄ Chuẩn Kỷ Luật Shadow" : "Side-by-Side Trade Comparator (Actual vs Shadow)"}
            </h3>
          </div>

          <div className="flex items-center gap-1 bg-muted/40 border border-border/40 rounded-lg p-0.5 flex-wrap">
            {(
              [
                { id: "all", labelVi: "Tất cả", labelEn: "All" },
                { id: "violations-only", labelVi: "Có Vi Phạm", labelEn: "Violations Only" },
                { id: "EarlyExit", labelVi: "Chốt Non", labelEn: "Early Exit" },
                { id: "ProtectiveExit", labelVi: "Bảo Toàn", labelEn: "Protective" },
                { id: "Revenge", labelVi: "Revenge", labelEn: "Revenge" },
                { id: "FOMO", labelVi: "FOMO", labelEn: "FOMO" },
                { id: "Disposition", labelVi: "Gồng Lỗ", labelEn: "Holding" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setViolationFilter(f.id)}
                className={cn(
                  "px-2.5 py-1 text-[11px] font-mono rounded-md transition-all cursor-pointer border",
                  violationFilter === f.id
                    ? "border-primary/50 bg-primary/15 text-primary font-bold shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {isVi ? f.labelVi : f.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Table content */}
        <TradingTable
          variant="surface"
          data={filteredComparisons}
          rowKey={(c) => String(c.ticket)}
          onRowClick={(c) => handleRowClick(c.ticket)}
          emptyText={isVi ? "Không tìm thấy lệnh nào phù hợp với bộ lọc." : "No trades found matching this filter."}
          columns={[
            {
              id: "ticket",
              header: isVi ? "Lệnh / Cặp" : "Ticket / Symbol",
              accessorKey: "ticket",
              sortable: true,
              cell: (c) => (
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="text-muted-foreground">#{c.ticket}</span>
                  <span className="font-bold text-foreground">{c.symbol}</span>
                  <DirectionBadge type={c.type} size="xs" />
                  <VolumeDisplay volume={c.volume} unit="none" size="xs" />
                </div>
              ),
            },
            {
              id: "duration",
              header: isVi ? "Thời Gian Giữ" : "Holding Duration",
              cell: (c) => (
                <div className="whitespace-nowrap text-muted-foreground font-mono">
                  <span>{c.actualDurationMin}m</span>
                  {c.shadowDurationMin !== c.actualDurationMin && (
                    <span className="text-muted-foreground/60 ml-1">➔ {c.shadowDurationMin}m</span>
                  )}
                </div>
              ),
            },
            {
              id: "actualPnl",
              header: isVi ? "PnL Thực Tế" : "Actual PnL",
              accessorKey: "actualPnl",
              sortable: true,
              align: "right",
              cell: (c) => <PnlDisplay value={c.actualPnl} size="xs" />,
            },
            {
              id: "shadowPnl",
              header: isVi ? "PnL Shadow" : "Shadow PnL",
              accessorKey: "shadowPnl",
              sortable: true,
              align: "right",
              cell: (c) => <PnlDisplay value={c.shadowPnl} size="xs" />,
            },
            {
              id: "deltaPnl",
              header: "Delta-PnL",
              accessorKey: "deltaPnl",
              sortable: true,
              headerClassName: "font-bold text-bull",
              align: "right",
              cell: (c) => <PnlDisplay value={c.deltaPnl} showSign size="xs" className="font-bold" />,
            },
            {
              id: "verdict",
              header: isVi ? "Đánh Giá Kỷ Luật" : "Discipline Verdict",
              cell: (c) => (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5">
                    {c.ruleViolated ? (
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] uppercase font-bold",
                          c.ruleViolated === "ProtectiveExit"
                            ? "bg-bull/20 text-bull border border-bull/40"
                            : c.ruleViolated === "Revenge"
                              ? "bg-bear/20 text-bear border border-bear/30"
                              : c.ruleViolated === "EarlyExit"
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                : c.ruleViolated === "FOMO"
                                  ? "bg-primary/20 text-primary border border-primary/30"
                                  : "bg-purple-500/20 text-purple-300 border border-purple-500/30",
                        )}
                      >
                        {c.ruleViolated === "ProtectiveExit"
                          ? (isVi ? "BẢO TOÀN" : "PROTECTIVE")
                          : c.ruleViolated}
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-bold bg-bull/20 text-bull border border-bull/30">
                        {isVi ? "KỶ LUẬT" : "DISCIPLINED"}
                      </span>
                    )}
                    {c.isReplayVerified ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] uppercase font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        {isVi ? "ĐÃ KIỂM CHỨNG" : "REPLAY VERIFIED"}
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[9px] uppercase font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30">
                        {isVi ? "ƯỚC TÍNH KỶ LUẬT" : "HEURISTIC"}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-sans text-muted-foreground line-clamp-1">
                    {isVi ? c.reasonVi : c.reasonEn}
                  </span>
                </div>
              ),
            },
            {
              id: "action",
              header: isVi ? "Thao Tác" : "Action",
              align: "right",
              cell: (c) => (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRowClick(c.ticket);
                  }}
                  title={isVi ? "Mở cockpit biểu đồ đối soát M30" : "Open widescreen M30 audit cockpit"}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono bg-muted/40 border border-border/40 text-foreground hover:bg-primary/20 hover:text-primary hover:border-primary/40 transition-all shadow-xs"
                >
                  <BarChart3 className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span>{isVi ? "Xem biểu đồ" : "Inspect"}</span>
                </button>
              ),
            },
          ]}
        />
      </div>

      {/* ── Individual Trade Shadow Inspection Dialog ── */}
      <ShadowTradeInspectionDialog
        trade={selectedTrade}
        comparison={selectedComparison}
        journalEntry={selectedJournal}
        open={inspectionOpen}
        onOpenChange={setInspectionOpen}
      />
    </div>
  );
}

function SeverityBadge({ severity, isVi }: { severity: "low" | "moderate" | "severe"; isVi: boolean }) {
  if (severity === "severe") {
    return (
      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-bear/20 text-bear border border-bear/30 uppercase">
        {isVi ? "Báo Động" : "Severe"}
      </span>
    );
  }
  if (severity === "moderate") {
    return (
      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase">
        {isVi ? "Cảnh Báo" : "Moderate"}
      </span>
    );
  }
  return (
    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-bull/20 text-bull border border-bull/30 uppercase">
      {isVi ? "Tốt" : "Healthy"}
    </span>
  );
}
