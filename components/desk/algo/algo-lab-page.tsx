"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { CpuIcon, DatabaseIcon } from "lucide-react";
import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";
import { Badge } from "@/components/panelui/badge";
import { Select } from "@/components/panelui/select";
import { Tabs } from "@/components/panelui/tabs";
import { SubtabTransitionStage } from "@/components/shell/page-transition-stage";
import { useI18n } from "@/lib/i18n";
import {
  ALGO_HTF_TIMEFRAMES,
  ALGO_TIMEFRAMES,
  createDefaultStrategySpec,
  type AlgoDataCatalogItem,
  type AlgoEntryTriggerType,
  type AlgoHtfTimeframe,
  type AlgoStrategySpec,
  type AlgoTimeframe,
  type DiscoveryCandidate,
  type DiscoveryResult,
  type SavedAlgoStrategy,
} from "@/lib/algo/types";
import { AlgoBuilderTab, type BacktestPayload } from "./algo-builder-tab";
import { AlgoDiscoveryTab } from "./algo-discovery-tab";
import { AlgoExportDialog } from "./algo-export-dialog";
import { AlgoLibraryTab } from "./algo-library-tab";

const ALGO_TAB_ORDER = ["discover", "builder", "library"] as const;
type AlgoTab = (typeof ALGO_TAB_ORDER)[number];

const BARS_DEPTH_OPTIONS = [1000, 3000, 5000, 10000] as const;

