"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Micro } from "@/components/panelui/micro";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CHROME,
} from "@/components/panelui/frosted-surface";
import {
  formatSetupLabel,
  formatWinRatePct,
  isConfirmedSignalStatus,
  isLiveLinkedSignal,
  hasLinkedVenueExecution,
  type ExecutionSplitStats,
  type TrackedSignalView,
} from "@/lib/desk/signals-client";
import { cn } from "@/lib/utils";

export type SignalFilterMode = "all" | "live" | "shadow" | "confirmed";

export interface SignalsTabProps {
  isVi: boolean;
  symbol: string;
  signals: TrackedSignalView[];
  executionSplit: ExecutionSplitStats;
  loading: boolean;
  error: string | null;
  searchTerm?: string;
  onRefresh?: () => void;
  onSelectSignal: (signal: TrackedSignalView) => void;
  onSelectSymbol: (symbol: string) => void;
}

function statusBadgeVariant(status: string): "success" | "destructive" | "warning" | "info" | "outline" {
  const s = status.toUpperCase();
  if (s === "CONFIRMED" || s === "ACTIVE" || s === "TP1_HIT" || s === "TP2_HIT") return "success";
  if (s === "SL_HIT" || s === "INVALIDATED") return "destructive";
  if (s === "PENDING" || s === "CHASED") return "warning";
  if (s === "BE_HIT") return "info";
  return "outline";
}

function execBadgeVariant(isLive: boolean, execSource: string): "success" | "warning" | "outline" {
  if (isLive) return "success";
  if (execSource.toLowerCase() === "shadow") return "warning";
  return "outline";
}

