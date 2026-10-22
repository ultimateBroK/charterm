"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { modalBackdropVariants, modalWindowVariants, useMotionSafe } from "@/lib/motion";
import { format } from "date-fns";
import {
  XIcon,
  SaveIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  TargetIcon,
  ShieldAlertIcon,
  Trash2Icon,
  LayersIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  MinusIcon,
  CalendarIcon,
  LineChartIcon,
  ClockIcon,
  RefreshCwIcon,
  ZapIcon,
} from "lucide-react";

import { CandlestickChart, type ChartLevel, type ChartBand, type CandleDatum } from "@/components/charts/candlestick-chart";
import {
  evaluateTradeOutcome,
  parsePriceRange,
  type EvaluatedTradeOutcome,
} from "@/lib/desk/auto-tracker";
import {
  type BacktestRecord,
  type BacktestStatus,
  type EntryExecutionMode,
  formatConciseEntryZone,
  getSymbolLeverage,
} from "@/lib/desk/backtest";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { listForexSymbols } from "@/lib/forex/instruments";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type EditDialogProps = {
  record: BacktestRecord | null;
  onClose: () => void;
  onSave: (id: string, patch: Partial<BacktestRecord>) => void;
  onDelete: (id: string) => void;
};

export function BacktestDetailDialog({
  record,
  onClose,
  onSave,
  onDelete,
}: EditDialogProps) {
  const [isMounted, setIsMounted] = useState(false);
  const { getSafeVariants } = useMotionSafe();

  useEffect(() => {
    setIsMounted(true);
  }, []);
  const { t, locale } = useI18n();

  const form = useForm({
    defaultValues: {
      status: record?.status || "pending",
      entryPrice: record?.entryPrice ? String(record.entryPrice) : "",
      exitPrice: record?.exitPrice ? String(record.exitPrice) : "",
      stopLoss: record?.stopLoss ? String(record.stopLoss) : "",
      takeProfit: record?.takeProfit ? String(record.takeProfit) : "",
      lotSize: record?.lotSize ? String(record.lotSize) : "0.1",
      entryMode: (record?.entryMode || "touch") as EntryExecutionMode,
      notes: record?.notes || "",
    },
    onSubmit: async ({ value }) => {
      if (!record) return;
      onSave(record.id, {
        status: value.status,
        entryPrice: value.entryPrice ? parseFloat(value.entryPrice) : undefined,
        exitPrice: value.exitPrice ? parseFloat(value.exitPrice) : undefined,
        stopLoss: value.stopLoss ? parseFloat(value.stopLoss) : undefined,
        takeProfit: value.takeProfit ? parseFloat(value.takeProfit) : undefined,
        lotSize: value.lotSize ? parseFloat(value.lotSize) : 0.1,
        entryMode: value.entryMode,
        notes: value.notes.trim(),
      });
      onClose();
    },
  });

  const formValues = useStore(form.store, (s) => s.values);
  const {
    status,
    entryPrice,
    exitPrice,
    stopLoss,
    takeProfit,
    lotSize,
    entryMode,
    notes,
  } = formValues;

  const [realCandles, setRealCandles] = useState<CandleDatum[]>([]);
  const [isLoadingSeries, setIsLoadingSeries] = useState<boolean>(true);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [evaluatedOutcome, setEvaluatedOutcome] = useState<EvaluatedTradeOutcome | null>(null);

  useEffect(() => {
    if (record) {
      form.reset({
        status: record.status || "pending",
        entryPrice: record.entryPrice ? String(record.entryPrice) : "",
        exitPrice: record.exitPrice ? String(record.exitPrice) : "",
        stopLoss: record.stopLoss ? String(record.stopLoss) : "",
        takeProfit: record.takeProfit ? String(record.takeProfit) : "",
        lotSize: record.lotSize ? String(record.lotSize) : "0.1",
        entryMode: (record.entryMode || "touch") as EntryExecutionMode,
        notes: record.notes || "",
      });
    }
  }, [record, form]);

  // Fetch real market candles for record's symbol & timeframe
  const fetchSeriesCandles = useCallback(
    async (bypassCache = false) => {
      if (!record) return;
      setIsLoadingSeries(true);
      setSeriesError(null);

      try {
        const url = `/api/desk/series?symbol=${encodeURIComponent(record.symbol)}&timeframe=${encodeURIComponent(record.timeframe)}${bypassCache ? "&bypassCache=true" : ""}`;
        const res = await fetch(url);
        const data = await res.json().catch(() => null);

        if (!data || ("error" in data && !data.bars && !data.candle)) {
          const errMsg =
            data?.error ||
            (locale === "vi"
              ? `Không tải được dữ liệu nến cho ${record.symbol}`
              : `Failed to load candle data for ${record.symbol}`);
          setSeriesError(errMsg);
          return;
        }

        const rawBars = data?.candle?.data || data?.bars;
        if (Array.isArray(rawBars) && rawBars.length > 0) {
          const normalizedBars = rawBars.map((b: any) => ({
            timestamp:
              typeof b.time === "number"
                ? b.time * 1000
                : typeof b.timestamp === "number"
                  ? b.timestamp
                  : Date.now(),
            open: Number(b.open),
            high: Number(b.high),
            low: Number(b.low),
            close: Number(b.close),
          }));

          // Evaluate real market outcome against raw bars
          const outcome = evaluateTradeOutcome(record, normalizedBars, entryMode);
          setEvaluatedOutcome(outcome);

          // Find bar index corresponding to createdAt
          const createdTs = new Date(record.createdAt).getTime();
          let entryIdx = normalizedBars.findIndex(
            (b: any) => b.timestamp >= createdTs,
          );
          if (entryIdx === -1) entryIdx = Math.max(0, normalizedBars.length - 30);

          // Find bar index corresponding to exitDate if available
          const exitTs = outcome?.exitDate
            ? new Date(outcome.exitDate).getTime()
            : record.exitDate
              ? new Date(record.exitDate).getTime()
              : undefined;

          let exitIdx = exitTs
            ? normalizedBars.findIndex((b: any) => b.timestamp >= exitTs)
            : -1;
          if (exitIdx === -1) exitIdx = normalizedBars.length - 1;

          // Slice from 15 bars before entry to 15 bars after exit / current candle (min 60 bars)
          const startIdx = Math.max(0, entryIdx - 15);
          const endIdx = Math.min(
            normalizedBars.length,
            Math.max(entryIdx + 60, exitIdx + 15),
          );
          const displayBars = normalizedBars.slice(startIdx, endIdx);

          const formatted: CandleDatum[] = displayBars.map((b: any) => {
            const dt = new Date(b.timestamp);
            const hours = String(dt.getHours()).padStart(2, "0");
            const mins = String(dt.getMinutes()).padStart(2, "0");
            return {
              t: `${hours}:${mins}`,
              time: Math.floor(b.timestamp / 1000),
              open: Number(b.open.toFixed(record.decimals || 2)),
              high: Number(b.high.toFixed(record.decimals || 2)),
              low: Number(b.low.toFixed(record.decimals || 2)),
              close: Number(b.close.toFixed(record.decimals || 2)),
              isUp: b.close >= b.open,
            };
          });

          setRealCandles(formatted);
        } else {
          setSeriesError(
            locale === "vi"
              ? `Chưa có dữ liệu nến cho cặp ${record.symbol} (${record.timeframe})`
              : `No candle data available for ${record.symbol} (${record.timeframe})`,
          );
        }
      } catch (err) {
        setSeriesError(
          locale === "vi"
            ? "Lỗi kết nối khi tải biểu đồ nến thị trường."
            : "Connection error while loading market candlestick chart.",
        );
      } finally {
        setIsLoadingSeries(false);
      }
    },
    [record, entryMode],
  );

  useEffect(() => {
    if (record) {
      void fetchSeriesCandles(false);
    }
  }, [record, fetchSeriesCandles]);

  const positionLevels: ChartLevel[] = useMemo(() => {
    if (!record) return [];
    const list: ChartLevel[] = [];
    const entry = entryPrice ? parseFloat(entryPrice) : record.entryPrice ?? record.priceAtSignal;
    const sl = stopLoss ? parseFloat(stopLoss) : record.stopLoss ?? evaluatedOutcome?.stopLoss;
    const tp = takeProfit ? parseFloat(takeProfit) : record.takeProfit ?? evaluatedOutcome?.takeProfit;
    const exit = exitPrice ? parseFloat(exitPrice) : record.exitPrice ?? evaluatedOutcome?.exitPrice;

    if (entry && Number.isFinite(entry)) {
      list.push({
        price: entry,
        label: `ENTRY ${entry}`,
        color: "#eab308",
        dashed: false,
        showLabel: true,
      });
    }
    if (tp && Number.isFinite(tp)) {
      list.push({
        price: tp,
        label: `TP ${tp}`,
        color: "#22c55e",
        dashed: true,
        showLabel: true,
      });
    }
    if (sl && Number.isFinite(sl)) {
      list.push({
        price: sl,
        label: `SL ${sl}`,
        color: "#ef4444",
        dashed: true,
        showLabel: true,
      });
    }
    if (exit && Number.isFinite(exit) && (status === "win" || status === "loss" || status === "breakeven")) {
      const exitColor = status === "win" ? "#22c55e" : status === "loss" ? "#ef4444" : "#3b82f6";
      list.push({
        price: exit,
        label: `EXIT ${exit}`,
        color: exitColor,
        dashed: false,
        showLabel: true,
      });
    } else if (evaluatedOutcome?.currentPrice && (status === "filled" || status === "pending")) {
      list.push({
        price: evaluatedOutcome.currentPrice,
        label: `LIVE ${evaluatedOutcome.currentPrice}`,
        color: "#06b6d4",
        dashed: true,
        showLabel: true,
      });
    }
    return list;
  }, [record, entryPrice, stopLoss, takeProfit, exitPrice, status, evaluatedOutcome]);

  const positionBands: ChartBand[] = useMemo(() => {
    if (!record) return [];
    const bands: ChartBand[] = [];
    const entry = entryPrice ? parseFloat(entryPrice) : record.entryPrice ?? record.priceAtSignal;
    const sl = stopLoss ? parseFloat(stopLoss) : record.stopLoss ?? evaluatedOutcome?.stopLoss;
    const tp = takeProfit ? parseFloat(takeProfit) : record.takeProfit ?? evaluatedOutcome?.takeProfit;

    // Entry Zone Band if range exists
    const entryRange = parsePriceRange(record.entryZone, entry);
    if (entryRange.min && entryRange.max && entryRange.min !== entryRange.max) {
      bands.push({
        top: entryRange.max,
        bottom: entryRange.min,
        color: "#eab308",
        opacity: 0.14,
        label: `Entry Zone (${entryRange.min} – ${entryRange.max})`,
      });
    }

    if (entry && tp && Number.isFinite(entry) && Number.isFinite(tp)) {
      bands.push({
        top: Math.max(entry, tp),
        bottom: Math.min(entry, tp),
        color: "#22c55e",
        opacity: 0.08,
        label: "TP Zone",
      });
    }

    if (entry && sl && Number.isFinite(entry) && Number.isFinite(sl)) {
      bands.push({
        top: Math.max(entry, sl),
        bottom: Math.min(entry, sl),
        color: "#ef4444",
        opacity: 0.08,
        label: "SL Zone",
      });
    }

    return bands;
  }, [record, entryPrice, stopLoss, takeProfit, evaluatedOutcome]);

  const rrRatioText = useMemo(() => {
    if (
      evaluatedOutcome?.realizedRrRatio != null &&
      (evaluatedOutcome.status === "win" || evaluatedOutcome.status === "loss")
    ) {
      return evaluatedOutcome.realizedRrRatio > 0
        ? `+${evaluatedOutcome.realizedRrRatio.toFixed(2)}`
        : evaluatedOutcome.realizedRrRatio.toFixed(2);
    }

    const entry = entryPrice ? parseFloat(entryPrice) : record?.entryPrice ?? record?.priceAtSignal;
    const sl = stopLoss ? parseFloat(stopLoss) : record?.stopLoss ?? evaluatedOutcome?.stopLoss;
    const tp = takeProfit ? parseFloat(takeProfit) : record?.takeProfit ?? evaluatedOutcome?.takeProfit;

    if (entry && sl && tp && entry !== sl) {
      const risk = Math.abs(entry - sl);
      const reward = Math.abs(entry - tp);
      if (risk > 0) {
        return (reward / risk).toFixed(2);
      }
    }
    return record?.rrRatio ? record.rrRatio.toFixed(2) : "2.00";
  }, [record, entryPrice, stopLoss, takeProfit, evaluatedOutcome]);

  const handleApplyOutcome = () => {
    if (!evaluatedOutcome) return;
    form.setFieldValue("status", evaluatedOutcome.status);
    form.setFieldValue("entryPrice", String(evaluatedOutcome.entryPrice));
    form.setFieldValue("stopLoss", String(evaluatedOutcome.stopLoss));
    form.setFieldValue("takeProfit", String(evaluatedOutcome.takeProfit));
    if (evaluatedOutcome.exitPrice) {
      form.setFieldValue("exitPrice", String(evaluatedOutcome.exitPrice));
    }
  };

  if (!isMounted) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    void form.handleSubmit();
  };

  return createPortal(
    <AnimatePresence>
      {record && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            key="backtest-detail-backdrop"
            variants={getSafeVariants(modalBackdropVariants)}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 bg-background/80 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            key="backtest-detail-window"
            variants={getSafeVariants(modalWindowVariants)}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-2xl rounded-2xl border border-border/80 bg-background p-5 shadow-[var(--glass-shadow-elevated)] glass-elevated my-8 max-h-[90vh] flex flex-col"
          >
        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-border/40 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "rounded-md px-2 py-1 font-mono text-xs font-black uppercase",
                record.signal === "buy" && "bg-bull/20 text-bull",
                record.signal === "sell" && "bg-bear/20 text-bear",
                record.signal === "wait" && "bg-warn/20 text-warn",
              )}
            >
              {record.signal}
            </span>
            <div>
              <h3 className="text-base font-bold text-foreground">
                {record.symbol} · {record.timeframe.toUpperCase()}
              </h3>
              <p className="text-[11px] text-muted-foreground font-mono">
                Signal price: {record.priceAtSignal} · Conf:{" "}
                <span className="uppercase font-semibold text-foreground">
                  {record.confidence}
                </span>{" "}
                · Source:{" "}
                <span className="font-semibold text-primary">
                  {record.source === "ai_signal" ? "AI Signal" : "Manual"}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-5" aria-hidden />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {/* HEADLINE & SUMMARY */}
          <div className="rounded-xl border border-border/50 bg-muted/20 p-3.5 space-y-2">
            <h4 className="text-sm font-bold text-foreground">
              {record.headline}
            </h4>
            {record.summary ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {record.summary}
              </p>
            ) : null}
          </div>

          {/* TRADE SETUP DETAILS */}
          <div className="grid gap-3 sm:grid-cols-2">
            {record.entryZone ? (
              <div className="glass-inset rounded-xl p-3">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground uppercase">
                  <TargetIcon className="size-3 text-primary" /> Entry Zone
                </div>
                <div className="mt-1 font-mono text-xs font-bold text-foreground">
                  {record.entryZone}
                </div>
              </div>
            ) : null}

            {record.invalidationText ? (
              <div className="glass-inset rounded-xl p-3">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-warn uppercase">
                  <ShieldAlertIcon className="size-3" /> Invalidation (SL)
                </div>
                <div className="mt-1 font-mono text-xs font-bold text-warn">
                  {record.invalidationText}
                </div>
              </div>
            ) : null}

            {record.targets?.length ? (
              <div className="glass-inset rounded-xl p-3 sm:col-span-2">
                <div className="text-[10px] font-semibold text-bull uppercase mb-2">
                  Profit Targets (TP)
                </div>
                <div className="flex flex-col gap-1.5 font-mono text-xs font-semibold text-foreground">
                  {record.targets.map((t, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded bg-bull/10 px-2.5 py-1.5 text-bull border border-bull/20"
                    >
                      <span className="font-bold">TP{idx + 1}</span>
                      <span>{t}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* VISUAL POSITION TRACKING CHART & ACTIVE HUD */}
          <div className="rounded-xl border border-border/70 bg-card/60 p-4 space-y-3.5 shadow-md">
            {/* CARD HEADER WITH SYMBOL & QUICK ACTIONS */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <LineChartIcon className="size-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground">
                      Visual Position Tracking Chart
                    </span>
                    <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-mono font-bold text-primary">
                      {record.symbol} · {record.timeframe.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground font-mono">
                    Real Market Price Action & Position Analytics
                  </p>
                </div>
              </div>

              {evaluatedOutcome ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleApplyOutcome}
                  className="h-8 px-2.5 text-xs font-bold text-primary border-primary/40 hover:bg-primary/10 shadow-sm"
                  title={
                    locale === "vi"
                      ? "Áp dụng kết quả đối chiếu nến thực tế vào form"
                      : "Apply evaluated real market outcome to form"
                  }
                >
                  <RefreshCwIcon className="size-3.5 mr-1.5" />
                  {locale === "vi" ? "Đồng bộ Outcome thực tế" : "Sync Real Outcome"}
                </Button>
              ) : null}
            </div>

            {/* POSITION ACTIVE / OUTCOME DETAILED DASHBOARD */}
            {evaluatedOutcome ? (
              <div className="grid gap-2.5 sm:grid-cols-3">
                {/* STATUS BADGE BOX */}
                <div
                  className={cn(
                    "flex flex-col justify-between rounded-xl p-3 border glass-inset transition-all",
                    evaluatedOutcome.status === "win" && "bg-bull/10 border-bull/30 text-bull",
                    evaluatedOutcome.status === "loss" && "bg-bear/10 border-bear/30 text-bear",
                    evaluatedOutcome.status === "filled" && "bg-info/10 border-info/30 text-info",
                    evaluatedOutcome.status === "pending" && "bg-warn/10 border-warn/30 text-warn",
                  )}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-80">
                    <span>Position Status</span>
                    {evaluatedOutcome.status === "filled" && (
                      <span className="relative flex size-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-info opacity-75"></span>
                        <span className="relative inline-flex size-2 rounded-full bg-info"></span>
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs font-black">
                    {evaluatedOutcome.status === "win" && <CheckCircle2Icon className="size-4 shrink-0 text-bull" />}
                    {evaluatedOutcome.status === "loss" && <AlertTriangleIcon className="size-4 shrink-0 text-bear" />}
                    {evaluatedOutcome.status === "filled" && <ZapIcon className="size-4 shrink-0 text-info" />}
                    {evaluatedOutcome.status === "pending" && <ClockIcon className="size-4 shrink-0 text-warn" />}
                    <span className="uppercase">
                      {evaluatedOutcome.status === "win" &&
                        (evaluatedOutcome.exitPrice === evaluatedOutcome.takeProfit
                          ? "Target Reached (WIN)"
                          : "Trailing SL (WIN)")}
                      {evaluatedOutcome.status === "loss" && "Invalidated (LOSS)"}
                      {evaluatedOutcome.status === "filled" && "Position Active"}
                      {evaluatedOutcome.status === "pending" && "Pending Entry"}
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] opacity-75 font-mono truncate">
                    {evaluatedOutcome.exitPrice
                      ? `Exit: ${evaluatedOutcome.exitPrice}`
                      : evaluatedOutcome.currentPrice
                        ? `Live: ${evaluatedOutcome.currentPrice}`
                        : locale === "vi"
                          ? "Chờ khớp Entry"
                          : "Waiting trigger"}
                  </div>
                </div>

                {/* REALIZED / FLOATING PNL BOX */}
                <div className="flex flex-col justify-between rounded-xl p-3 border border-border/60 bg-muted/20">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {evaluatedOutcome.status === "win" || evaluatedOutcome.status === "loss"
                      ? "Realized Outcome PnL"
                      : "Floating PnL (Live)"}
                  </div>
                  <div className="mt-0.5 font-mono text-base font-black flex items-baseline">
                    {evaluatedOutcome.pnlUsd != null && evaluatedOutcome.status !== "pending" ? (
                      <span
                        className={cn(
                          evaluatedOutcome.pnlUsd > 0 && "text-bull",
                          evaluatedOutcome.pnlUsd < 0 && "text-bear",
                          evaluatedOutcome.pnlUsd === 0 && "text-muted-foreground",
                        )}
                      >
                        {evaluatedOutcome.pnlUsd > 0
                          ? `+$${evaluatedOutcome.pnlUsd.toFixed(2)}`
                          : evaluatedOutcome.pnlUsd < 0
                            ? `-$${Math.abs(evaluatedOutcome.pnlUsd).toFixed(2)}`
                            : "$0.00"}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">$0.00</span>
                    )}
                  </div>
                  <div className="mt-1 text-[10px] text-muted-foreground font-mono">
                    Lot: {record.lotSize || lotSize || 0.1} · Risk USD: ${record.riskUsd || 100}
                  </div>
                </div>

                {/* RISK-REWARD & ENTRY MODE BOX */}
                <div className="flex flex-col justify-between rounded-xl p-3 border border-border/60 bg-muted/20">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                    <span>Risk / Reward</span>
                    <span className="font-mono text-[9px] text-primary font-bold">Lev {getSymbolLeverage(record.symbol).leverageText}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="font-mono text-sm font-extrabold text-primary">
                      1 : {rrRatioText}
                    </span>
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary uppercase">
                      {entryMode} mode
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-muted-foreground font-mono truncate">
                    SL: {evaluatedOutcome.stopLoss} → TP: {evaluatedOutcome.takeProfit}
                  </div>
                </div>
              </div>
            ) : null}

            {/* KEY PRICE LEVELS READOUT STRIP */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
              <div className="rounded-lg border border-border/40 bg-background/80 p-2 text-center">
                <div className="text-[9px] uppercase font-bold text-muted-foreground flex items-center justify-center gap-1">
                  <span className="size-1.5 rounded-full bg-warn"></span> Entry
                </div>
                <div className="font-bold text-foreground mt-0.5">
                  {entryPrice || record.entryPrice || record.priceAtSignal}
                </div>
              </div>

              <div className="rounded-lg border border-border/40 bg-background/80 p-2 text-center">
                <div className="text-[9px] uppercase font-bold text-muted-foreground flex items-center justify-center gap-1">
                  <span className="size-1.5 rounded-full bg-bear"></span> Stop Loss
                </div>
                <div className="font-bold text-bear mt-0.5">
                  {stopLoss || record.stopLoss || evaluatedOutcome?.stopLoss || "N/A"}
                </div>
              </div>

              <div className="rounded-lg border border-border/40 bg-background/80 p-2 text-center">
                <div className="text-[9px] uppercase font-bold text-muted-foreground flex items-center justify-center gap-1">
                  <span className="size-1.5 rounded-full bg-bull"></span> Take Profit
                </div>
                <div className="font-bold text-bull mt-0.5">
                  {takeProfit || record.takeProfit || evaluatedOutcome?.takeProfit || "N/A"}
                </div>
              </div>

              <div className="rounded-lg border border-border/40 bg-background/80 p-2 text-center">
                <div className="text-[9px] uppercase font-bold text-muted-foreground flex items-center justify-center gap-1">
                  <span className="size-1.5 rounded-full bg-info"></span> Current / Exit
                </div>
                <div className="font-bold text-info mt-0.5">
                  {exitPrice || record.exitPrice || evaluatedOutcome?.exitPrice || evaluatedOutcome?.currentPrice || "N/A"}
                </div>
              </div>
            </div>

            {/* CANDLESTICK CHART DISPLAY */}
            <div className="relative rounded-xl border border-border/40 bg-background/90 overflow-hidden min-h-[260px] flex items-center justify-center shadow-inner">
              {isLoadingSeries ? (
                <div className="flex flex-col items-center justify-center py-14 gap-2.5 text-muted-foreground">
                  <RefreshCwIcon className="size-6 animate-spin text-primary" />
                  <span className="text-xs font-semibold">
                    {locale === "vi"
                      ? `Đang tải nến thực tế ${record.symbol}...`
                      : `Loading real candles for ${record.symbol}...`}
                  </span>
                </div>
              ) : realCandles.length > 0 ? (
                <CandlestickChart
                  id={`trade-tracking-${record.id}`}
                  data={realCandles}
                  levels={positionLevels}
                  bands={positionBands}
                  fitOverlays
                  variant="bare"
                  height={280}
                  showLegend
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-6 text-center text-xs gap-2.5">
                  <span className="text-muted-foreground">
                    {seriesError ||
                      (locale === "vi"
                        ? "Không tìm thấy dữ liệu nến cho biểu đồ."
                        : "No candlestick data found for chart.")}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void fetchSeriesCandles(true)}
                    className="h-7 text-[11px] font-semibold border-primary/40 text-primary hover:bg-primary/10"
                  >
                    <RefreshCwIcon className="size-3 mr-1.5" />
                    {locale === "vi" ? "Thử lại tải nến thị trường" : "Retry Loading Candles"}
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* EXECUTION UPDATE FORM */}
          <form id="edit-backtest-form" onSubmit={handleSubmit} className="border-t border-border/40 pt-3.5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              CFD Execution & Order Parameters
            </h4>

            <div className="grid gap-3 sm:grid-cols-3">
              {/* ENTRY EXECUTION MODE */}
              <form.Field name="entryMode">
                {(field) => (
                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      {t.backtest.entryMode}
                    </label>
                    <Select
                      value={field.state.value}
                      onValueChange={(v) => field.handleChange(v as EntryExecutionMode)}
                    >
                      <SelectTrigger className="h-9 w-full rounded-xl border border-border/50 bg-black/90 px-3 font-mono text-xs font-bold tracking-wider hover:bg-card/80 transition-all">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value="touch" className="text-xs">{t.backtest.touchEntry}</SelectItem>
                        <SelectItem value="midpoint" className="text-xs">{t.backtest.midpointEntry}</SelectItem>
                        <SelectItem value="market" className="text-xs">{t.backtest.marketEntry}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </form.Field>

              {/* LOT SIZE */}
              <form.Field name="lotSize">
                {(field) => (
                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      {t.backtest.lotSize}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="0.1"
                      className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                )}
              </form.Field>

              {/* STATUS SELECT */}
              <form.Field name="status">
                {(field) => (
                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      Outcome Status
                    </label>
                    <Select
                      value={field.state.value}
                      onValueChange={(v) => field.handleChange(v as BacktestStatus)}
                    >
                      <SelectTrigger className="h-9 w-full rounded-xl border border-border/50 bg-black/90 px-3 font-mono text-xs font-bold tracking-wider hover:bg-card/80 transition-all">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value="pending" className="text-xs">Pending</SelectItem>
                        <SelectItem value="win" className="text-xs">Win</SelectItem>
                        <SelectItem value="loss" className="text-xs">Loss</SelectItem>
                        <SelectItem value="breakeven" className="text-xs">Breakeven</SelectItem>
                        <SelectItem value="canceled" className="text-xs">Canceled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </form.Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* ACTUAL ENTRY */}
              <form.Field name="entryPrice">
                {(field) => (
                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      Actual Entry Price
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="e.g. 1.08550"
                      className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                )}
              </form.Field>

              {/* EXIT PRICE */}
              <form.Field name="exitPrice">
                {(field) => (
                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      Exit Price
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="e.g. 1.08900"
                      className="h-9 w-full rounded-xl border border-border/60 bg-background px-3 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                )}
              </form.Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* STOP LOSS */}
              <form.Field name="stopLoss">
                {(field) => (
                  <div>
                    <label className="block text-[11px] font-medium text-warn mb-1">
                      Stop Loss Price
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="e.g. 1.08300"
                      className="h-9 w-full rounded-xl border border-warn/40 bg-background px-3 font-mono text-xs text-warn outline-none focus:border-warn"
                    />
                  </div>
                )}
              </form.Field>

              {/* TAKE PROFIT */}
              <form.Field name="takeProfit">
                {(field) => (
                  <div>
                    <label className="block text-[11px] font-medium text-bull mb-1">
                      Take Profit Price
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="e.g. 1.09200"
                      className="h-9 w-full rounded-xl border border-bull/40 bg-background px-3 font-mono text-xs text-bull outline-none focus:border-bull"
                    />
                  </div>
                )}
              </form.Field>
            </div>

            {/* NOTES */}
            <form.Field name="notes">
              {(field) => (
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                    Trade Journal / Notes
                  </label>
                  <textarea
                    rows={2}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Key lessons, price action notes..."
                    className="w-full rounded-xl border border-border/60 bg-background p-2.5 text-xs outline-none focus:border-primary"
                  />
                </div>
              )}
            </form.Field>
          </form>
        </div>

        {/* FOOTER */}
        <div className="flex items-center justify-between border-t border-border/40 pt-3.5">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onDelete(record.id);
              onClose();
            }}
            className="text-destructive hover:text-destructive text-xs"
          >
            <Trash2Icon className="size-4 mr-1.5" /> Delete
          </Button>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button type="submit" form="edit-backtest-form" className="text-xs font-semibold">
              <SaveIcon className="size-3.5 mr-1.5" /> Save Changes
            </Button>
          </div>
        </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

type AddManualDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (
    record: Omit<BacktestRecord, "id" | "createdAt" | "updatedAt"> & {
      createdAt?: string;
    },
  ) => void;
};

const TIMEFRAME_OPTIONS = ["1m", "5m", "15m", "30m", "1h", "2h", "4h", "1d"];

function EntryDateTimePicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (nextIso: string) => void;
  label: string;
}) {
  const parsedDate = useMemo(() => {
    if (!value) return new Date();
    const d = new Date(value);
    return isNaN(d.getTime()) ? new Date() : d;
  }, [value]);

  const timeString = useMemo(() => {
    if (!value) return "12:00";
    const parts = value.split("T");
    if (parts.length === 2) return parts[1].slice(0, 5);
    const d = new Date(value);
    if (isNaN(d.getTime())) return "12:00";
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }, [value]);

  const handleDateSelect = (selected: Date | undefined) => {
    if (!selected) return;
    const year = selected.getFullYear();
    const month = String(selected.getMonth() + 1).padStart(2, "0");
    const day = String(selected.getDate()).padStart(2, "0");
    const [h = "12", m = "00"] = timeString.split(":");
    onChange(`${year}-${month}-${day}T${h.padStart(2, "0")}:${m.padStart(2, "0")}`);
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = e.target.value;
    if (!newTime) return;
    const year = parsedDate.getFullYear();
    const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
    const day = String(parsedDate.getDate()).padStart(2, "0");
    const [h = "12", m = "00"] = newTime.split(":");
    onChange(`${year}-${month}-${day}T${h.padStart(2, "0")}:${m.padStart(2, "0")}`);
  };

  return (
    <div>
      <Popover>
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <CalendarIcon className="size-3.5 text-primary" />
          <span>{label}</span>
        </div>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            type="button"
            className="h-9 w-full justify-between rounded-xl border-border/60 bg-background px-3 font-mono text-xs hover:bg-accent/40 focus:border-primary"
          >
            <span className="font-mono text-xs">
              {format(parsedDate, "dd/MM/yyyy")} {timeString}
            </span>
            <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-3 glass-elevated border-border/80 shadow-[var(--glass-shadow-elevated)]">
          <Calendar
            mode="single"
            selected={parsedDate}
            onSelect={handleDateSelect}
            className="p-0"
          />
          <Separator className="my-2.5" />
          <Field className="gap-1.5">
            <FieldLabel className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
              <ClockIcon className="size-3 text-primary" />
              <span>Time</span>
            </FieldLabel>
            <InputGroup>
              <InputGroupInput
                type="time"
                value={timeString}
                onChange={handleTimeChange}
                className="h-8 text-xs font-mono appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
              />
              <InputGroupAddon>
                <ClockIcon className="size-3.5 text-muted-foreground" />
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export { AddManualTradeDialog } from "./add-manual-trade-dialog";
