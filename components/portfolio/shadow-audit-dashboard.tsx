"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import {
  getJournalEntries,
  type TradeJournalEntry,
} from "@/lib/desk/trade-journal-storage";
import {
  analyzeBehavioralBiases,
  parseDateMs,
  SAMPLE_BEHAVIORAL_TRADES,
  SAMPLE_BEHAVIORAL_JOURNAL,
  type BehavioralAuditReport,
  type ShadowTradeComparison,
} from "@/lib/desk/behavioral-bias-engine";
import { ShadowTradeInspectionDialog } from "./shadow-trade-inspection-dialog";
import { useI18n } from "@/lib/i18n";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { Button } from "@/components/panelui/button";
import {
  Scale,
  RefreshCw,
  Copy,
  Check,
  Clock,
  FlaskConical,
  Lightbulb,
  Info,
  ChevronRight,
  ChevronDown,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AreaChart } from "@/components/panelui/area-chart";
import { formatCurrency } from "@/lib/common/formatting";
import { DirectionBadge, PnlDisplay } from "@/components/trading/trading-atoms";

type DataSourceMode = "live" | "demo";
type ViolationFilter =
  | "all"
  | "violations-only"
  | "disciplined-only"
  | "EarlyExit"
  | "Revenge"
  | "FOMO"
  | "Disposition"
  | "Anchoring"
  | "ProtectiveExit";

type BiasKey = "EarlyExit" | "Disposition" | "ProtectiveExit" | "Revenge" | "FOMO" | "Anchoring";

interface RankedBiasRow {
  key: BiasKey;
  labelVi: string;
  labelEn: string;
  count: number;
  absImpactUsd: number;
  signedDeltaUsd: number;
  metricTag: string | null;
  isViolationTone: boolean;
}

const BIAS_CATALOG: Array<{
  key: BiasKey;
  labelVi: string;
  labelEn: string;
  isViolationTone: boolean;
}> = [
  { key: "EarlyExit", labelVi: "Chốt lời non", labelEn: "Early Profit Exit", isViolationTone: true },
  { key: "Disposition", labelVi: "Gồng lỗ / Cắt lãi", labelEn: "Disposition Effect", isViolationTone: true },
  { key: "Revenge", labelVi: "Giao dịch trả thù", labelEn: "Revenge Trading", isViolationTone: true },
  { key: "FOMO", labelVi: "FOMO đuổi nến", labelEn: "FOMO Chasing", isViolationTone: true },
  { key: "Anchoring", labelVi: "Neo giá / Dời SL", labelEn: "Anchoring Bias", isViolationTone: true },
  { key: "ProtectiveExit", labelVi: "Thoát bảo toàn vốn", labelEn: "Protective Exit", isViolationTone: false },
];

