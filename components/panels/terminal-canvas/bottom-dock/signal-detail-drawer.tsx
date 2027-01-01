"use client";

import {useDemo} from "@/lib/gate/use-demo";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  Link2Icon,
  XCircleIcon,
} from "lucide-react";
import { CandlestickChart, type ChartLevel } from "@/components/charts/candlestick-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { Input } from "@/components/panelui/input";
import { Micro } from "@/components/panelui/micro";
import { Sheet } from "@/components/panelui/sheet";
import { FROSTED_WINDOW_SURFACE } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatSetupLabel,
  formatSignalPrice,
  formatWinRatePct,
  hasLinkedVenueExecution,
  linkSignalExecution,
  PREPARE_SIGNAL_ORDER_EVENT,
  type PrepareSignalOrderDetail,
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
  onExecutionLinked?: (signal: TrackedSignalView, event: SignalStateEvent | null) => void;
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
  onExecutionLinked,
}: SignalDetailDrawerProps) {
  const demo=useDemo();
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkSource, setLinkSource] = useState<"propr" | "mt5">("propr");
  const [linkOrderId, setLinkOrderId] = useState("");
  const [linkFillPrice, setLinkFillPrice] = useState("");
  const [linkTicket, setLinkTicket] = useState("");
  const [linkSubmitting, setLinkSubmitting] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const signalId = signal?.id ?? null;
  const activeSignalIdRef = useRef<string | null>(open ? signalId : null);
  useEffect(() => {
    activeSignalIdRef.current = open ? signalId : null;
    setLinkOpen(false);
    setLinkOrderId("");
    setLinkFillPrice("");
    setLinkTicket("");
    setLinkError(null);
    setLinkSubmitting(false);
  }, [signalId, open]);

  const orderedEvents = useMemo(
    () => [...events].sort((a, b) => a.createdAtMs - b.createdAtMs),
    [events],
  );

  const handleLinkSubmit = async () => {
    if (!signal || linkSubmitting) return;
    const submittedSignalId = signal.id;
    const orderId = linkOrderId.trim();
    const fillPrice = Number(linkFillPrice);
    if (!orderId) {
      setLinkError(isVi ? "Nhập mã lệnh broker." : "Enter a broker order ID.");
      return;
    }
    if (!Number.isFinite(fillPrice) || fillPrice <= 0) {
      setLinkError(isVi ? "Giá khớp phải > 0." : "Fill price must be positive.");
      return;
    }
    const parsedTicket =
      linkSource === "mt5" && linkTicket.trim().length > 0 ? Number(linkTicket.trim()) : undefined;
    if (parsedTicket !== undefined && (!Number.isInteger(parsedTicket) || parsedTicket <= 0)) {
      setLinkError(isVi ? "MT5 ticket không hợp lệ." : "Enter a valid positive MT5 ticket.");
      return;
    }
    setLinkSubmitting(true);
    setLinkError(null);
    try {
      const res = await linkSignalExecution(submittedSignalId, {
        executionSource: linkSource,
        executionVenueOrderId: orderId,
        actualFillPrice: fillPrice,
        mt5Ticket: parsedTicket,
        verifyBroker: true,
      });
      if (res.signal) {
        onExecutionLinked?.(res.signal, res.event);
      }
      if (activeSignalIdRef.current !== submittedSignalId) return;
      setLinkOpen(false);
      setLinkOrderId("");
      setLinkFillPrice("");
      setLinkTicket("");
    } catch (err: unknown) {
      if (activeSignalIdRef.current !== submittedSignalId) return;
      setLinkError(err instanceof Error ? err.message : "Failed to link execution");
    } finally {
      if (activeSignalIdRef.current === submittedSignalId) {
        setLinkSubmitting(false);
      }
    }
  };

  const chartLevels = useMemo<ChartLevel[]>(() => {
    if (!signal) return [];
    const levels: ChartLevel[] = [
      { price: signal.entryPrice, label: "Entry", color: "var(--info)", dashed: true },
      { price: signal.stopLoss, label: "SL", color: "var(--destructive)", dashed: true },
      { price: signal.takeProfit1, label: "TP1", color: "var(--success)", dashed: true },
    ];
    return levels.filter((lvl) => Number.isFinite(lvl.price) && lvl.price > 0);
  }, [signal]);

  const useInline = inline ?? typeof document === "undefined";
  if (useInline && !open) return null;
  const hasVenueLink = signal ? hasLinkedVenueExecution(signal) : false;
  const setupLabel = signal
    ? isVi
      ? (signal.setupNameVi ?? formatSetupLabel(signal.setup))
      : (signal.setupNameEn ?? formatSetupLabel(signal.setup))
    : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange} side="right">
      <Sheet.Content
        inline={useInline}
        className={cn("w-full max-w-lg", !useInline && FROSTED_WINDOW_SURFACE, useInline && "border border-border bg-card/90 dark:bg-black/72 backdrop-blur-2xl backdrop-saturate-150")}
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
                  className="text-micro"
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
              ? `${setupLabel} (${signal.score}/${signal.maxScore}, R:R ${signal.rr.toFixed(1)}, ${signal.status})`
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
            <div
              role="status"
              aria-label={isVi ? "Đang tải chi tiết tín hiệu" : "Loading signal detail"}
              className="space-y-3 py-2"
            >
              <Skeleton className="h-[180px] w-full rounded-lg" />
              <div className="grid grid-cols-3 gap-2">
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
              <Skeleton className="h-16 w-full rounded-lg" />
            </div>
          ) : signal ? (
            <>
              {/* Confirmation Bar Snapshot */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-muted-foreground">
                    {signal.snapshotTimeframe
                      ? `${isVi ? "Ảnh nến tại mốc tín hiệu" : "Milestone snapshot"} (${signal.snapshotTimeframe.toUpperCase()})`
                      : isVi ? "Ảnh chụp nến xác nhận" : "Confirmation Snapshot"}
                  </h3>
                  <span className="font-mono text-micro text-muted-foreground">
                    {formatEventTime(signal.confirmedBarTime)}
                  </span>
                </div>
                {signal.snapshotCandles && signal.snapshotCandles.length > 0 ? (
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/40 dark:bg-muted/75 p-2">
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
                  <div className="rounded-lg border border-dashed border-border/60 dark:border-white/[0.12] bg-card/30 dark:bg-muted/50 px-3 py-4 text-center text-micro text-muted-foreground">
                    {isVi
                      ? "Chưa lưu ảnh chụp nến xác nhận"
                      : "No confirmation snapshot stored"}
                  </div>
                )}
              </section>

              {/* Entry / SL / TP1 / Invalidation */}
              <section className="space-y-2">
                <h3 className="text-xs font-medium text-muted-foreground">
                  {isVi ? "Mức giá & Điều kiện hủy" : "Levels & Invalidation"}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-muted/80 px-2.5 py-2">
                    <div className="text-micro uppercase text-muted-foreground">Entry</div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                      {formatSignalPrice(signal.entryPrice, signal.symbol)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-muted/80 px-2.5 py-2">
                    <div className="text-micro uppercase text-muted-foreground">SL</div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-bear">
                      {formatSignalPrice(signal.stopLoss, signal.symbol)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-muted/80 px-2.5 py-2">
                    <div className="text-micro uppercase text-muted-foreground">TP1</div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-bull">
                      {formatSignalPrice(signal.takeProfit1, signal.symbol)}
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/40 dark:bg-muted/70 px-2.5 py-2 text-micro">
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
                  <h3 className="text-xs font-medium text-muted-foreground">
                    {isVi ? "Tách biệt khớp lệnh" : "Fill Separation"}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {hasVenueLink && signal.verifiedByBroker ? (
                      <Badge variant="success" size="sm" className="text-micro">
                        {isVi ? "Verified" : "Verified"}
                      </Badge>
                    ) : hasVenueLink ? (
                      <Badge variant="info" size="sm" className="text-micro">
                        {isVi ? "Linked (Unverified)" : "Linked (Unverified)"}
                      </Badge>
                    ) : (
                      <Badge variant="warning" size="sm" className="text-micro">
                        {isVi ? "Simulated" : "Simulated"}
                      </Badge>
                    )}
                    {!hasVenueLink && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        data-slot="signal-prepare-order"
                        onClick={() => {
                          const detail: PrepareSignalOrderDetail = {
                            signalId: signal.id,
                            symbol: signal.symbol,
                            direction: signal.direction,
                            entryPrice: signal.entryPrice,
                            stopLoss: signal.stopLoss,
                            takeProfit1: signal.takeProfit1,
                          };
                          onSelectSymbol?.(signal.symbol);
                          if (typeof window !== "undefined") {
                            window.dispatchEvent(
                              new CustomEvent<PrepareSignalOrderDetail>(PREPARE_SIGNAL_ORDER_EVENT, { detail }),
                            );
                          }
                          onOpenChange(false);
                        }}
                        className="h-5 px-1.5 text-micro gap-1"
                      >
                        <span>
                          {demo
                            ? isVi
                              ? "Chuẩn bị lệnh Demo"
                              : "Prepare Demo"
                            : isVi
                              ? "Chuẩn bị lệnh"
                              : "Prepare Order"}
                        </span>
                      </Button>
                    )}
                    {!demo && !hasVenueLink && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        data-slot="signal-link-toggle"
                        onClick={() => {
                          setLinkError(null);
                          setLinkFillPrice((prev) =>
                            prev || (Number.isFinite(signal.entryPrice) && signal.entryPrice > 0 ? String(signal.entryPrice) : ""),
                          );
                          setLinkOpen((v) => !v);
                        }}
                        className="h-5 px-1.5 text-micro gap-1"
                      >
                        <Link2Icon className="size-2.5" />
                        <span>{isVi ? "Liên kết" : "Link Execution"}</span>
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-warn/30 bg-warn/5 px-2.5 py-2 space-y-0.5">
                    <div className="text-micro uppercase text-warn font-medium">
                      {isVi ? "Giá khớp mô phỏng" : "Simulated Fill"}
                    </div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                      {formatSignalPrice(signal.simulatedFillPrice, signal.symbol)}
                    </div>
                    <div className="text-micro text-muted-foreground">
                      {isVi ? "Shadow, không trộn PnL thật" : "Shadow only, isolated from live PnL"}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-muted/80 px-2.5 py-2 space-y-0.5">
                    <div className="text-micro uppercase text-muted-foreground font-medium">
                      {isVi ? "Giá khớp broker thật" : "Actual Broker Fill"}
                    </div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                      {formatSignalPrice(signal.actualFillPrice, signal.symbol)}
                    </div>
                    <div className="text-micro font-mono text-muted-foreground break-all">
                      {signal.executionVenueOrderId
                        ? signal.mt5Ticket !== null
                          ? `${signal.executionVenueOrderId}, MT5 #${signal.mt5Ticket}`
                          : signal.executionVenueOrderId
                        : signal.mt5Ticket !== null
                          ? `MT5 #${signal.mt5Ticket}`
                          : isVi
                            ? "Chưa liên kết lệnh thật"
                            : "Unlinked"}
                      {signal.slippagePoints != null ? `, slip ${signal.slippagePoints.toFixed(2)}` : ""}
                      {signal.sourceDivergenceBps != null ? `, div ${signal.sourceDivergenceBps.toFixed(1)}bps` : ""}
                    </div>
                  </div>
                </div>
                <CollapsibleContent open={!hasVenueLink && linkOpen} fast>
                  <div
                    data-slot="signal-link-form"
                    className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/40 dark:bg-muted/75 p-2.5 space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      {(["propr", "mt5"] as const).map((venue) => (
                        <button
                          key={venue}
                          type="button"
                          aria-pressed={linkSource === venue}
                          onClick={() => setLinkSource(venue)}
                          className={`rounded-md border px-2 py-0.5 font-mono text-micro uppercase transition-colors ${
                            linkSource === venue
                              ? "border-primary/60 bg-primary/15 text-foreground"
                              : "border-border/60 text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {venue}
                        </button>
                      ))}
                      <span className="ml-auto text-micro text-muted-foreground">
                        {isVi ? "Xác minh qua broker" : "Broker-verified"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Input
                        value={linkOrderId}
                        onChange={(e) => setLinkOrderId(e.target.value)}
                        placeholder={linkSource === "mt5" ? "MT5-123456" : "ord_..."}
                        aria-label={isVi ? "Mã lệnh broker" : "Broker order ID"}
                        className="h-7 px-2 font-mono text-micro"
                      />
                      <Input
                        type="number"
                        step="any"
                        value={linkFillPrice}
                        onChange={(e) => setLinkFillPrice(e.target.value)}
                        placeholder={isVi ? "Giá khớp" : "Fill price"}
                        aria-label={isVi ? "Giá khớp thực tế" : "Actual fill price"}
                        className="h-7 px-2 font-mono text-micro"
                      />
                    </div>
                    {linkSource === "mt5" && (
                      <Input
                        type="number"
                        step="1"
                        value={linkTicket}
                        onChange={(e) => setLinkTicket(e.target.value)}
                        placeholder={isVi ? "MT5 ticket (tùy chọn)" : "MT5 ticket (optional)"}
                        aria-label="MT5 ticket"
                        className="h-7 px-2 font-mono text-micro"
                      />
                    )}
                    {linkError && (
                      <p role="alert" className="text-micro text-bear font-mono break-words">
                        {linkError}
                      </p>
                    )}
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={linkSubmitting}
                        onClick={() => {
                          setLinkOpen(false);
                          setLinkError(null);
                        }}
                      >
                        {isVi ? "Hủy" : "Cancel"}
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        disabled={linkSubmitting}
                        onClick={() => void handleLinkSubmit()}
                      >
                        {linkSubmitting
                          ? isVi
                            ? "Đang xác minh..."
                            : "Verifying..."
                          : isVi
                            ? "Xác minh & Liên kết"
                            : "Verify & Link"}
                      </Button>
                    </div>
                  </div>
                </CollapsibleContent>
              </section>

              {/* Scorecard Criteria + Missing Conditions */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-muted-foreground">
                    {isVi ? "Tiêu chí chấm điểm" : "Scorecard Criteria"}
                  </h3>
                  <Micro size="compact" className="h-6 bg-card/70 dark:bg-black/60 shadow-none ring-border/60 dark:ring-white/[0.08]">
                    <Micro.Mono className="text-micro font-semibold">
                      {signal.score}/{signal.maxScore}
                    </Micro.Mono>
                  </Micro>
                </div>
                {signal.criteria.length > 0 ? (
                  <ul className="divide-y divide-border/40 dark:divide-white/[0.06] rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/40 dark:bg-muted/70">
                    {signal.criteria.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-start justify-between gap-2 px-2.5 py-2 text-micro"
                      >
                        <div className="flex items-start gap-1.5 min-w-0">
                          {c.passed ? (
                            <CheckCircle2Icon className="size-3.5 shrink-0 mt-0.5" />
                          ) : (
                            <XCircleIcon className="size-3.5 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-foreground">
                              {isVi ? (c.labelVi ?? c.label) : c.label}
                            </div>
                            <div className="text-micro text-muted-foreground">
                              {isVi ? (c.reasonVi ?? c.reason) : c.reason}
                            </div>
                          </div>
                        </div>
                        {typeof c.score === "number" && typeof c.maxScore === "number" && (
                          <span className="font-mono tabular-nums text-micro text-muted-foreground shrink-0">
                            {c.score}/{c.maxScore}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/30 px-2.5 py-2 text-micro text-muted-foreground">
                    {isVi ? "Không có chi tiết tiêu chí." : "No scorecard breakdown stored."}
                  </div>
                )}

                {signal.missingConditions.length > 0 && (
                  <div className="rounded-lg border border-warn/35 bg-warn/5 px-2.5 py-2 space-y-1">
                    <div className="inline-flex items-center gap-1 text-micro font-medium text-warn">
                      <AlertCircleIcon className="size-3 shrink-0" />
                      <span>{isVi ? "Điều kiện còn thiếu" : "Missing Conditions"}</span>
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-micro text-foreground/90">
                      {signal.missingConditions.map((cond, idx) => (
                        <li key={`${idx}-${cond}`}>{cond}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Comparable Historical Outcomes */}
              <section className="space-y-2">
                <h3 className="text-xs font-medium text-muted-foreground">
                  {isVi ? "Kết quả lịch sử tương đồng" : "Comparable Historical Outcomes"}
                </h3>
                {signal.comparableStats && signal.comparableStats.count > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-muted/80 px-2.5 py-2">
                      <div className="text-micro uppercase text-muted-foreground">
                        {isVi ? "Số mẫu" : "Sample"}
                      </div>
                      <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                        {signal.comparableStats.count}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-muted/80 px-2.5 py-2">
                      <div className="text-micro uppercase text-muted-foreground">Win Rate</div>
                      <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                        {formatWinRatePct(signal.comparableStats.winRate)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/55 dark:border-white/[0.08] bg-card/50 dark:bg-muted/80 px-2.5 py-2">
                      <div className="text-micro uppercase text-muted-foreground">Avg R</div>
                      <div className="font-mono tabular-nums text-xs font-semibold text-foreground">
                        {signal.comparableStats.avgR !== null
                          ? `${signal.comparableStats.avgR.toFixed(2)}R`
                          : "—"}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border/60 dark:border-white/[0.12] bg-card/30 dark:bg-muted/50 px-3 py-2.5 text-micro text-muted-foreground">
                    {isVi ? "Không đủ mẫu thống kê" : "Insufficient sample"}
                  </div>
                )}
              </section>

              {/* State Transition Timeline */}
              <section className="space-y-2">
                <h3 className="text-xs font-medium text-muted-foreground">
                  {isVi ? "Dòng thời gian trạng thái" : "State Timeline"}
                </h3>
                {loading && orderedEvents.length === 0 ? (
                  <div className="text-micro text-muted-foreground">
                    {isVi ? "Đang tải sự kiện..." : "Loading events..."}
                  </div>
                ) : orderedEvents.length > 0 ? (
                  <ol className="space-y-1.5 border-l border-border/60 dark:border-white/[0.12] pl-3">
                    {orderedEvents.map((ev) => (
                      <li key={ev.id} className="relative text-micro">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[15.5px] top-1.5 size-1.5 rounded-full bg-primary"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-mono font-semibold text-foreground">
                            {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-micro text-muted-foreground">
                            <ClockIcon className="size-2.5" />
                            {formatEventTime(ev.createdAtMs)}
                          </span>
                        </div>
                        {(ev.reason || ev.source) && (
                          <div className="flex flex-wrap items-center gap-1.5 text-micro text-muted-foreground">
                            {ev.reason && <span className="font-mono">{ev.reason}</span>}
                            {ev.source && (
                              <Badge variant="outline" size="sm" className="font-mono text-micro lowercase">
                                {ev.source}
                              </Badge>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : error ? (
                  <div className="rounded-lg border border-bear/35 bg-bear/5 px-3 py-2 text-micro text-bear">
                    {isVi
                      ? "Không thể tải sự kiện chuyển trạng thái."
                      : "Unable to load state transition events."}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border/60 dark:border-white/[0.12] bg-card/30 px-3 py-2 text-micro text-muted-foreground">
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