export function AlgoLabPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );
  const rawTab = (searchParams.get("tab") || "discover").toLowerCase();
  const activeTab: AlgoTab =
    rawTab === "builder" ? "builder" : rawTab === "library" ? "library" : "discover";

  const [symbol, setSymbol] = useState(
    () => (searchParams.get("symbol") || "XAUUSD").toUpperCase(),
  );
  const [timeframe, setTimeframe] = useState<AlgoTimeframe>("m15");
  const [htfTimeframe, setHtfTimeframe] = useState<AlgoHtfTimeframe>("h1");
  const [barsCount, setBarsCount] = useState<number>(3000);

  const [spec, setSpec] = useState<AlgoStrategySpec>(() =>
    createDefaultStrategySpec("XAUUSD", "m15", "h1"),
  );

  // Discovery state
  const [discovery, setDiscovery] = useState<DiscoveryResult | null>(null);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);

  // Backtest state
  const [backtest, setBacktest] = useState<BacktestPayload | null>(null);
  const [backtestLoading, setBacktestLoading] = useState(false);
  const [backtestError, setBacktestError] = useState<string | null>(null);

  // Library & Catalog state
  const [strategies, setStrategies] = useState<SavedAlgoStrategy[]>([]);
  const [catalog, setCatalog] = useState<AlgoDataCatalogItem[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(true);

  // Export dialog state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportSpec, setExportSpec] = useState<AlgoStrategySpec | null>(null);

  const setTab = useCallback(
    (nextTab: AlgoTab) => {
      navigate({
        to: "/algo" as any,
        search: ((prev: Record<string, unknown>) => {
          const next: Record<string, unknown> = { ...prev, symbol };
          if (nextTab === "discover") {
            delete next.tab;
          } else {
            next.tab = nextTab;
          }
          return next;
        }) as any,
      });
    },
    [navigate, symbol],
  );

  const fetchStrategies = useCallback(async () => {
    setLibraryLoading(true);
    try {
      const res = await fetch("/api/desk/algo/strategies");
      const data = await res.json();
      if (res.ok && data.ok) {
        setStrategies(data.strategies ?? []);
        setCatalog(data.catalog ?? []);
      }
    } catch {
      /* ignore network hiccup */
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStrategies();
  }, [fetchStrategies]);

  const handleSymbolChange = (nextSym: string) => {
    const clean = nextSym.toUpperCase();
    setSymbol(clean);
    setSpec((prev) => ({
      ...prev,
      symbol: clean,
      name: prev.name.replace(/^[A-Z0-9]+/, clean),
    }));
  };

  const handleTimeframeChange = (nextTf: AlgoTimeframe) => {
    setTimeframe(nextTf);
    setSpec((prev) => ({ ...prev, timeframe: nextTf }));
  };

  const handleHtfChange = (nextHtf: AlgoHtfTimeframe) => {
    setHtfTimeframe(nextHtf);
    setSpec((prev) => ({ ...prev, htfTimeframe: nextHtf }));
  };

  const availableBarsForSelection = useMemo(() => {
    const entry = catalog.find((c) => c.symbol === symbol);
    const tfInfo = entry?.timeframes.find((t) => t.timeframe === timeframe);
    return tfInfo?.count ?? 0;
  }, [catalog, symbol, timeframe]);

  const handleRunDiscovery = async (params: {
    triggers: AlgoEntryTriggerType[];
    minTrades: number;
    maxDrawdownPct: number;
    minProfitFactor: number;
    riskPercent: number;
    searchDepth: "fast" | "balanced" | "deep";
  }) => {
    setDiscoverLoading(true);
    setDiscoverError(null);
    try {
      const res = await fetch("/api/desk/algo/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol,
          timeframe,
          htfTimeframe,
          barsCount,
          ...params,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Discovery failed");
      }
      setDiscovery(data.discovery);
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : "Discovery failed");
    } finally {
      setDiscoverLoading(false);
    }
  };

  const handleRunBacktest = useCallback(
    async (overrideSpec?: AlgoStrategySpec) => {
      const target = overrideSpec ?? spec;
      setBacktestLoading(true);
      setBacktestError(null);
      try {
        const res = await fetch("/api/desk/algo/backtest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            spec: target,
            barsCount,
            initialBalance: 10_000,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Backtest failed");
        }
        setBacktest({
          result: data.result,
          walkForward: data.walkForward,
          monteCarlo: data.monteCarlo,
          candles: data.candles ?? [],
          dataMeta: data.dataMeta,
        });
      } catch (err) {
        setBacktestError(err instanceof Error ? err.message : "Backtest failed");
      } finally {
        setBacktestLoading(false);
      }
    },
    [spec, barsCount],
  );

  const handleOpenInBuilder = (targetSpec: AlgoStrategySpec) => {
    setSymbol(targetSpec.symbol);
    setTimeframe(targetSpec.timeframe);
    setHtfTimeframe(targetSpec.htfTimeframe);
    setSpec(targetSpec);
    setTab("builder");
    void handleRunBacktest(targetSpec);
  };

  const handleSaveStrategy = async (
    targetSpec = spec,
    metricsOverride?: SavedAlgoStrategy["metrics"],
  ) => {
    const metricsSummary: SavedAlgoStrategy["metrics"] =
      metricsOverride ??
      (backtest
        ? {
            returnPct: backtest.result.metrics.returnPct,
            expectancyR: backtest.result.metrics.expectancyR,
            profitFactor: backtest.result.metrics.profitFactor,
            winRatePct: backtest.result.metrics.winRatePct,
            maxDrawdownPct: backtest.result.metrics.maxDrawdownPct,
            totalTrades: backtest.result.metrics.totalTrades,
            oosExpectancyR: backtest.walkForward.outOfSample.expectancyR,
            overfitRisk: backtest.walkForward.overfitRisk,
          }
        : null);

    const res = await fetch("/api/desk/algo/strategies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: targetSpec.id,
        spec: targetSpec,
        metrics: metricsSummary,
      }),
    });
    const data = await res.json();
    if (res.ok && data.ok && data.strategy) {
      setSpec(data.strategy.spec);
      await fetchStrategies();
    }
  };

  const handleSaveCandidate = async (cand: DiscoveryCandidate) => {
    await handleSaveStrategy(cand.spec, {
      returnPct: cand.fullMetrics.returnPct,
      expectancyR: cand.fullMetrics.expectancyR,
      profitFactor: cand.fullMetrics.profitFactor,
      winRatePct: cand.fullMetrics.winRatePct,
      maxDrawdownPct: cand.fullMetrics.maxDrawdownPct,
      totalTrades: cand.fullMetrics.totalTrades,
      oosExpectancyR: cand.walkForward.outOfSample.expectancyR,
      overfitRisk: cand.walkForward.overfitRisk,
    });
  };

  const handleTogglePin = async (id: string, pinned: boolean) => {
    const res = await fetch("/api/desk/algo/strategies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, pinnedToTerminal: pinned }),
    });
    if (res.ok) {
      await fetchStrategies();
    }
  };

  const handleDeleteStrategy = async (id: string) => {
    const res = await fetch(`/api/desk/algo/strategies?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await fetchStrategies();
    }
  };

  return (
    <div className="flex flex-col gap-3 min-h-0 h-full overflow-y-auto pb-8 pr-0.5 scrollbar-thin">
      {/* Header Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="inline-flex items-center gap-2 pr-1">
            <CpuIcon className="size-4 text-primary shrink-0" />
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Algo Lab
            </span>
          </div>

          <DeskSymbolPicker
            symbol={symbol}
            isVi={isVi}
            onSelect={handleSymbolChange}
            variant="playbook"
          />

          <Select
            value={timeframe}
            onValueChange={(v) => handleTimeframeChange(v as AlgoTimeframe)}
          >
            <Select.Trigger size="sm" className="w-[82px] text-xs font-mono">
              <Select.Value>{timeframe.toUpperCase()}</Select.Value>
            </Select.Trigger>
            <Select.Content>
              {ALGO_TIMEFRAMES.map((tf) => (
                <Select.Item key={tf} value={tf}>
                  {tf.toUpperCase()}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>

          <Select
            value={htfTimeframe}
            onValueChange={(v) => handleHtfChange(v as AlgoHtfTimeframe)}
          >
            <Select.Trigger size="sm" className="w-[110px] text-xs font-mono">
              <Select.Value>
                {htfTimeframe === "none" ? "No HTF" : `HTF ${htfTimeframe.toUpperCase()}`}
              </Select.Value>
            </Select.Trigger>
            <Select.Content>
              {ALGO_HTF_TIMEFRAMES.map((htf) => (
                <Select.Item key={htf} value={htf}>
                  {htf === "none" ? (isVi ? "Không HTF" : "No HTF") : `HTF ${htf.toUpperCase()}`}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>

          <Select
            value={String(barsCount)}
            onValueChange={(v) => setBarsCount(Number(v) || 3000)}
          >
            <Select.Trigger size="sm" className="w-[118px] text-xs font-mono">
              <Select.Value>{barsCount.toLocaleString()} {isVi ? "nến" : "bars"}</Select.Value>
            </Select.Trigger>
            <Select.Content>
              {BARS_DEPTH_OPTIONS.map((cnt) => (
                <Select.Item key={cnt} value={String(cnt)}>
                  {cnt.toLocaleString()} {isVi ? "nến" : "bars"}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>

          <Badge variant="outline" size="sm" className="font-mono gap-1 hidden md:inline-flex">
            <DatabaseIcon className="size-3 text-muted-foreground" />
            <span>
              {availableBarsForSelection > 0
                ? `${availableBarsForSelection.toLocaleString()} SQLite`
                : isVi
                  ? "Auto-Fetch"
                  : "Auto-Fetch"}
            </span>
          </Badge>
        </div>

        {/* 3-Tab Switcher */}
        <Tabs variant="segmented" value={activeTab} onValueChange={(v) => setTab(v as AlgoTab)}>
          <Tabs.List>
            <Tabs.Trigger value="discover">
              {isVi ? "1. Auto-Discovery" : "1. Auto-Discovery"}
            </Tabs.Trigger>
            <Tabs.Trigger value="builder">
              {isVi ? "2. Builder & Chart" : "2. Builder & Chart"}
            </Tabs.Trigger>
            <Tabs.Trigger value="library">
              {isVi ? "3. Thư viện & Ghim" : "3. Library & Pin"}
              {strategies.length > 0 ? <Tabs.Badge>{strategies.length}</Tabs.Badge> : null}
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </div>

      {/* Tab Stage */}
      <SubtabTransitionStage tabKey={activeTab} order={ALGO_TAB_ORDER}>
        {activeTab === "discover" ? (
          <AlgoDiscoveryTab
            symbol={symbol}
            timeframe={timeframe}
            htfTimeframe={htfTimeframe}
            barsCount={barsCount}
            isVi={isVi}
            discovery={discovery}
            loading={discoverLoading}
            error={discoverError}
            onRunDiscovery={handleRunDiscovery}
            onOpenInBuilder={handleOpenInBuilder}
            onSaveCandidate={handleSaveCandidate}
          />
        ) : activeTab === "builder" ? (
          <AlgoBuilderTab
            spec={spec}
            onChangeSpec={setSpec}
            backtest={backtest}
            loading={backtestLoading}
            error={backtestError}
            isVi={isVi}
            onRunBacktest={handleRunBacktest}
            onSaveStrategy={() => handleSaveStrategy(spec)}
            onOpenExport={() => {
              setExportSpec(spec);
              setExportOpen(true);
            }}
          />
        ) : (
          <AlgoLibraryTab
            strategies={strategies}
            activeSymbol={symbol}
            isVi={isVi}
            loading={libraryLoading}
            onLoadInBuilder={(strat) => handleOpenInBuilder(strat.spec)}
            onExportCode={(targetSpec) => {
              setExportSpec(targetSpec);
              setExportOpen(true);
            }}
            onTogglePin={handleTogglePin}
            onDelete={handleDeleteStrategy}
          />
        )}
      </SubtabTransitionStage>

      <AlgoExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        spec={exportSpec}
        isVi={isVi}
      />
    </div>
  );
}
