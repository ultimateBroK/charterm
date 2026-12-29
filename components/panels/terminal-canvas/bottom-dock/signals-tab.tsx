"use client";

import { useMemo, useState } from "react";
import {
  SearchIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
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
  mobileSearchOpen?: boolean;
  onToggleMobileSearch?: () => void;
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
  mobileSearchOpen,
  onToggleMobileSearch,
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
          "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2 py-1 shrink-0 border-b border-border-subtle",
          FROSTED_PANEL_CHROME,
        )}
      >
        <div
          data-slot="signal-stats"
          className="flex items-center gap-3 min-w-0 max-w-full overflow-x-auto scrollbar-thin whitespace-nowrap text-micro tabular-nums text-muted-foreground"
        >
          <span>
            Live <strong className="font-mono font-medium text-foreground">{executionSplit.liveLinkedCount}</strong>
            {executionSplit.liveWinRate !== null && `, ${isVi ? "Thực" : "Real"} WR ${liveWrLabel}`}
            {executionSplit.signalWinRate != null && `, ${isVi ? "Tín hiệu" : "Signal"} WR ${signalWrLabel}`}
          </span>
          <span>
            Shadow <strong className="font-mono font-medium text-foreground">{executionSplit.shadowOnlyCount}</strong>
            {isVi ? " (mô phỏng)" : " (simulated)"}
            {executionSplit.shadowWinRate !== null && `, WR ${shadowWrLabel}`}
          </span>
          {executionSplit.avgLiveSlippagePoints !== null && (
            <span>
              {isVi ? "Trượt giá" : "Live slippage"} {executionSplit.avgLiveSlippagePoints.toFixed(2)} pts
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 max-sm:w-full max-sm:justify-between">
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
                    "px-1.5 max-[359px]:px-1 sm:px-2 py-1 rounded-md text-micro font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60",
                    active
                      ? "bg-foreground/10 text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {onToggleMobileSearch && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-pressed={mobileSearchOpen}
              aria-label={isVi ? "Tìm tín hiệu" : "Search signals"}
              onClick={onToggleMobileSearch}
              className="sm:hidden size-7 rounded-md text-muted-foreground aria-pressed:text-primary"
            >
              <SearchIcon className="size-3.5" />
            </Button>
          )}
          {onRefresh && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={loading}
              onClick={onRefresh}
              aria-label={isVi ? "Làm mới tín hiệu" : "Refresh signals"}
              title={isVi ? "Làm mới tín hiệu" : "Refresh signals"}
              className="size-7 sm:size-6 rounded-md text-muted-foreground hover:text-foreground"
            >
              <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} />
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
        <div className="flex flex-1 min-h-0 flex-col items-center justify-center gap-2 px-4 py-3 text-center text-xs text-muted-foreground">
          <p>
            <span className="font-mono text-foreground">{symbol}</span>:{" "}
            {signals.length === 0
              ? (isVi ? "Chưa có tín hiệu được ghi nhận. Làm mới hoặc chờ setup xác nhận." : "No signals recorded yet. Refresh or wait for a confirmed setup.")
              : (isVi ? "Không có tín hiệu khớp bộ lọc hiện tại." : "No signals match the current filter.")}
          </p>
          {filterMode !== "all" ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setFilterMode("all")}
              className="h-6 px-2.5 text-micro"
            >
              {isVi ? "Hiện tất cả" : "Show all"}
            </Button>
          ) : onRefresh ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onRefresh}
              className="h-6 px-2.5 text-micro"
            >
              {isVi ? "Làm mới" : "Refresh"}
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col sm:px-2 sm:py-1.5 overflow-hidden">
          <div
            role="region"
            aria-label={isVi ? "Bảng theo dõi tín hiệu" : "Signal monitor table"}
            tabIndex={0}
            className={cn(
              "flex-1 min-h-0 overflow-auto overscroll-contain scrollbar-thin rounded-lg border border-border/55 dark:border-white/[0.08] max-sm:rounded-none max-sm:border-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
              FROSTED_PANEL_CARD,
            )}
          >
            <table className="w-full max-sm:block sm:min-w-[680px] border-separate border-spacing-0 text-left text-micro">
              <thead className="max-sm:sr-only sm:sticky top-0 z-10 bg-card text-micro text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">{isVi ? "Mã" : "Symbol"}</th>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">Setup</th>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">TF</th>
                  <th className="px-2.5 py-1.5 font-medium text-right border-b border-border/60 dark:border-white/[0.08]">{isVi ? "Điểm" : "Score"}</th>
                  <th className="px-2.5 py-1.5 font-medium text-right border-b border-border/60 dark:border-white/[0.08]">R:R</th>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">{isVi ? "Nguồn" : "Source"}</th>
                  <th className="px-2.5 py-1.5 font-medium border-b border-border/60 dark:border-white/[0.08]">{isVi ? "Thực thi" : "Execution"}</th>
                  <th className="px-2.5 py-1.5 font-medium text-right border-b border-border/60 dark:border-white/[0.08]">{isVi ? "Trạng thái" : "State"}</th>
                </tr>
              </thead>
              <tbody className="max-sm:block max-sm:divide-y max-sm:divide-border-subtle sm:[&_tr:not(:last-child)>td]:border-b [&_tr:not(:last-child)>td]:border-border/40 dark:[&_tr:not(:last-child)>td]:border-white/[0.06]">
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
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-muted/40 focus-within:bg-muted/60",
                        "max-sm:grid max-sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-2 max-sm:gap-y-1 max-sm:px-2 max-sm:py-1.5 max-sm:[&>td]:p-0",
                      )}
                    >
                      <td className="max-sm:row-start-1 max-sm:col-start-1 px-2.5 py-1.5 whitespace-nowrap">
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
                      <td className="max-sm:row-start-2 max-sm:col-span-full px-2.5 py-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          data-slot="signal-open-detail"
                          onClick={() => onSelectSignal(sig)}
                          aria-label={
                            isVi
                              ? `Xem chi tiết tín hiệu ${sig.symbol} ${setupLabel}`
                              : `Inspect ${sig.symbol} ${setupLabel} signal`
                          }
                          className="inline-flex max-w-full items-center gap-1.5 text-left hover:text-primary transition-colors focus-visible:outline-none focus-visible:underline"
                        >
                          <span className={cn("font-mono text-micro font-semibold", dirClass)}>
                            {sig.direction}
                          </span>
                          <span className="text-foreground/90 sm:max-w-[180px] truncate">
                            {setupLabel}
                          </span>
                        </button>
                      </td>
                      <td className="max-sm:col-start-2 max-sm:row-start-1 px-2.5 py-1.5 font-mono uppercase text-muted-foreground whitespace-nowrap">
                        {sig.timeframe}
                      </td>
                      <td className="max-sm:col-start-4 max-sm:row-start-1 px-2.5 py-1.5 font-mono tabular-nums text-right text-foreground font-semibold whitespace-nowrap">
                        {sig.score}/{sig.maxScore}
                      </td>
                      <td className="max-sm:col-start-3 max-sm:row-start-1 max-sm:text-left px-2.5 py-1.5 font-mono tabular-nums text-right text-foreground/90 whitespace-nowrap">
                        <span className="sm:hidden text-muted-foreground">R:R </span>{sig.rr.toFixed(1)}
                      </td>
                      <td className="max-sm:row-start-3 px-2.5 py-1.5 whitespace-nowrap font-mono text-micro text-muted-foreground lowercase">
                        {sig.signalSource}
                      </td>
                      <td className="max-sm:row-start-3 max-sm:col-span-2 px-2.5 py-1.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 max-sm:flex-wrap">
                          <Badge
                            variant={execBadgeVariant(isLive, sig.executionSource)}
                            size="sm"
                            className="font-mono text-micro lowercase"
                          >
                            {sig.executionSource}
                          </Badge>
                          <span
                            className={cn(
                              "text-micro",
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
                      <td className="max-sm:row-start-3 px-2.5 py-1.5 text-right whitespace-nowrap">
                        <Badge
                          variant={statusBadgeVariant(sig.status)}
                          size="sm"
                          className="font-mono text-micro"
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
