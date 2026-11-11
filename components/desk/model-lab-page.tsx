"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  FlaskConicalIcon,
  RefreshCwIcon,
  ActivityIcon,
  LayersIcon,
  CpuIcon,
  ShieldCheckIcon,
  ChevronRightIcon,
} from "lucide-react";
import type { QuantTelemetryReport, QuantContext, OrderBookProxy } from "@/lib/quant";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import { PipelineView } from "./model-lab/pipeline-view";
import { WorkbenchView } from "./model-lab/workbench-view";
import { GateView, type GateModelData, type GateSignalData, type GateVerdictData } from "./model-lab/gate-view";
import { ValidationView } from "./model-lab/validation-view";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type ModelLabApiResponse = {
  symbol: string;
  timeframe: string;
  bars: number;
  candles?: OhlcBar[];
  recentTrades?: BacktestTrade[];
  currentPrice?: number;
  orderBookProxy?: OrderBookProxy;
  model: GateModelData | null;
  signal: GateSignalData | null;
  gate: GateVerdictData | null;
  pipeline: QuantTelemetryReport;
};

const TIMEFRAMES = ["m5", "m15", "m30", "h1", "h4", "d1"] as const;
const POPULAR_SYMBOLS = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD"] as const;

export function ModelLabPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);

  const activeTab = (searchParams.get("tab") || "pipeline") as "pipeline" | "workbench" | "gate" | "validation";
  const symbol = (searchParams.get("symbol") || "XAUUSD").toUpperCase();
  const timeframe = (searchParams.get("tf") || searchParams.get("timeframe") || "h1").toLowerCase();

  const [data, setData] = useState<ModelLabApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedWorkbenchFormula, setSelectedWorkbenchFormula] = useState<string>("1.1");

  const load = useCallback(async (sym: string, tf: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/desk/model-lab?symbol=${sym}&timeframe=${tf}&bypassCache=true`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || "Failed to fetch model lab data");
      setData(json.data as ModelLabApiResponse);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load telemetry");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(symbol, timeframe);
  }, [load, symbol, timeframe]);

  const handleTabChange = (tabId: "pipeline" | "workbench" | "gate" | "validation") => {
    const nextParams = new URLSearchParams(location.searchStr);
    if (tabId === "pipeline") {
      nextParams.delete("tab");
    } else {
      nextParams.set("tab", tabId);
    }
    const searchStr = nextParams.toString();
    navigate({
      to: "/model-lab",
      search: searchStr ? Object.fromEntries(nextParams.entries()) : {},
    });
  };

  const handleSymbolChange = (newSymbol: string) => {
    const nextParams = new URLSearchParams(location.searchStr);
    nextParams.set("symbol", newSymbol);
    navigate({
      to: "/model-lab",
      search: Object.fromEntries(nextParams.entries()),
    });
  };

  const handleTimeframeChange = (newTf: string) => {
    const nextParams = new URLSearchParams(location.searchStr);
    nextParams.set("tf", newTf);
    nextParams.delete("timeframe");
    navigate({
      to: "/model-lab",
      search: Object.fromEntries(nextParams.entries()),
    });
  };

  const handleSelectFormulaInPipeline = (formulaId: string) => {
    setSelectedWorkbenchFormula(formulaId);
    handleTabChange("workbench");
  };

  // Build QuantContext for Workbench & Validation tabs with live market data
  const quantContext: QuantContext = useMemo(() => {
    const bars = data?.candles ?? [];
    const currentPrice =
      data?.currentPrice ??
      (bars.length > 0 ? bars[bars.length - 1]?.close : undefined) ??
      2000;

    return {
      bars,
      symbol: data?.symbol ?? symbol,
      timeframe: data?.timeframe ?? timeframe,
      accountBalance: 10000,
      riskPercent: 0.5,
      recentTrades: data?.recentTrades ?? [],
      orderBookProxy: data?.orderBookProxy ?? {
        spreadPips: 1.2,
        bidDepth: 120,
        askDepth: 95,
        bestBid: currentPrice,
        bestAsk: currentPrice + 0.2,
      },
      currentPrice,
    };
  }, [data, symbol, timeframe]);

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto p-2 sm:p-3 space-y-2.5">
      {/* 1. Header Bar: Title, Symbol, Timeframe & Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-2xl bg-zinc-950/80 border border-white/5 backdrop-blur-md shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-primary/20 text-primary border border-primary/30 shrink-0">
            <FlaskConicalIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xs sm:text-sm font-bold text-foreground tracking-tight">
                Model Lab
              </h1>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-white/10 text-zinc-300 shrink-0">
                8 Stages · 48 Formulas
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-muted-foreground line-clamp-1">
              {isVi
                ? "Phòng nghiên cứu toán học trading bot định lượng: từ dữ liệu thô tới cầu dao ngắt khẩn cấp"
                : "Institutional quantitative trading engine: from raw ticks to circuit breaker"}
            </p>
          </div>
        </div>

        {/* Controls: Symbol Selector, Timeframe, Refresh */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Symbol Select */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-black/60 border border-white/10 overflow-x-auto scrollbar-none">
            {POPULAR_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => handleSymbolChange(sym)}
                className={cn(
                  "px-2 py-1 rounded text-[11px] font-mono font-semibold transition-colors cursor-pointer shrink-0",
                  symbol === sym
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                )}
              >
                {sym}
              </button>
            ))}
          </div>

          {/* Timeframe Select */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-black/60 border border-white/10">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => handleTimeframeChange(tf)}
                className={cn(
                  "px-1.5 py-1 rounded text-[10px] font-mono uppercase font-bold transition-colors cursor-pointer",
                  timeframe === tf
                    ? "bg-white/20 text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                )}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => load(symbol, timeframe)}
            disabled={loading}
            className="p-1.5 rounded-lg bg-black/60 border border-white/10 text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
            title={isVi ? "Tải lại dữ liệu" : "Refresh telemetry"}
          >
            <RefreshCwIcon className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* 2. In-Page Tab Navigation (Mobile fallback — hidden on md+ where CommandBar renders subtabs) */}
      <div className="flex md:hidden items-center gap-1 p-1 rounded-xl bg-zinc-950/60 border border-white/5 backdrop-blur-md overflow-x-auto scrollbar-none">
        <button
          type="button"
          onClick={() => handleTabChange("pipeline")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer shrink-0",
            activeTab === "pipeline"
              ? "bg-primary/20 text-primary font-bold border border-primary/30 shadow-xs"
              : "text-muted-foreground hover:text-foreground hover:bg-white/5"
          )}
        >
          <LayersIcon className="w-3.5 h-3.5" />
          <span>{isVi ? "8 Tầng Pipeline" : "8-Stage Pipeline"}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("workbench")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer shrink-0",
            activeTab === "workbench"
              ? "bg-primary/20 text-primary font-bold border border-primary/30 shadow-xs"
              : "text-muted-foreground hover:text-foreground hover:bg-white/5"
          )}
        >
          <ActivityIcon className="w-3.5 h-3.5" />
          <span>{isVi ? "48 Công Thức (Workbench)" : "48 Formulas Workbench"}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("gate")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer shrink-0",
            activeTab === "gate"
              ? "bg-primary/20 text-primary font-bold border border-primary/30 shadow-xs"
              : "text-muted-foreground hover:text-foreground hover:bg-white/5"
          )}
        >
          <CpuIcon className="w-3.5 h-3.5" />
          <span>{isVi ? "AI Logistic Gate" : "AI Gate"}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("validation")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer shrink-0",
            activeTab === "validation"
              ? "bg-primary/20 text-primary font-bold border border-primary/30 shadow-xs"
              : "text-muted-foreground hover:text-foreground hover:bg-white/5"
          )}
        >
          <ShieldCheckIcon className="w-3.5 h-3.5" />
          <span>{isVi ? "Kiểm Định Quant & Monte Carlo" : "Quant Validation"}</span>
        </button>
      </div>

      {/* 3. Error Banner */}
      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => load(symbol, timeframe)}
            className="underline font-semibold ml-2 cursor-pointer"
          >
            {isVi ? "Thử lại" : "Retry"}
          </button>
        </div>
      )}

      {/* 4. Tab Views Content */}
      {loading && !data ? (
        <div className="p-12 rounded-2xl bg-zinc-950/40 border border-white/5 text-center text-muted-foreground text-xs space-y-2">
          <RefreshCwIcon className="w-5 h-5 animate-spin mx-auto text-primary" />
          <p>{isVi ? "Đang tính toán ma trận 48 công thức định lượng..." : "Computing 48-formula quantitative matrix..."}</p>
        </div>
      ) : (
        <>
          {activeTab === "pipeline" && data?.pipeline && (
            <PipelineView
              telemetry={data.pipeline}
              onSelectFormula={handleSelectFormulaInPipeline}
            />
          )}

          {activeTab === "workbench" && (
            <WorkbenchView
              context={quantContext}
              initialFormulaId={selectedWorkbenchFormula}
            />
          )}

          {activeTab === "gate" && (
            <GateView
              model={data?.model ?? null}
              gate={data?.gate ?? null}
              signal={data?.signal ?? null}
              barsCount={data?.bars ?? 0}
              timeframe={data?.timeframe ?? timeframe}
            />
          )}

          {activeTab === "validation" && (
            <ValidationView context={quantContext} />
          )}
        </>
      )}
    </div>
  );
}