function formatShortTime(ts: string): string {
  const ms = parseDateMs(ts);
  if (!Number.isFinite(ms) || ms <= 0) return ts.slice(5, 16);
  const d = new Date(ms);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm} ${hh}:${mi}`;
}

export function ShadowAuditDashboard() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const shared = useOptionalPortfolioMt5Data();
  const { autoRefreshSec } = useMt5AutoRefresh();

  const [sourceMode, setSourceMode] = useState<DataSourceMode>("live");
  const [copiedReport, setCopiedReport] = useState(false);
  const [violationFilter, setViolationFilter] = useState<ViolationFilter>("all");
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [inspectionOpen, setInspectionOpen] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);
  const [showCoachDetail, setShowCoachDetail] = useState(false);

  // Standalone fallback state if mounted outside PortfolioMt5Provider
  const [standaloneHistory, setStandaloneHistory] = useState<Mt5HistoryTrade[]>([]);
  const [standaloneLoading, setStandaloneLoading] = useState<boolean>(!shared);
  const [standaloneJournal, setStandaloneJournal] = useState<Record<number, TradeJournalEntry>>({});

  const reloadStandaloneJournal = useCallback(() => {
    setStandaloneJournal(getJournalEntries());
  }, []);

  useEffect(() => {
    if (shared) return;
    reloadStandaloneJournal();
    const handleUpdate = () => reloadStandaloneJournal();
    window.addEventListener("trade-journal-updated", handleUpdate);
    return () => window.removeEventListener("trade-journal-updated", handleUpdate);
  }, [shared, reloadStandaloneJournal]);

  const fetchStandaloneData = useCallback(
    async (isManual = false) => {
      if (shared) return;
      if (isManual) setStandaloneLoading(true);
      try {
        const res = await fetch(`/api/mt5/account?autoRefreshSec=${autoRefreshSec}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.history)) setStandaloneHistory(data.history);
        }
      } catch (err) {
        console.error("[ShadowAudit] Failed to fetch MT5 history:", err);
      } finally {
        setStandaloneLoading(false);
      }
    },
    [shared, autoRefreshSec]
  );

  useEffect(() => {
    if (!shared) {
      fetchStandaloneData();
    }
  }, [shared, fetchStandaloneData]);

  const liveHistory = shared
    ? shared.isLiveConnected
      ? shared.history
      : []
    : standaloneHistory;
  const journalEntries = shared ? shared.journalEntries : standaloneJournal;
  const loading = shared ? shared.loading : standaloneLoading;

  const handleRefresh = useCallback(() => {
    if (shared) {
      void shared.refresh();
    } else {
      void fetchStandaloneData(true);
    }
  }, [shared, fetchStandaloneData]);

  const isDemo = sourceMode === "demo" || (liveHistory.length === 0 && !loading);

  const { trades, entries } = useMemo(() => {
    if (isDemo) {
      return {
        trades: SAMPLE_BEHAVIORAL_TRADES,
        entries: SAMPLE_BEHAVIORAL_JOURNAL,
      };
    }
    return {
      trades: liveHistory,
      entries: journalEntries,
    };
  }, [isDemo, liveHistory, journalEntries]);

  const report: BehavioralAuditReport = useMemo(() => {
    return analyzeBehavioralBiases(trades, entries);
  }, [trades, entries]);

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

  // Counterfactual cumulative equity curve for Right Rail AreaChart
  const counterfactualCurve = useMemo(() => {
    const sorted = [...report.comparisons].sort(
      (a, b) => parseDateMs(a.closeTime) - parseDateMs(b.closeTime)
    );
    let actual = 0;
    let shadow = 0;
    return sorted.map((comparison, index) => {
      actual += comparison.actualPnl;
      shadow += comparison.shadowPnl;
      return {
        label: `#${index + 1}`,
        actual: Math.round(actual * 100) / 100,
        shadow: Math.round(shadow * 100) / 100,
      };
    });
  }, [report.comparisons]);

  // Hero Table comparisons: filtered + sorted by |deltaPnl| descending
  const sortedComparisons = useMemo(() => {
    const base =
      violationFilter === "all"
        ? report.comparisons
        : violationFilter === "violations-only"
        ? report.comparisons.filter((c) => c.ruleViolated !== null)
        : violationFilter === "disciplined-only"
        ? report.comparisons.filter((c) => c.ruleViolated === null)
        : report.comparisons.filter((c) => c.ruleViolated === violationFilter);

    return [...base].sort((a, b) => {
      const diff = Math.abs(b.deltaPnl) - Math.abs(a.deltaPnl);
      if (Math.abs(diff) > 0.005) return diff;
      return parseDateMs(b.closeTime) - parseDateMs(a.closeTime);
    });
  }, [report.comparisons, violationFilter]);

  const visibleComparisons = useMemo(() => {
    if (showAllRows) return sortedComparisons;
    return sortedComparisons.slice(0, 10);
  }, [sortedComparisons, showAllRows]);

  // Filtered footer sums
  const heroTotals = useMemo(() => {
    const actual = sortedComparisons.reduce((s, c) => s + c.actualPnl, 0);
    const shadow = sortedComparisons.reduce((s, c) => s + c.shadowPnl, 0);
    const delta = sortedComparisons.reduce((s, c) => s + c.deltaPnl, 0);
    const violations = sortedComparisons.filter(
      (c) => c.ruleViolated && c.ruleViolated !== "ProtectiveExit"
    ).length;
    return { actual, shadow, delta, violations, count: sortedComparisons.length };
  }, [sortedComparisons]);

  // Rank all biases by $ impact desc; 0-sample biases pushed to bottom dimmed ("chưa đủ dữ liệu · 0/5")
  const rankedBiases: RankedBiasRow[] = useMemo(() => {
    const rows = BIAS_CATALOG.map((meta) => {
      const matched = report.comparisons.filter((c) => c.ruleViolated === meta.key);
      const count = matched.length;
      const absImpactUsd = matched.reduce((acc, c) => acc + Math.abs(c.deltaPnl), 0);
      const signedDeltaUsd = matched.reduce((acc, c) => acc + c.deltaPnl, 0);

      let metricTag: string | null = null;
      if (meta.key === "Disposition" && report.biasMetrics.disposition.ratio > 0) {
        metricTag = `${report.biasMetrics.disposition.ratio.toFixed(1)}x`;
      } else if (meta.key === "Revenge" && report.biasMetrics.revenge.lotEscalationCount > 0) {
        metricTag = `+${report.biasMetrics.revenge.lotEscalationCount} lot^`;
      } else if (meta.key === "FOMO" && count > 0) {
        metricTag = `${report.biasMetrics.fomo.score}/100`;
      } else if (meta.key === "Anchoring" && count > 0) {
        metricTag = `${report.biasMetrics.anchoring.score}/100`;
      }

      return {
        ...meta,
        count,
        absImpactUsd,
        signedDeltaUsd,
        metricTag,
      };
    });

    return rows.sort((a, b) => {
      if (a.count > 0 && b.count === 0) return -1;
      if (a.count === 0 && b.count > 0) return 1;
      if (Math.abs(b.absImpactUsd - a.absImpactUsd) > 0.01) {
        return b.absImpactUsd - a.absImpactUsd;
      }
      return b.count - a.count;
    });
  }, [report.comparisons, report.biasMetrics]);

  const primaryRecommendation = report.recommendations[0] ?? null;

  const handleCopyReport = () => {
    const lines: string[] = [
      `# Behavioral Bias & Shadow Audit Report`,
      `Date: ${new Date().toISOString()}`,
      `Dataset: ${isDemo ? "HKUDS Vibe-Trading Demo Fixture" : "MT5 Live & Journal"}`,
      ``,
      `## Summary`,
      `- Delta-PnL: $${report.summary.deltaTotalPnl.toFixed(2)}`,
      `- Actual PnL: $${report.summary.actualTotalPnl.toFixed(2)} | Shadow: $${report.summary.shadowTotalPnl.toFixed(2)}`,
      `- Discipline Score: ${report.biasMetrics.overallDisciplineScore}/100 (${report.summary.disciplineRate}%)`,
      `- Trades: ${report.summary.totalTrades} (${report.summary.violationCount} violations)`,
      ``,
      `## Top Biases by $ Impact`,
      ...rankedBiases.map(
        (b) =>
          `- ${isVi ? b.labelVi : b.labelEn}: ${b.count} trades | $${b.absImpactUsd.toFixed(2)} impact`
      ),
      ``,
      `## Prescriptions`,
      ...report.recommendations.map(
        (r, i) => `${i + 1}. ${isVi ? r.titleVi : r.titleEn} — ${isVi ? r.descVi : r.descEn}`
      ),
    ];

    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2500);
  };

  return (
    <div className="flex flex-col gap-2.5 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* ── Compact Quiet Toolbar ── */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/45">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Source toggle */}
          <div className="inline-flex items-center rounded-lg border border-border/50 bg-muted/30 p-0.5 text-[11px] font-medium">
            <Button
              type="button"
              variant={!isDemo ? "outline" : "ghost"}
              size="sm"
              onClick={() => setSourceMode("live")}
              className={cn(
                "h-auto px-2.5 py-1 rounded-md",
                !isDemo
                  ? "bg-primary/15 text-primary border-primary/30 font-semibold hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                  : "text-muted-foreground hover:not-disabled:text-foreground"
              )}
            >
              {isVi ? "MT5 thực tế" : "Live MT5"}
            </Button>
            <Button
              type="button"
              variant={isDemo ? "outline" : "ghost"}
              size="sm"
              onClick={() => setSourceMode("demo")}
              className={cn(
                "h-auto px-2.5 py-1 rounded-md gap-1",
                isDemo
                  ? "bg-warn/15 text-warn border-warn/30 font-semibold hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                  : "text-muted-foreground hover:not-disabled:text-foreground"
              )}
            >
              <FlaskConical className="h-3 w-3" />
              <span>{isVi ? "Mẫu đối soát" : "Sample"}</span>
            </Button>
          </div>

          {/* Violation filters */}
          <div className="inline-flex items-center rounded-lg border border-border/50 bg-muted/30 p-0.5 text-[11px] font-medium">
            <Button
              type="button"
              variant={violationFilter === "all" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViolationFilter("all")}
              className={cn(
                "h-auto px-2.5 py-1 rounded-md",
                violationFilter === "all"
                  ? "bg-background text-foreground shadow-xs font-semibold hover:not-disabled:bg-background"
                  : "text-muted-foreground hover:not-disabled:text-foreground"
              )}
            >
              {isVi ? `Tất cả (${report.summary.totalTrades})` : `All (${report.summary.totalTrades})`}
            </Button>
            <Button
              type="button"
              variant={violationFilter === "violations-only" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViolationFilter("violations-only")}
              className={cn(
                "h-auto px-2.5 py-1 rounded-md",
                violationFilter === "violations-only"
                  ? "bg-bear/15 text-bear font-semibold hover:not-disabled:bg-bear/20 hover:not-disabled:text-bear"
                  : "text-muted-foreground hover:not-disabled:text-foreground"
              )}
            >
              {isVi
                ? `Lệch kỷ luật (${report.summary.violationCount})`
                : `Violations (${report.summary.violationCount})`}
            </Button>
            <Button
              type="button"
              variant={violationFilter === "disciplined-only" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViolationFilter("disciplined-only")}
              className={cn(
                "h-auto px-2.5 py-1 rounded-md",
                violationFilter === "disciplined-only"
                  ? "bg-bull/15 text-bull font-semibold hover:not-disabled:bg-bull/20 hover:not-disabled:text-bull"
                  : "text-muted-foreground hover:not-disabled:text-foreground"
              )}
            >
              {isVi ? "Đúng chuẩn" : "Clean"}
            </Button>
          </div>

          {violationFilter !== "all" &&
            violationFilter !== "violations-only" &&
            violationFilter !== "disciplined-only" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViolationFilter("all")}
                className="h-auto px-2 py-1 rounded-md border-primary/35 bg-primary/10 text-primary text-[11px] font-medium hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
              >
                {violationFilter} ×
              </Button>
            )}
        </div>

        <div className="flex items-center gap-1.5">
          {report.summary.replayVerifiedCount > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md border border-bull/30 bg-bull/10 text-bull text-[11px] font-mono tabular-nums">
              {report.summary.replayVerifiedCount}/{report.summary.totalTrades}{" "}
              {isVi ? "nến xác thực" : "replay verified"}
            </span>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowMethodology((v) => !v)}
            className={cn(
              "h-auto gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium",
              showMethodology
                ? "border-info/40 bg-info/10 text-info hover:not-disabled:bg-info/15 hover:not-disabled:text-info"
                : "border-border/50 bg-muted/30 text-muted-foreground hover:not-disabled:text-foreground"
            )}
          >
            <Info className="h-3 w-3" />
            <span className="hidden sm:inline">{isVi ? "Phương pháp" : "Method"}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyReport}
            className="h-7 px-2.5 text-[11px] border-border/50 bg-background/50"
          >
            {copiedReport ? (
              <Check className="h-3 w-3 mr-1 text-bull" />
            ) : (
              <Copy className="h-3 w-3 mr-1" />
            )}
            <span>{copiedReport ? (isVi ? "Đã chép" : "Copied") : "MD"}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={loading}
            className="h-7 w-7 p-0 border-border/50 bg-background/50"
            title={isVi ? "Làm mới dữ liệu" : "Refresh audit data"}
          >
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Collapsible Methodology Explainer */}
      {showMethodology && (
        <div className="shrink-0 rounded-xl border border-info/25 bg-info/5 px-3.5 py-2.5 text-xs text-muted-foreground leading-relaxed">
          {isVi ? (
            <>
              <span className="font-semibold text-foreground">Shadow Benchmark:</span>{" "}
              Mô phỏng kết quả nếu bạn giữ đúng SL/TP ban đầu và không phạm lỗi{" "}
              <span className="text-foreground">Chốt non</span>,{" "}
              <span className="text-foreground">Trả thù</span>,{" "}
              <span className="text-foreground">FOMO</span> hoặc{" "}
              <span className="text-foreground">Neo SL</span>. Giá trị{" "}
              <span className="font-mono text-foreground">Δ$ = Shadow − Thực tế</span> thể hiện chi phí cơ hội do lệch kỷ luật.
            </>
          ) : (
            <>
              <span className="font-semibold text-foreground">Shadow Benchmark:</span>{" "}
              Simulates counterfactual PnL had initial invalidation SL and 2R TP been respected without Early Exit, Revenge, FOMO, or Anchoring.{" "}
              <span className="font-mono text-foreground">Δ$ = Shadow − Actual</span> measures discipline leakage.
            </>
          )}
        </div>
      )}

      {/* ── Main Layout: Hero Table FIRST in DOM (Left), Analytics Rail SECOND (Right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_340px] gap-3 items-stretch lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        {/* ═══ 1. HERO SECTION: Per-Trade Shadow Divergence Table ═══ */}
        <section
          data-shadow-hero-table
          className="rounded-xl border border-border/45 bg-card/75 overflow-hidden flex flex-col lg:min-h-0"
        >
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border/35 bg-muted/10">
            <div className="flex items-center gap-2 min-w-0">
              <Scale className="h-4 w-4 text-primary shrink-0" />
              <h2 className="text-sm font-semibold text-foreground truncate">
                {isVi ? "Lệnh nào lệch bao nhiêu" : "Per-Trade Shadow Divergence"}
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-muted/60 text-muted-foreground text-[11px] font-mono tabular-nums">
                {sortedComparisons.length}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>{isVi ? "Sắp theo |Δ$|" : "Sorted by |Δ$|"}</span>
              {sortedComparisons.length > 10 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAllRows((v) => !v)}
                  className="h-auto px-2.5 py-1 rounded-md border-border/60 bg-background/70 text-foreground hover:not-disabled:bg-muted/50 text-[11px] font-medium"
                >
                  {showAllRows
                    ? isVi
                      ? "Thu gọn top 10"
                      : "Show top 10"
                    : isVi
                    ? `Xem tất cả (${sortedComparisons.length})`
                    : `Show all (${sortedComparisons.length})`}
                </Button>
              )}
            </div>
          </div>

          {visibleComparisons.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              {isVi
                ? "Không có lệnh nào khớp bộ lọc hiện tại."
                : "No trades match the selected filter."}
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-auto scrollbar-thin">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-card">
                  <tr className="border-b border-border/50 bg-muted/15 text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
                    <th className="py-2 pl-4 pr-2 font-medium">
                      {isVi ? "Lệnh · Giờ" : "Trade · Time"}
                    </th>
                    <th className="py-2 px-2 font-medium hidden md:table-cell">Lot</th>
                    <th className="py-2 px-2 font-medium hidden md:table-cell">
                      {isVi ? "Giữ thực / chuẩn" : "Hold / Rule"}
                    </th>
                    <th className="py-2 px-2 font-medium text-right hidden md:table-cell">
                      {isVi ? "Thực tế" : "Actual"}
                    </th>
                    <th className="py-2 px-2 font-medium text-right hidden md:table-cell">
                      Shadow
                    </th>
                    <th className="py-2 px-2 font-medium text-right">Δ$</th>
                    <th className="py-2 pl-2 pr-4 font-medium">
                      {isVi ? "Lý do" : "Reason"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/35 text-xs">
                  {visibleComparisons.map((row) => {
                    const isDisciplined = !row.ruleViolated;
                    const reasonText = isVi ? row.reasonVi : row.reasonEn;
                    const deltaSign = row.deltaPnl >= 0 ? "+" : "";

                    return (
                      <tr
                        key={row.ticket}
                        onClick={() => handleRowClick(row.ticket)}
                        className="group hover:bg-muted/30 transition-colors cursor-pointer"
                      >
                        {/* Col 1: Symbol/Ticket/Dir/Time (Visible everywhere) */}
                        <td className="py-2.5 pl-4 pr-2 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <DirectionBadge type={row.type} size="sm" />
                            <span className="font-mono font-semibold text-foreground">
                              {row.symbol}
                            </span>
                            <span className="hidden sm:inline font-mono text-[11px] text-muted-foreground">
                              #{row.ticket}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-muted-foreground mt-0.5 tabular-nums">
                            {formatShortTime(row.closeTime)}
                          </div>
                        </td>

                    {/* Col 2: Lot (Desktop only) */}
                        <td className="py-2 px-2 hidden md:table-cell font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                          {row.volume.toFixed(2)}
                        </td>

                        {/* Col 3: Hold vs Rule duration (Desktop only) */}
                        <td className="py-2 px-2 hidden md:table-cell font-mono text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                          <span>{row.actualDurationMin}m</span>
                          {row.shadowDurationMin !== row.actualDurationMin && (
                            <span className="text-muted-foreground/75">
                              {" "}
                              / {row.shadowDurationMin}m
                            </span>
                          )}
                        </td>

                        {/* Col 4: Actual PnL (Desktop only) */}
                        <td className="py-2 px-2 hidden md:table-cell text-right whitespace-nowrap">
                          <PnlDisplay value={row.actualPnl} size="sm" />
                        </td>

                        {/* Col 5: Shadow PnL (Desktop only) */}
                        <td className="py-2 px-2 hidden md:table-cell text-right whitespace-nowrap">
                          <PnlDisplay value={row.shadowPnl} size="sm" />
                        </td>

                        {/* Col 6: Delta $ (Visible everywhere) */}
                        <td className="py-2 px-2 text-right whitespace-nowrap font-mono font-semibold tabular-nums">
                          <span
                            className={cn(
                              Math.abs(row.deltaPnl) < 0.05
                                ? "text-muted-foreground"
                                : row.deltaPnl > 0
                                ? "text-warn"
                                : "text-bull"
                            )}
                          >
                            {deltaSign}
                            {formatCurrency(row.deltaPnl)}
                          </span>
                        </td>

                        {/* Col 7: Rule badge + concise reason (Visible everywhere) */}
                        <td className="py-2 pl-2 pr-3 w-full">
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <RuleBadge rule={row.ruleViolated} isVi={isVi} />
                                {row.isReplayVerified && (
                                  <span className="text-[11px] font-mono text-bull">
                                    ✓ M30
                                  </span>
                                )}
                              </div>
                              <p
                                className={cn(
                                  "text-[11px] line-clamp-1 mt-0.5",
                                  isDisciplined
                                    ? "text-muted-foreground/80"
                                    : "text-foreground/85"
                                )}
                                title={reasonText}
                              >
                                {reasonText}
                              </p>
                            </div>
                            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 group-hover:text-foreground shrink-0" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Inline Hero Footer (Replaces the 4 removed top KPI cards) */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2.5 border-t border-border/50 bg-muted/20 text-xs font-mono tabular-nums">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                <span className="text-muted-foreground">{isVi ? "Tổng lệch:" : "Total Δ:"}</span>{" "}
                <span
                  className={cn(
                    "font-semibold",
                    heroTotals.delta > 0 ? "text-warn" : heroTotals.delta < 0 ? "text-bull" : "text-foreground"
                  )}
                >
                  {heroTotals.delta >= 0 ? "+" : ""}
                  {formatCurrency(heroTotals.delta)}
                </span>
              </span>
              <span>
                <span className="text-muted-foreground">{isVi ? "Thực tế:" : "Actual:"}</span>{" "}
                <PnlDisplay value={heroTotals.actual} size="sm" />
              </span>
              <span>
                <span className="text-muted-foreground">Shadow:</span>{" "}
                <PnlDisplay value={heroTotals.shadow} size="sm" />
              </span>
            </div>

            <div className="text-[11px] text-muted-foreground">
              {isVi ? "Kỷ luật:" : "Discipline:"}{" "}
              <span className="font-semibold text-foreground">
                {report.summary.disciplineRate}%
              </span>{" "}
              · {report.summary.violationCount}/{report.summary.totalTrades}{" "}
              {isVi ? "vi phạm" : "violations"}
            </div>
          </div>
        </section>

        {/* ═══ 2. RIGHT RAIL: Curve + $ Bias Ranking + Priority Prescription ═══ */}
        <aside className="min-w-0 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5 space-y-3">
          {/* Card 2A: Compact Counterfactual Equity Curve */}
          <div className="rounded-xl border border-border/45 bg-card/75 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <BarChart3 className="h-3.5 w-3.5 text-primary shrink-0" />
                <h3 className="text-xs font-semibold text-foreground truncate">
                  {isVi ? "Thực tế vs Shadow" : "Actual vs Shadow"}
                </h3>
              </div>
              <div className="flex items-center gap-2.5 text-[11px] font-mono">
                <span className="inline-flex items-center gap-1 text-info">
                  <span className="h-2 w-2 rounded-full bg-info" />
                  {formatCurrency(report.summary.actualTotalPnl)}
                </span>
                <span className="inline-flex items-center gap-1 text-bull">
                  <span className="h-2 w-2 rounded-full bg-bull" />
                  {formatCurrency(report.summary.shadowTotalPnl)}
                </span>
              </div>
            </div>

            {counterfactualCurve.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-xs text-muted-foreground">
                {isVi ? "Chưa có dữ liệu đường cong." : "No equity curve data."}
              </div>
            ) : (
              <div className="w-full">
                <AreaChart
                  data={counterfactualCurve}
                  xDataKey="label"
                  aspectRatio={2}
                  curve="monotone"
                >
                  <AreaChart.Grid />
                  <AreaChart.Area dataKey="actual" color="info" />
                  <AreaChart.Area dataKey="shadow" color="bull" />
                  <AreaChart.XAxis ticks={3} />
                  <AreaChart.YAxis
                    ticks={4}
                    format={(value) => `$${Math.round(value)}`}
                  />
                  <AreaChart.Tooltip
                    labels={{
                      actual: isVi ? "Thực tế" : "Actual",
                      shadow: isVi ? "Shadow kỷ luật" : "Shadow",
                    }}
                    formatValue={(value) => formatCurrency(value)}
                  />
                </AreaChart>
              </div>
            )}
          </div>

          {/* Card 2B: Biases Ranked by $ Impact */}
          <div className="rounded-xl border border-border/45 bg-card/75 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-foreground">
                {isVi ? "Xếp hạng bias theo $" : "Biases Ranked by $"}
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                {report.biasMetrics.overallDisciplineScore}/100
              </span>
            </div>

            <div className="space-y-1.5">
              {rankedBiases.map((bias) => {
                const isZero = bias.count === 0;
                const isActiveFilter = violationFilter === bias.key;

                return (
                  <button
                    key={bias.key}
                    type="button"
                    disabled={isZero}
                    onClick={() =>
                      setViolationFilter((prev) => (prev === bias.key ? "all" : bias.key))
                    }
                    className={cn(
                      "w-full text-left rounded-lg border px-2.5 py-2 transition-colors flex items-center justify-between gap-2",
                      isZero
                        ? "border-border/30 bg-muted/10 opacity-55 cursor-default"
                        : isActiveFilter
                        ? "border-primary/50 bg-primary/10 cursor-pointer"
                        : "border-border/45 bg-muted/20 hover:bg-muted/35 cursor-pointer"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "text-xs font-medium truncate",
                            isZero ? "text-muted-foreground" : "text-foreground"
                          )}
                        >
                          {isVi ? bias.labelVi : bias.labelEn}
                        </span>
                        {!isZero && bias.metricTag && (
                          <span className="text-[11px] font-mono text-muted-foreground">
                            ({bias.metricTag})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground mt-0.5 tabular-nums">
                        {isZero
                          ? isVi
                            ? "chưa đủ dữ liệu · 0/5"
                            : "insufficient data · 0/5"
                          : isVi
                          ? `${bias.count} lệnh · ${bias.signedDeltaUsd >= 0 ? "+" : ""}${formatCurrency(bias.signedDeltaUsd)}`
                          : `${bias.count} trades · ${bias.signedDeltaUsd >= 0 ? "+" : ""}${formatCurrency(bias.signedDeltaUsd)}`}
                      </div>
                    </div>

                    {!isZero && (
                      <span
                        className={cn(
                          "shrink-0 font-mono text-xs font-semibold tabular-nums",
                          bias.isViolationTone ? "text-warn" : "text-info"
                        )}
                      >
                        {formatCurrency(bias.absImpactUsd)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2C: Priority Behavioral Prescription (1-line + Expand) */}
          {primaryRecommendation && (
            <div className="rounded-xl border border-border/45 bg-card/75 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Lightbulb className="h-3.5 w-3.5 text-warn shrink-0" />
                  <h3 className="text-xs font-semibold text-foreground truncate">
                    {isVi ? "Toa thuốc hành vi" : "Priority Prescription"}
                  </h3>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCoachDetail((v) => !v)}
                  className="h-auto px-1.5 py-0.5 gap-0.5 text-[11px] font-medium text-muted-foreground hover:not-disabled:text-foreground shrink-0"
                >
                  <span>{showCoachDetail ? (isVi ? "Thu gọn" : "Hide") : isVi ? "Chi tiết" : "Details"}</span>
                  <ChevronDown
                    className={cn(
                      "h-3 w-3 transition-transform",
                      showCoachDetail && "rotate-180"
                    )}
                  />
                </Button>
              </div>

              <p className="text-xs text-foreground font-medium leading-snug">
                {isVi ? primaryRecommendation.titleVi : primaryRecommendation.titleEn}
              </p>

              {showCoachDetail && (
                <div className="space-y-2 pt-1 border-t border-border/40">
                  {report.recommendations.map((rec) => (
                    <div key={rec.id} className="space-y-0.5 text-[11px]">
                      <div className="font-semibold text-foreground flex items-center gap-1.5">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full shrink-0",
                            rec.severity === "danger"
                              ? "bg-bear"
                              : rec.severity === "warning"
                              ? "bg-warn"
                              : "bg-info"
                          )}
                        />
                        <span>{isVi ? rec.titleVi : rec.titleEn}</span>
                      </div>
                      <p className="text-muted-foreground leading-relaxed pl-3">
                        {isVi ? rec.descVi : rec.descEn}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Slide-over Counterfactual Trade Inspector */}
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

function RuleBadge({
  rule,
  isVi,
}: {
  rule: ShadowTradeComparison["ruleViolated"];
  isVi: boolean;
}) {
  if (!rule) {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-bull/10 text-bull border border-bull/25">
        {isVi ? "KỶ LUẬT" : "CLEAN"}
      </span>
    );
  }

  const labelMap: Record<NonNullable<ShadowTradeComparison["ruleViolated"]>, { vi: string; en: string; cls: string }> = {
    ProtectiveExit: {
      vi: "BẢO TOÀN",
      en: "PROTECT",
      cls: "bg-info/10 text-info border-info/25",
    },
    EarlyExit: {
      vi: "CHỐT NON",
      en: "EARLY EXIT",
      cls: "bg-warn/15 text-warn border-warn/30",
    },
    Revenge: {
      vi: "TRẢ THÙ",
      en: "REVENGE",
      cls: "bg-bear/15 text-bear border-bear/30",
    },
    FOMO: {
      vi: "FOMO",
      en: "FOMO",
      cls: "bg-warn/15 text-warn border-warn/30",
    },
    Disposition: {
      vi: "GỒNG LỖ",
      en: "DISPOSITION",
      cls: "bg-bear/15 text-bear border-bear/30",
    },
    Anchoring: {
      vi: "NEO SL",
      en: "ANCHORING",
      cls: "bg-primary/15 text-primary border-primary/30",
    },
  };

  const entry = labelMap[rule];
  return (
    <span
      className={cn(
        "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono font-medium border",
        entry.cls
      )}
    >
      {isVi ? entry.vi : entry.en}
    </span>
  );
}
