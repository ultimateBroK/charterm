"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  BookmarkPlusIcon,
  Code2Icon,
  PlayIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Wand2Icon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AuroraChart } from "@/components/charts/aurora-chart";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Select } from "@/components/panelui/select";
import { Spinner } from "@/components/panelui/spinner";
import { Switch } from "@/components/panelui/switch";
import { Table } from "@/components/panelui/table";
import { Textarea } from "@/components/panelui/textarea";
import { useTheme } from "@/components/theme-provider";
import { resolveChartTheme } from "@/lib/desk/chart-appearance";
import { toUnixSeconds } from "@/lib/forex/candle";
import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
} from "@/lib/charts/types";
import {
  ALGO_ENTRY_TRIGGERS,
  ALGO_PRESET_STRATEGIES,
  ALGO_SESSIONS,
  ALGO_TRIGGER_META,
  getAlgoPriceDecimals,
  type AlgoBacktestResult,
  type AlgoBacktestTrade,
  type AlgoEntryTriggerType,
  type AlgoMonteCarloResult,
  type AlgoSessionBucket,
  type AlgoStrategySpec,
  type AlgoWalkForwardSummary,
} from "@/lib/algo/types";
import { cn } from "@/lib/utils";

export interface BacktestPayload {
  result: AlgoBacktestResult;
  walkForward: AlgoWalkForwardSummary;
  monteCarlo: AlgoMonteCarloResult;
  candles: TradingCandle[];
  dataMeta: {
    source: string;
    ltfCount: number;
    htfCount: number;
  };
}

interface AlgoBuilderTabProps {
  spec: AlgoStrategySpec;
  onChangeSpec: (next: AlgoStrategySpec) => void;
  backtest: BacktestPayload | null;
  loading: boolean;
  error: string | null;
  isVi: boolean;
  onRunBacktest: (overrideSpec?: AlgoStrategySpec) => void;
  onSaveStrategy: () => Promise<void>;
  onOpenExport: () => void;
}

const SESSION_LABELS: Record<AlgoSessionBucket, { vi: string; en: string }> = {
  asia: { vi: "Á (00–07)", en: "Asia (00-07)" },
  london: { vi: "London (07–12)", en: "London (07-12)" },
  ny_am: { vi: "NY AM (12–17)", en: "NY AM (12-17)" },
  ny_pm: { vi: "NY PM (17–24)", en: "NY PM (17-24)" },
};

const SL_MODES: Array<{ value: "swing" | "atr" | "zone_edge"; vi: string; en: string }> = [
  { value: "swing", vi: "Đỉnh/Đáy Swing", en: "Swing High/Low" },
  { value: "zone_edge", vi: "Mép Zone FVG/OB", en: "FVG/OB Edge" },
  { value: "atr", vi: "ATR Volatility", en: "ATR Volatility" },
];

