"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  RefreshCwIcon,
  DatabaseIcon,
  CrosshairIcon,
  TrendingUpIcon,
  TrendingDownIcon,
} from "lucide-react";
import type {
  StrategyFingerprintReport,
  StrategyArchetypeId,
  DimensionBucket,
} from "@/lib/desk/strategy-fingerprint";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { useI18n } from "@/lib/i18n";
import { formatFullDateTimeParts } from "@/lib/time/display";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";

export type StrategyFingerprintProvider = "mt5" | "propr" | "demo";
export type FingerprintCandleSource = "propr" | "gate" | "mt5";

type AvailableSymbolItem = {
  symbol: string;
  count: number;
};

export type StrategyFingerprintCardProps = {
  historyCount?: number;
  history?: Mt5HistoryTrade[];
  positions?: Mt5Position[];
  account?: Mt5AccountSummary | null;
  provider?: StrategyFingerprintProvider;
  serverOffsetHours?: number;
  className?: string;
  /** Optional pre-loaded report (used for SSR tests / instant hydration). */
  initialReport?: StrategyFingerprintReport | null;
};

const PROVIDER_LABELS: Record<StrategyFingerprintProvider, string> = {
  mt5: "MT5",
  propr: "PROPR",
  demo: "GATE DEMO",
};

const CANDLE_SOURCES: readonly { id: FingerprintCandleSource; label: string }[] = [
  { id: "propr", label: "Propr" },
  { id: "gate", label: "Gate" },
  { id: "mt5", label: "MT5" },
];

function defaultCandleSourceForProvider(
  provider: StrategyFingerprintProvider,
): FingerprintCandleSource {
  return provider === "propr" ? "propr" : "gate";
}

function formatMoney(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  return `${sign}$${Math.abs(v).toFixed(2)}`;
}

function formatQty(v: number, isMt5: boolean): string {
  if (!Number.isFinite(v) || v === 0) return "—";
  const rounded = v < 0.1 ? Number(v.toFixed(4)) : Number(v.toFixed(2));
  return isMt5 ? `${rounded}L` : String(rounded);
}

function formatUtcOffset(hours: number): string {
  if (!Number.isFinite(hours) || hours === 0) return "UTC";
  return hours > 0 ? `UTC+${hours}` : `UTC${hours}`;
}

