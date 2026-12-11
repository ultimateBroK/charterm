"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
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
import type { MarketCounterfactualOutcome } from "@/lib/desk/market-counterfactual";
import { ShadowTradeInspectionDialog } from "./shadow-trade-inspection-dialog";
import { useI18n } from "@/lib/i18n";
import { formatDateTimeRange, formatDateTimeSeparated } from "@/lib/time/display";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { Button } from "@/components/panelui/button";
import { Badge } from "@/components/panelui/badge";
import { ButtonGroup } from "@/components/panelui/button-group";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { RollingNumber } from "@/components/panelui/rolling-number";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import {
  Scale,
  RefreshCw,
  Copy,
  Check,
  FlaskConical,
  Lightbulb,
  Info,
  ChevronRight,
  BarChart3,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { cn } from "@/lib/utils";
import { AreaChart } from "@/components/panelui/area-chart";
import { formatCurrency } from "@/lib/common/formatting";
import { DirectionBadge, PnlDisplay } from "@/components/trading/trading-atoms";

type DataSourceMode = "live" | "demo";
type SortMode = "recent" | "oldest" | "delta" | "actual";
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
  savedUsd: number;
  missedUsd: number;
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
  if (!Number.isFinite(ms) || ms <= 0) return ts.slice(0, 16);
  const formatted = formatDateTimeSeparated(ms);
  return formatted === "—" ? ts.slice(0, 16) : formatted;
}

function formatTradeTimeWindow(openTs: string, closeTs: string): string {
  const openMs = parseDateMs(openTs);
  const closeMs = parseDateMs(closeTs);
  if (!Number.isFinite(openMs) || openMs <= 0 || !Number.isFinite(closeMs) || closeMs <= 0) {
    return formatShortTime(closeTs || openTs);
  }
  return formatDateTimeRange(openMs, closeMs);
}

function formatSignedUsd(value: number): string {
  if (Math.abs(value) < 0.005) return "$0.00";
  return `${value > 0 ? "+" : ""}${formatCurrency(value)}`;
}

