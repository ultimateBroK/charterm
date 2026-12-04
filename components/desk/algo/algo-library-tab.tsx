"use client";

import { useMemo, useState } from "react";
import {
  Code2Icon,
  LayersIcon,
  PinIcon,
  PlayIcon,
  Trash2Icon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Switch } from "@/components/panelui/switch";
import { ALGO_TRIGGER_META, type AlgoStrategySpec, type SavedAlgoStrategy } from "@/lib/algo/types";
import { cn } from "@/lib/utils";

interface AlgoLibraryTabProps {
  strategies: SavedAlgoStrategy[];
  activeSymbol: string;
  isVi: boolean;
  loading: boolean;
  onLoadInBuilder: (strategy: SavedAlgoStrategy) => void;
  onExportCode: (spec: AlgoStrategySpec) => void;
  onTogglePin: (id: string, pinned: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function AlgoLibraryTab({
  strategies,
  activeSymbol,
  isVi,
  loading,
  onLoadInBuilder,
  onExportCode,
  onTogglePin,
  onDelete,
}: AlgoLibraryTabProps) {
  const [filterBySymbol, setFilterBySymbol] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const visibleStrategies = useMemo(() => {
    if (!filterBySymbol) return strategies;
    return strategies.filter((s) => s.symbol === activeSymbol.toUpperCase());
  }, [strategies, filterBySymbol, activeSymbol]);

  const pinnedCount = useMemo(
    () => strategies.filter((s) => s.pinnedToTerminal).length,
    [strategies],
  );

  const handleTogglePin = async (strat: SavedAlgoStrategy, next: boolean) => {
    setBusyId(strat.id);
    try {
      await onTogglePin(strat.id, next);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDelete(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      <Alert tone="info" variant="plain" className="text-xs">
        <span className="inline-flex items-center gap-2">
          <PinIcon className="size-3.5 shrink-0" />
          <span>
            {isVi
              ? "Chiến thuật được ghim sẽ hiển thị lớp phủ tín hiệu (marker, SL/TP box, badge trạng thái) trực tiếp trên biểu đồ Terminal (/) — không tự động đặt lệnh thật."
              : "Pinned strategies render live causal signal overlays (markers, SL/TP boxes, status badge) on the main Terminal (/) chart — alert & visual overlay only, no automated order placement."}
          </span>
        </span>
      </Alert>

      <Frame>
        <Frame.Header>
          <Frame.Title className="inline-flex items-center gap-2 text-sm">
            <LayersIcon className="size-4 text-primary" />
            <span>
              {isVi
                ? `Thư viện chiến thuật đã lưu (${strategies.length})`
                : `Saved Strategy Library (${strategies.length})`}
            </span>
            {pinnedCount > 0 ? (
              <Badge variant="success" size="sm" dot>
                {pinnedCount} {isVi ? "đang ghim" : "pinned"}
              </Badge>
            ) : null}
          </Frame.Title>

          <Frame.Action>
            <Button
              size="xs"
              variant={filterBySymbol ? "default" : "outline"}
              onClick={() => setFilterBySymbol((v) => !v)}
            >
              {filterBySymbol
                ? isVi
                  ? `Đang lọc: ${activeSymbol}`
                  : `Filtered: ${activeSymbol}`
                : isVi
                  ? `Chỉ xem ${activeSymbol}`
                  : `Filter ${activeSymbol}`}
            </Button>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="divide-y divide-border/70">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              {isVi ? "Đang tải thư viện SQLite..." : "Loading SQLite strategy library..."}
            </div>
          ) : visibleStrategies.length === 0 ? (
            <div className="p-8 text-center space-y-1">
              <p className="text-sm font-medium text-foreground">
                {isVi ? "Chưa có chiến thuật nào được lưu" : "No saved strategies yet"}
              </p>
              <p className="text-xs text-muted-foreground">
                {isVi
                  ? "Hãy chạy Auto-Discovery hoặc Backtest trong Builder rồi bấm \"Lưu chiến thuật\"."
                  : "Run Auto-Discovery or backtest a setup in Builder, then save it here."}
              </p>
            </div>
          ) : (
            visibleStrategies.map((strat) => {
              const triggerMeta = ALGO_TRIGGER_META[strat.spec.entry.trigger];
              const m = strat.metrics;
              const isBusy = busyId === strat.id;
              return (
                <div
                  key={strat.id}
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 hover:bg-muted/20 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {strat.name}
                      </span>
                      <Badge variant="outline" size="sm" className="font-mono">
                        {strat.symbol} · {strat.timeframe.toUpperCase()}
                        {strat.htfTimeframe !== "none" ? ` / ${strat.htfTimeframe.toUpperCase()}` : ""}
                      </Badge>
                      <Badge variant="secondary" size="sm">
                        {isVi ? triggerMeta.shortVi : triggerMeta.shortEn}
                      </Badge>
                      {strat.pinnedToTerminal ? (
                        <Badge variant="success" size="sm" dot="pulse">
                          {isVi ? "Ghim Terminal" : "Pinned"}
                        </Badge>
                      ) : null}
                    </div>

                    {strat.description ? (
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {strat.description}
                      </p>
                    ) : null}

                    {m ? (
                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] font-mono tabular-nums">
                        <span className={cn(m.returnPct >= 0 ? "text-success" : "text-destructive")}>
                          Ret {m.returnPct >= 0 ? "+" : ""}
                          {m.returnPct.toFixed(1)}%
                        </span>
                        <span className="text-foreground">PF {m.profitFactor.toFixed(2)}</span>
                        <span className="text-foreground">WR {m.winRatePct.toFixed(1)}%</span>
                        <span className="text-warning">DD -{m.maxDrawdownPct.toFixed(1)}%</span>
                        <span className="text-muted-foreground">{m.totalTrades} trades</span>
                        {typeof m.oosExpectancyR === "number" ? (
                          <span
                            className={cn(
                              m.oosExpectancyR >= 0 ? "text-success" : "text-destructive",
                            )}
                          >
                            OOS {m.oosExpectancyR >= 0 ? "+" : ""}
                            {m.oosExpectancyR.toFixed(2)}R
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-2 rounded-lg border border-border/80 bg-background/60 px-2.5 py-1 text-xs cursor-pointer">
                      <Switch
                        size="xs"
                        color="success"
                        checked={strat.pinnedToTerminal}
                        pending={isBusy}
                        onCheckedChange={(checked) => handleTogglePin(strat, checked)}
                        label={isVi ? "Ghim lên Terminal" : "Pin to Terminal"}
                      />
                      <span className="text-xs text-muted-foreground">
                        {isVi ? "Ghim /" : "Pin /"}
                      </span>
                    </label>

                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => onLoadInBuilder(strat)}
                    >
                      <PlayIcon className="size-3.5" />
                      <span>{isVi ? "Mở Builder" : "Builder"}</span>
                    </Button>

                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => onExportCode(strat.spec)}
                    >
                      <Code2Icon className="size-3.5" />
                      <span>{isVi ? "Xuất Code" : "Code"}</span>
                    </Button>

                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => handleDelete(strat.id)}
                      aria-label={isVi ? "Xóa chiến thuật" : "Delete strategy"}
                    >
                      <Trash2Icon className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </Frame.Panel>
      </Frame>
    </div>
  );
}