export function AlgoBuilderTab({
  spec,
  onChangeSpec,
  backtest,
  loading,
  error,
  isVi,
  onRunBacktest,
  onSaveStrategy,
  onOpenExport,
}: AlgoBuilderTabProps) {
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const chartTheme = useMemo(() => resolveChartTheme(isDark), [isDark]);

  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRationale, setAiRationale] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [selectedTradeId, setSelectedTradeId] = useState<number | null>(null);

  const selectedTrade: AlgoBacktestTrade | null = useMemo(() => {
    if (!backtest || backtest.result.trades.length === 0) return null;
    if (selectedTradeId !== null) {
      const found = backtest.result.trades.find((t) => t.id === selectedTradeId);
      if (found) return found;
    }
    return backtest.result.trades[backtest.result.trades.length - 1] ?? null;
  }, [backtest, selectedTradeId]);

  const chartOverlays = useMemo(() => {
    const markers: TradingMarker[] = [];
    const levels: TradingLevel[] = [];
    const boxes: TradingBox[] = [];
    if (!backtest) return { markers, levels, boxes };

    // Cap markers to recent 140 trades so AuroraChart renders crisply at 120fps
    const recentTrades = backtest.result.trades.slice(-140);
    for (const tr of recentTrades) {
      const isBuy = tr.direction === "buy";
      markers.push({
        time: toUnixSeconds(tr.entryTimestamp),
        position: isBuy ? "belowBar" : "aboveBar",
        shape: isBuy ? "arrowUp" : "arrowDown",
        color: isBuy ? "#00c896" : "#f43f5e",
        text: `#${tr.id} ${isBuy ? "B" : "S"}`,
        price: tr.entryPrice,
        kind: "custom",
      });
      markers.push({
        time: toUnixSeconds(tr.exitTimestamp),
        position: tr.pnlR >= 0 ? "aboveBar" : "belowBar",
        shape: "circle",
        color: tr.pnlR >= 0 ? "#00c896" : "#f43f5e",
        text: `${tr.pnlR >= 0 ? "+" : ""}${tr.pnlR.toFixed(1)}R`,
        price: tr.exitPrice,
        kind: "history",
      });
    }

    if (selectedTrade) {
      const entrySec = toUnixSeconds(selectedTrade.entryTimestamp);
      const exitSec = Math.max(entrySec + 60, toUnixSeconds(selectedTrade.exitTimestamp));
      const decimals = getAlgoPriceDecimals(spec.symbol);

      levels.push(
        {
          price: selectedTrade.entryPrice,
          title: `#${selectedTrade.id} ENTRY ${selectedTrade.entryPrice.toFixed(decimals)}`,
          color: "#38bdf8",
          dashed: true,
        },
        {
          price: selectedTrade.stopLoss,
          title: `SL ${selectedTrade.stopLoss.toFixed(decimals)}`,
          color: "#f43f5e",
        },
        {
          price: selectedTrade.takeProfit2,
          title: `TP ${selectedTrade.takeProfit2.toFixed(decimals)}`,
          color: "#00c896",
        },
      );

      boxes.push(
        {
          id: `algo-tp-${selectedTrade.id}`,
          top: Math.max(selectedTrade.entryPrice, selectedTrade.takeProfit2),
          bottom: Math.min(selectedTrade.entryPrice, selectedTrade.takeProfit2),
          startTime: entrySec,
          endTime: exitSec,
          color: "rgba(0, 200, 150, 0.12)",
          borderColor: "rgba(0, 200, 150, 0.6)",
          borderStyle: "dashed",
          label: `+${spec.exit.tpRr.toFixed(1)}R`,
          labelAlign: "top-right",
          labelColor: "#00c896",
          kind: "risk_reward",
        },
        {
          id: `algo-sl-${selectedTrade.id}`,
          top: Math.max(selectedTrade.entryPrice, selectedTrade.stopLoss),
          bottom: Math.min(selectedTrade.entryPrice, selectedTrade.stopLoss),
          startTime: entrySec,
          endTime: exitSec,
          color: "rgba(244, 63, 94, 0.12)",
          borderColor: "rgba(244, 63, 94, 0.6)",
          borderStyle: "dashed",
          label: "-1.0R",
          labelAlign: "bottom-right",
          labelColor: "#f43f5e",
          kind: "risk_reward",
        },
      );
    }

    return {
      markers: markers.sort((a, b) => a.time - b.time),
      levels,
      boxes,
    };
  }, [backtest, selectedTrade, spec.symbol, spec.exit.tpRr]);

  const equityData = useMemo(() => {
    if (!backtest) return [];
    return backtest.result.equityCurve.map((pt, idx) => ({
      idx,
      label: new Date(pt.timestamp).toLocaleDateString(isVi ? "vi-VN" : "en-US", {
        month: "short",
        day: "numeric",
      }),
      balance: pt.balance,
      drawdownPct: pt.drawdownPct,
      split: pt.split ?? "is",
    }));
  }, [backtest, isVi]);

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    setAiRationale(null);
    try {
      const res = await fetch("/api/desk/algo/ai-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          symbol: spec.symbol,
          timeframe: spec.timeframe,
          htfTimeframe: spec.htfTimeframe,
          locale: isVi ? "vi" : "en",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "AI generation failed");
      }
      onChangeSpec(data.spec);
      setAiRationale(isVi ? data.rationaleVi : data.rationaleEn);
      onRunBacktest(data.spec);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI generation failed");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveStrategy();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const toggleSession = (sess: AlgoSessionBucket) => {
    const exists = spec.filters.sessions.includes(sess);
    const nextSessions = exists
      ? spec.filters.sessions.filter((s) => s !== sess)
      : [...spec.filters.sessions, sess];
    onChangeSpec({
      ...spec,
      filters: { ...spec.filters, sessions: nextSessions },
    });
  };

  const triggerMeta = ALGO_TRIGGER_META[spec.entry.trigger];
  const m = backtest?.result.metrics;
  const wf = backtest?.walkForward;
  const mc = backtest?.monteCarlo;
  const decimals = getAlgoPriceDecimals(spec.symbol);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-3 min-h-0">
      {/* LEFT: Rule Builder + AI */}
      <div className="flex flex-col gap-3">
        {/* AI Strategy Assistant */}
        <Frame>
          <Frame.Header>
            <Frame.Title className="inline-flex items-center gap-1.5 text-sm">
              <Wand2Icon className="size-4 text-primary" />
              <span>{isVi ? "AI Tạo Rule Thuật Toán" : "AI Strategy Composer"}</span>
            </Frame.Title>
            <Frame.Action>
              <Badge variant="info" size="sm">
                Pure PA/SMC
              </Badge>
            </Frame.Action>
          </Frame.Header>

          <Frame.Panel className="p-3 space-y-2.5">
            <Textarea
              minRows={2}
              maxRows={4}
              size="sm"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={
                isVi
                  ? "Ví dụ: Quét thanh khoản phiên London thuận bias H1, R:R 2.5, dời BE ở 1R..."
                  : "e.g., London liquidity sweep aligned with H1 bias, 2.5R target, BE at 1R..."
              }
              className="p-2 text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <Select
                value=""
                onValueChange={(presetId) => {
                  const found = ALGO_PRESET_STRATEGIES.find((p) => p.id === presetId);
                  if (found) {
                    const built = found.build(spec.symbol, spec.timeframe, spec.htfTimeframe);
                    onChangeSpec(built);
                    onRunBacktest(built);
                  }
                }}
              >
                <Select.Trigger size="sm" className="text-xs max-w-[190px]">
                  <Select.Value placeholder={isVi ? "Mẫu có sẵn..." : "Load preset..."} />
                </Select.Trigger>
                <Select.Content>
                  {ALGO_PRESET_STRATEGIES.map((p) => (
                    <Select.Item key={p.id} value={p.id}>
                      {isVi ? p.labelVi : p.labelEn}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>

              <Button
                size="xs"
                variant="outline"
                loading={aiLoading}
                onClick={handleAiGenerate}
                disabled={!aiPrompt.trim()}
              >
                <SparklesIcon className="size-3.5 text-primary" />
                <span>{isVi ? "Tạo bằng AI" : "Generate"}</span>
              </Button>
            </div>

            {aiRationale ? (
              <Alert tone="info" variant="plain" className="text-[11px] py-2">
                {aiRationale}
              </Alert>
            ) : null}
            {aiError ? (
              <Alert tone="destructive" variant="plain" className="text-[11px] py-2">
                {aiError}
              </Alert>
            ) : null}
          </Frame.Panel>
        </Frame>

        {/* Visual Rule Builder */}
        <Frame>
          <Frame.Header>
            <Frame.Title className="text-sm">
              {isVi ? "Bộ ghép Rule (Visual Builder)" : "Visual Rule Builder"}
            </Frame.Title>
          </Frame.Header>

          <Frame.Panel className="p-3 space-y-3.5">
            {/* Strategy Name */}
            <div className="space-y-1">
              <span className="text-[11px] text-muted-foreground">
                {isVi ? "Tên chiến thuật" : "Strategy Name"}
              </span>
              <Input
                value={spec.name}
                onChange={(e) => onChangeSpec({ ...spec, name: e.target.value })}
                className="h-8 text-xs px-2.5"
              />
            </div>

            {/* 1. Entry Trigger */}
            <div className="space-y-2 pt-2 border-t border-border/60">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isVi ? "1. Tín hiệu vào lệnh (Entry)" : "1. Entry Trigger"}
              </div>
              <Select
                value={spec.entry.trigger}
                onValueChange={(val) =>
                  onChangeSpec({
                    ...spec,
                    entry: { ...spec.entry, trigger: val as AlgoEntryTriggerType },
                  })
                }
              >
                <Select.Trigger size="sm" className="text-xs">
                  <Select.Value>
                    {isVi ? triggerMeta.labelVi : triggerMeta.labelEn}
                  </Select.Value>
                </Select.Trigger>
                <Select.Content>
                  {ALGO_ENTRY_TRIGGERS.map((t) => (
                    <Select.Item key={t} value={t}>
                      {isVi ? ALGO_TRIGGER_META[t].labelVi : ALGO_TRIGGER_META[t].labelEn}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {isVi ? triggerMeta.descriptionVi : triggerMeta.descriptionEn}
              </p>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground">
                    {isVi ? "Hướng lệnh" : "Direction"}
                  </span>
                  <Select
                    value={spec.directionMode}
                    onValueChange={(v) =>
                      onChangeSpec({
                        ...spec,
                        directionMode: v as "both" | "long_only" | "short_only",
                      })
                    }
                  >
                    <Select.Trigger size="sm" className="text-xs">
                      <Select.Value>
                        {spec.directionMode === "both"
                          ? isVi
                            ? "Hai chiều"
                            : "Both"
                          : spec.directionMode === "long_only"
                            ? "Long Only"
                            : "Short Only"}
                      </Select.Value>
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="both">{isVi ? "Hai chiều" : "Both"}</Select.Item>
                      <Select.Item value="long_only">Long Only</Select.Item>
                      <Select.Item value="short_only">Short Only</Select.Item>
                    </Select.Content>
                  </Select>
                </div>

                {spec.entry.trigger === "liquidity_sweep_reversal" ? (
                  <div className="space-y-1">
                    <span className="text-[11px] text-muted-foreground">
                      {isVi ? "Nến quét (Sweep)" : "Sweep Lookback"}
                    </span>
                    <Input
                      type="number"
                      min={5}
                      max={80}
                      value={spec.entry.sweepLookback}
                      onChange={(e) =>
                        onChangeSpec({
                          ...spec,
                          entry: {
                            ...spec.entry,
                            sweepLookback: Math.max(5, Number(e.target.value) || 15),
                          },
                        })
                      }
                      className="h-8 text-xs font-mono px-2"
                    />
                  </div>
                ) : spec.entry.trigger === "fvg_retest" ? (
                  <div className="space-y-1">
                    <span className="text-[11px] text-muted-foreground">FVG Entry</span>
                    <Select
                      value={spec.entry.fvgEntryMode}
                      onValueChange={(v) =>
                        onChangeSpec({
                          ...spec,
                          entry: { ...spec.entry, fvgEntryMode: v as "edge" | "ce50" },
                        })
                      }
                    >
                      <Select.Trigger size="sm" className="text-xs font-mono">
                        <Select.Value>
                          {spec.entry.fvgEntryMode === "ce50" ? "CE 50%" : "Edge"}
                        </Select.Value>
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="edge">Zone Edge</Select.Item>
                        <Select.Item value="ce50">CE 50%</Select.Item>
                      </Select.Content>
                    </Select>
                  </div>
                ) : spec.entry.trigger === "pinbar_rejection" ? (
                  <div className="space-y-1">
                    <span className="text-[11px] text-muted-foreground">
                      {isVi ? "Tỷ lệ râu/thân" : "Wick/Body ≥"}
                    </span>
                    <Input
                      type="number"
                      min={1.2}
                      max={5}
                      step={0.2}
                      value={spec.entry.pinbarWickRatio}
                      onChange={(e) =>
                        onChangeSpec({
                          ...spec,
                          entry: {
                            ...spec.entry,
                            pinbarWickRatio: Math.max(1.2, Number(e.target.value) || 2.0),
                          },
                        })
                      }
                      className="h-8 text-xs font-mono px-2"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="text-[11px] text-muted-foreground">
                      {isVi ? "Lookback cấu trúc" : "Lookback"}
                    </span>
                    <Input
                      type="number"
                      min={3}
                      max={80}
                      value={
                        spec.entry.trigger === "range_breakout_retest"
                          ? spec.entry.rangeLookback
                          : spec.entry.swingLookback
                      }
                      onChange={(e) => {
                        const val = Math.max(3, Number(e.target.value) || 12);
                        onChangeSpec({
                          ...spec,
                          entry:
                            spec.entry.trigger === "range_breakout_retest"
                              ? { ...spec.entry, rangeLookback: val }
                              : { ...spec.entry, swingLookback: val },
                        });
                      }}
                      className="h-8 text-xs font-mono px-2"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 2. SMC & MTF Filters */}
            <div className="space-y-2 pt-2 border-t border-border/60">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isVi ? "2. Bộ lọc SMC & Phiên" : "2. SMC & Session Filters"}
              </div>

              <div className="space-y-2">
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>
                    {isVi
                      ? `Thuận bias HTF (${spec.htfTimeframe.toUpperCase()})`
                      : `HTF Bias Alignment (${spec.htfTimeframe.toUpperCase()})`}
                  </span>
                  <Switch
                    size="xs"
                    checked={spec.filters.htfBiasAlignment}
                    onCheckedChange={(checked) =>
                      onChangeSpec({
                        ...spec,
                        filters: { ...spec.filters, htfBiasAlignment: checked },
                      })
                    }
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>{isVi ? "Cần xác nhận BOS/CHoCH gần đây" : "Recent BOS/CHoCH Confirm"}</span>
                  <Switch
                    size="xs"
                    checked={spec.filters.requireStructureConfirm}
                    onCheckedChange={(checked) =>
                      onChangeSpec({
                        ...spec,
                        filters: { ...spec.filters, requireStructureConfirm: checked },
                      })
                    }
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>{isVi ? "Lọc vùng Discount / Premium" : "Discount / Premium Zone"}</span>
                  <Switch
                    size="xs"
                    checked={spec.filters.discountPremiumZone}
                    onCheckedChange={(checked) =>
                      onChangeSpec({
                        ...spec,
                        filters: { ...spec.filters, discountPremiumZone: checked },
                      })
                    }
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>{isVi ? "Yêu cầu nến xung lực (Displacement)" : "Require Displacement"}</span>
                  <Switch
                    size="xs"
                    checked={spec.filters.requireDisplacement}
                    onCheckedChange={(checked) =>
                      onChangeSpec({
                        ...spec,
                        filters: { ...spec.filters, requireDisplacement: checked },
                      })
                    }
                  />
                </label>
              </div>

              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{isVi ? "Killzones / Phiên (UTC)" : "Allowed Sessions (UTC)"}</span>
                  <span className="font-mono">
                    {spec.filters.sessions.length === 0 ? (isVi ? "Tất cả 24h" : "All 24h") : ""}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {ALGO_SESSIONS.map((sess) => {
                    const active = spec.filters.sessions.includes(sess);
                    return (
                      <button
                        key={sess}
                        type="button"
                        onClick={() => toggleSession(sess)}
                        className={cn(
                          "rounded-md border px-2 py-1 text-[11px] font-mono transition-colors cursor-pointer",
                          active
                            ? "border-primary/50 bg-primary/15 text-primary font-semibold"
                            : "border-border/70 bg-background/50 text-muted-foreground hover:bg-muted/30",
                        )}
                      >
                        {isVi ? SESSION_LABELS[sess].vi : SESSION_LABELS[sess].en}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 3. Exit & Risk */}
            <div className="space-y-2 pt-2 border-t border-border/60">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isVi ? "3. Quản trị vốn & Thoát lệnh" : "3. Exit & Risk Management"}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground">Stop Loss</span>
                  <Select
                    value={spec.exit.slMode}
                    onValueChange={(v) =>
                      onChangeSpec({
                        ...spec,
                        exit: { ...spec.exit, slMode: v as "swing" | "atr" | "zone_edge" },
                      })
                    }
                  >
                    <Select.Trigger size="sm" className="text-xs">
                      <Select.Value>
                        {isVi
                          ? SL_MODES.find((s) => s.value === spec.exit.slMode)?.vi
                          : SL_MODES.find((s) => s.value === spec.exit.slMode)?.en}
                      </Select.Value>
                    </Select.Trigger>
                    <Select.Content>
                      {SL_MODES.map((s) => (
                        <Select.Item key={s.value} value={s.value}>
                          {isVi ? s.vi : s.en}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground">Take Profit (R:R)</span>
                  <Input
                    type="number"
                    min={1}
                    max={8}
                    step={0.1}
                    value={spec.exit.tpRr}
                    onChange={(e) =>
                      onChangeSpec({
                        ...spec,
                        exit: { ...spec.exit, tpRr: Math.max(1, Number(e.target.value) || 2.5) },
                      })
                    }
                    className="h-8 text-xs font-mono px-2"
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground">
                    {isVi ? "Rủi ro / lệnh (%)" : "Risk / Trade (%)"}
                  </span>
                  <Input
                    type="number"
                    min={0.1}
                    max={5}
                    step={0.1}
                    value={spec.exit.riskPercent}
                    onChange={(e) =>
                      onChangeSpec({
                        ...spec,
                        exit: {
                          ...spec.exit,
                          riskPercent: Math.max(0.1, Number(e.target.value) || 0.5),
                        },
                      })
                    }
                    className="h-8 text-xs font-mono px-2"
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground">
                    {isVi ? "Giữ tối đa (nến)" : "Max Hold Bars"}
                  </span>
                  <Input
                    type="number"
                    min={5}
                    max={500}
                    value={spec.exit.maxHoldBars}
                    onChange={(e) =>
                      onChangeSpec({
                        ...spec,
                        exit: {
                          ...spec.exit,
                          maxHoldBars: Math.max(5, Number(e.target.value) || 96),
                        },
                      })
                    }
                    className="h-8 text-xs font-mono px-2"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between text-xs pt-1 cursor-pointer">
                <span>{isVi ? "Chốt 50% tại 1R & Dời SL về BE" : "50% Partial @ 1R + Move BE"}</span>
                <Switch
                  size="xs"
                  color="success"
                  checked={spec.exit.moveToBeAtTp1}
                  onCheckedChange={(checked) =>
                    onChangeSpec({
                      ...spec,
                      exit: {
                        ...spec.exit,
                        moveToBeAtTp1: checked,
                        tp1Rr: checked ? 1.0 : null,
                        tp1ClosePct: checked ? 50 : 0,
                      },
                    })
                  }
                />
              </label>
            </div>

            {/* Footer Actions */}
            <div className="pt-2 border-t border-border/60 space-y-2">
              <Button
                fullWidth
                size="md"
                loading={loading}
                onClick={() => onRunBacktest()}
              >
                <PlayIcon className="size-4" />
                <span>{isVi ? "Chạy Backtest & Walk-Forward" : "Run Backtest & Walk-Forward"}</span>
              </Button>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  loading={saving}
                  onClick={handleSave}
                >
                  <BookmarkPlusIcon className="size-3.5" />
                  <span>
                    {savedNotice
                      ? isVi
                        ? "Đã lưu!"
                        : "Saved!"
                      : isVi
                        ? "Lưu thư viện"
                        : "Save"}
                  </span>
                </Button>
                <Button size="sm" variant="outline" onClick={onOpenExport}>
                  <Code2Icon className="size-3.5" />
                  <span>{isVi ? "Xuất EA / Pine" : "Export Code"}</span>
                </Button>
              </div>
            </div>
          </Frame.Panel>
        </Frame>
      </div>

      {/* RIGHT: AuroraChart + KPIs + Walk-Forward + Monte Carlo + Ledger */}
      <div className="flex flex-col gap-3 min-w-0">
        {error ? (
          <Alert tone="destructive" variant="plain" className="text-xs">
            {error}
          </Alert>
        ) : null}

        {/* AuroraChart Backtest Trade Visualizer */}
        <Frame>
          <Frame.Header>
            <Frame.Title className="inline-flex items-center gap-2 text-sm">
              <ActivityIcon className="size-4 text-primary" />
              <span>
                {spec.symbol} · {spec.timeframe.toUpperCase()}
                {spec.htfTimeframe !== "none" ? ` (HTF ${spec.htfTimeframe.toUpperCase()})` : ""}
              </span>
              {backtest ? (
                <Badge variant="outline" size="sm" className="font-mono">
                  {backtest.dataMeta.ltfCount.toLocaleString()} {isVi ? "nến" : "bars"} ·{" "}
                  {backtest.result.metrics.totalTrades} {isVi ? "lệnh" : "trades"}
                </Badge>
              ) : null}
            </Frame.Title>
            {selectedTrade ? (
              <Frame.Action>
                <Badge
                  variant={selectedTrade.pnlR >= 0 ? "success" : "destructive"}
                  size="sm"
                  className="font-mono"
                >
                  #{selectedTrade.id} {selectedTrade.direction.toUpperCase()} ·{" "}
                  {selectedTrade.pnlR >= 0 ? "+" : ""}
                  {selectedTrade.pnlR.toFixed(2)}R
                </Badge>
              </Frame.Action>
            ) : null}
          </Frame.Header>
          <Frame.Panel className="p-0 overflow-hidden">
            {loading && !backtest ? (
              <div className="h-[360px] flex items-center justify-center">
                <Spinner className="size-6 text-primary" />
              </div>
            ) : backtest && backtest.candles.length > 0 ? (
              <div className="h-[360px] w-full">
                <AuroraChart
                  candles={backtest.candles}
                  markers={chartOverlays.markers}
                  levels={chartOverlays.levels}
                  boxes={chartOverlays.boxes}
                  symbol={spec.symbol}
                  timeframe={spec.timeframe}
                  decimals={decimals}
                  height={360}
                  visibleBars={160}
                  isDark={isDark}
                  theme={chartTheme}
                  enableDrawingTools={false}
                />
              </div>
            ) : (
              <div className="h-[260px] flex flex-col items-center justify-center gap-2 text-center px-4">
                <p className="text-sm font-medium text-foreground">
                  {isVi
                    ? "Chưa có dữ liệu backtest hiển thị"
                    : "No backtest simulation loaded yet"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isVi
                    ? "Bấm \"Chạy Backtest & Walk-Forward\" ở cột trái để mô phỏng lịch sử và vẽ lệnh lên AuroraChart."
                    : "Click \"Run Backtest & Walk-Forward\" on the left to simulate trades on AuroraChart."}
                </p>
              </div>
            )}
          </Frame.Panel>
        </Frame>

        {m && wf && mc ? (
          <>
            {/* KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">Net Return</div>
                <div
                  className={cn(
                    "text-base font-semibold font-mono tabular-nums",
                    m.returnPct >= 0 ? "text-success" : "text-destructive",
                  )}
                >
                  {m.returnPct >= 0 ? "+" : ""}
                  {m.returnPct.toFixed(2)}%
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">Expectancy</div>
                <div
                  className={cn(
                    "text-base font-semibold font-mono tabular-nums",
                    m.expectancyR >= 0 ? "text-success" : "text-destructive",
                  )}
                >
                  {m.expectancyR >= 0 ? "+" : ""}
                  {m.expectancyR.toFixed(2)}R
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">Profit Factor</div>
                <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                  {m.profitFactor.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">Win Rate (95% CI)</div>
                <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                  {m.winRatePct.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">Max Drawdown</div>
                <div className="text-base font-semibold font-mono tabular-nums text-warning">
                  -{m.maxDrawdownPct.toFixed(2)}%
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">SQN / Sharpe</div>
                <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                  {m.sqn.toFixed(2)}{" "}
                  <span className="text-xs text-muted-foreground font-normal">
                    / {m.sharpeR.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Equity Curve + Walk-Forward & Monte Carlo Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Equity Curve */}
              <Frame>
                <Frame.Header>
                  <Frame.Title className="text-xs font-semibold">
                    {isVi ? "Đường cong vốn (Equity Curve)" : "Equity Curve (IS → OOS)"}
                  </Frame.Title>
                  <Frame.Action>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      ${m.initialBalance.toLocaleString()} → ${m.finalBalance.toLocaleString()}
                    </span>
                  </Frame.Action>
                </Frame.Header>
                <Frame.Panel className="p-3">
                  <div className="h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={equityData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.45} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                          minTickGap={24}
                        />
                        <YAxis
                          domain={["auto", "auto"]}
                          tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                          width={58}
                          tickFormatter={(v) => `$${Math.round(Number(v))}`}
                        />
                        <RechartsTooltip
                          contentStyle={{
                            background: "var(--popover)",
                            borderColor: "var(--border)",
                            borderRadius: "8px",
                            fontSize: "11px",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="balance"
                          stroke={m.returnPct >= 0 ? "var(--success)" : "var(--destructive)"}
                          fill={m.returnPct >= 0 ? "var(--success)" : "var(--destructive)"}
                          fillOpacity={0.14}
                          strokeWidth={1.75}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Frame.Panel>
              </Frame>

              {/* Walk-Forward 70/30 + Monte Carlo */}
              <Frame>
                <Frame.Header>
                  <Frame.Title className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <ShieldCheckIcon className="size-3.5 text-primary" />
                    <span>
                      {isVi ? "Kiểm định Walk-Forward & Monte Carlo" : "Walk-Forward & Monte Carlo"}
                    </span>
                  </Frame.Title>
                  <Frame.Action>
                    <Badge
                      variant={
                        wf.overfitRisk === "low"
                          ? "success"
                          : wf.overfitRisk === "medium"
                            ? "warning"
                            : "destructive"
                      }
                      size="sm"
                      className="font-mono uppercase text-[10px]"
                    >
                      Overfit: {wf.overfitRisk}
                    </Badge>
                  </Frame.Action>
                </Frame.Header>
                <Frame.Panel className="p-3 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-border/80 bg-background/60 p-2.5 space-y-1">
                      <div className="text-[11px] font-medium text-muted-foreground">
                        In-Sample (70% · {wf.isCandles} bars)
                      </div>
                      <div className="font-mono text-xs flex items-center justify-between">
                        <span>{wf.inSample.totalTrades} trades</span>
                        <span
                          className={cn(
                            "font-semibold",
                            wf.inSample.expectancyR >= 0 ? "text-success" : "text-destructive",
                          )}
                        >
                          {wf.inSample.expectancyR >= 0 ? "+" : ""}
                          {wf.inSample.expectancyR.toFixed(2)}R
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        PF {wf.inSample.profitFactor.toFixed(2)} · WR {wf.inSample.winRatePct.toFixed(1)}%
                      </div>
                    </div>

                    <div className="rounded-lg border border-border/80 bg-background/60 p-2.5 space-y-1">
                      <div className="text-[11px] font-medium text-muted-foreground">
                        Out-of-Sample (30% · {wf.oosCandles} bars)
                      </div>
                      <div className="font-mono text-xs flex items-center justify-between">
                        <span>{wf.outOfSample.totalTrades} trades</span>
                        <span
                          className={cn(
                            "font-semibold",
                            wf.outOfSample.expectancyR >= 0 ? "text-success" : "text-destructive",
                          )}
                        >
                          {wf.outOfSample.expectancyR >= 0 ? "+" : ""}
                          {wf.outOfSample.expectancyR.toFixed(2)}R
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        PF {wf.outOfSample.profitFactor.toFixed(2)} · WR {wf.outOfSample.winRatePct.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-1 border-t border-border/60">
                    <div>
                      <div className="text-[10.5px] text-muted-foreground">MC Profit Prob</div>
                      <div className="font-mono text-xs font-semibold text-success">
                        {mc.profitProbPct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-muted-foreground">MC Median Ret</div>
                      <div className="font-mono text-xs font-semibold text-foreground">
                        {mc.medianReturnPct >= 0 ? "+" : ""}
                        {mc.medianReturnPct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-muted-foreground">MC p95 Max DD</div>
                      <div className="font-mono text-xs font-semibold text-warning">
                        -{mc.p95MaxDdPct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-muted-foreground">Ruin (≥10% DD)</div>
                      <div
                        className={cn(
                          "font-mono text-xs font-semibold",
                          mc.ruinProbPct <= 5 ? "text-success" : "text-destructive",
                        )}
                      >
                        {mc.ruinProbPct.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </Frame.Panel>
              </Frame>
            </div>

            {/* Trade Ledger (Click to focus on AuroraChart) */}
            <Frame>
              <Frame.Header>
                <Frame.Title className="text-xs font-semibold">
                  {isVi
                    ? `Nhật ký lệnh mô phỏng (${backtest.result.trades.length} lệnh — bấm dòng để xem trên chart)`
                    : `Simulated Trade Ledger (${backtest.result.trades.length} trades — click row to inspect on chart)`}
                </Frame.Title>
              </Frame.Header>
              <Frame.Panel className="p-0 overflow-hidden">
                <Table density="compact" maxHeight={260}>
                  <Table.Header>
                    <Table.Row>
                      <Table.Head className="ps-3">#</Table.Head>
                      <Table.Head>{isVi ? "Hướng" : "Side"}</Table.Head>
                      <Table.Head>{isVi ? "Lý do" : "Reason"}</Table.Head>
                      <Table.Head align="end">Entry</Table.Head>
                      <Table.Head align="end">Exit</Table.Head>
                      <Table.Head align="end">PnL (R)</Table.Head>
                      <Table.Head align="end">PnL ($)</Table.Head>
                      <Table.Head align="end">MAE / MFE</Table.Head>
                      <Table.Head className="pe-3">{isVi ? "Phiên" : "Session"}</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {[...backtest.result.trades].reverse().slice(0, 120).map((tr) => (
                      <Table.Row
                        key={tr.id}
                        aria-selected={selectedTrade?.id === tr.id}
                        onClick={() => setSelectedTradeId(tr.id)}
                        className="cursor-pointer"
                      >
                        <Table.Cell className="ps-3 font-mono text-xs text-muted-foreground">
                          #{tr.id}
                        </Table.Cell>
                        <Table.Cell>
                          <Badge
                            variant={tr.direction === "buy" ? "success" : "destructive"}
                            size="sm"
                            className="font-mono uppercase text-[10px]"
                          >
                            {tr.direction}
                          </Badge>
                        </Table.Cell>
                        <Table.Cell className="text-xs text-foreground truncate max-w-[180px]">
                          {tr.reason}
                        </Table.Cell>
                        <Table.Cell align="end" className="font-mono text-xs tabular-nums">
                          {tr.entryPrice.toFixed(decimals)}
                        </Table.Cell>
                        <Table.Cell align="end" className="font-mono text-xs tabular-nums">
                          {tr.exitPrice.toFixed(decimals)}
                        </Table.Cell>
                        <Table.Cell
                          align="end"
                          className={cn(
                            "font-mono text-xs font-semibold tabular-nums",
                            tr.pnlR >= 0 ? "text-success" : "text-destructive",
                          )}
                        >
                          {tr.pnlR >= 0 ? "+" : ""}
                          {tr.pnlR.toFixed(2)}R
                        </Table.Cell>
                        <Table.Cell
                          align="end"
                          className={cn(
                            "font-mono text-xs tabular-nums",
                            tr.pnlUsd >= 0 ? "text-success" : "text-destructive",
                          )}
                        >
                          {tr.pnlUsd >= 0 ? "+" : "-"}${Math.abs(tr.pnlUsd).toFixed(2)}
                        </Table.Cell>
                        <Table.Cell align="end" className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          {tr.maeR.toFixed(1)}R / {tr.mfeR.toFixed(1)}R
                        </Table.Cell>
                        <Table.Cell className="pe-3 font-mono text-[11px] uppercase text-muted-foreground">
                          {tr.session}
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table>
              </Frame.Panel>
            </Frame>
          </>
        ) : null}
      </div>
    </div>
  );
}
