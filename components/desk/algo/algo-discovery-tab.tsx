"use client";

import { useState } from "react";
import {
  BookmarkPlusIcon,
  CheckIcon,
  PlayIcon,
  SearchCheckIcon,
  ShieldAlertIcon,
  SparklesIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Select } from "@/components/panelui/select";
import { Spinner } from "@/components/panelui/spinner";
import { Table } from "@/components/panelui/table";
import {
  ALGO_ENTRY_TRIGGERS,
  ALGO_TRIGGER_META,
  type AlgoEntryTriggerType,
  type AlgoHtfTimeframe,
  type AlgoStrategySpec,
  type AlgoTimeframe,
  type DiscoveryCandidate,
  type DiscoveryResult,
} from "@/lib/algo/types";
import { cn } from "@/lib/utils";

interface AlgoDiscoveryTabProps {
  symbol: string;
  timeframe: AlgoTimeframe;
  htfTimeframe: AlgoHtfTimeframe;
  barsCount: number;
  isVi: boolean;
  discovery: DiscoveryResult | null;
  loading: boolean;
  error: string | null;
  onRunDiscovery: (params: {
    triggers: AlgoEntryTriggerType[];
    minTrades: number;
    maxDrawdownPct: number;
    minProfitFactor: number;
    riskPercent: number;
    searchDepth: "fast" | "balanced" | "deep";
  }) => void;
  onOpenInBuilder: (spec: AlgoStrategySpec) => void;
  onSaveCandidate: (candidate: DiscoveryCandidate) => Promise<void>;
}

const DEPTH_ITEMS = [
  { value: "fast", labelVi: "Nhanh (~84 tổ hợp)", labelEn: "Fast (~84 combos)" },
  { value: "balanced", labelVi: "Cân bằng (~168 tổ hợp)", labelEn: "Balanced (~168 combos)" },
  { value: "deep", labelVi: "Chuyên sâu (~288 tổ hợp)", labelEn: "Deep (~288 combos)" },
] as const;

