"use client";

import { isMt5Enabled, useMt5Enabled } from "@/lib/mt5/enabled";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Check,
  Copy,
  FlaskConical,
  Info,
  RefreshCw,
  X,
} from "lucide-react";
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
} from "@/lib/desk/behavioral-bias-engine";
import type { MarketCounterfactualOutcome } from "@/lib/desk/market-counterfactual";
import { useI18n } from "@/lib/i18n";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { ButtonGroup } from "@/components/panelui/button-group";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { formatCurrency } from "@/lib/common/formatting";
import { cn } from "@/lib/utils";
import { ShadowTradeInspectionDialog } from "./shadow-trade-inspection-dialog";
import {
  BIAS_CATALOG,
  formatSignedUsd,
  type DataSourceMode,
  type RankedBiasRow,
  type SortMode,
  type ViolationFilter,
} from "./shadow-audit/shared";
import { ShadowPulseBand } from "./shadow-audit/shadow-pulse-band";
import { ShadowDivergencePanel } from "./shadow-audit/shadow-divergence-panel";
import { ShadowTacticalRail } from "./shadow-audit/shadow-tactical-rail";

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
    initialSourceMode === "demo",
  );
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedReport, setCopiedReport] = useState(false);
  const [violationFilter, setViolationFilter] = useState<ViolationFilter>("all");
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [inspectionOpen, setInspectionOpen] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);
  const [verifyingCandles, setVerifyingCandles] = useState(false);
  const [unverifiableTickets, setUnverifiableTickets] = useState<Set<number>>(
    () => new Set(),
  );
  const [standaloneCounterfactuals, setStandaloneCounterfactuals] = useState<
    Record<number, MarketCounterfactualOutcome>
  >({});
  const [demoCounterfactuals, setDemoCounterfactuals] = useState<
    Record<number, MarketCounterfactualOutcome>
  >({});
  const standaloneHydratedSigRef = useRef<string>("");

  // Standalone fallback state if mounted outside PortfolioMt5Provider
  const mt5Enabled = useMt5Enabled();
  const [standaloneHistory, setStandaloneHistory] = useState<Mt5HistoryTrade[]>([]);
  const [standaloneLoading, setStandaloneLoading] = useState<boolean>(!shared);
  const [standaloneJournal, setStandaloneJournal] = useState<
    Record<number, TradeJournalEntry>
  >({});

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
      if (!isMt5Enabled()) return;
      if (isManual) setStandaloneLoading(true);
      try {
        const res = await fetch(`/api/mt5/account?autoRefreshSec=${autoRefreshSec}`);
        if (res.ok) {
          const data = await res.json();
          if (!isMt5Enabled()) return;
          if (Array.isArray(data.history)) setStandaloneHistory(data.history);
        }
      } catch (err) {
        console.error("[ShadowAudit] Failed to fetch MT5 history:", err);
      } finally {
        setStandaloneLoading(false);
      }
    },
    [shared, autoRefreshSec],
  );

  useEffect(() => {
    if (shared) return;
    if (mt5Enabled) {
      void fetchStandaloneData(true);
    } else {
      setStandaloneHistory([]);
      setStandaloneLoading(false);
    }
  }, [shared, mt5Enabled, fetchStandaloneData]);

  const isProprActive = shared?.activeProvider === "propr";
  const isGateDemoActive = shared?.activeProvider === "demo";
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
    sourceMode === "demo" ||
    (!hasExplicitSourceChoice && liveHistory.length === 0 && !loading);

  const liveCounterfactuals = shared ? shared.counterfactualMap : standaloneCounterfactuals;
  const activeCounterfactuals = isDemo ? demoCounterfactuals : liveCounterfactuals;
  const mergeSharedCounterfactuals = shared?.mergeCounterfactuals;

  const handleCounterfactualLoaded = useCallback(
    (ticket: number, cf: MarketCounterfactualOutcome) => {
      const updateMap = (
        prev: Record<number, MarketCounterfactualOutcome>,
      ): Record<number, MarketCounterfactualOutcome> => {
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
      };

      if (isDemo) {
        setDemoCounterfactuals(updateMap);
      } else if (mergeSharedCounterfactuals) {
        mergeSharedCounterfactuals({ [ticket]: cf });
      } else {
        setStandaloneCounterfactuals(updateMap);
      }
    },
    [isDemo, mergeSharedCounterfactuals],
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

  const report: BehavioralAuditReport = useMemo(
    () =>
      analyzeBehavioralBiases(
        trades,
        entries,
        activeCounterfactuals,
        !isDemo ? shared?.serverOffsetHours : undefined,
      ),
    [trades, entries, activeCounterfactuals, isDemo, shared?.serverOffsetHours],
  );

  const effectiveUnverifiableTickets = useMemo(() => {
    if (!isDemo && shared) {
      return new Set<number>(shared.unverifiableTickets);
    }
    return unverifiableTickets;
  }, [isDemo, shared, unverifiableTickets]);

  const unverifiedEarlyExitCount = useMemo(
    () =>
      report.comparisons.filter(
        (c) => c.ruleViolated === "EarlyExit" && !c.isReplayVerified,
      ).length,
    [report.comparisons],
  );

  const unverifiedTrades = useMemo(() => {
    const candidateTickets = new Set(
      report.comparisons
        .filter(
          (c) =>
            !c.isReplayVerified && !effectiveUnverifiableTickets.has(c.ticket),
        )
        .map((c) => c.ticket),
    );
    return trades.filter((t) => candidateTickets.has(t.ticket));
  }, [report.comparisons, trades, effectiveUnverifiableTickets]);

  const runBatchCounterfactuals = useCallback(
    async (
      targetTrades: Mt5HistoryTrade[],
      forceRefresh: boolean,
      signal?: AbortSignal,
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
          const updates = data.counterfactuals as Record<
            number,
            MarketCounterfactualOutcome
          >;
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
    [isDemo, shared],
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
    void runBatchCounterfactuals(unverifiedTrades, false, controller.signal).finally(
      () => {
        completed = true;
      },
    );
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
  }, [
    isVerifyingCandles,
    isDemo,
    shared,
    unverifiedTrades,
    trades,
    runBatchCounterfactuals,
  ]);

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

  const handleRowClick = useCallback((ticket: number) => {
    setSelectedTicket(ticket);
    setInspectionOpen(true);
  }, []);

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
        label: `#${index + 1}`,
        actual: Math.round(actual * 100) / 100,
        shadow: Math.round(shadow * 100) / 100,
      };
    });
  }, [report.comparisons]);

  const sortedComparisons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const byFilter =
      violationFilter === "all"
        ? report.comparisons
        : violationFilter === "violations-only"
          ? report.comparisons.filter(
              (c) => c.ruleViolated !== null && c.ruleViolated !== "ProtectiveExit",
            )
          : violationFilter === "disciplined-only"
            ? report.comparisons.filter(
                (c) => c.ruleViolated === null || c.ruleViolated === "ProtectiveExit",
              )
            : report.comparisons.filter((c) => c.ruleViolated === violationFilter);

    const base = q
      ? byFilter.filter(
          (c) =>
            c.symbol.toLowerCase().includes(q) || String(c.ticket).includes(q),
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

  const visibleComparisons = useMemo(
    () => (showAllRows ? sortedComparisons : sortedComparisons.slice(0, 10)),
    [sortedComparisons, showAllRows],
  );

  const heroTotals = useMemo(() => {
    const actual = sortedComparisons.reduce((s, c) => s + c.actualPnl, 0);
    const shadow = sortedComparisons.reduce((s, c) => s + c.shadowPnl, 0);
    const delta = sortedComparisons.reduce((s, c) => s + c.deltaPnl, 0);
    const violations = sortedComparisons.filter(
      (c) => c.ruleViolated && c.ruleViolated !== "ProtectiveExit",
    ).length;
    return { actual, shadow, delta, violations, count: sortedComparisons.length };
  }, [sortedComparisons]);

  const rankedBiases: RankedBiasRow[] = useMemo(() => {
    const rows = BIAS_CATALOG.map((meta) => {
      const matched = report.comparisons.filter((c) => c.ruleViolated === meta.key);
      const count = matched.length;
      const absImpactUsd = matched.reduce((acc, c) => acc + Math.abs(c.deltaPnl), 0);
      const signedDeltaUsd = matched.reduce((acc, c) => acc + c.deltaPnl, 0);
      const savedUsd = matched.reduce(
        (acc, c) => (c.deltaPnl > 0 ? acc + c.deltaPnl : acc),
        0,
      );
      const missedUsd = matched.reduce(
        (acc, c) => (c.deltaPnl < 0 ? acc + c.deltaPnl : acc),
        0,
      );

      let metricTag: string | null = null;
      if (
        meta.key === "Disposition" &&
        count > 0 &&
        report.biasMetrics.disposition.ratio > 0
      ) {
        metricTag = `${report.biasMetrics.disposition.ratio.toFixed(1)}x`;
      } else if (
        meta.key === "Revenge" &&
        report.biasMetrics.revenge.lotEscalationCount > 0
      ) {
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

  const activeBiases = useMemo(
    () => rankedBiases.filter((b) => b.count > 0),
    [rankedBiases],
  );
  const zeroBiases = useMemo(
    () => rankedBiases.filter((b) => b.count === 0),
    [rankedBiases],
  );
  const activeFilterMeta = BIAS_CATALOG.find((b) => b.key === violationFilter) ?? null;

  const handleCopyReport = async () => {
    const lines: string[] = [
      `# Behavioral Bias & Shadow Audit Report`,
      `Date: ${new Date().toISOString()}`,
      `Dataset: ${isDemo ? "Sample Trade Dataset (Not Live)" : isGateDemoActive ? "Gate Demo & Journal" : isProprActive ? "Propr Live & Journal" : "MT5 Live & Journal"}`,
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
          `- ${isVi ? b.labelVi : b.labelEn}: ${b.count} trades | Net ${formatSignedUsd(b.signedDeltaUsd)} (Gross $${b.absImpactUsd.toFixed(2)})`,
      ),
      ``,
      `## Prescriptions`,
      ...report.recommendations.map(
        (r, i) =>
          `${i + 1}. ${isVi ? r.titleVi : r.titleEn} — ${isVi ? r.descVi : r.descEn}`,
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

  return (
    <div className="flex flex-col gap-2.5 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* ── Unified Command Toolbar ── */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-border/70 min-w-0">
        <div className="order-1 flex items-center gap-1.5 shrink-0">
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
              className="h-9 sm:h-7 px-1.5 sm:px-2.5 text-micro font-medium"
            >
              {isGateDemoActive
                ? "Gate Demo"
                : isProprActive
                  ? isVi
                    ? "Propr thực tế"
                    : "Live Propr"
                  : isVi
                    ? "MT5 thực tế"
                    : "Live MT5"}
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
              className="h-9 sm:h-7 px-1.5 sm:px-2.5 text-micro font-medium gap-1"
            >
              <FlaskConical className={cn("size-3", isDemo && "text-warn")} />
              <span>{isVi ? "Mẫu đối soát" : "Sample"}</span>
            </Button>
          </ButtonGroup>
        </div>

        <div className="order-3 basis-full sm:order-2 sm:basis-auto flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <ButtonGroup
            aria-label={isVi ? "Lọc kỷ luật" : "Discipline filter"}
            className="max-sm:w-full max-sm:*:flex-auto max-w-full overflow-x-auto scrollbar-none"
          >
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={violationFilter === "all"}
              onClick={() => setViolationFilter("all")}
              className="h-9 sm:h-7 px-1.5 sm:px-2.5 text-micro font-medium shrink-0"
            >
              {isVi
                ? `Tất cả (${report.summary.totalTrades})`
                : `All (${report.summary.totalTrades})`}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={violationFilter === "violations-only"}
              onClick={() => setViolationFilter("violations-only")}
              className="h-9 sm:h-7 px-1.5 sm:px-2.5 text-micro font-medium gap-1.5 shrink-0"
            >
              <span className="size-1.5 rounded-full bg-bear shrink-0" />
              {isVi
                ? `Vi phạm (${report.summary.violationCount})`
                : `Violations (${report.summary.violationCount})`}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={violationFilter === "disciplined-only"}
              onClick={() => setViolationFilter("disciplined-only")}
              className="h-9 sm:h-7 px-1.5 sm:px-2.5 text-micro font-medium gap-1.5 shrink-0"
            >
              <span className="size-1.5 rounded-full bg-bull shrink-0" />
              {isVi ? "Đúng chuẩn" : "Clean"}
            </Button>
          </ButtonGroup>

          {activeFilterMeta && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setViolationFilter("all")}
              className="h-7 px-2 gap-1 border-primary/40 bg-primary/10 text-primary text-micro font-medium hover:not-disabled:bg-primary/15 shrink-0"
            >
              <span>{isVi ? activeFilterMeta.labelVi : activeFilterMeta.labelEn}</span>
              <X className="size-3" />
            </Button>
          )}
        </div>

        <div className="order-2 ml-auto sm:order-3 sm:ml-0 flex flex-wrap items-center gap-1.5 max-w-full">
          {(isVerifyingCandles || unverifiedTrades.length > 0) && (
            <Button
              variant="outline"
              size="xs"
              onClick={handleVerifyCandles}
              disabled={isVerifyingCandles}
              className="h-9 sm:h-7 gap-1 max-sm:px-2 text-micro"
              title={
                isVi
                  ? "Kiểm chứng hàng loạt toàn bộ lệnh với dữ liệu nến thực tế và đồng bộ bộ nhớ đệm"
                  : "Batch-verify all trades against real market candles"
              }
            >
              <span>
                {isVerifyingCandles
                  ? isVi
                    ? "Đang kiểm chứng nến..."
                    : "Verifying candles..."
                  : isVi
                    ? `Đối chiếu nến (${unverifiedTrades.length})`
                    : `Verify candles (${unverifiedTrades.length})`}
              </span>
            </Button>
          )}

          {report.summary.replayVerifiedCount > 0 && (
            <Badge
              variant="success"
              size="sm"
              className="hidden sm:inline-flex font-mono tabular-nums"
            >
              {report.summary.replayVerifiedCount}/{report.summary.totalTrades}{" "}
              {isVi ? "nến xác thực" : "replay verified"}
            </Badge>
          )}

          <ButtonGroup aria-label={isVi ? "Thao tác báo cáo" : "Report actions"}>
            <Button
              variant="ghost"
              size="xs"
              aria-pressed={showMethodology}
              aria-expanded={showMethodology}
              onClick={() => setShowMethodology((v) => !v)}
              aria-label={isVi ? "Phương pháp" : "Method"}
              className="h-9 sm:h-7 gap-1 text-micro transition-colors duration-150"
            >
              <Info className={cn("size-3", showMethodology && "text-info")} />
              <span className="hidden sm:inline">{isVi ? "Phương pháp" : "Method"}</span>
            </Button>

            <Button
              variant="ghost"
              size="xs"
              aria-label={isVi ? "Sao chép báo cáo Markdown" : "Copy Markdown report"}
              onClick={handleCopyReport}
              className="h-9 sm:h-7 gap-1 text-micro"
            >
              {copiedReport ? (
                <Check className="size-3 text-bull" />
              ) : (
                <Copy className="size-3" />
              )}
              <span className="hidden sm:inline">{copiedReport ? (isVi ? "Đã chép" : "Copied") : "MD"}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon-xs"
              onClick={handleRefresh}
              disabled={loading}
              title={isVi ? "Làm mới dữ liệu" : "Refresh audit data"}
              aria-label={isVi ? "Làm mới dữ liệu" : "Refresh audit data"}
              className="size-9 sm:size-7"
            >
              {loading ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="size-3" />
              ) : (
                <RefreshCw className="size-3" />
              )}
            </Button>
          </ButtonGroup>
        </div>
      </div>

      {/* Collapsible Methodology Explainer */}
      <CollapsibleContent
        open={showMethodology}
        className="shrink-0"
        innerClassName="rounded-xl border border-info/25 bg-info/5 px-3.5 py-2 text-xs text-muted-foreground leading-relaxed"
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

      {/* ── 4-Cell Executive Behavioral Pulse Band ── */}
      <ShadowPulseBand
        report={report}
        topBias={activeBiases[0] ?? null}
        unverifiedCount={unverifiedTrades.length}
        isVerifyingCandles={isVerifyingCandles}
        isVi={isVi}
        onFilterBias={(f) => setViolationFilter((prev) => (prev === f ? "all" : f))}
        onVerifyCandles={handleVerifyCandles}
        className="shrink-0"
      />

      {/* ── Main 12-Col Cockpit: Divergence Ledger (8) + Tactical Rail (4) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch lg:flex-1 lg:min-h-0 lg:overflow-y-auto xl:overflow-hidden">
        <ShadowDivergencePanel
          report={report}
          sortedComparisons={sortedComparisons}
          visibleComparisons={visibleComparisons}
          heroTotals={heroTotals}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortMode={sortMode}
          onSortModeChange={setSortMode}
          showAllRows={showAllRows}
          onToggleShowAllRows={() => setShowAllRows((v) => !v)}
          isDemo={isDemo}
          hasTrades={trades.length > 0}
          isPropr={isProprActive}
          isVi={isVi}
          onSelectTrade={handleRowClick}
          onSwitchToDemo={() => {
            setHasExplicitSourceChoice(true);
            setSourceMode("demo");
          }}
          className="xl:col-span-8"
        />

        <ShadowTacticalRail
          report={report}
          counterfactualCurve={counterfactualCurve}
          activeBiases={activeBiases}
          zeroBiases={zeroBiases}
          violationFilter={violationFilter}
          onSelectBias={setViolationFilter}
          unverifiedEarlyExitCount={unverifiedEarlyExitCount}
          isVi={isVi}
          className="xl:col-span-4"
        />
      </div>

      {/* Slide-over Counterfactual Trade Inspector */}
      <ShadowTradeInspectionDialog
        trade={selectedTrade}
        comparison={selectedComparison}
        journalEntry={selectedJournal}
        initialCounterfactual={
          selectedTicket ? activeCounterfactuals[selectedTicket] ?? null : null
        }
        open={inspectionOpen}
        onOpenChange={setInspectionOpen}
        onCounterfactualLoaded={handleCounterfactualLoaded}
      />
    </div>
  );
}
