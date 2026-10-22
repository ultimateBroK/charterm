"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  SparklesIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  MinusIcon,
  RefreshCwIcon,
  ClockIcon,
  ZapIcon,
  CheckIcon,
  XIcon,
  TargetIcon,
  ShieldAlertIcon,
  Trash2Icon,
  FilterIcon,
  ArrowRightIcon,
  BookmarkCheckIcon,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import {
  type BacktestRecord,
  getBacktestRecords,
  deleteBacktestRecord,
  formatConciseEntryZone,
} from "@/lib/desk/backtest";
import { autoTrackPendingSignals } from "@/lib/desk/auto-tracker";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";

type Props = {
  currentSymbol?: string;
  onRefreshTriggered?: () => void;
};

export function AiPredictionHistory({ currentSymbol, onRefreshTriggered }: Props) {
  const { t } = useI18n();

  const [records, setRecords] = useState<BacktestRecord[]>([]);
  const [filterMode, setFilterMode] = useState<"current" | "all">("current");
  const [isAutoTracking, setIsAutoTracking] = useState(false);

  const refresh = useCallback(() => {
    const all = getBacktestRecords();
    const aiRecords = all.filter((r) => r.source === "ai_signal");
    setRecords(aiRecords);
  }, []);

  useEffect(() => {
    refresh();
    function handleUpdated() {
      refresh();
    }
    globalThis.addEventListener("desk_backtest_updated", handleUpdated);
    return () => globalThis.removeEventListener("desk_backtest_updated", handleUpdated);
  }, [refresh]);

  const displayRecords = useMemo(() => {
    if (filterMode === "current" && currentSymbol) {
      return records.filter(
        (r) => r.symbol.toUpperCase() === currentSymbol.toUpperCase(),
      );
    }
    return records;
  }, [records, filterMode, currentSymbol]);

  // Statistics calculation for the displayed AI predictions
  const stats = useMemo(() => {
    const total = displayRecords.length;
    const wins = displayRecords.filter((r) => r.status === "win").length;
    const losses = displayRecords.filter((r) => r.status === "loss").length;
    const filled = displayRecords.filter((r) => r.status === "filled").length;
    const pending = displayRecords.filter((r) => r.status === "pending").length;
    const closed = wins + losses;
    const winRate = closed > 0 ? Math.round((wins / closed) * 100) : 0;
    const totalPnlUsd = Math.round(displayRecords.reduce((acc, r) => acc + (r.pnlUsd || 0), 0) * 100) / 100;

    return { total, wins, losses, filled, pending, winRate, totalPnlUsd };
  }, [displayRecords]);

  // Handle Auto-Track Gate
  const handleAutoTrack = useCallback(async () => {
    setIsAutoTracking(true);
    try {
      const allRecords = getBacktestRecords();
      const res = await autoTrackPendingSignals(allRecords);
      refresh();
      onRefreshTriggered?.();
      if (res.updatedCount > 0) {
        alert(`Auto-Track complete: Updated ${res.updatedCount} predictions.`);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsAutoTracking(false);
    }
  }, [refresh, onRefreshTriggered]);

  const handleDelete = useCallback(
    (id: string) => {
      deleteBacktestRecord(id);
      refresh();
    },
    [refresh],
  );

  return (
    <DeskCard
      title="AI Prediction History & Signal Tracking"
      description="Color-coded prediction cards saved from AI signals with Gate TradFi price tracking"
      flush
      variant="elevated"
      action={
        <div className="flex items-center gap-2">
          {/* FILTER SWITCH: CURRENT SYMBOL VS ALL */}
          <div className="flex items-center rounded-xl bg-muted/40 p-0.5 border border-border/50">
            {currentSymbol ? (
              <button
                type="button"
                onClick={() => setFilterMode("current")}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all",
                  filterMode === "current"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {currentSymbol} ({records.filter((r) => r.symbol === currentSymbol).length})
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all",
                filterMode === "all"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              All ({records.length})
            </button>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={handleAutoTrack}
            disabled={isAutoTracking || displayRecords.length === 0}
            className="h-8 text-[11px] font-semibold border-primary/30 text-primary hover:bg-primary/10"
          >
            <RefreshCwIcon className={cn("size-3 mr-1", isAutoTracking && "animate-spin")} />
            <span>{isAutoTracking ? "Tracking..." : "Auto-Track"}</span>
          </Button>
        </div>
      }
    >
      {/* SUMMARY PERFORMANCE BAR */}
      {displayRecords.length > 0 ? (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-xl border border-border/50 bg-muted/20 p-2.5">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">
              Win Rate %
            </span>
            <span className="font-mono text-base font-black text-foreground">
              {stats.winRate}% <span className="text-xs font-normal text-muted-foreground">({stats.wins}W / {stats.losses}L)</span>
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">
              Net AI PnL ($)
            </span>
            <span
              className={cn(
                "font-mono text-base font-black",
                stats.totalPnlUsd > 0
                  ? "text-bull"
                  : stats.totalPnlUsd < 0
                    ? "text-bear"
                    : "text-foreground",
              )}
            >
              {stats.totalPnlUsd > 0 ? `+$${stats.totalPnlUsd.toFixed(2)}` : `$${stats.totalPnlUsd.toFixed(2)}`}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">
              Active / Filled
            </span>
            <span className="font-mono text-base font-black text-info">
              {stats.filled} <span className="text-xs font-normal text-muted-foreground">orders</span>
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">
              Pending Entry
            </span>
            <span className="font-mono text-base font-black text-warn">
              {stats.pending} <span className="text-xs font-normal text-muted-foreground">orders</span>
            </span>
          </div>
        </div>
      ) : null}

      {/* COLORFUL PREDICTION CARDS GRID */}
      {displayRecords.length === 0 ? (
        <div className="glass-inset rounded-xl border-dashed py-8 px-4 text-center">
          <div className="mx-auto mb-2.5 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <BookmarkCheckIcon className="size-5" />
          </div>
          <h4 className="text-xs font-bold text-foreground">
            No saved AI prediction cards yet for {filterMode === "current" && currentSymbol ? currentSymbol : "this view"}
          </h4>
          <p className="mt-1 text-[11px] text-muted-foreground max-w-sm mx-auto">
            Click the <span className="font-semibold text-primary">"Save Signal to Backtest"</span> button on any AI signal card above to store & track its prediction history.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {displayRecords.map((r) => {
            const isBuy = r.signal === "buy";
            const isSell = r.signal === "sell";
            const isWait = r.signal === "wait";

            const dateStr = new Date(r.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={r.id}
                className={cn(
                  "relative flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 hover:border-border",
                  isBuy && "border-bull/35 bg-gradient-to-br from-bull/15 via-bull/5 to-background shadow-[var(--glass-shadow)]",
                  isSell && "border-bear/35 bg-gradient-to-br from-bear/15 via-bear/5 to-background shadow-[var(--glass-shadow)]",
                  isWait && "border-warn/35 bg-gradient-to-br from-warn/15 via-warn/5 to-background shadow-[var(--glass-shadow)]",
                )}
              >
                {/* CARD HEADER */}
                <div className="flex items-start justify-between gap-2 border-b border-border/30 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black tracking-wide uppercase shadow-sm",
                        isBuy && "bg-bull text-white",
                        isSell && "bg-bear text-white",
                        isWait && "bg-warn text-black",
                      )}
                    >
                      {isBuy ? (
                        <TrendingUpIcon className="size-3.5" />
                      ) : isSell ? (
                        <TrendingDownIcon className="size-3.5" />
                      ) : (
                        <MinusIcon className="size-3.5" />
                      )}
                      {r.signal}
                    </span>

                    <div>
                      <div className="font-bold text-sm text-foreground flex items-center gap-1">
                        <span>{r.symbol}</span>
                        <span className="text-xs font-semibold text-muted-foreground uppercase">
                          · {r.timeframe}
                        </span>
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        {dateStr}
                      </span>
                    </div>
                  </div>

                  {/* STATUS BADGE */}
                  <div className="flex items-center gap-1">
                    {r.status === "win" ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-bull/20 border border-bull/40 px-2 py-0.5 text-[10px] font-black text-bull">
                        <CheckIcon className="size-3" /> WIN
                      </span>
                    ) : r.status === "loss" ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-bear/20 border border-bear/40 px-2 py-0.5 text-[10px] font-black text-bear">
                        <XIcon className="size-3" /> LOSS
                      </span>
                    ) : r.status === "filled" ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-info/15 border border-info/25 px-2 py-0.5 text-[10px] font-bold text-info">
                        <ZapIcon className="size-3" aria-hidden /> FILLED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-warn/15 border border-warn/25 px-2 py-0.5 text-[10px] font-bold text-warn">
                        <ClockIcon className="size-3" aria-hidden /> PENDING
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors ml-1"
                      title="Remove Card"
                      aria-label="Remove Card"
                    >
                      <Trash2Icon className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>

                {/* CARD BODY: HEADLINE & PRICES */}
                <div className="py-3 space-y-2.5">
                  <h4 className="text-xs font-bold leading-snug text-foreground line-clamp-2">
                    {r.headline}
                  </h4>

                  {/* PRICE LEVELS BOX */}
                  <div className="rounded-xl border border-border/40 bg-background/60 p-2.5 font-mono text-xs space-y-1.5 backdrop-blur-xs">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[10px] text-muted-foreground uppercase font-sans font-medium">
                        Signal Price:
                      </span>
                      <span className="font-bold text-foreground">
                        {r.priceAtSignal.toLocaleString(undefined, {
                          minimumFractionDigits: r.decimals,
                        })}
                      </span>
                    </div>

                    {r.entryZone ? (
                      <div className="flex flex-col gap-0.5 border-t border-border/20 pt-1 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-muted-foreground uppercase font-sans font-medium shrink-0">
                            Entry Zone:
                          </span>
                          <span className="font-mono font-bold text-foreground/90 text-[11px] truncate max-w-[200px]" title={r.entryZone}>
                            {formatConciseEntryZone(r.entryZone)}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {/* TP LEVEL WITH HIT HIGHLIGHT */}
                    <div className="flex items-center justify-between border-t border-border/30 pt-1 text-[11px]">
                      <span className="text-[10px] text-bull uppercase font-sans font-bold flex items-center gap-1">
                        <TargetIcon className="size-3" /> TP:
                      </span>
                      {r.status === "win" ? (
                        <span className="rounded bg-bull/20 border border-bull/40 px-1.5 py-0.2 font-bold text-bull text-[10px] inline-flex items-center gap-1">
                          <TargetIcon className="size-2.5 shrink-0 text-bull" />
                          <span>TP Hit: {r.takeProfit ? r.takeProfit.toLocaleString(undefined, { minimumFractionDigits: r.decimals }) : r.targets?.[0]}</span>
                        </span>
                      ) : (
                        <span className="font-bold text-bull">
                          {r.takeProfit ? r.takeProfit.toLocaleString(undefined, { minimumFractionDigits: r.decimals }) : r.targets?.[0] || "—"}
                        </span>
                      )}
                    </div>

                    {/* SL LEVEL WITH HIT HIGHLIGHT */}
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[10px] text-bear uppercase font-sans font-bold flex items-center gap-1">
                        <ShieldAlertIcon className="size-3" /> SL:
                      </span>
                      {r.status === "loss" ? (
                        <span className="rounded bg-bear/20 border border-bear/40 px-1.5 py-0.2 font-bold text-bear text-[10px] inline-flex items-center gap-1">
                          <ShieldAlertIcon className="size-2.5 shrink-0 text-bear" />
                          <span>SL Hit: {r.stopLoss ? r.stopLoss.toLocaleString(undefined, { minimumFractionDigits: r.decimals }) : r.invalidationText}</span>
                        </span>
                      ) : (
                        <span className="font-bold text-bear">
                          {r.stopLoss ? r.stopLoss.toLocaleString(undefined, { minimumFractionDigits: r.decimals }) : r.invalidationText || "—"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* CARD FOOTER: PNL & LINK TO BACKTEST */}
                <div className="flex items-center justify-between border-t border-border/30 pt-2.5 text-xs font-mono">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-muted-foreground font-sans">
                      {r.lotSize || 0.1} Lot ·
                    </span>
                    {r.pnlUsd != null && r.status !== "pending" ? (
                      <span
                        className={cn(
                          "font-bold text-xs",
                          r.pnlUsd > 0
                            ? "text-bull"
                            : r.pnlUsd < 0
                              ? "text-bear"
                              : "text-muted-foreground",
                        )}
                      >
                        {r.pnlUsd > 0 ? `+$${r.pnlUsd.toFixed(2)}` : `$${r.pnlUsd.toFixed(2)}`}
                        {r.pnlPips != null ? ` (${r.pnlPips > 0 ? `+${r.pnlPips}` : r.pnlPips}p)` : ""}
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-[11px] font-sans">
                        Tracking Gate...
                      </span>
                    )}
                  </div>

                  <Link
                    to="/portfolio"
                    search={{ tab: "backtest" }}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-primary hover:underline font-sans"
                  >
                    <span>Backtest</span>
                    <ArrowRightIcon className="size-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DeskCard>
  );
}