export function AlgoDiscoveryTab({
  symbol,
  timeframe,
  htfTimeframe,
  barsCount,
  isVi,
  discovery,
  loading,
  error,
  onRunDiscovery,
  onOpenInBuilder,
  onSaveCandidate,
}: AlgoDiscoveryTabProps) {
  const [selectedTriggers, setSelectedTriggers] = useState<AlgoEntryTriggerType[]>([
    ...ALGO_ENTRY_TRIGGERS,
  ]);
  const [minTrades, setMinTrades] = useState(15);
  const [maxDrawdownPct, setMaxDrawdownPct] = useState(10);
  const [minProfitFactor, setMinProfitFactor] = useState(1.25);
  const [riskPercent, setRiskPercent] = useState(0.5);
  const [searchDepth, setSearchDepth] = useState<"fast" | "balanced" | "deep">("balanced");
  const [savingRank, setSavingRank] = useState<number | null>(null);
  const [savedRanks, setSavedRanks] = useState<Set<number>>(new Set());

  const toggleTrigger = (trig: AlgoEntryTriggerType) => {
    setSelectedTriggers((prev) => {
      if (prev.includes(trig)) {
        return prev.length > 1 ? prev.filter((item) => item !== trig) : prev;
      }
      return [...prev, trig];
    });
  };

  const handleSave = async (cand: DiscoveryCandidate) => {
    setSavingRank(cand.rank);
    try {
      await onSaveCandidate(cand);
      setSavedRanks((prev) => new Set([...prev, cand.rank]));
    } finally {
      setSavingRank(null);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[330px_minmax(0,1fr)] gap-3 min-h-0">
      {/* Left Configuration Panel */}
      <Frame className="h-fit">
        <Frame.Header>
          <Frame.Title className="inline-flex items-center gap-1.5 text-sm">
            <SparklesIcon className="size-4 text-primary" />
            <span>{isVi ? "Cấu hình quét tự động" : "Discovery Search Space"}</span>
          </Frame.Title>
          <Frame.Action>
            <Badge variant="outline" size="sm" className="font-mono">
              Gate 6 · Pure PA
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="p-3 space-y-3.5">
          {/* Trigger Checklist */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>{isVi ? "Khối tín hiệu PA/SMC" : "PA/SMC Entry Primitives"}</span>
              <button
                type="button"
                onClick={() => setSelectedTriggers([...ALGO_ENTRY_TRIGGERS])}
                className="text-[11px] font-mono text-primary hover:underline cursor-pointer"
              >
                {isVi ? "Chọn tất cả" : "All (8)"}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1">
              {ALGO_ENTRY_TRIGGERS.map((trig) => {
                const active = selectedTriggers.includes(trig);
                const meta = ALGO_TRIGGER_META[trig];
                return (
                  <button
                    key={trig}
                    type="button"
                    onClick={() => toggleTrigger(trig)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                      active
                        ? "border-primary/45 bg-primary/10 text-foreground"
                        : "border-border/70 bg-background/60 text-muted-foreground hover:bg-muted/30",
                    )}
                  >
                    <span className="truncate font-medium">
                      {isVi ? meta.labelVi : meta.labelEn}
                    </span>
                    <span
                      className={cn(
                        "size-4 rounded flex items-center justify-center shrink-0 border",
                        active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border bg-background",
                      )}
                    >
                      {active ? <CheckIcon className="size-3" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Constraints */}
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60">
            <div className="space-y-1">
              <span className="text-[11px] text-muted-foreground">
                {isVi ? "Số lệnh tối thiểu" : "Min Trades"}
              </span>
              <Input
                type="number"
                min={5}
                max={200}
                value={minTrades}
                onChange={(e) => setMinTrades(Math.max(5, Number(e.target.value) || 15))}
                className="h-8 text-xs font-mono px-2"
              />
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted-foreground">
                {isVi ? "Max Drawdown (%)" : "Max DD (%)"}
              </span>
              <Input
                type="number"
                min={1}
                max={50}
                step={0.5}
                value={maxDrawdownPct}
                onChange={(e) => setMaxDrawdownPct(Math.max(1, Number(e.target.value) || 10))}
                className="h-8 text-xs font-mono px-2"
              />
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted-foreground">
                {isVi ? "Profit Factor ≥" : "Min PF ≥"}
              </span>
              <Input
                type="number"
                min={0.8}
                max={5}
                step={0.05}
                value={minProfitFactor}
                onChange={(e) => setMinProfitFactor(Math.max(0.8, Number(e.target.value) || 1.2))}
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
                max={3}
                step={0.1}
                value={riskPercent}
                onChange={(e) => setRiskPercent(Math.max(0.1, Number(e.target.value) || 0.5))}
                className="h-8 text-xs font-mono px-2"
              />
            </div>
          </div>

          {/* Search Depth */}
          <div className="space-y-1">
            <span className="text-[11px] text-muted-foreground">
              {isVi ? "Độ sâu quét Walk-Forward" : "Walk-Forward Search Depth"}
            </span>
            <Select
              value={searchDepth}
              onValueChange={(v) => setSearchDepth(v as "fast" | "balanced" | "deep")}
            >
              <Select.Trigger size="sm" className="text-xs font-mono">
                <Select.Value>
                  {isVi
                    ? DEPTH_ITEMS.find((d) => d.value === searchDepth)?.labelVi
                    : DEPTH_ITEMS.find((d) => d.value === searchDepth)?.labelEn}
                </Select.Value>
              </Select.Trigger>
              <Select.Content>
                {DEPTH_ITEMS.map((item) => (
                  <Select.Item key={item.value} value={item.value}>
                    {isVi ? item.labelVi : item.labelEn}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>

          <Button
            fullWidth
            size="md"
            loading={loading}
            onClick={() =>
              onRunDiscovery({
                triggers: selectedTriggers,
                minTrades,
                maxDrawdownPct,
                minProfitFactor,
                riskPercent,
                searchDepth,
              })
            }
          >
            <SearchCheckIcon className="size-4" />
            <span>
              {isVi
                ? `Quét tìm chiến thuật ${symbol}`
                : `Discover Profitable ${symbol} Rules`}
            </span>
          </Button>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {isVi
              ? `Tách 70% In-Sample / 30% Out-of-Sample trên ${barsCount.toLocaleString()} nến ${timeframe.toUpperCase()} (HTF ${htfTimeframe.toUpperCase()}), sau đó stress test Monte Carlo 500 lần.`
              : `Splits 70% In-Sample / 30% Out-of-Sample across ${barsCount.toLocaleString()} ${timeframe.toUpperCase()} bars (HTF ${htfTimeframe.toUpperCase()}), then runs 500 Monte Carlo stress paths.`}
          </p>
        </Frame.Panel>
      </Frame>

      {/* Right Discovery Leaderboard */}
      <div className="flex flex-col gap-3 min-w-0">
        {error ? (
          <Alert tone="destructive" variant="plain" className="text-xs">
            {error}
          </Alert>
        ) : null}

        {loading ? (
          <Frame>
            <Frame.Panel className="p-8 flex flex-col items-center justify-center gap-3 text-center">
              <Spinner className="size-6 text-primary" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {isVi
                    ? `Đang quét tổ hợp Pure PA/SMC cho ${symbol} (${timeframe.toUpperCase()})...`
                    : `Running Walk-Forward & Monte Carlo discovery on ${symbol} (${timeframe.toUpperCase()})...`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isVi
                    ? "Đang tiền tính toán BOS/CHoCH, FVG, Order Block, Sweep và kiểm định OOS."
                    : "Precomputing causal BOS/CHoCH, FVG, Order Block, and Liquidity Sweeps."}
                </p>
              </div>
            </Frame.Panel>
          </Frame>
        ) : !discovery ? (
          <Frame>
            <Frame.Panel className="p-8 flex flex-col items-center justify-center gap-3 text-center">
              <SparklesIcon className="size-7 text-primary/80" />
              <div className="max-w-md space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {isVi
                    ? `Sẵn sàng tìm chiến thuật có lãi cho ${symbol}`
                    : `Ready to discover profitable strategies for ${symbol}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isVi
                    ? "Nhấn \"Quét tìm chiến thuật\" ở cột trái để hệ thống tự động thử nghiệm các biến thể Pure PA/SMC, lọc chống overfit OOS 30% và xếp hạng Top chiến thuật."
                    : "Click \"Discover Profitable Rules\" on the left to evaluate Pure PA/SMC variants with 70/30 Walk-Forward and Monte Carlo validation."}
                </p>
              </div>
            </Frame.Panel>
          </Frame>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">
                  {isVi ? "Số nến kiểm định" : "Candles Scanned"}
                </div>
                <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                  {discovery.totalCandles.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">
                  {isVi ? "Tổ hợp đã quét" : "Evaluated Combos"}
                </div>
                <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                  {discovery.evaluatedCount}{" "}
                  <span className="text-[11px] font-normal text-muted-foreground">
                    ({discovery.elapsedMs}ms)
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">
                  {isVi ? "Sống sót OOS (30%)" : "OOS Survivors"}
                </div>
                <div className="text-base font-semibold font-mono tabular-nums text-success">
                  {discovery.oosSurvivorsCount}
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / {discovery.isSurvivorsCount} IS
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card px-3 py-2">
                <div className="text-[11px] text-muted-foreground">
                  {isVi ? "Đạt chuẩn đề ra" : "Strict Matches"}
                </div>
                <div className="text-base font-semibold font-mono tabular-nums text-primary">
                  {discovery.strictMatchesCount}
                </div>
              </div>
            </div>

            {discovery.strictMatchesCount === 0 && discovery.candidates.length > 0 ? (
              <Alert tone="warning" variant="plain" className="text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlertIcon className="size-3.5 shrink-0" />
                  <span>
                    {isVi
                      ? "Không có biến thể nào đạt 100% ngưỡng lọc khắt khe — đang hiển thị Top ứng viên tốt nhất để bạn tinh chỉnh hoặc nới khung thời gian."
                      : "No candidate satisfied every strict threshold — showing the top-ranked best-effort candidates."}
                  </span>
                </span>
              </Alert>
            ) : null}

            {/* Ranked Table */}
            <Frame>
              <Frame.Header>
                <Frame.Title className="text-sm">
                  {isVi
                    ? `Bảng xếp hạng Top ${discovery.candidates.length} chiến thuật (${discovery.symbol} ${discovery.timeframe.toUpperCase()})`
                    : `Top ${discovery.candidates.length} Ranked Strategies (${discovery.symbol} ${discovery.timeframe.toUpperCase()})`}
                </Frame.Title>
                <Frame.Action>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {isVi ? "Xếp theo OOS + Monte Carlo" : "Ranked by OOS + Monte Carlo"}
                  </span>
                </Frame.Action>
              </Frame.Header>

              <Frame.Panel className="p-0 overflow-hidden">
                <Table density="compact">
                  <Table.Header>
                    <Table.Row>
                      <Table.Head className="ps-3">#</Table.Head>
                      <Table.Head>{isVi ? "Chiến thuật & Bộ lọc" : "Strategy & Filters"}</Table.Head>
                      <Table.Head align="end">Return</Table.Head>
                      <Table.Head align="end">OOS Exp</Table.Head>
                      <Table.Head align="end">PF</Table.Head>
                      <Table.Head align="end">WR%</Table.Head>
                      <Table.Head align="end">Max DD</Table.Head>
                      <Table.Head align="end">MC p95 DD</Table.Head>
                      <Table.Head align="center">Overfit</Table.Head>
                      <Table.Head align="end" className="pe-3">
                        {isVi ? "Thao tác" : "Actions"}
                      </Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {discovery.candidates.map((cand) => {
                      const m = cand.fullMetrics;
                      const oos = cand.walkForward.outOfSample;
                      const mc = cand.monteCarlo;
                      const isSaved = savedRanks.has(cand.rank);
                      return (
                        <Table.Row key={cand.rank}>
                          <Table.Cell className="ps-3 font-mono text-xs text-muted-foreground">
                            #{cand.rank}
                          </Table.Cell>
                          <Table.Cell className="max-w-[260px]">
                            <div className="font-medium text-xs text-foreground truncate">
                              {cand.spec.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              <Badge variant="outline" size="sm" className="font-mono text-[10px]">
                                {m.totalTrades}T ({oos.totalTrades} OOS)
                              </Badge>
                              {cand.spec.filters.htfBiasAlignment ? (
                                <Badge variant="info" size="sm" className="text-[10px]">
                                  HTF {cand.spec.htfTimeframe.toUpperCase()}
                                </Badge>
                              ) : null}
                              {cand.spec.exit.moveToBeAtTp1 ? (
                                <Badge variant="secondary" size="sm" className="text-[10px]">
                                  BE@1R
                                </Badge>
                              ) : null}
                            </div>
                          </Table.Cell>
                          <Table.Cell
                            align="end"
                            className={cn(
                              "font-mono text-xs font-semibold tabular-nums",
                              m.returnPct >= 0 ? "text-success" : "text-destructive",
                            )}
                          >
                            {m.returnPct >= 0 ? "+" : ""}
                            {m.returnPct.toFixed(1)}%
                          </Table.Cell>
                          <Table.Cell
                            align="end"
                            className={cn(
                              "font-mono text-xs tabular-nums",
                              oos.expectancyR >= 0 ? "text-success" : "text-destructive",
                            )}
                          >
                            {oos.expectancyR >= 0 ? "+" : ""}
                            {oos.expectancyR.toFixed(2)}R
                          </Table.Cell>
                          <Table.Cell align="end" className="font-mono text-xs tabular-nums">
                            {m.profitFactor.toFixed(2)}
                          </Table.Cell>
                          <Table.Cell align="end" className="font-mono text-xs tabular-nums">
                            {m.winRatePct.toFixed(1)}%
                          </Table.Cell>
                          <Table.Cell align="end" className="font-mono text-xs tabular-nums text-warning">
                            -{m.maxDrawdownPct.toFixed(1)}%
                          </Table.Cell>
                          <Table.Cell align="end" className="font-mono text-xs tabular-nums">
                            {mc ? `-${mc.p95MaxDdPct.toFixed(1)}%` : "—"}
                          </Table.Cell>
                          <Table.Cell align="center">
                            <Badge
                              variant={
                                cand.walkForward.overfitRisk === "low"
                                  ? "success"
                                  : cand.walkForward.overfitRisk === "medium"
                                    ? "warning"
                                    : "destructive"
                              }
                              size="sm"
                              className="font-mono uppercase text-[10px]"
                            >
                              {cand.walkForward.overfitRisk}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell align="end" className="pe-3">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => onOpenInBuilder(cand.spec)}
                              >
                                <PlayIcon className="size-3" />
                                <span>{isVi ? "Mở" : "Open"}</span>
                              </Button>
                              <Button
                                size="xs"
                                variant={isSaved ? "secondary" : "ghost"}
                                loading={savingRank === cand.rank}
                                onClick={() => handleSave(cand)}
                                aria-label={isVi ? "Lưu chiến thuật" : "Save strategy"}
                              >
                                {isSaved ? (
                                  <CheckIcon className="size-3.5 text-success" />
                                ) : (
                                  <BookmarkPlusIcon className="size-3.5" />
                                )}
                              </Button>
                            </div>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table>
              </Frame.Panel>
            </Frame>
          </>
        )}
      </div>
    </div>
  );
}