function formatDurationCompact(mins: number): string {
  if (!Number.isFinite(mins) || mins <= 0) return "—";
  if (mins >= 1440) return `${(mins / 1440).toFixed(1)}d`;
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${Math.round(mins)}m`;
}

/** Normalizes any legacy backend strings like "+$-20.66" or "$-49.42" to "-$20.66" / "-$49.42". */
function cleanSignedCopy(text: string): string {
  return text
    .replace(/\+\$-(\d)/g, "-$$$1")
    .replace(/\$-(\d)/g, "-$$$1");
}

function formatPrice(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  if (abs < 10) return v.toFixed(4);
  if (abs < 50) return v.toFixed(3);
  return v.toFixed(2);
}

function formatExcursion(v: number): string {
  if (!Number.isFinite(v) || v === 0) return "$0";
  const abs = Math.abs(v);
  if (abs < 0.1) return `$${abs.toFixed(4)}`;
  if (abs < 10) return `$${abs.toFixed(2)}`;
  return `$${abs.toFixed(1)}`;
}

function renderUtcSeparated(ms: number) {
  if (!ms) return <span>-</span>;
  const parts = formatFullDateTimeParts(ms);
  if (!parts) return <span>-</span>;
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      <span className="text-muted-foreground">{parts.date}</span>
      <span className="text-foreground/90 font-medium">{parts.time}</span>
    </span>
  );
}

function ExcursionBar({
  mae,
  mfe,
  maxExcursion,
  compact = false,
}: {
  mae: number;
  mfe: number;
  maxExcursion: number;
  compact?: boolean;
}) {
  const denom = Math.max(maxExcursion, 0.01);
  const maePct = Math.min(100, (Math.max(0, mae) / denom) * 100);
  const mfePct = Math.min(100, (Math.max(0, mfe) / denom) * 100);
  return (
    <div
      className={cn(
        "relative flex items-center",
        compact ? "w-16 h-1.5" : "w-20 sm:w-24 h-1.5",
      )}
      aria-hidden="true"
    >
      <div className="w-1/2 h-full flex justify-end bg-muted/35 rounded-l-full overflow-hidden">
        <div
          className="h-full bg-bear/75 rounded-l-full"
          style={{ width: `${maePct}%` }}
        />
      </div>
      <div className="w-px h-2.5 bg-border/90 shrink-0" />
      <div className="w-1/2 h-full flex justify-start bg-muted/35 rounded-r-full overflow-hidden">
        <div
          className="h-full bg-bull/80 rounded-r-full"
          style={{ width: `${mfePct}%` }}
        />
      </div>
    </div>
  );
}

function DivergingBarsPanel({
  title,
  subtitle,
  buckets,
  isVi,
}: {
  title: string;
  subtitle: string;
  buckets: DimensionBucket[];
  isVi: boolean;
}) {
  const maxAbsPnl = useMemo(
    () => buckets.reduce((m, b) => Math.max(m, Math.abs(b.netPnl)), 1),
    [buckets],
  );
  const ordered = useMemo(
    () => [...buckets].sort((a, b) => b.netPnl - a.netPnl),
    [buckets],
  );

  return (
    <div className={cn("rounded-xl p-3.5 flex flex-col gap-3 h-full", FROSTED_CARD_SURFACE)}>
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h4 className="text-caption font-semibold text-foreground">{title}</h4>
          <p className="text-micro text-muted-foreground mt-0.5">{subtitle}</p>
        </div>
        <span className="text-micro font-mono text-muted-foreground shrink-0">
          Net PnL
        </span>
      </div>

      <div className="flex-1 min-h-0 flex flex-col justify-evenly gap-2">
        {ordered.map((b) => {
          const pct = Math.min(100, (Math.abs(b.netPnl) / maxAbsPnl) * 100);
          const isPositive = b.netPnl > 0;
          const isNegative = b.netPnl < 0;
          return (
            <div
              key={b.key}
              className="grid grid-cols-[minmax(0,1fr)_88px_72px] sm:grid-cols-[minmax(0,1fr)_112px_78px] items-center gap-2.5 text-xs"
            >
              <div className="min-w-0 flex flex-col">
                <span className="truncate text-foreground/90 font-medium">
                  {isVi ? b.labelVi : b.labelEn}
                </span>
                <span className="text-micro font-mono text-muted-foreground tabular-nums">
                  {b.trades}T, {b.winRate}% WR
                </span>
              </div>

              <div className="flex items-center h-2" aria-hidden="true">
                <div className="w-1/2 h-full flex justify-end bg-muted/30 rounded-l-sm overflow-hidden">
                  {isNegative && (
                    <div
                      className="h-full bg-bear/80 rounded-l-sm"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  )}
                </div>
                <div className="w-px h-3.5 bg-border/80 shrink-0" />
                <div className="w-1/2 h-full flex justify-start bg-muted/30 rounded-r-sm overflow-hidden">
                  {isPositive && (
                    <div
                      className="h-full bg-bull/85 rounded-r-sm"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  )}
                </div>
              </div>

              <span
                className={cn(
                  "text-right font-mono text-caption font-semibold tabular-nums",
                  isPositive ? "text-bull" : isNegative ? "text-bear" : "text-muted-foreground",
                )}
              >
                {formatMoney(b.netPnl)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SplitDimensionCard({
  title,
  buckets,
  isVi,
}: {
  title: string;
  buckets: DimensionBucket[];
  isVi: boolean;
}) {
  const totalTrades = useMemo(
    () => Math.max(1, buckets.reduce((s, b) => s + b.trades, 0)),
    [buckets],
  );
  const maxAbsPnl = useMemo(
    () => Math.max(1, ...buckets.map((b) => Math.abs(b.netPnl))),
    [buckets],
  );

  return (
    <div className={cn("rounded-xl p-3 flex flex-col gap-2.5 h-full", FROSTED_CARD_SURFACE)}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-caption font-semibold text-foreground">{title}</h4>
        {buckets.length === 2 && (
          <div className="flex items-center w-16 h-1 rounded-full overflow-hidden bg-muted/40" aria-hidden="true">
            <div
              className={cn("h-full", buckets[0].netPnl >= 0 ? "bg-bull/80" : "bg-bear/75")}
              style={{ width: `${(buckets[0].trades / totalTrades) * 100}%` }}
            />
            <div
              className={cn("h-full", buckets[1].netPnl >= 0 ? "bg-bull/65" : "bg-bear/60")}
              style={{ width: `${(buckets[1].trades / totalTrades) * 100}%` }}
            />
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 flex flex-col justify-center divide-y divide-border/25">
        {buckets.map((b) => {
          const sharePct = (b.trades / totalTrades) * 100;
          const barPct = Math.max(3, (Math.abs(b.netPnl) / maxAbsPnl) * 100);
          return (
            <div key={b.key} className="py-1.5 first:pt-0 last:pb-0 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-foreground/90">{isVi ? b.labelVi : b.labelEn}</span>
                <span
                  className={cn(
                    "font-mono text-caption font-semibold tabular-nums shrink-0",
                    b.netPnl > 0 ? "text-bull" : b.netPnl < 0 ? "text-bear" : "text-muted-foreground",
                  )}
                >
                  {formatMoney(b.netPnl)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1 rounded-full bg-muted/35 overflow-hidden" aria-hidden="true">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      b.netPnl > 0 ? "bg-bull/75" : b.netPnl < 0 ? "bg-bear/70" : "bg-muted-foreground/40",
                    )}
                    style={{ width: `${b.trades > 0 ? barPct : 0}%` }}
                  />
                </div>
                <span className="text-micro font-mono text-muted-foreground tabular-nums shrink-0">
                  {b.trades}T ({Math.round(sharePct)}%), {b.winRate}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StrategyFingerprintCard({
  historyCount = 0,
  history,
  positions,
  account = null,
  provider = "mt5",
  serverOffsetHours,
  className,
  initialReport = null,
}: StrategyFingerprintCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isMt5 = provider === "mt5";
  const providerLabel = PROVIDER_LABELS[provider];
  const hasExplicitTrades = Array.isArray(history);

  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [candleSource, setCandleSource] = useState<FingerprintCandleSource>(() =>
    defaultCandleSourceForProvider(provider),
  );
  const [report, setReport] = useState<StrategyFingerprintReport | null>(initialReport);
  const [availableSymbols, setAvailableSymbols] = useState<AvailableSymbolItem[]>(() =>
    initialReport
      ? [{ symbol: initialReport.symbol, count: initialReport.totalTrades }]
      : [],
  );
  const [resolvedDataSource, setResolvedDataSource] = useState<FingerprintCandleSource>(() =>
    defaultCandleSourceForProvider(provider),
  );
  const [dataStatus, setDataStatus] = useState<"OK" | "INSUFFICIENT_DATA">("OK");
  const [loading, setLoading] = useState<boolean>(!initialReport);
  const [error, setError] = useState<string | null>(null);
  const [archFilter, setArchFilter] = useState<StrategyArchetypeId | "all">("all");

  const abortRef = useRef<AbortController | null>(null);
  const accountKey = `${provider}:${account?.login ?? 0}`;
  const prevAccountKeyRef = useRef<string>(accountKey);

  useEffect(() => {
    if (prevAccountKeyRef.current !== accountKey) {
      prevAccountKeyRef.current = accountKey;
      setSelectedSymbol(null);
      setArchFilter("all");
      setCandleSource(defaultCandleSourceForProvider(provider));
      setReport(null);
      setAvailableSymbols([]);
    }
  }, [accountKey, provider]);

  const historyRef = useRef(history);
  historyRef.current = history;
  const positionsRef = useRef(positions);
  positionsRef.current = positions;
  const accountRef = useRef(account);
  accountRef.current = account;

  const dataSignature = useMemo(() => {
    if (!hasExplicitTrades) {
      return `legacy:${provider}:${historyCount}`;
    }
    const h = history ?? [];
    const p = positions ?? [];
    const first = h[0]?.ticket ?? 0;
    const last = h[h.length - 1]?.ticket ?? 0;
    const posSig = p.map((item) => item.ticket).join(",");
    return `${accountKey}|h:${h.length}:${first}:${last}|p:${posSig}`;
  }, [hasExplicitTrades, provider, historyCount, history, positions, accountKey]);

  const loadFingerprint = useCallback(
    async (opts?: {
      symbolOverride?: string | null;
      sourceOverride?: FingerprintCandleSource;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const targetSymbol =
        opts && "symbolOverride" in opts ? opts.symbolOverride : selectedSymbol;
      const targetSource = opts?.sourceOverride ?? candleSource;

      if (hasExplicitTrades && !isMt5) {
        const h = historyRef.current ?? [];
        const p = positionsRef.current ?? [];
        if (h.length === 0 && p.length === 0) {
          setReport(null);
          setAvailableSymbols([]);
          setError(null);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      setError(null);
      try {
        let res: Response;
        if (hasExplicitTrades) {
          res = await fetch("/api/mt5/strategy-fingerprint", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              provider,
              symbol: targetSymbol || undefined,
              source: targetSource,
              serverOffsetHours:
                typeof serverOffsetHours === "number" && Number.isFinite(serverOffsetHours)
                  ? serverOffsetHours
                  : provider === "mt5"
                    ? undefined
                    : 0,
              account: accountRef.current ?? undefined,
              trades: historyRef.current ?? [],
              positions: positionsRef.current ?? [],
            }),
            signal: controller.signal,
          });
        } else {
          const params = new URLSearchParams();
          params.set("provider", provider);
          params.set("source", targetSource);
          if (targetSymbol) params.set("symbol", targetSymbol);
          res = await fetch(`/api/mt5/strategy-fingerprint?${params.toString()}`, {
            signal: controller.signal,
          });
        }

        const json = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok || !json.success || !json.report) {
          throw new Error(json.error || "Failed to analyze strategy fingerprint");
        }
        setReport(json.report as StrategyFingerprintReport);
        setAvailableSymbols(
          Array.isArray(json.availableSymbols) ? json.availableSymbols : [],
        );
        if (
          json.dataSource === "propr" ||
          json.dataSource === "gate" ||
          json.dataSource === "mt5"
        ) {
          setResolvedDataSource(json.dataSource);
        }
        setDataStatus(json.dataStatus === "INSUFFICIENT_DATA" ? "INSUFFICIENT_DATA" : "OK");
        setArchFilter("all");
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [hasExplicitTrades, isMt5, provider, serverOffsetHours, selectedSymbol, candleSource],
  );

  useEffect(() => {
    void loadFingerprint();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadFingerprint, dataSignature]);

  const filteredTrades = useMemo(() => {
    if (!report) return [];
    const list =
      archFilter === "all"
        ? report.trades
        : report.trades.filter((t) => t.archetype === archFilter);
    return [...list].sort((a, b) => b.openTimeUtcMs - a.openTimeUtcMs);
  }, [report, archFilter]);

  const stats = useMemo(() => {
    if (!report) {
      return { wins: 0, losses: 0, avgDurMin: 0, maxClusterExcursion: 1, maxTradeExcursion: 1 };
    }
    let wins = 0;
    let losses = 0;
    let sumDur = 0;
    let maxTradeExcursion = 1;
    for (const t of report.trades) {
      if (t.netPnl > 0.01) wins++;
      else if (t.netPnl < -0.01) losses++;
      sumDur += t.durationMin;
      maxTradeExcursion = Math.max(maxTradeExcursion, t.mae, t.mfe);
    }
    let maxClusterExcursion = 1;
    for (const c of report.clusters) {
      maxClusterExcursion = Math.max(maxClusterExcursion, c.avgMae, c.avgMfe);
    }
    return {
      wins,
      losses,
      avgDurMin: report.trades.length > 0 ? sumDur / report.trades.length : 0,
      maxClusterExcursion,
      maxTradeExcursion,
    };
  }, [report]);

  const activeSymbol = selectedSymbol ?? report?.symbol ?? availableSymbols[0]?.symbol ?? null;
  const altCandleSource: FingerprintCandleSource =
    resolvedDataSource === "propr" ? "gate" : "propr";
  const altCandleSourceLabel = altCandleSource === "gate" ? "Gate" : "Propr";

  // Flat hairline scope strip (zero extra card chrome)
  const scopeStrip = (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/50 dark:border-white/[0.07]">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 text-micro font-mono font-semibold text-foreground tracking-wide">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          {providerLabel}
        </span>
        {availableSymbols.length > 0 && (
          <>
            <span className="text-border/80" aria-hidden="true">/</span>
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label={isVi ? "Chọn cặp giao dịch" : "Select symbol"}
            >
              {availableSymbols.map((item) => {
                const isActive = item.symbol === activeSymbol;
                return (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => setSelectedSymbol(item.symbol)}
                    className={cn(
                      "px-2 py-0.5 rounded-md font-mono text-micro transition-colors whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                      isActive
                        ? "bg-foreground/10 text-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
                    )}
                  >
                    {item.symbol}
                    <span className="ml-1 opacity-80">{item.count}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div
          className="inline-flex items-center gap-0.5 text-micro font-mono"
          role="group"
          aria-label={isVi ? "Nguồn nến phân tích" : "Candle data source"}
        >
          <DatabaseIcon className="size-3 text-muted-foreground mr-1 shrink-0" aria-hidden="true" />
          {CANDLE_SOURCES.map((src) => {
            const isSelected = candleSource === src.id;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => setCandleSource(src.id)}
                className={cn(
                  "px-2 py-0.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                  isSelected
                    ? "bg-primary/15 text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {src.label}
              </button>
            );
          })}
        </div>
        <div className="w-px h-3.5 bg-border/60" aria-hidden="true" />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void loadFingerprint()}
          disabled={loading}
          className="h-6 w-6 p-0 shrink-0 text-muted-foreground hover:text-foreground"
          title={isVi ? "Phân tích lại" : "Re-analyze"}
          aria-label={isVi ? "Phân tích lại" : "Re-analyze"}
        >
          {loading ? (
            <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="text-primary" />
          ) : (
            <RefreshCwIcon className="size-3.5" />
          )}
        </Button>
      </div>
    </div>
  );

  if (loading && !report) {
    return (
      <div className={cn("flex flex-col gap-3 min-w-0", className)}>
        {scopeStrip}
        <div role="status" className={cn("rounded-xl p-6 text-xs text-muted-foreground flex items-center gap-2", FROSTED_CARD_SURFACE)}>
          <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="text-primary" />
          <span>
            {isVi
              ? `Đang phân tích chiến thuật từ lịch sử lệnh ${providerLabel} và nến đa khung (${candleSource})...`
              : `Analyzing strategy fingerprint from ${providerLabel} history and multi-TF candles (${candleSource})...`}
          </span>
        </div>
      </div>
    );
  }

  if (error && !report) {
    return (
      <div className={cn("flex flex-col gap-3 min-w-0", className)}>
        {scopeStrip}
        <div className="rounded-xl border border-bear/40 bg-bear/10 p-4 text-xs text-bear flex items-center justify-between gap-3">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void loadFingerprint()} className="h-7 text-xs">
            {isVi ? "Thử lại" : "Retry"}
          </Button>
        </div>
      </div>
    );
  }

  if (!report || report.totalTrades === 0) {
    return (
      <div className={cn("flex flex-col gap-3 min-w-0", className)}>
        {scopeStrip}
        <div className={cn("rounded-xl p-6 text-xs text-muted-foreground flex flex-col gap-1.5", FROSTED_CARD_SURFACE)}>
          <div className="font-medium text-foreground/90">
            {isVi
              ? `Chưa có lịch sử lệnh ${providerLabel} để nhận diện chiến thuật.`
              : `No ${providerLabel} trade history available to fingerprint.`}
          </div>
          <div>
            {isVi
              ? "Hãy đóng ít nhất một lệnh trên tài khoản hiện tại hoặc chuyển sang tài khoản khác ở góc trên bên trái."
              : "Close at least one trade on the active account, or switch accounts from the top-left switcher."}
          </div>
        </div>
      </div>
    );
  }

  const { dominantStrategy, sizingDna, clusters, dimensions, openPositions } = report;
  const strengths = (isVi ? report.strengthsVi : report.strengthsEn).map(cleanSignedCopy);
  const leaks = (isVi ? report.leaksVi : report.leaksEn).map(cleanSignedCopy);
  const hasSlTpData = sizingDna.medianSlDistance > 0 || sizingDna.medianTpDistance > 0;
  const showFeedWarning =
    dataStatus === "INSUFFICIENT_DATA" ||
    (report.totalTrades > 0 && report.candlesMatchedCount === 0);

  const rawTitle = isVi ? dominantStrategy.titleVi : dominantStrategy.titleEn;
  const titleMatch = rawTitle.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  const headlineTitle = titleMatch ? titleMatch[1] : rawTitle;
  const executionTag = titleMatch ? titleMatch[2] : null;
  const activeCluster = archFilter === "all" ? null : clusters.find((c) => c.archetype === archFilter);

  const kpiCells: { label: string; value: string; sub?: string; tone?: "default" | "bull" | "bear" | "warn" | "muted" }[] = [
    {
      label: isVi ? "Cặp chính" : "Focus",
      value: sizingDna.dominantSymbol,
      sub: `${sizingDna.singleSymbolPct}%`,
    },
    {
      label: isMt5 ? (isVi ? "Lot chuẩn" : "Base Lot") : (isVi ? "Khối lượng" : "Base Qty"),
      value: formatQty(sizingDna.dominantLot, isMt5),
      sub: `${sizingDna.fixedLotPct}%`,
    },
    {
      label: "Win Rate",
      value: `${report.winRate}%`,
      sub: `${stats.wins}W ${stats.losses}L`,
    },
    {
      label: "Profit Factor",
      value: `${report.profitFactor}`,
      tone: report.profitFactor >= 1.5 ? "bull" : report.profitFactor < 1 ? "bear" : "default",
    },
    {
      label: isVi ? "Giữ TB" : "Avg Hold",
      value: formatDurationCompact(stats.avgDurMin),
    },
    ...(hasSlTpData
      ? [
          {
            label: "SL / TP (R:R)",
            value: `$${sizingDna.medianSlDistance} / $${sizingDna.medianTpDistance}`,
            sub: `1:${sizingDna.medianPlannedRR}`,
          },
          ...(sizingDna.medianSlDistance > 0
            ? [
                {
                  label: isVi ? "Lỗ từng +1R" : "Hit +1R → Loss",
                  value: `${sizingDna.losersReachedOneRCount}`,
                  tone: (sizingDna.losersReachedOneRCount > 0 ? "warn" : "muted") as "warn" | "muted",
                },
              ]
            : []),
        ]
      : [
          {
            label: "SL / TP",
            value: "—",
            sub: isVi ? "Chưa ghi" : "Unrecorded",
            tone: "muted" as const,
          },
        ]),
  ];

  return (
    <div className={cn("flex flex-col gap-3 min-w-0 pb-3", className)}>
      {scopeStrip}

      {showFeedWarning && (
        <div className="rounded-xl border border-warn/35 bg-warn/10 px-3 py-2 text-xs text-warn flex flex-wrap items-center justify-between gap-2">
          <span>
            {dataStatus === "INSUFFICIENT_DATA"
              ? isVi
                ? `Không có nến cục bộ nguồn ${resolvedDataSource} cho ${report.symbol}. Phân loại mẫu hình bị giới hạn (chỉ đọc đúng nguồn, không trộn dữ liệu).`
                : `No local ${resolvedDataSource} candles found for ${report.symbol}. Pattern matching is limited (strict source isolation: feeds are never mixed).`
              : isVi
                ? `0/${report.totalTrades} lệnh khớp thời gian nến nguồn ${resolvedDataSource} cục bộ.`
                : `0/${report.totalTrades} trades fell within local ${resolvedDataSource} candle history.`}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCandleSource(altCandleSource)}
            className="h-6 px-2 text-micro border-warn/40 text-foreground hover:bg-warn/15"
          >
            {isVi
              ? `Dùng nến ${altCandleSourceLabel}`
              : `Try ${altCandleSourceLabel} candles`}
          </Button>
        </div>
      )}

      {/* 1. Editorial Hero Strategy Dossier */}
      <section className={cn("rounded-xl overflow-hidden", FROSTED_CARD_SURFACE)}>
        <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-micro font-mono text-muted-foreground">
              <span className="text-primary font-semibold">
                {isVi ? "Chiến thuật nhận diện" : "Detected Strategy"}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-muted/60 text-foreground/85 font-medium">
                {dominantStrategy.styleCode}
              </span>
              <span className="inline-flex items-center gap-2 tabular-nums">
                <span>{report.candlesMatchedCount}/{report.totalTrades} {isVi ? "khớp nến" : "matched"}</span>
                <span>{resolvedDataSource}</span>
                <span>{formatUtcOffset(report.brokerOffsetHours)}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-kpi-sm sm:text-kpi-sub font-semibold tracking-tight text-foreground leading-snug">
                {headlineTitle}
              </h2>
              {executionTag && (
                <span className="text-micro font-mono text-muted-foreground">
                  {executionTag}
                </span>
              )}
            </div>

            <p className="text-caption text-muted-foreground leading-relaxed max-w-3xl">
              {isVi ? dominantStrategy.subtitleVi : dominantStrategy.subtitleEn}
            </p>
          </div>

          <div className="flex items-center justify-between lg:flex-col lg:items-end gap-2 lg:pl-6 lg:border-l border-border/40 dark:border-white/[0.06] shrink-0">
            <div className="flex flex-col lg:items-end">
              <span className="text-micro font-mono text-muted-foreground">
                {isVi ? "Lãi ròng mẫu" : "Sample Net PnL"}
              </span>
              <div
                className={cn(
                  "text-kpi-hero font-mono font-semibold tabular-nums tracking-tight leading-none mt-1",
                  report.netPnl > 0 ? "text-bull" : report.netPnl < 0 ? "text-bear" : "text-foreground",
                )}
              >
                {formatMoney(report.netPnl)}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 min-w-[132px]">
              <div className="flex items-center justify-between w-full text-micro font-mono tabular-nums">
                <span className="text-muted-foreground">{isVi ? "Tỷ trọng" : "Top Share"}</span>
                <span className="text-foreground font-semibold">{dominantStrategy.confidence}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-muted/50 overflow-hidden" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(100, Math.max(0, dominantStrategy.confidence))}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Hairline-divided typographic metrics strip (zero nested cards) */}
        <div
          className={cn(
            "grid border-t border-border/40 dark:border-white/[0.06] bg-background/35",
            kpiCells.length >= 7
              ? "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7"
              : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
          )}
        >
          {kpiCells.map((cell, idx) => (
            <div
              key={cell.label}
              className={cn(
                "px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0",
                idx > 0 && "lg:border-l border-border/35 dark:border-white/[0.05]",
              )}
            >
              <span className="text-micro text-muted-foreground truncate">{cell.label}</span>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums min-w-0">
                <span
                  className={cn(
                    "text-body font-semibold truncate",
                    cell.tone === "bull"
                      ? "text-bull"
                      : cell.tone === "bear"
                        ? "text-bear"
                        : cell.tone === "warn"
                          ? "text-warn"
                          : cell.tone === "muted"
                            ? "text-muted-foreground font-medium"
                            : "text-foreground",
                  )}
                >
                  {cell.value}
                </span>
                {cell.sub && (
                  <span className="text-micro text-muted-foreground shrink-0">{cell.sub}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Compact 2-Column Edge & Leak Strip */}
      {(strengths.length > 0 || leaks.length > 0) && (
        <div className={cn("rounded-xl px-3.5 py-2.5 grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4", FROSTED_CARD_SURFACE)}>
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 text-caption font-semibold text-bull">
              <TrendingUpIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{isVi ? "Lợi thế cốt lõi" : "Core Strategy Edges"}</span>
            </div>
            {strengths.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                {strengths.map((s, i) => (
                  <p
                    key={i}
                    className="flex items-start gap-2 text-caption text-foreground/85 leading-snug"
                  >
                    <span className="mt-1.5 size-1.5 rounded-full bg-bull shrink-0" aria-hidden="true" />
                    <span>{s}</span>
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-caption text-muted-foreground">
                {isVi ? "Chưa đủ dữ liệu tách rõ lợi thế." : "Need more sample trades to isolate a repeatable edge."}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 min-w-0 lg:border-l border-border/40 dark:border-white/[0.06] lg:pl-4">
            <div className="flex items-center gap-1.5 text-caption font-semibold text-warn">
              <TrendingDownIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{isVi ? "Rò rỉ lợi nhuận" : "Detected Profit Leaks"}</span>
            </div>
            {leaks.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                {leaks.map((l, i) => (
                  <p
                    key={i}
                    className="flex items-start gap-2 text-caption text-foreground/85 leading-snug"
                  >
                    <span className="mt-1.5 size-1.5 rounded-full bg-warn shrink-0" aria-hidden="true" />
                    <span>{l}</span>
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-caption text-muted-foreground">
                {isVi ? "Chưa phát hiện rò rỉ nghiêm trọng." : "No major profit leaks detected."}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 3. Matched-Density Row: Setup Breakdown (7 cols) + Killzone Diverging Bars (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <div className={cn("lg:col-span-7 rounded-xl p-3.5 flex flex-col gap-2.5", FROSTED_CARD_SURFACE)}>
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-caption font-semibold text-foreground">
                {isVi ? "Mẫu hình nào tạo ra lợi thế?" : "Which setups generate your edge?"}
              </h3>
              <p className="text-micro text-muted-foreground mt-0.5">
                {isVi
                  ? "Nhấn một mẫu hình để lọc sổ lệnh. Thanh MAE/MFE hiển thị biên độ ngược/thuận."
                  : "Click any setup to filter ledger. MAE/MFE whisker shows avg drawdown vs peak excursion."}
              </p>
            </div>
            <span className="text-micro font-mono text-muted-foreground tabular-nums shrink-0">
              {report.totalTrades} {isVi ? "lệnh" : "trades"}
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-evenly divide-y divide-border/30 dark:divide-white/[0.05]">
            {clusters.map((c) => {
              const isSelected = archFilter === c.archetype;
              return (
                <button
                  key={c.archetype}
                  type="button"
                  onClick={() =>
                    setArchFilter((prev) => (prev === c.archetype ? "all" : c.archetype))
                  }
                  className={cn(
                    "relative w-full text-left py-2.5 px-2.5 rounded-lg transition-colors flex flex-col gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                    isSelected
                      ? "bg-primary/[0.08]"
                      : "hover:bg-muted/25",
                  )}
                >
                  {isSelected && (
                    <span
                      className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="text-caption font-semibold text-foreground truncate">
                        {isVi ? c.labelVi : c.labelEn}
                      </span>
                      <span className="text-micro font-mono text-muted-foreground tabular-nums shrink-0">
                        {c.count} ({c.sharePct}%)
                      </span>
                    </div>
                    <span
                      className={cn(
                        "font-mono text-body font-semibold tabular-nums shrink-0",
                        c.netPnl > 0 ? "text-bull" : c.netPnl < 0 ? "text-bear" : "text-muted-foreground",
                      )}
                    >
                      {formatMoney(c.netPnl)}
                    </span>
                  </div>

                  {/* Proportional trade share bar */}
                  <div className="w-full h-1 rounded-full bg-muted/35 overflow-hidden" aria-hidden="true">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        c.netPnl > 0 ? "bg-bull/80" : c.netPnl < 0 ? "bg-bear/75" : "bg-muted-foreground/50",
                      )}
                      style={{ width: `${Math.max(2, c.sharePct)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-micro font-mono text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-2">
                      <span>WR <span className="text-foreground/85">{c.winRate}%</span></span>
                      <span>PF <span className="text-foreground/85">{c.profitFactor}</span></span>
                      <span>{formatDurationCompact(c.avgDurationMin)} avg</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-bear/90">-${c.avgMae}</span>
                      <ExcursionBar
                        mae={c.avgMae}
                        mfe={c.avgMfe}
                        maxExcursion={stats.maxClusterExcursion}
                      />
                      <span className="text-bull/90">+${c.avgMfe}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <DivergingBarsPanel
            title={isVi ? "Khung giờ nào sinh lãi?" : "Which session windows pay?"}
            subtitle={isVi ? "Phân bổ P&L quanh mốc $0 theo khung giờ phiên" : "Net PnL around $0 baseline by session window"}
            buckets={dimensions.byKillzone}
            isVi={isVi}
          />
        </div>
      </div>

      {/* 4. Balanced 4-Column Dimension Matrix (uniform height, zero void) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
          <SplitDimensionCard
            title={isVi ? "Cấu trúc H1" : "H1 Structure Alignment"}
            buckets={dimensions.byH1Alignment}
            isVi={isVi}
          />
          <SplitDimensionCard
            title={isVi ? "Thiên hướng chiều" : "Direction Bias"}
            buckets={dimensions.byDirection}
            isVi={isVi}
          />
          <SplitDimensionCard
            title={isVi ? "Thời điểm vào lệnh" : "Fresh vs Re-entry"}
            buckets={dimensions.byEntryType}
            isVi={isVi}
          />
          <SplitDimensionCard
            title={isVi ? "Cách thoát lệnh" : "Exit Geometry"}
            buckets={dimensions.byExitReason}
            isVi={isVi}
          />
      </div>

      {/* 4. Open Position Context (if any) */}
      {openPositions.length > 0 && (
        <div className={cn("rounded-xl p-3.5 flex flex-col gap-2.5", FROSTED_CARD_SURFACE)}>
          <div className="flex items-center gap-1.5 text-caption font-semibold text-foreground">
            <CrosshairIcon className="size-3.5" aria-hidden="true" />
            <span>{isVi ? "Vị thế đang mở trên biểu đồ" : "Live Open Position Context"}</span>
          </div>
          <div className="flex flex-col divide-y divide-border/30">
            {openPositions.map((p, idx) => (
              <div
                key={`${p.ticket}-${idx}`}
                className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
                    <span className={cn("font-semibold", p.type === "BUY" ? "text-bull" : "text-bear")}>
                      {p.type} {p.symbol} {formatQty(p.volume, isMt5)}
                    </span>
                    <span className="text-muted-foreground">#{p.ticket}</span>
                    <span className="text-foreground">@{p.openPrice}</span>
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <span>SL {p.sl > 0 ? `${p.sl} (-$${p.slDistance})` : "—"}</span>
                      <span>TP {p.tp > 0 ? `${p.tp} (+$${p.tpDistance})` : "—"}</span>
                      {p.plannedRR > 0 && <span>1:{p.plannedRR}</span>}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-micro text-muted-foreground">
                    <span>{isVi ? p.archetypeLabelVi : p.archetypeLabelEn}</span>
                    <span>H4:{p.h4Bias} H1:{p.h1Bias} M15:{p.m15Bias}</span>
                    <span className={p.alignedH1 ? "text-bull" : "text-warn"}>
                      {p.alignedH1 ? (isVi ? "Thuận H1" : "H1 Aligned") : (isVi ? "Ngược H1" : "Counter H1")}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {p.matchedZones.slice(0, 3).map((z) => (
                    <span key={z} className="px-1.5 py-0.5 rounded bg-muted/50 font-mono text-micro text-muted-foreground">
                      {z}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Refined Per-Trade Classification Ledger */}
      <div className={cn("rounded-xl p-3.5 flex flex-col gap-2.5", FROSTED_CARD_SURFACE)}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className="text-caption font-semibold text-foreground">
              {isVi ? "Sổ lệnh phân loại trên biểu đồ" : "Per-Trade Chart Classification"}
            </h3>
            <span className="text-micro font-mono text-muted-foreground tabular-nums">
              {filteredTrades.length}/{report.totalTrades}
            </span>
          </div>

          {activeCluster && (
            <button
              type="button"
              onClick={() => setArchFilter("all")}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-primary/15 text-primary text-micro font-mono hover:bg-primary/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              <span>{isVi ? activeCluster.labelVi : activeCluster.labelEn}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>

        {/* Mobile stacked trade cards (zero horizontal clipping at 390px) */}
        <div className="flex flex-col divide-y divide-border/30 md:hidden">
          {filteredTrades.map((t, idx) => {
            const extraZones = Math.max(0, t.matchedZones.length - 2);
            return (
              <div key={`${t.ticket}-${t.openTimeUtcMs ?? ""}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1.5 text-micro font-mono">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={cn(
                        "inline-flex items-center px-1.5 py-0.5 rounded text-micro font-semibold shrink-0",
                        t.type === "BUY" ? "bg-bull/12 text-bull" : "bg-bear/12 text-bear",
                      )}
                    >
                      {t.type}
                    </span>
                    <span className="text-muted-foreground tabular-nums">#{t.ticket}</span>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-micro font-medium shrink-0",
                        t.alignedH1 ? "bg-bull/12 text-bull" : "bg-warn/12 text-warn",
                      )}
                    >
                      {t.alignedH1 ? "OK" : "CT"}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "text-caption font-semibold tabular-nums shrink-0",
                      t.netPnl > 0 ? "text-bull" : t.netPnl < 0 ? "text-bear" : "text-muted-foreground",
                    )}
                  >
                    {formatMoney(t.netPnl)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="text-foreground/90">
                    {formatPrice(t.openPrice)} <span className="text-muted-foreground">→</span> {formatPrice(t.closePrice)}
                  </span>
                  <span className="text-muted-foreground whitespace-nowrap">
                    {renderUtcSeparated(t.openTimeUtcMs)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-muted/55 text-foreground/85 shrink-0">
                      {t.archetypeShortTag}
                    </span>
                    {t.matchedZones.slice(0, 2).map((z) => (
                      <span key={z} className="px-1.5 py-0.5 rounded bg-muted/40 text-muted-foreground truncate max-w-[110px]">
                        {z}
                      </span>
                    ))}
                    {extraZones > 0 && (
                      <span className="text-muted-foreground/75">+{extraZones}</span>
                    )}
                  </div>
                  <span className="text-muted-foreground tabular-nums whitespace-nowrap">
                    <span className="text-bear/90">-{formatExcursion(t.mae)}</span>
                    {" / "}
                    <span className="text-bull/90">+{formatExcursion(t.mfe)}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop structured ledger table */}
        <div className="hidden md:block">
        <Table
          density="compact"
          striped
          framed
          maxHeight="380px"
          containerClassName="scrollbar-thin"
          className="text-micro font-mono"
        >
          <TableHeader className="in-data-[sticky]:bg-card">
            <TableRow className="hover:bg-transparent">
              <TableHead className="py-1.5 pr-2 pl-2">{isMt5 ? "Ticket" : "ID"}</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Giờ vào" : "Open"}</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Chiều" : "Side"}</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Giá vào → ra" : "Entry → Exit"}</TableHead>
              <TableHead className="py-1.5 pr-2">H1</TableHead>
              <TableHead className="py-1.5 pr-2">MAE / MFE</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Mẫu hình" : "Setup"}</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Vùng Chart" : "Zones"}</TableHead>
              <TableHead align="end" className="py-1.5 pr-2">Net</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTrades.map((t, idx) => {
              const extraZones = Math.max(0, t.matchedZones.length - 2);
              return (
                <TableRow key={`${t.ticket}-${t.openTimeUtcMs ?? ""}-${idx}`} className="border-border/25">
                  <TableCell className="py-1.5 pr-2 pl-2 text-muted-foreground tabular-nums">
                    #{t.ticket}
                  </TableCell>
                  <TableCell className="py-1.5 pr-2 whitespace-nowrap text-muted-foreground">
                    {renderUtcSeparated(t.openTimeUtcMs)}
                  </TableCell>
                  <TableCell className="py-1.5 pr-2">
                    <span
                      className={cn(
                        "inline-flex items-center px-1.5 py-0.5 rounded text-micro font-semibold",
                        t.type === "BUY" ? "bg-bull/12 text-bull" : "bg-bear/12 text-bear",
                      )}
                    >
                      {t.type}
                    </span>
                  </TableCell>
                  <TableCell className="py-1.5 pr-2 whitespace-nowrap tabular-nums text-foreground/90">
                    {formatPrice(t.openPrice)} <span className="text-muted-foreground">→</span> {formatPrice(t.closePrice)}
                  </TableCell>
                  <TableCell className="py-1.5 pr-2">
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-micro font-medium",
                        t.alignedH1 ? "bg-bull/12 text-bull" : "bg-warn/12 text-warn",
                      )}
                    >
                      {t.alignedH1 ? "OK" : "CT"}
                    </span>
                  </TableCell>
                  <TableCell className="py-1.5 pr-2 whitespace-nowrap tabular-nums">
                    <div className="flex items-center gap-2">
                      <span className="text-bear/90 min-w-[48px] text-right">-{formatExcursion(t.mae)}</span>
                      <ExcursionBar
                        mae={t.mae}
                        mfe={t.mfe}
                        maxExcursion={stats.maxTradeExcursion}
                        compact
                      />
                      <span className="text-bull/90 min-w-[48px]">+{formatExcursion(t.mfe)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="py-1.5 pr-2 whitespace-nowrap">
                    <span className="px-1.5 py-0.5 rounded bg-muted/55 text-foreground/85">
                      {t.archetypeShortTag}
                    </span>
                  </TableCell>
                  <TableCell
                    className="py-1.5 pr-2 whitespace-nowrap"
                    title={t.matchedZones.join(", ")}
                  >
                    {t.matchedZones.length > 0 ? (
                      <div className="flex items-center gap-1">
                        {t.matchedZones.slice(0, 2).map((z) => (
                          <span
                            key={z}
                            className="px-1.5 py-0.5 rounded bg-muted/40 text-muted-foreground text-micro"
                          >
                            {z}
                          </span>
                        ))}
                        {extraZones > 0 && (
                          <span className="text-micro text-muted-foreground/75">
                            +{extraZones}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell
                    align="end"
                    className={cn(
                      "py-1.5 pr-2 font-semibold whitespace-nowrap tabular-nums",
                      t.netPnl > 0 ? "text-bull" : t.netPnl < 0 ? "text-bear" : "text-muted-foreground",
                    )}
                  >
                    {formatMoney(t.netPnl)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  );
}