export function SignalsTab({
  isVi,
  symbol,
  signals,
  executionSplit,
  loading,
  error,
  searchTerm = "",
  onRefresh,
  onSelectSignal,
  onSelectSymbol,
}: SignalsTabProps) {
  const [filterMode, setFilterMode] = useState<SignalFilterMode>("all");

  const filteredSignals = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return signals.filter((sig) => {
      if (filterMode === "live" && !isLiveLinkedSignal(sig)) return false;
      if (filterMode === "shadow" && (hasLinkedVenueExecution(sig) || (sig.executionSource !== "shadow" && sig.simulatedFillPrice == null))) return false;
      if (filterMode === "confirmed" && !isConfirmedSignalStatus(sig.status)) return false;
      if (!q) return true;
      return (
        sig.symbol.toLowerCase().includes(q) ||
        sig.setup.toLowerCase().includes(q) ||
        sig.signalSource.toLowerCase().includes(q) ||
        sig.executionSource.toLowerCase().includes(q) ||
        sig.status.toLowerCase().includes(q)
      );
    });
  }, [signals, filterMode, searchTerm]);

  const filterOptions: ReadonlyArray<{ id: SignalFilterMode; label: string }> = [
    { id: "all", label: isVi ? "Tất cả" : "All" },
    { id: "live", label: "Live" },
    { id: "shadow", label: "Shadow" },
    { id: "confirmed", label: isVi ? "Đã xác nhận" : "Confirmed" },
  ];

  const liveWrLabel = formatWinRatePct(executionSplit.liveWinRate);
  const signalWrLabel = formatWinRatePct(executionSplit.signalWinRate ?? null);
  const shadowWrLabel = formatWinRatePct(executionSplit.shadowWinRate);

  return (
    <div
      data-slot="signals-tab"
      className="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      {/* Execution Split Telemetry Strip + Filter Bar */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1 shrink-0 border-b border-border/55 dark:border-white/[0.08]",
          FROSTED_PANEL_CHROME,
        )}
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Micro size="compact" className="h-6 pointer-fine:h-6 px-2 bg-card/80 dark:bg-black/60 shadow-none ring-border/60 dark:ring-white/[0.08]">
            <Micro.Label className="text-[10.5px]">Live:</Micro.Label>
            <Micro.Mono className="text-[11px] font-semibold text-bull">
              {executionSplit.liveLinkedCount}
            </Micro.Mono>
            {executionSplit.liveWinRate !== null && (
              <>
                <Micro.Separator className="h-3" />
                <Micro.Mono className="text-[10.5px] text-foreground/85">
                  {isVi ? "Thực" : "Real"} WR {liveWrLabel}
                </Micro.Mono>
              </>
            )}
            {executionSplit.signalWinRate != null && (
              <>
                <Micro.Separator className="h-3" />
                <Micro.Mono className="text-[10.5px] text-muted-foreground">
                  {isVi ? "Tín hiệu" : "Sig"} WR {signalWrLabel}
                </Micro.Mono>
              </>
            )}
          </Micro>

          <Micro size="compact" className="h-6 pointer-fine:h-6 px-2 bg-card/80 dark:bg-black/60 shadow-none ring-border/60 dark:ring-white/[0.08]">
            <Micro.Label className="text-[10.5px]">Shadow:</Micro.Label>
            <Micro.Mono className="text-[11px] font-semibold text-warn">
              {executionSplit.shadowOnlyCount}
            </Micro.Mono>
            <Micro.Label className="text-[10px] text-muted-foreground/80">
              {isVi ? "(Mô phỏng)" : "(Simulated)"}
            </Micro.Label>
            {executionSplit.shadowWinRate !== null && (
              <>
                <Micro.Separator className="h-3" />
                <Micro.Mono className="text-[10.5px] text-muted-foreground">
                  WR {shadowWrLabel}
                </Micro.Mono>
              </>
            )}
          </Micro>

          {executionSplit.avgLiveSlippagePoints !== null && (
            <Micro size="compact" className="h-6 pointer-fine:h-6 px-2 bg-card/80 dark:bg-black/60 shadow-none ring-border/60 dark:ring-white/[0.08]">
              <Micro.Label className="text-[10.5px]">
                {isVi ? "Trượt Live:" : "Live Slip:"}
              </Micro.Label>
              <Micro.Mono className="text-[10.5px] text-foreground/85">
                {executionSplit.avgLiveSlippagePoints.toFixed(2)} pts
              </Micro.Mono>
            </Micro>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div
            role="group"
            aria-label={isVi ? "Lọc tín hiệu" : "Filter signals"}
            className="inline-flex items-center gap-0.5 rounded-lg border border-border/60 dark:border-white/[0.08] bg-card/60 dark:bg-black/50 p-0.5"
          >
            {filterOptions.map((opt) => {
              const active = filterMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterMode(opt.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-md text-[10.5px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60",
                    active
                      ? "bg-primary/15 text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {onRefresh && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={loading}
              onClick={onRefresh}
              aria-label={isVi ? "Làm mới tín hiệu" : "Refresh signals"}
              title={isVi ? "Làm mới tín hiệu" : "Refresh signals"}
              className="size-6 rounded-md text-muted-foreground hover:text-foreground"
            >
              <RefreshCwIcon className={cn("size-3", loading && "animate-spin")} />
            </Button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {loading && signals.length === 0 ? (
        <div
          role="status"
          aria-label={isVi ? "Đang tải tín hiệu" : "Loading signals"}
          className="flex-1 min-h-0 overflow-hidden px-2 py-1.5"
        >
          <div className={cn("rounded-lg border border-border/55 dark:border-white/[0.08] divide-y divide-border/40 dark:divide-white/[0.06]", FROSTED_PANEL_CARD)}>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="grid grid-cols-6 items-center gap-3 px-2.5 py-2">
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="h-3.5 w-28 col-span-2" />
                <Skeleton className="h-3.5 w-10" />
                <Skeleton className="h-3.5 w-12 ml-auto" />
                <Skeleton className="h-4 w-16 ml-auto" />
              </div>
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="flex flex-1 min-h-0 flex-col items-center justify-center gap-2 px-4 py-3 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-bear">
            <AlertTriangleIcon className="size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
          {onRefresh && (
            <Button type="button" variant="outline" size="xs" onClick={onRefresh}>
              {isVi ? "Thử lại" : "Retry"}
            </Button>
          )}
        </div>
      ) : filteredSignals.length === 0 ? (
        <div className="flex flex-1 min-h-0 flex-col items-center justify-center gap-1.5 px-4 py-3 text-center">
          <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75">
            <ActivityIcon className="size-3.5" />
          </div>
          <p className="text-xs font-semibold text-foreground/90 leading-tight">
            {isVi
              ? "Chưa có tín hiệu khớp bộ lọc"
              : "No tracked signals match current filter"}
          </p>
          <p className="text-[11px] text-muted-foreground/85">
            <span className="font-mono">{symbol}</span> ·{" "}
            {isVi
              ? "Tín hiệu shadow và live được tách riêng, không trộn Win Rate."
              : "Shadow and live fills are tracked separately without blending win rate."}
          </p>
          {filterMode !== "all" && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setFilterMode("all")}
              className="mt-0.5 h-6 px-2.5 text-[11px]"
            >
              {isVi ? "Hiện tất cả" : "Show All"}
            </Button>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col px-2 py-1.5 overflow-hidden">
          <div
            role="region"
            aria-label={isVi ? "Bảng theo dõi tín hiệu" : "Signal monitor table"}
            tabIndex={0}
            className={cn(
              "flex-1 min-h-0 overflow-auto overscroll-contain scrollbar-thin rounded-lg border border-border/55 dark:border-white/[0.08]",
              FROSTED_PANEL_CARD,
            )}
          >
            <table className="w-full min-w-[680px] border-separate border-spacing-0 text-left text-[11px]">
              <thead className="sticky top-0 z-10 bg-card dark:bg-[#09090b] text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">Symbol</th>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">Setup</th>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">TF</th>
                  <th className="px-2.5 py-1.5 font-medium text-right border-b border-border/60 dark:border-white/[0.08]">Score</th>
                  <th className="px-2.5 py-1.5 font-medium text-right border-b border-border/60 dark:border-white/[0.08]">R:R</th>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">Source</th>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">Exec</th>
                  <th className="px-2.5 py-1.5 font-medium text-right border-b border-border/60 dark:border-white/[0.08]">State</th>
                </tr>
              </thead>
              <tbody className="[&_tr:not(:last-child)>td]:border-b [&_tr:not(:last-child)>td]:border-border/40 dark:[&_tr:not(:last-child)>td]:border-white/[0.06]">
                {filteredSignals.map((sig) => {
                  const isLive = isLiveLinkedSignal(sig);
                  const setupLabel = isVi
                    ? (sig.setupNameVi ?? formatSetupLabel(sig.setup))
                    : (sig.setupNameEn ?? formatSetupLabel(sig.setup));
                  const dirClass = sig.direction === "BUY" ? "text-bull" : "text-bear";

                  return (
                    <tr
                      key={sig.id}
                      data-slot="signal-row"
                      data-signal-id={sig.id}
                      onClick={(e) => {
                        const target = e.target;
                        if (target instanceof Element && target.closest("button")) return;
                        onSelectSignal(sig);
                      }}
                      className="cursor-pointer transition-colors hover:bg-muted/40 dark:hover:bg-white/[0.04]"
                    >
                      <td className="px-2.5 py-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectSymbol(sig.symbol);
                          }}
                          title={isVi ? `Mở biểu đồ ${sig.symbol}` : `Switch chart to ${sig.symbol}`}
                          className="font-mono font-semibold text-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:underline"
                        >
                          {sig.symbol}
                        </button>
                      </td>
                      <td className="px-2.5 py-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          data-slot="signal-open-detail"
                          onClick={() => onSelectSignal(sig)}
                          aria-label={
                            isVi
                              ? `Xem chi tiết tín hiệu ${sig.symbol} ${setupLabel}`
                              : `Inspect ${sig.symbol} ${setupLabel} signal`
                          }
                          className="inline-flex items-center gap-1.5 text-left hover:text-primary transition-colors focus-visible:outline-none focus-visible:underline"
                        >
                          <span className={cn("font-mono text-[10px] font-bold", dirClass)}>
                            {sig.direction}
                          </span>
                          <span className="text-foreground/90 max-w-[180px] truncate">
                            {setupLabel}
                          </span>
                        </button>
                      </td>
                      <td className="px-2.5 py-1.5 font-mono uppercase text-muted-foreground whitespace-nowrap">
                        {sig.timeframe}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono tabular-nums text-right text-foreground font-semibold whitespace-nowrap">
                        {sig.score}/{sig.maxScore}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono tabular-nums text-right text-foreground/90 whitespace-nowrap">
                        {sig.rr.toFixed(1)}
                      </td>
                      <td className="px-2.5 py-1.5 whitespace-nowrap font-mono text-[10.5px] text-muted-foreground lowercase">
                        {sig.signalSource}
                      </td>
                      <td className="px-2.5 py-1.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Badge
                            variant={execBadgeVariant(isLive, sig.executionSource)}
                            size="sm"
                            className="font-mono text-[10px] lowercase"
                          >
                            {sig.executionSource}
                          </Badge>
                          <span
                            className={cn(
                              "text-[10px]",
                              isLive ? "text-bull font-medium" : "text-muted-foreground",
                            )}
                          >
                            {isLive
                              ? isVi
                                ? "Khớp thật"
                                : "Live Fill"
                              : hasLinkedVenueExecution(sig)
                                ? isVi ? "Chưa xác minh" : "Unverified"
                                : isVi
                                ? "Mô phỏng"
                                : "Simulated"}
                          </span>
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-right whitespace-nowrap">
                        <Badge
                          variant={statusBadgeVariant(sig.status)}
                          size="sm"
                          className="font-mono text-[10px]"
                        >
                          {sig.status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
