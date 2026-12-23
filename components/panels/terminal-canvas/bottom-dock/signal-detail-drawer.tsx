"use client";

import { useMemo } from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  RefreshCwIcon,
  XCircleIcon,
} from "lucide-react";
import { CandlestickChart, type ChartLevel } from "@/components/charts/candlestick-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Micro } from "@/components/panelui/micro";
import { Sheet } from "@/components/panelui/sheet";
import {
  formatSetupLabel,
  formatSignalPrice,
  formatWinRatePct,
  isLiveLinkedSignal,
  type SignalStateEvent,
  type TrackedSignalView,
} from "@/lib/desk/signals-client";

export interface SignalDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  signal: TrackedSignalView | null;
  events: SignalStateEvent[];
  loading: boolean;
  error?: string | null;
  isVi: boolean;
  /** Force inline rendering (used in SSR tests); defaults to SSR auto-detect. */
  inline?: boolean;
  onSelectSymbol?: (symbol: string) => void;
}

function formatEventTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const d = new Date(ms);
  if (!Number.isFinite(d.getTime())) return "—";
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}Z`;
}

export function SignalDetailDrawer({
  open,
  onOpenChange,
  signal,
  events,
  loading,
  error = null,
  isVi,
  inline,
  onSelectSymbol,
}: SignalDetailDrawerProps) {
  const orderedEvents = useMemo(
    () => [...events].sort((a, b) => a.createdAtMs - b.createdAtMs),
    [events],
  );

  const chartLevels = useMemo<ChartLevel[]>(() => {
    if (!signal) return [];
    const levels: ChartLevel[] = [
      { price: signal.entryPrice, label: "Entry", color: "var(--info)", dashed: true },
      { price: signal.stopLoss, label: "SL", color: "var(--destructive)", dashed: true },
      { price: signal.takeProfit1, label: "TP1", color: "var(--success)", dashed: true },
    ];
    return levels.filter((lvl) => Number.isFinite(lvl.price) && lvl.price > 0);
  }, [signal]);

  if (!open) return null;

  const useInline = inline ?? typeof document === "undefined";
  const isLive = signal ? isLiveLinkedSignal(signal) : false;
  const setupLabel = signal
    ? isVi
      ? (signal.setupNameVi ?? formatSetupLabel(signal.setup))
      : (signal.setupNameEn ?? formatSetupLabel(signal.setup))
    : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange} side="right">
      <Sheet.Content
        inline={useInline}
        className="w-full max-w-lg bg-background/95 dark:bg-black/95 border border-border/60 dark:border-white/[0.08]"
      >
        <Sheet.Header
          title={
            signal ? (
              <span className="inline-flex items-center gap-2 font-mono">
                <span>{signal.symbol}</span>
                <span className="text-muted-foreground text-xs uppercase">{signal.timeframe}</span>
                <Badge
                  variant={signal.direction === "BUY" ? "success" : "destructive"}
                  size="sm"
                  className="text-[10px]"
                >
                  {signal.direction}
                </Badge>
              </span>
            ) : isVi ? (
              "Chi tiết tín hiệu"
            ) : (
              "Signal Detail"
            )
          }
          description={
            signal
              ? `${setupLabel} · ${signal.score}/${signal.maxScore} · R:R ${signal.rr.toFixed(1)} · ${signal.status}`
              : undefined
          }
        />

        <Sheet.Body className="space-y-4">
          {error && (
            <div
              role="alert"
              data-slot="signal-detail-error"
              className="rounded-lg border border-bear/40 bg-bear/10 px-3 py-2 text-xs text-bear"
            >
              {error}
            </div>
          )}

          {loading && !signal ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
              <RefreshCwIcon className="size-3.5 animate-spin" />
              <span>{isVi ? "Đang tải chi tiết..." : "Loading signal detail..."}</span>
            </div>
          ) : signal ? (
            <>
              {/* Confirmation Bar Snapshot */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {isVi ? "Ảnh chụp nến xác nhận" : "Confirmation Snapshot"}
                  </h3>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {formatEventTime(signal.confirmedBarTime)}
                  </span>
                </div>
                {signal.snapshotCandles && signal.snapshotCandles.length > 0 ? (
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/40 dark:bg-black/60 p-2">
                    <CandlestickChart
                      id={`signal-snapshot-${signal.id}`}
                      data={signal.snapshotCandles}
                      variant="bare"
                      height={180}
                      levels={chartLevels}
                      showLegend={false}
                      fitOverlays
                    />
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border/60 dark:border-white/[0.12] bg-card/30 dark:bg-black/40 px-3 py-4 text-center text-[11px] text-muted-foreground">
                    {isVi
                      ? "Chưa lưu ảnh chụp nến xác nhận"
                      : "No confirmation snapshot stored"}
                  </div>
                )}
              </section>

              {/* Entry / SL / TP1 / Invalidation */}
              <section className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Mức giá & Điều kiện hủy" : "Levels & Invalidation"}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-black/60 px-2.5 py-2">
                    <div className="text-[10px] uppercase text-muted-foreground">Entry</div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                      {formatSignalPrice(signal.entryPrice, signal.symbol)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-black/60 px-2.5 py-2">
                    <div className="text-[10px] uppercase text-muted-foreground">SL</div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-bear">
                      {formatSignalPrice(signal.stopLoss, signal.symbol)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-black/60 px-2.5 py-2">
                    <div className="text-[10px] uppercase text-muted-foreground">TP1</div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-bull">
                      {formatSignalPrice(signal.takeProfit1, signal.symbol)}
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/40 dark:bg-black/50 px-2.5 py-2 text-[11px]">
                  <span className="text-muted-foreground mr-1.5">
                    {isVi ? "Điều kiện hủy:" : "Invalidation:"}
                  </span>
                  <span className="font-mono text-foreground/90">
                    {signal.invalidation ?? (isVi ? "Chưa ghi nhận" : "None specified")}
                  </span>
                </div>
              </section>

              {/* Simulated vs Actual Broker Fill Separation */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {isVi ? "Tách biệt khớp lệnh" : "Fill Separation"}
                  </h3>
                  <Badge variant={isLive ? "success" : "warning"} size="sm" className="text-[10px]">
                    {isLive
                      ? isVi
                        ? "Live Linked"
                        : "Live Linked"
                      : isVi
                        ? "Shadow / Simulated"
                        : "Shadow / Simulated"}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-warn/30 bg-warn/5 px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] uppercase text-warn font-medium">
                      {isVi ? "Giá khớp mô phỏng" : "Simulated Fill"}
                    </div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                      {formatSignalPrice(signal.simulatedFillPrice, signal.symbol)}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {isVi ? "Shadow · không trộn PnL thật" : "Shadow only · isolated from live PnL"}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-black/60 px-2.5 py-2 space-y-0.5">
                    <div className="text-[10px] uppercase text-muted-foreground font-medium">
                      {isVi ? "Giá khớp broker thật" : "Actual Broker Fill"}
                    </div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                      {formatSignalPrice(signal.actualFillPrice, signal.symbol)}
                    </div>
                    <div className="text-[10px] font-mono text-muted-foreground">
                      {signal.mt5Ticket !== null
                        ? `MT5 #${signal.mt5Ticket}`
                        : signal.executionVenueOrderId
                          ? `#${signal.executionVenueOrderId}`
                          : isVi
                            ? "Chưa liên kết lệnh thật"
                            : "Unlinked"}
                      {signal.slippagePoints != null ? ` · slip ${signal.slippagePoints.toFixed(2)}` : ""}
                    </div>
                  </div>
                </div>
              </section>

              {/* Scorecard Criteria + Missing Conditions */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {isVi ? "Tiêu chí chấm điểm" : "Scorecard Criteria"}
                  </h3>
                  <Micro size="compact" className="h-6 bg-card/70 dark:bg-black/60 shadow-none ring-border/60 dark:ring-white/[0.08]">
                    <Micro.Mono className="text-[10.5px] font-semibold">
                      {signal.score}/{signal.maxScore}
                    </Micro.Mono>
                  </Micro>
                </div>
                {signal.criteria.length > 0 ? (
                  <ul className="divide-y divide-border/40 dark:divide-white/[0.06] rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/40 dark:bg-black/50">
                    {signal.criteria.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-start justify-between gap-2 px-2.5 py-2 text-[11px]"
                      >
                        <div className="flex items-start gap-1.5 min-w-0">
                          {c.passed ? (
                            <CheckCircle2Icon className="size-3.5 text-bull shrink-0 mt-0.5" />
                          ) : (
                            <XCircleIcon className="size-3.5 text-bear shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-foreground">
                              {isVi ? (c.labelVi ?? c.label) : c.label}
                            </div>
                            <div className="text-[10.5px] text-muted-foreground">
                              {isVi ? (c.reasonVi ?? c.reason) : c.reason}
                            </div>
                          </div>
                        </div>
                        {typeof c.score === "number" && typeof c.maxScore === "number" && (
                          <span className="font-mono tabular-nums text-[10px] text-muted-foreground shrink-0">
                            {c.score}/{c.maxScore}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/30 px-2.5 py-2 text-[11px] text-muted-foreground">
                    {isVi ? "Không có chi tiết tiêu chí." : "No scorecard breakdown stored."}
                  </div>
                )}

                {signal.missingConditions.length > 0 && (
                  <div className="rounded-lg border border-warn/35 bg-warn/5 px-2.5 py-2 space-y-1">
                    <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-warn">
                      <AlertCircleIcon className="size-3 shrink-0" />
                      <span>{isVi ? "Điều kiện còn thiếu" : "Missing Conditions"}</span>
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px] text-foreground/90">
                      {signal.missingConditions.map((cond, idx) => (
                        <li key={`${idx}-${cond}`}>{cond}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Comparable Historical Outcomes */}
              <section className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Kết quả lịch sử tương đồng" : "Comparable Historical Outcomes"}
                </h3>
                {signal.comparableStats && signal.comparableStats.count > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-black/60 px-2.5 py-2">
                      <div className="text-[10px] uppercase text-muted-foreground">
                        {isVi ? "Số mẫu" : "Sample"}
                      </div>
                      <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                        {signal.comparableStats.count}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-black/60 px-2.5 py-2">
                      <div className="text-[10px] uppercase text-muted-foreground">Win Rate</div>
                      <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                        {formatWinRatePct(signal.comparableStats.winRate)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-black/60 px-2.5 py-2">
                      <div className="text-[10px] uppercase text-muted-foreground">Avg R</div>
                      <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                        {signal.comparableStats.avgR !== null
                          ? `${signal.comparableStats.avgR.toFixed(2)}R`
                          : "—"}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border/60 dark:border-white/[0.12] bg-card/30 dark:bg-black/40 px-3 py-2.5 text-[11px] text-muted-foreground">
                    {isVi ? "Không đủ mẫu thống kê" : "Insufficient sample"}
                  </div>
                )}
              </section>

              {/* State Transition Timeline */}
              <section className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Dòng thời gian trạng thái" : "State Timeline"}
                </h3>
                {loading && orderedEvents.length === 0 ? (
                  <div className="text-[11px] text-muted-foreground">
                    {isVi ? "Đang tải sự kiện..." : "Loading events..."}
                  </div>
                ) : orderedEvents.length > 0 ? (
                  <ol className="space-y-1.5 border-l border-border/60 dark:border-white/[0.12] pl-3">
                    {orderedEvents.map((ev) => (
                      <li key={ev.id} className="relative text-[11px]">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[15.5px] top-1.5 size-1.5 rounded-full bg-primary"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-mono font-semibold text-foreground">
                            {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                            <ClockIcon className="size-2.5" />
                            {formatEventTime(ev.createdAtMs)}
                          </span>
                        </div>
                        {(ev.reason || ev.source) && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-muted-foreground">
                            {ev.reason && <span className="font-mono">{ev.reason}</span>}
                            {ev.source && (
                              <Badge variant="outline" size="sm" className="font-mono text-[9.5px] lowercase">
                                {ev.source}
                              </Badge>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : error ? (
                  <div className="rounded-lg border border-bear/35 bg-bear/5 px-3 py-2 text-[11px] text-bear">
                    {isVi
                      ? "Không thể tải sự kiện chuyển trạng thái."
                      : "Unable to load state transition events."}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border/60 dark:border-white/[0.12] bg-card/30 px-3 py-2 text-[11px] text-muted-foreground">
                    {isVi ? "Chưa có sự kiện chuyển trạng thái." : "No state transition events recorded."}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </Sheet.Body>

        <Sheet.Footer className="flex-row items-center justify-between gap-2">
          {signal && onSelectSymbol ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onSelectSymbol(signal.symbol);
                onOpenChange(false);
              }}
            >
              {isVi ? `Mở chart ${signal.symbol}` : `Open ${signal.symbol}`}
            </Button>
          ) : (
            <span />
          )}
          <Sheet.Close
            render={
              <Button type="button" variant="ghost" size="sm">
                {isVi ? "Đóng" : "Close"}
              </Button>
            }
          />
        </Sheet.Footer>
      </Sheet.Content>
    </Sheet>
  );
}