export function ShadowAuditDashboard({
  initialSourceMode = "live",
}: {
  initialSourceMode?: DataSourceMode;
} = {}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const shared = useOptionalPortfolioMt5Data();
  const { autoRefreshSec } = useMt5AutoRefresh();

  const [sourceMode, setSourceMode] = useState<DataSourceMode>(initialSourceMode);
  const [hasExplicitSourceChoice, setHasExplicitSourceChoice] = useState(
    initialSourceMode === "demo"
  );
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedReport, setCopiedReport] = useState(false);
  const [violationFilter, setViolationFilter] = useState<ViolationFilter>("all");
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [inspectionOpen, setInspectionOpen] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);
  const [showCoachDetail, setShowCoachDetail] = useState(false);
  const [verifyingCandles, setVerifyingCandles] = useState(false);
  const [unverifiableTickets, setUnverifiableTickets] = useState<Set<number>>(() => new Set());
  const [standaloneCounterfactuals, setStandaloneCounterfactuals] = useState<Record<number, MarketCounterfactualOutcome>>({});
  const [demoCounterfactuals, setDemoCounterfactuals] = useState<Record<number, MarketCounterfactualOutcome>>({});
  const standaloneHydratedSigRef = useRef<string>("");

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

  const isDemo =
    sourceMode === "demo" || (!hasExplicitSourceChoice && liveHistory.length === 0 && !loading);

  const liveCounterfactuals = shared ? shared.counterfactualMap : standaloneCounterfactuals;
  const activeCounterfactuals = isDemo ? demoCounterfactuals : liveCounterfactuals;
  const mergeSharedCounterfactuals = shared?.mergeCounterfactuals;

  const handleCounterfactualLoaded = useCallback(
    (ticket: number, cf: MarketCounterfactualOutcome) => {
      if (isDemo) {
        setDemoCounterfactuals((prev) => {
          const existing = prev[ticket];
          if (
            existing &&
            existing.outcome === cf.outcome &&
            existing.verdict === cf.verdict &&
            existing.shadowPnl === cf.shadowPnl &&
            existing.shadowExitPrice === cf.shadowExitPrice
          ) {
            return prev;
          }
          return { ...prev, [ticket]: cf };
        });
      } else if (mergeSharedCounterfactuals) {
        mergeSharedCounterfactuals({ [ticket]: cf });
      } else {
        setStandaloneCounterfactuals((prev) => {
          const existing = prev[ticket];
          if (
            existing &&
            existing.outcome === cf.outcome &&
            existing.verdict === cf.verdict &&
            existing.shadowPnl === cf.shadowPnl &&
            existing.shadowExitPrice === cf.shadowExitPrice
          ) {
            return prev;
          }
          return { ...prev, [ticket]: cf };
        });
      }
    },
    [isDemo, mergeSharedCounterfactuals]
  );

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
    return analyzeBehavioralBiases(
      trades,
      entries,
      activeCounterfactuals,
      !isDemo ? shared?.serverOffsetHours : undefined
    );
  }, [trades, entries, activeCounterfactuals, isDemo, shared?.serverOffsetHours]);

  const effectiveUnverifiableTickets = useMemo(() => {
    if (!isDemo && shared) {
      return new Set<number>(shared.unverifiableTickets);
    }
    return unverifiableTickets;
  }, [isDemo, shared, unverifiableTickets]);

  const unverifiedEarlyExitCount = useMemo(() => {
    return report.comparisons.filter(
      (c) => c.ruleViolated === "EarlyExit" && !c.isReplayVerified
    ).length;
  }, [report.comparisons]);

  const unverifiedTrades = useMemo(() => {
    const candidateTickets = new Set(
      report.comparisons
        .filter(
          (c) =>
            !c.isReplayVerified &&
            !effectiveUnverifiableTickets.has(c.ticket)
        )
        .map((c) => c.ticket)
    );
    return trades.filter((t) => candidateTickets.has(t.ticket));
  }, [report.comparisons, trades, effectiveUnverifiableTickets]);

  const runBatchCounterfactuals = useCallback(
    async (
      targetTrades: Mt5HistoryTrade[],
      forceRefresh: boolean,
      signal?: AbortSignal
    ) => {
      if (targetTrades.length === 0) return;
      setVerifyingCandles(true);
      try {
        const res = await fetch("/api/mt5/shadow-counterfactuals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trades: targetTrades,
            serverOffsetHours: !isDemo ? shared?.serverOffsetHours : undefined,
            forceRefresh,
          }),
          signal,
        });
        if (!res.ok || signal?.aborted) return;
        const data = await res.json();
        if (signal?.aborted || !data?.success) return;

        if (data.counterfactuals && typeof data.counterfactuals === "object") {
          const updates = data.counterfactuals as Record<number, MarketCounterfactualOutcome>;
          if (isDemo) {
            setDemoCounterfactuals((prev) => ({ ...prev, ...updates }));
          } else if (shared) {
            shared.mergeCounterfactuals(updates);
          } else {
            setStandaloneCounterfactuals((prev) => ({ ...prev, ...updates }));
          }
        }
        if (Array.isArray(data.unverifiableTickets)) {
          setUnverifiableTickets((prev) => {
            const next = forceRefresh ? new Set<number>() : new Set(prev);
            for (const ticket of data.unverifiableTickets) {
              const num = Number(ticket);
              if (Number.isFinite(num)) next.add(num);
            }
            return next;
          });
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      } finally {
        setVerifyingCandles(false);
      }
    },
    [isDemo, shared]
  );

  // Automatic batch hydration when mounted standalone (without PortfolioMt5Provider)
  useEffect(() => {
    if (shared || isDemo || trades.length === 0 || unverifiedTrades.length === 0) return;
    const sig = unverifiedTrades
      .map((t) => t.ticket)
      .sort((a, b) => a - b)
      .join(",");
    if (!sig || sig === standaloneHydratedSigRef.current) return;
    standaloneHydratedSigRef.current = sig;

    const controller = new AbortController();
    let completed = false;
    void runBatchCounterfactuals(unverifiedTrades, false, controller.signal).finally(() => {
      completed = true;
    });
    return () => {
      controller.abort();
      if (!completed && standaloneHydratedSigRef.current === sig) {
        standaloneHydratedSigRef.current = "";
      }
    };
  }, [shared, isDemo, trades.length, unverifiedTrades, runBatchCounterfactuals]);

  const isVerifyingCandles =
    !isDemo && shared ? shared.verifyingCounterfactuals : verifyingCandles;

  const handleVerifyCandles = useCallback(async () => {
    if (isVerifyingCandles) return;
    if (!isDemo && shared) {
      await shared.verifyCounterfactuals(true);
      return;
    }
    const targets = unverifiedTrades.length > 0 ? unverifiedTrades : trades;
    if (targets.length === 0) return;
    await runBatchCounterfactuals(targets, true);
  }, [isVerifyingCandles, isDemo, shared, unverifiedTrades, trades, runBatchCounterfactuals]);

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

  // Hero Table comparisons: filtered + searched + sorted
  const sortedComparisons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const byFilter =
      violationFilter === "all"
        ? report.comparisons
        : violationFilter === "violations-only"
        ? report.comparisons.filter((c) => c.ruleViolated !== null && c.ruleViolated !== "ProtectiveExit")
        : violationFilter === "disciplined-only"
        ? report.comparisons.filter((c) => c.ruleViolated === null || c.ruleViolated === "ProtectiveExit")
        : report.comparisons.filter((c) => c.ruleViolated === violationFilter);

    const base = q
      ? byFilter.filter(
          (c) =>
            c.symbol.toLowerCase().includes(q) ||
            String(c.ticket).includes(q)
        )
      : byFilter;

    return [...base].sort((a, b) => {
      const aTime = parseDateMs(a.closeTime || a.openTime);
      const bTime = parseDateMs(b.closeTime || b.openTime);

      if (sortMode === "recent") {
        if (bTime !== aTime) return bTime - aTime;
        return b.ticket - a.ticket;
      }
      if (sortMode === "oldest") {
        if (aTime !== bTime) return aTime - bTime;
        return a.ticket - b.ticket;
      }
      if (sortMode === "actual") {
        const pnlDiff = a.actualPnl - b.actualPnl;
        if (Math.abs(pnlDiff) > 0.005) return pnlDiff;
        return bTime - aTime;
      }
      const diff = Math.abs(b.deltaPnl) - Math.abs(a.deltaPnl);
      if (Math.abs(diff) > 0.005) return diff;
      return bTime - aTime;
    });
  }, [report.comparisons, violationFilter, searchQuery, sortMode]);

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

  // Rank all biases by net/abs $ impact desc
  const rankedBiases: RankedBiasRow[] = useMemo(() => {
    const rows = BIAS_CATALOG.map((meta) => {
      const matched = report.comparisons.filter((c) => c.ruleViolated === meta.key);
      const count = matched.length;
      const absImpactUsd = matched.reduce((acc, c) => acc + Math.abs(c.deltaPnl), 0);
      const signedDeltaUsd = matched.reduce((acc, c) => acc + c.deltaPnl, 0);
      const savedUsd = matched.reduce((acc, c) => (c.deltaPnl > 0 ? acc + c.deltaPnl : acc), 0);
      const missedUsd = matched.reduce((acc, c) => (c.deltaPnl < 0 ? acc + c.deltaPnl : acc), 0);

      let metricTag: string | null = null;
      if (meta.key === "Disposition" && count > 0 && report.biasMetrics.disposition.ratio > 0) {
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
        savedUsd,
        missedUsd,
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
  const activeFilterMeta = BIAS_CATALOG.find((b) => b.key === violationFilter) ?? null;

  const handleCopyReport = async () => {
    const lines: string[] = [
      `# Behavioral Bias & Shadow Audit Report`,
      `Date: ${new Date().toISOString()}`,
      `Dataset: ${isDemo ? "HKUDS Vibe-Trading Demo Fixture" : "MT5 Live & Journal"}`,
      ``,
      `## Summary`,
      `- Delta-PnL: ${formatSignedUsd(report.summary.deltaTotalPnl)}`,
      `- Actual PnL: ${formatCurrency(report.summary.actualTotalPnl)} | Shadow: ${formatCurrency(report.summary.shadowTotalPnl)}`,
      `- Discipline Score: ${report.biasMetrics.overallDisciplineScore}/100 (${report.summary.disciplineRate}% clean)`,
      `- Trades: ${report.summary.totalTrades} (${report.summary.violationCount} violations)`,
      ``,
      `## Top Biases by $ Impact`,
      ...rankedBiases.map(
        (b) =>
          `- ${isVi ? b.labelVi : b.labelEn}: ${b.count} trades | Net ${formatSignedUsd(b.signedDeltaUsd)} (Gross $${b.absImpactUsd.toFixed(2)})`
      ),
      ``,
      `## Prescriptions`,
      ...report.recommendations.map(
        (r, i) => `${i + 1}. ${isVi ? r.titleVi : r.titleEn} — ${isVi ? r.descVi : r.descEn}`
      ),
    ];

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(lines.join("\n"));
        setCopiedReport(true);
        setTimeout(() => setCopiedReport(false), 2500);
      }
    } catch {
      // ignore clipboard permission error in restricted contexts
    }
  };

  const activeBiases = rankedBiases.filter((b) => b.count > 0);
  const zeroBiases = rankedBiases.filter((b) => b.count === 0);

  return (
    <div className="flex flex-col gap-2.5 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* ── Compact Quiet Toolbar ── */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/45">
        <div className="flex flex-wrap items-center gap-1.5">
          <ButtonGroup aria-label={isVi ? "Bộ lọc nguồn và vi phạm" : "Source and violation filters"} className="flex-wrap max-w-full">
          {/* Source toggle */}
          <ButtonGroup aria-label={isVi ? "Nguồn dữ liệu" : "Data source"}>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={!isDemo}
              onClick={() => {
                setHasExplicitSourceChoice(true);
                setSourceMode("live");
              }}
              className="h-7 px-2.5 text-[11px] font-medium"
            >
              {isVi ? "MT5 thực tế" : "Live MT5"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={isDemo}
              onClick={() => {
                setHasExplicitSourceChoice(true);
                setSourceMode("demo");
              }}
              className="h-7 px-2.5 text-[11px] font-medium gap-1"
            >
              <FlaskConical className={cn("h-3 w-3", isDemo && "text-warn")} />
              <span>{isVi ? "Mẫu đối soát" : "Sample"}</span>
            </Button>
          </ButtonGroup>

          {/* Violation filters */}
          <ButtonGroup aria-label={isVi ? "Lọc kỷ luật" : "Discipline filter"}>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={violationFilter === "all"}
              onClick={() => setViolationFilter("all")}
              className="h-7 px-2.5 text-[11px] font-medium"
            >
              {isVi ? `Tất cả (${report.summary.totalTrades})` : `All (${report.summary.totalTrades})`}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={violationFilter === "violations-only"}
              onClick={() => setViolationFilter("violations-only")}
              className="h-7 px-2.5 text-[11px] font-medium"
            >
              <span className="size-1.5 rounded-full bg-bear shrink-0" />
              {isVi
                ? `Lệch kỷ luật (${report.summary.violationCount})`
                : `Violations (${report.summary.violationCount})`}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={violationFilter === "disciplined-only"}
              onClick={() => setViolationFilter("disciplined-only")}
              className="h-7 px-2.5 text-[11px] font-medium"
            >
              <span className="size-1.5 rounded-full bg-bull shrink-0" />
              {isVi ? "Đúng chuẩn" : "Clean"}
            </Button>
          </ButtonGroup>
        </ButtonGroup>

          {activeFilterMeta && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViolationFilter("all")}
              className="h-auto px-2 py-1 rounded-md border-primary/35 bg-primary/10 text-primary text-[11px] font-medium hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
            >
              {isVi ? activeFilterMeta.labelVi : activeFilterMeta.labelEn} ×
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(isVerifyingCandles || unverifiedTrades.length > 0) && (
            <Button
              variant="outline"
              size="xs"
              onClick={handleVerifyCandles}
              disabled={isVerifyingCandles}
              className="gap-1 border-bull/35 bg-bull/10 text-bull text-[11px] hover:not-disabled:bg-bull/15 hover:not-disabled:text-bull"
              title={
                isVi
                  ? "Kiểm chứng hàng loạt toàn bộ lệnh với dữ liệu nến thực tế và đồng bộ bộ nhớ đệm"
                  : "Batch-verify all trades against real market candles"
              }
            >
              <Sparkles className={cn("h-3 w-3", isVerifyingCandles && "animate-pulse")} />
              <span>
                {isVerifyingCandles
                  ? isVi
                    ? "Đang kiểm chứng nến..."
                    : "Verifying candles..."
                  : isVi
                  ? `Kiểm chứng nến (${unverifiedTrades.length})`
                  : `Verify Candles (${unverifiedTrades.length})`}
              </span>
            </Button>
          )}

          {report.summary.replayVerifiedCount > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md border border-bull/30 bg-bull/10 text-bull text-[11px]">
              ✓{" "}
              <span className="font-mono tabular-nums">
                {report.summary.replayVerifiedCount}/{report.summary.totalTrades}
              </span>{" "}
              {isVi ? "nến xác thực" : "replay verified"}
            </span>
          )}

          <ButtonGroup aria-label={isVi ? "Thao tác báo cáo" : "Report actions"}>
            <Button
              variant="ghost"
              size="xs"
              aria-pressed={showMethodology}
              aria-expanded={showMethodology}
              onClick={() => setShowMethodology((v) => !v)}
              className="gap-1 text-[11px] transition-colors duration-150"
            >
              <Info className={cn("h-3 w-3", showMethodology && "text-info")} />
              <span className="hidden sm:inline">{isVi ? "Phương pháp" : "Method"}</span>
            </Button>

            <Button
              variant="ghost"
              size="xs"
              onClick={handleCopyReport}
              className="text-[11px]"
            >
              {copiedReport ? (
                <Check className="h-3 w-3 text-bull" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copiedReport ? (isVi ? "Đã chép" : "Copied") : "MD"}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon-xs"
              onClick={handleRefresh}
              disabled={loading}
              title={isVi ? "Làm mới dữ liệu" : "Refresh audit data"}
              aria-label={isVi ? "Làm mới dữ liệu" : "Refresh audit data"}
            >
              <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
            </Button>
          </ButtonGroup>
        </div>
      </div>

      {/* Collapsible Methodology Explainer */}
      <CollapsibleContent
        open={showMethodology}
        className="shrink-0"
        innerClassName="rounded-xl border border-info/25 bg-info/5 px-3.5 py-2.5 text-xs text-muted-foreground leading-relaxed"
      >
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
      </CollapsibleContent>

      {/* ── Main Layout: Hero Table FIRST in DOM (Left), Analytics Rail SECOND (Right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_350px] gap-3 items-stretch lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        {/* ═══ 1. HERO SECTION: Per-Trade Shadow Divergence Table ═══ */}
        <section
          data-shadow-hero-table
          className={cn("rounded-xl overflow-hidden flex flex-col lg:min-h-0", FROSTED_CARD_SURFACE)}
        >
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-border/35 bg-muted/10">
            <div className="flex items-center gap-2 min-w-0">
              <Scale className="h-4 w-4 text-primary shrink-0" />
              <h2 className="text-sm font-semibold text-foreground truncate">
                {isVi ? "Lệnh nào lệch bao nhiêu" : "Per-Trade Shadow Divergence"}
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-muted/60 text-muted-foreground text-[11px] font-mono tabular-nums">
                {sortedComparisons.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {/* Quick symbol / ticket search */}
              <div className="relative flex items-center">
                <Search className="h-3 w-3 absolute left-2 text-muted-foreground/70 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isVi ? "Mã / #ticket" : "Symbol / #ticket"}
                  aria-label={isVi ? "Tìm theo mã hoặc ticket" : "Filter by symbol or ticket"}
                  className="h-7 w-28 sm:w-32 rounded-md border border-border/60 bg-background/70 pl-6 pr-5 text-[11px] font-mono text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring"
                />
                {searchQuery && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setSearchQuery("")}
                    aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
                    className="absolute right-0.5 size-6 text-muted-foreground"
                  >
                    <X className="size-3" />
                  </Button>
                )}
              </div>

              {/* Interactive sort mode */}
              <ButtonGroup aria-label={isVi ? "Sắp xếp" : "Sort order"}>
                {(
                  [
                    { id: "recent", label: isVi ? "Mới nhất" : "Newest" },
                    { id: "oldest", label: isVi ? "Cũ nhất" : "Oldest" },
                    { id: "delta", label: "|Δ$|" },
                    { id: "actual", label: isVi ? "PnL" : "Actual" },
                  ] as const
                ).map((item) => (
                  <Button
                    key={item.id}
                    variant="ghost"
                    size="xs"
                    aria-pressed={sortMode === item.id}
                    onClick={() => setSortMode(item.id)}
                    className="h-6 px-2 text-[11px] font-medium"
                  >
                    {item.label}
                  </Button>
                ))}
              </ButtonGroup>

              {sortedComparisons.length > 10 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAllRows((v) => !v)}
                  className="h-7 px-2.5 rounded-md border-border/60 bg-background/70 text-foreground hover:not-disabled:bg-muted/50 text-[11px] font-medium"
                >
                  {showAllRows
                    ? isVi
                      ? "Top 10"
                      : "Top 10"
                    : isVi
                    ? `Tất cả (${sortedComparisons.length})`
                    : `All (${sortedComparisons.length})`}
                </Button>
              )}
            </div>
          </div>

          {visibleComparisons.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2.5 p-8 text-center text-xs text-muted-foreground">
              {!isDemo && trades.length === 0 ? (
                <>
                  <p>
                    {isVi
                      ? "Tài khoản MT5 hiện chưa có lịch sử lệnh đóng để đối soát."
                      : "Live MT5 account currently has no closed trade history to audit."}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setHasExplicitSourceChoice(true);
                      setSourceMode("demo");
                    }}
                    className="h-7 px-3 text-[11px] gap-1.5 border-warn/35 bg-warn/10 text-warn hover:not-disabled:bg-warn/15"
                  >
                    <FlaskConical className="h-3 w-3" />
                    <span>{isVi ? "Xem dữ liệu mẫu đối soát" : "View Sample Audit"}</span>
                  </Button>
                </>
              ) : (
                <p>
                  {isVi
                    ? "Không có lệnh nào khớp bộ lọc hiện tại."
                    : "No trades match the selected filter."}
                </p>
              )}
            </div>
          ) : (
            <Table
              density="compact"
              framed
              maxHeight="540px"
              containerClassName="flex-1 min-h-0 lg:max-h-full! scrollbar-thin [&>[data-slot=table]]:text-xs"
              containerProps={{
                tabIndex: 0,
                role: "region",
                "aria-label": isVi ? "Đối chiếu Shadow Audit" : "Shadow audit ledger",
              }}
            >
              <TableHeader className="in-data-[sticky]:bg-card">
                <TableRow className="border-b border-border/50 bg-muted/15 text-[11px] uppercase tracking-wider text-muted-foreground hover:bg-muted/15">
                  <TableHead className="py-2 pl-4 pr-2 font-medium h-auto">
                    {isVi ? "Lệnh · Giờ (Mở → Đóng)" : "Trade · Window"}
                  </TableHead>
                  <TableHead className="py-2 px-2 font-medium h-auto hidden md:table-cell">Lot</TableHead>
                  <TableHead className="py-2 px-2 font-medium h-auto hidden md:table-cell">
                    {isVi ? "Giữ / Chuẩn" : "Hold / Rule"}
                  </TableHead>
                  <TableHead align="end" className="py-2 px-2 font-medium h-auto hidden md:table-cell">
                    {isVi ? "Thực tế" : "Actual"}
                  </TableHead>
                  <TableHead align="end" className="py-2 px-2 font-medium h-auto hidden md:table-cell">
                    Shadow
                  </TableHead>
                  <TableHead align="end" className="py-2 px-2 font-medium h-auto">Δ$</TableHead>
                  <TableHead className="py-2 pl-2 pr-4 font-medium h-auto">
                    {isVi ? "Lý do" : "Reason"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border/35 text-xs">
                {visibleComparisons.map((row) => {
                  const isDisciplined = !row.ruleViolated;
                  const reasonText = isVi ? row.reasonVi : row.reasonEn;
                  const deltaSign = row.deltaPnl >= 0 ? "+" : "";
                  const isSkippedLuckyWin = row.ruleViolated === "Revenge" && row.actualPnl > 0 && row.deltaPnl < 0;
                  const isBeatShadow =
                    row.ruleViolated === "ProtectiveExit" ||
                    (!row.ruleViolated && row.deltaPnl < 0);

                  return (
                    <TableRow
                      key={row.ticket}
                      onClick={() => handleRowClick(row.ticket)}
                      className="group hover:bg-muted/30 transition-colors cursor-pointer"
                    >
                      {/* Col 1: Symbol/Ticket/Dir/Time (Visible everywhere) */}
                      <TableCell className="py-2 pl-4 pr-2 whitespace-nowrap">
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
                          {formatTradeTimeWindow(row.openTime, row.closeTime)}
                        </div>
                      </TableCell>

                      {/* Col 2: Lot (Desktop only) */}
                      <TableCell className="py-2 px-2 hidden md:table-cell font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                        {row.volume.toFixed(2)}
                      </TableCell>

                      {/* Col 3: Hold vs Rule duration (Desktop only) */}
                      <TableCell className="py-2 px-2 hidden md:table-cell font-mono text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                        <span>{row.actualDurationMin}m</span>
                        {row.shadowDurationMin !== row.actualDurationMin && (
                          <span className="text-muted-foreground/75">
                            {row.shadowDurationMin === 0 ? " / Skip" : ` / ${row.shadowDurationMin}m`}
                          </span>
                        )}
                      </TableCell>

                      {/* Col 4: Actual PnL (Desktop only) */}
                      <TableCell align="end" className="py-2 px-2 hidden md:table-cell whitespace-nowrap">
                        <PnlDisplay value={row.actualPnl} size="sm" />
                      </TableCell>

                      {/* Col 5: Shadow PnL (Desktop only) */}
                      <TableCell align="end" className="py-2 px-2 hidden md:table-cell whitespace-nowrap">
                        <PnlDisplay value={row.shadowPnl} size="sm" />
                      </TableCell>

                      {/* Col 6: Delta $ (Visible everywhere) */}
                      <TableCell align="end" className="py-2 px-2 whitespace-nowrap font-mono font-semibold tabular-nums">
                        <span
                          className={cn(
                            Math.abs(row.deltaPnl) < 0.05 || isSkippedLuckyWin
                              ? "text-muted-foreground"
                              : isBeatShadow
                              ? "text-bull"
                              : row.deltaPnl > 0
                              ? "text-warn"
                              : "text-muted-foreground"
                          )}
                        >
                          {deltaSign}
                          {formatCurrency(row.deltaPnl)}
                        </span>
                      </TableCell>

                      {/* Col 7: Rule badge + concise reason (Visible everywhere) */}
                      <TableCell className="py-2 pl-2 pr-3 w-full">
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
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {/* Inline Hero Footer */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2 border-t border-border/50 bg-muted/20 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-baseline gap-1">
                <span className="text-muted-foreground">{isVi ? "Tổng lệch:" : "Total Δ:"}</span>
                <span
                  className={cn(
                    "font-mono tabular-nums font-semibold",
                    heroTotals.delta > 0 ? "text-warn" : heroTotals.delta < 0 ? "text-bull" : "text-foreground"
                  )}
                >
                  <RollingNumber
                    value={heroTotals.delta}
                    format={{ style: "currency", currency: "USD", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                    duration={340}
                  />
                </span>
              </span>
              <span className="inline-flex items-baseline gap-1">
                <span className="text-muted-foreground">{isVi ? "Thực tế:" : "Actual:"}</span>
                <PnlDisplay value={heroTotals.actual} size="sm" animated />
              </span>
              <span className="inline-flex items-baseline gap-1">
                <span className="text-muted-foreground">Shadow:</span>
                <PnlDisplay value={heroTotals.shadow} size="sm" animated />
              </span>
            </div>

            <div className="text-[11px] text-muted-foreground inline-flex flex-wrap items-baseline gap-1">
              {sortedComparisons.length !== report.summary.totalTrades && (
                <span className="mr-1 text-foreground/80 inline-flex items-baseline gap-1">
                  <span>{isVi ? "Đang lọc" : "Showing"}</span>
                  <span className="font-mono tabular-nums">
                    <RollingNumber value={sortedComparisons.length} format={{ maximumFractionDigits: 0 }} duration={240} />/{report.summary.totalTrades}
                  </span>
                  <span>·</span>
                </span>
              )}
              <span>{isVi ? "Lệnh chuẩn:" : "Clean Rate:"}</span>
              <span className="font-mono tabular-nums font-semibold text-foreground">
                <RollingNumber
                  value={report.summary.disciplineRate / 100}
                  format={{ style: "percent", maximumFractionDigits: 0 }}
                  duration={320}
                />
              </span>
              <span>·</span>
              <span className="font-mono tabular-nums">
                <RollingNumber value={report.summary.violationCount} format={{ maximumFractionDigits: 0 }} duration={260} />/{report.summary.totalTrades}
              </span>
              <span>{isVi ? "vi phạm" : "violations"}</span>
            </div>
          </div>
        </section>

        {/* ═══ 2. RIGHT RAIL: Curve + $ Bias Ranking + Priority Prescription ═══ */}
        <aside className="min-w-0 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5 space-y-2.5">
          {/* Card 2A: Compact Counterfactual Equity Curve */}
          <div className={cn("rounded-xl p-3 space-y-2", FROSTED_CARD_SURFACE)}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-0">
                <BarChart3 className="h-3.5 w-3.5 text-primary shrink-0" />
                <h3 className="text-xs font-semibold text-foreground truncate">
                  {isVi ? "Thực tế vs Shadow" : "Actual vs Shadow"}
                </h3>
              </div>
              <div className="flex items-center gap-2.5 text-[11px]">
                <span className="inline-flex items-center gap-1 text-info">
                  <span className="h-2 w-2 rounded-full bg-info" />
                  <span className="text-muted-foreground">{isVi ? "Thực" : "Actual"}</span>
                  <span className="font-mono tabular-nums">
                    <RollingNumber
                      value={report.summary.actualTotalPnl}
                      format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                      duration={360}
                    />
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-bull">
                  <span className="h-2 w-2 rounded-full bg-bull" />
                  <span className="text-muted-foreground">Shadow</span>
                  <span className="font-mono tabular-nums">
                    <RollingNumber
                      value={report.summary.shadowTotalPnl}
                      format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                      duration={360}
                    />
                  </span>
                </span>
              </div>
            </div>

            {counterfactualCurve.length === 0 ? (
              <div className="h-36 flex items-center justify-center text-xs text-muted-foreground">
                {isVi ? "Chưa có dữ liệu đường cong." : "No equity curve data."}
              </div>
            ) : (
              <div className="w-full">
                <AreaChart
                  data={counterfactualCurve}
                  xDataKey="label"
                  aspectRatio={2.2}
                  curve="monotone"
                >
                  <AreaChart.Grid />
                  <AreaChart.ReferenceLine y={0} color="muted-foreground" dashArray="3 4" />
                  <AreaChart.Area dataKey="actual" color="info" />
                  <AreaChart.Area dataKey="shadow" color="success" fillOpacity={0.14} />
                  <AreaChart.XAxis ticks={3} />
                  <AreaChart.YAxis
                    ticks={4}
                    format={(value) => {
                      const rounded = Math.round(value);
                      return rounded < 0 ? `-$${Math.abs(rounded)}` : `$${rounded}`;
                    }}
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
          <div className={cn("rounded-xl p-3 space-y-2", FROSTED_CARD_SURFACE)}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-foreground">
                {isVi ? "Xếp hạng bias theo $" : "Biases Ranked by $"}
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground tabular-nums inline-flex items-baseline">
                <RollingNumber value={report.biasMetrics.overallDisciplineScore} format={{ maximumFractionDigits: 0 }} duration={340} />
                /100
              </span>
            </div>

            {activeBiases.length > 0 && (
              <div className="space-y-1.5">
                {activeBiases.map((bias) => {
                  const isActiveFilter = violationFilter === bias.key;
                  const hasMixedSigns = bias.savedUsd > 0.01 && bias.missedUsd < -0.01;

                  return (
                    <Button
                      key={bias.key}
                      variant={isActiveFilter ? "secondary" : "outline"}
                      fullWidth
                      onClick={() =>
                        setViolationFilter((prev) => (prev === bias.key ? "all" : bias.key))
                      }
                      className={cn(
                        "h-auto justify-between px-2.5 py-2 text-left whitespace-normal",
                        isActiveFilter
                          ? "border border-primary/50 bg-primary/10 hover:not-disabled:bg-primary/15"
                          : "border-border/45 bg-muted/20"
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-foreground truncate">
                            {isVi ? bias.labelVi : bias.labelEn}
                          </span>
                          {bias.metricTag && (
                            <span className="text-[11px] font-mono text-muted-foreground">
                              ({bias.metricTag})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                          {hasMixedSigns ? (
                            isVi ? (
                              <>
                                <span className="font-mono tabular-nums">{bias.count}</span> lệnh · cứu{" "}
                                <span className="font-mono tabular-nums">+${bias.savedUsd.toFixed(0)}</span> / bỏ{" "}
                                <span className="font-mono tabular-nums">-${Math.abs(bias.missedUsd).toFixed(0)}</span>
                              </>
                            ) : (
                              <>
                                <span className="font-mono tabular-nums">{bias.count}</span> trades · saved{" "}
                                <span className="font-mono tabular-nums">+${bias.savedUsd.toFixed(0)}</span> / skipped{" "}
                                <span className="font-mono tabular-nums">-${Math.abs(bias.missedUsd).toFixed(0)}</span>
                              </>
                            )
                          ) : isVi ? (
                            <>
                              <span className="font-mono tabular-nums">{bias.count}</span> lệnh
                              {bias.key === "EarlyExit" && unverifiedEarlyExitCount > 0 ? " · gồm ước tính" : ""}
                            </>
                          ) : (
                            <>
                              <span className="font-mono tabular-nums">{bias.count}</span> trades
                              {bias.key === "EarlyExit" && unverifiedEarlyExitCount > 0 ? " · incl. heuristic" : ""}
                            </>
                          )}
                        </div>
                      </div>

                      <span
                        className={cn(
                          "shrink-0 font-mono text-xs font-semibold tabular-nums",
                          bias.isViolationTone ? "text-warn" : "text-info"
                        )}
                      >
                        {formatSignedUsd(bias.signedDeltaUsd)}
                      </span>
                    </Button>
                  );
                })}
              </div>
            )}

            {zeroBiases.length > 0 && (
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                {zeroBiases.map((bias) => (
                  <div
                    key={bias.key}
                    className="rounded-lg border border-border/30 bg-muted/10 px-2 py-1.5 opacity-65"
                  >
                    <div className="text-[11px] font-medium text-muted-foreground truncate">
                      {isVi ? bias.labelVi : bias.labelEn}
                    </div>
                    <div className="text-[10px] text-muted-foreground/80 truncate">
                      {report.summary.totalTrades === 0
                        ? isVi
                          ? "0 lệnh"
                          : "0 trades"
                        : bias.key === "ProtectiveExit" && report.summary.replayVerifiedCount === 0
                        ? isVi
                          ? "cần kiểm chứng nến"
                          : "needs candle replay"
                        : isVi
                        ? "0 phát hiện"
                        : "0 detected"}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 2C: Priority Behavioral Prescription (1-line + Expand) */}
          {primaryRecommendation && (
            <div className={cn("rounded-xl p-3 space-y-1.5", FROSTED_CARD_SURFACE)}>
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
                  aria-expanded={showCoachDetail}
                  onClick={() => setShowCoachDetail((v) => !v)}
                  className="h-auto px-1.5 py-0.5 gap-0.5 text-[11px] font-medium text-muted-foreground hover:not-disabled:text-foreground shrink-0 transition-colors duration-150"
                >
                  <span>{showCoachDetail ? (isVi ? "Thu gọn" : "Hide") : isVi ? "Chi tiết" : "Details"}</span>
                  <ToggleChevron open={showCoachDetail} className="h-3 w-3" />
                </Button>
              </div>

              <p className="text-xs text-foreground font-medium leading-snug">
                {isVi ? primaryRecommendation.titleVi : primaryRecommendation.titleEn}
              </p>

              <CollapsibleContent open={showCoachDetail} innerClassName="space-y-2 pt-1 border-t border-border/40">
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
              </CollapsibleContent>
            </div>
          )}
        </aside>
      </div>

      {/* Slide-over Counterfactual Trade Inspector */}
      <ShadowTradeInspectionDialog
        trade={selectedTrade}
        comparison={selectedComparison}
        journalEntry={selectedJournal}
        initialCounterfactual={selectedTicket ? activeCounterfactuals[selectedTicket] ?? null : null}
        open={inspectionOpen}
        onOpenChange={setInspectionOpen}
        onCounterfactualLoaded={handleCounterfactualLoaded}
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
      <Badge variant="success" size="sm" className="font-medium">
        {isVi ? "KỶ LUẬT" : "CLEAN"}
      </Badge>
    );
  }

  const labelMap: Record<
    NonNullable<ShadowTradeComparison["ruleViolated"]>,
    { vi: string; en: string; variant: "info" | "warning" | "destructive" | "default" }
  > = {
    ProtectiveExit: {
      vi: "BẢO TOÀN",
      en: "PROTECT",
      variant: "info",
    },
    EarlyExit: {
      vi: "CHỐT NON",
      en: "EARLY EXIT",
      variant: "warning",
    },
    Revenge: {
      vi: "TRẢ THÙ",
      en: "REVENGE",
      variant: "destructive",
    },
    FOMO: {
      vi: "FOMO",
      en: "FOMO",
      variant: "warning",
    },
    Disposition: {
      vi: "GỒNG LỖ",
      en: "DISPOSITION",
      variant: "destructive",
    },
    Anchoring: {
      vi: "NEO SL",
      en: "ANCHORING",
      variant: "default",
    },
  };

  const entry = labelMap[rule];
  return (
    <Badge variant={entry.variant} size="sm" className="font-medium">
      {isVi ? entry.vi : entry.en}
    </Badge>
  );
}
