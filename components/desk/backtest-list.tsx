"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckIcon,
  XIcon,
  MinusIcon,
  SearchIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  Trash2Icon,
  EyeIcon,
  SparklesIcon,
  FilterIcon,
  BanIcon,
  RefreshCwIcon,
  BotIcon,
  UserIcon,
  LayersIcon,
  ZapIcon,
  ClockIcon,
  TargetIcon,
  ShieldAlertIcon,
  ChevronDownIcon,
  MoreHorizontalIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/reui/dropdown-menu";
import {
  type BacktestRecord,
  type BacktestStatus,
  formatConciseEntryZone,
  getSymbolLeverage,
} from "@/lib/desk/backtest";
import { evaluateTradeOutcome } from "@/lib/desk/auto-tracker";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Props = {
  records: BacktestRecord[];
  activeSourceTab: "ai_signal" | "manual";
  onUpdateStatus: (id: string, status: BacktestStatus, extraProps?: Partial<BacktestRecord>) => void;
  onSelectRecord: (record: BacktestRecord) => void;
  onDeleteRecord: (id: string) => void;
  onAutoTrack?: () => void;
  isAutoTracking?: boolean;
};

export function BacktestListView({
  records,
  activeSourceTab,
  onUpdateStatus,
  onSelectRecord,
  onDeleteRecord,
  onAutoTrack,
  isAutoTracking = false,
}: Props) {
  const { t, locale } = useI18n();

  const [symbolFilter, setSymbolFilter] = useState<string>("ALL");
  const [tfFilter, setTfFilter] = useState<string>("ALL");
  const [signalFilter, setSignalFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const uniqueSymbols = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => set.add(r.symbol));
    return Array.from(set).sort();
  }, [records]);

  const uniqueTimeframes = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => set.add(r.timeframe));
    return Array.from(set).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (r.source !== activeSourceTab) return false;
      if (symbolFilter !== "ALL" && r.symbol !== symbolFilter) return false;
      if (tfFilter !== "ALL" && r.timeframe !== tfFilter) return false;
      if (signalFilter !== "ALL" && r.signal !== signalFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchSymbol = r.symbol.toLowerCase().includes(q);
        const matchHeadline = r.headline.toLowerCase().includes(q);
        const matchNotes = r.notes?.toLowerCase().includes(q);
        if (!matchSymbol && !matchHeadline && !matchNotes) return false;
      }
      return true;
    });
  }, [records, activeSourceTab, symbolFilter, tfFilter, signalFilter, statusFilter, searchQuery]);

  const [symbolBarsMap, setSymbolBarsMap] = useState<Record<string, any[]>>({});

  useEffect(() => {
    const keys = Array.from(
      new Set(records.map((r) => `${r.symbol}_${r.timeframe}`)),
    );
    if (keys.length === 0) return;

    let isMounted = true;
    keys.forEach(async (key) => {
      const [symbol, timeframe] = key.split("_");
      try {
        const res = await fetch(
          `/api/desk/series?symbol=${encodeURIComponent(symbol)}&tf=${encodeURIComponent(timeframe)}`,
        );
        if (!res.ok) return;
        const data = await res.json();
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
          if (isMounted) {
            setSymbolBarsMap((prev) => ({ ...prev, [key]: normalizedBars }));
          }
        }
      } catch (e) {
        console.error("Failed to fetch series for list item", key, e);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [records]);

  const renderStatusBadge = (status: BacktestStatus) => {
    switch (status) {
      case "win":
        return (
          <span className="inline-flex items-center gap-1 rounded-md bg-bull/15 px-2 py-0.5 text-[11px] font-bold text-bull">
            <CheckIcon className="size-3" /> {t.backtest.statusWin}
          </span>
        );
      case "loss":
        return (
          <span className="inline-flex items-center gap-1 rounded-md bg-bear/15 px-2 py-0.5 text-[11px] font-bold text-bear">
            <XIcon className="size-3" /> {t.backtest.statusLoss}
          </span>
        );
      case "breakeven":
        return (
          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
            <MinusIcon className="size-3" /> {t.backtest.statusBE}
          </span>
        );
      case "canceled":
        return (
          <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground line-through">
            <BanIcon className="size-3" /> {t.backtest.statusCanceled}
          </span>
        );
      case "filled":
        return (
          <span className="inline-flex items-center gap-1 rounded-md bg-info/15 text-info border border-info/30 px-2 py-0.5 text-[11px] font-bold">
            <ZapIcon className="size-3" /> {t.backtest.statusFilled || "Filled"}
          </span>
        );
      case "pending":
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-md bg-warn/15 px-2 py-0.5 text-[11px] font-bold text-warn">
            <ClockIcon className="size-3" /> {t.backtest.statusPending}
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* FILTER TOOLBAR */}
      <div className="glass-surface flex flex-wrap items-center justify-between gap-2.5 rounded-2xl p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {/* SEARCH */}
          <div className="relative min-w-[12rem] flex-1 sm:flex-initial">
            <SearchIcon className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={t.backtest.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-xl border border-border/60 bg-background pl-8 pr-3 text-xs outline-none focus:border-primary"
            />
          </div>

          {/* SYMBOL FILTER */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="sm" className="h-8.5 gap-1.5 rounded-full border border-border/40 bg-background/60 hover:bg-accent/50 hover:text-primary px-3.5 text-xs font-medium transition-all shadow-xs">
                  {symbolFilter === "ALL" ? t.backtest.filterSymbol : symbolFilter}
                  <ChevronDownIcon className="size-3.5 opacity-60" />
                </Button>
              }
            />
            <DropdownMenuContent align="start" className="w-44 max-h-60 overflow-y-auto">
              <DropdownMenuLabel>{t.backtest.filterSymbolLabel}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={symbolFilter} onValueChange={setSymbolFilter}>
                <DropdownMenuRadioItem value="ALL">All Symbols</DropdownMenuRadioItem>
                {uniqueSymbols.map((sym) => (
                  <DropdownMenuRadioItem key={sym} value={sym} className="font-mono text-xs">
                    {sym}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* TIMEFRAME FILTER */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="sm" className="h-8.5 gap-1.5 rounded-full border border-border/40 bg-background/60 hover:bg-accent/50 hover:text-primary px-3.5 text-xs font-medium transition-all shadow-xs">
                  {tfFilter === "ALL" ? t.backtest.filterTF : tfFilter.toUpperCase()}
                  <ChevronDownIcon className="size-3.5 opacity-60" />
                </Button>
              }
            />
            <DropdownMenuContent align="start" className="w-40">
              <DropdownMenuLabel>{t.backtest.filterTFLabel}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={tfFilter} onValueChange={setTfFilter}>
                <DropdownMenuRadioItem value="ALL">All Timeframes</DropdownMenuRadioItem>
                {uniqueTimeframes.map((tf) => (
                  <DropdownMenuRadioItem key={tf} value={tf} className="uppercase text-xs">
                    {tf.toUpperCase()}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* SIGNAL FILTER */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="sm" className="h-8.5 gap-1.5 rounded-full border border-border/40 bg-background/60 hover:bg-accent/50 hover:text-primary px-3.5 text-xs font-medium transition-all shadow-xs">
                  {signalFilter === "ALL" ? t.backtest.filterSignal : signalFilter.toUpperCase()}
                  <ChevronDownIcon className="size-3.5 opacity-60" />
                </Button>
              }
            />
            <DropdownMenuContent align="start" className="w-36">
              <DropdownMenuLabel>{t.backtest.filterSignalLabel}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={signalFilter} onValueChange={setSignalFilter}>
                <DropdownMenuRadioItem value="ALL">All Signals</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="buy">BUY</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="sell">SELL</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="wait">WAIT</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* STATUS FILTER */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="sm" className="h-8.5 gap-1.5 rounded-full border border-border/40 bg-background/60 hover:bg-accent/50 hover:text-primary px-3.5 text-xs font-medium transition-all shadow-xs">
                  {statusFilter === "ALL"
                    ? t.backtest.filterStatus
                    : statusFilter === "pending"
                      ? t.backtest.statusPending
                      : statusFilter === "win"
                        ? t.backtest.statusWin
                        : statusFilter === "loss"
                          ? t.backtest.statusLoss
                          : statusFilter === "breakeven"
                            ? t.backtest.statusBE
                            : t.backtest.statusCanceled}
                  <ChevronDownIcon className="size-3.5 opacity-60" />
                </Button>
              }
            />
            <DropdownMenuContent align="start" className="w-44">
              <DropdownMenuLabel>{t.backtest.filterStatusLabel}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={statusFilter} onValueChange={setStatusFilter}>
                <DropdownMenuRadioItem value="ALL">All Statuses</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="pending">{t.backtest.statusPending}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="win">{t.backtest.statusWin}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="loss">{t.backtest.statusLoss}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="breakeven">{t.backtest.statusBE}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="canceled">{t.backtest.statusCanceled}</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="text-xs text-muted-foreground font-medium">
          {filteredRecords.length} / {records.length} trades
        </div>
      </div>

      {/* RECORD LIST TABLE / CARDS */}
      {filteredRecords.length === 0 ? (
        <div className="glass-inset flex flex-col items-center justify-center rounded-2xl border-dashed py-12 text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <FilterIcon className="size-6" />
          </div>
          <h4 className="text-base font-semibold text-foreground">
            {t.backtest.emptyState}
          </h4>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {t.backtest.emptyStateHint}
          </p>
        </div>
      ) : (
        <div className="glass-surface rounded-2xl shadow-sm overflow-hidden">
          {/* DESKTOP TABLE */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b glass-hairline bg-muted/30 font-semibold text-muted-foreground uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Time & Pair</th>
                  <th className="px-4 py-3">Signal & Source</th>
                  <th className="px-4 py-3">Signal Price & Entry Zone</th>
                  <th className="px-4 py-3">TP & SL</th>
                  <th className="px-4 py-3">Lot & Risk</th>
                  <th className="px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-[10px]">
                    Market Outcome ($)
                  </th>
                  <th className="px-4 py-3">Saved Status & Result</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y glass-hairline">
                {filteredRecords.map((r) => {
                  const dateStr = new Date(r.createdAt).toLocaleDateString(
                    undefined,
                    {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  );

                  const key = `${r.symbol}_${r.timeframe}`;
                  const bars = symbolBarsMap[key] || [];
                  const realOutcome = evaluateTradeOutcome(r, bars);

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-muted/20 transition-colors"
                    >
                      {/* TIME & PAIR */}
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-bold text-foreground text-sm flex items-center gap-1.5">
                          {r.symbol}{" "}
                          <span className="text-xs font-semibold text-muted-foreground uppercase">
                            · {r.timeframe}
                          </span>
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {dateStr}
                        </div>
                      </td>

                      {/* SIGNAL & SOURCE */}
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-black tracking-wide uppercase",
                                r.signal === "buy" && "bg-bull/20 text-bull",
                                r.signal === "sell" && "bg-bear/20 text-bear",
                                r.signal === "wait" && "bg-warn/20 text-warn",
                              )}
                            >
                              {r.signal === "buy" ? (
                                <TrendingUpIcon className="size-3" />
                              ) : r.signal === "sell" ? (
                                <TrendingDownIcon className="size-3" />
                              ) : (
                                <MinusIcon className="size-3" />
                              )}
                              {r.signal}
                            </span>
                            {r.source === "ai_signal" ? (
                              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                                AI
                              </span>
                            ) : (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] font-semibold text-muted-foreground">
                                Manual
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                            {r.confidence} Conf
                          </span>
                        </div>
                      </td>

                      {/* SIGNAL PRICE & ENTRY ZONE */}
                      <td className="px-4 py-3.5 align-top font-mono">
                        <div className="text-xs">
                          <span className="text-[10px] text-muted-foreground uppercase font-sans font-medium mr-1.5">
                            Signal Price:
                          </span>
                          <span className="font-bold text-foreground">
                            {r.priceAtSignal.toLocaleString(undefined, {
                              minimumFractionDigits: r.decimals,
                              maximumFractionDigits: r.decimals,
                            })}
                          </span>
                        </div>

                        {r.entryPrice && r.entryPrice !== r.priceAtSignal ? (
                          <div className="text-[11px]">
                            <span className="text-[10px] text-muted-foreground uppercase font-sans font-medium mr-1.5">
                              Filled Entry:
                            </span>
                            <span className="font-bold text-bull">
                              {r.entryPrice.toLocaleString(undefined, {
                                minimumFractionDigits: r.decimals,
                                maximumFractionDigits: r.decimals,
                              })}
                            </span>
                          </div>
                        ) : null}

                        {r.entryZone ? (
                          <div className="text-[11px] text-muted-foreground/90 mt-0.5 leading-snug">
                            <span className="font-sans font-semibold text-foreground/70 mr-1">
                              Zone:
                            </span>
                            <span className="font-mono font-bold text-foreground/90" title={r.entryZone}>
                              {formatConciseEntryZone(r.entryZone)}
                            </span>
                          </div>
                        ) : null}
                      </td>

                      {/* TP & SL LEVELS COLUMN */}
                      <td className="px-4 py-3.5 align-top font-mono">
                        {/* TAKE PROFIT (TP) */}
                        <div className="text-xs">
                          {r.status === "win" ? (
                            <span className="inline-flex items-center gap-1 rounded bg-bull/20 border border-bull/40 px-1.5 py-0.5 font-bold text-bull text-[11px]">
                              <TargetIcon className="size-3" /> TP Hit:{" "}
                              {r.takeProfit
                                ? r.takeProfit.toLocaleString(undefined, {
                                    minimumFractionDigits: r.decimals,
                                  })
                                : r.targets?.[0] || "Target Hit"}
                            </span>
                          ) : (
                            <div className="flex items-center gap-1 text-[11px]">
                              <span className="text-[10px] text-muted-foreground uppercase font-sans font-medium">
                                TP:
                              </span>
                              <span className="font-bold text-bull/90">
                                {r.takeProfit
                                  ? r.takeProfit.toLocaleString(undefined, {
                                      minimumFractionDigits: r.decimals,
                                    })
                                  : r.targets?.[0] || "—"}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* STOP LOSS (SL) */}
                        <div className="text-xs mt-1">
                          {r.status === "loss" ? (
                            <span className="inline-flex items-center gap-1 rounded bg-bear/20 border border-bear/40 px-1.5 py-0.5 font-bold text-bear text-[11px]">
                              <ShieldAlertIcon className="size-3" /> SL Hit:{" "}
                              {r.stopLoss
                                ? r.stopLoss.toLocaleString(undefined, {
                                    minimumFractionDigits: r.decimals,
                                  })
                                : r.invalidationText || "SL Hit"}
                            </span>
                          ) : (
                            <div className="flex items-center gap-1 text-[11px]">
                              <span className="text-[10px] text-muted-foreground uppercase font-sans font-medium">
                                SL:
                              </span>
                              <span className="font-bold text-bear/90">
                                {r.stopLoss
                                  ? r.stopLoss.toLocaleString(undefined, {
                                      minimumFractionDigits: r.decimals,
                                    })
                                  : r.invalidationText || "—"}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* LOT & RISK & LEVERAGE */}
                      <td className="px-4 py-3.5 align-top font-mono">
                        <div className="font-semibold text-foreground text-xs flex items-center gap-1.5">
                          <span>{r.lotSize || 0.1} Lot</span>
                          <span
                            className="rounded bg-muted px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground border border-border/40"
                            title={
                              getSymbolLeverage(r.symbol).assetType === "forex"
                                ? (locale === "vi" ? "Đòn bẩy Forex 1:50" : "Forex Leverage 1:50")
                                : (locale === "vi" ? "Đòn bẩy Hàng hóa / Chỉ số 1:10" : "Commodities / Indices Leverage 1:10")
                            }
                          >
                            1:{getSymbolLeverage(r.symbol).leverageRatio}
                          </span>
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          Risk: ${r.riskUsd || 100}
                        </div>
                      </td>

                      {/* MARKET OUTCOME ($) COLUMN */}
                      <td className="px-4 py-3.5 align-top font-mono">
                        <div className="flex flex-col items-start gap-1">
                          {/* REAL STATUS BADGE */}
                          <div className="flex items-center gap-1.5">
                            {realOutcome.status === "win" && (
                              <span className="inline-flex items-center gap-1 rounded bg-bull/15 px-2 py-0.5 text-[11px] font-bold text-bull">
                                <CheckIcon className="size-3" />{" "}
                                {realOutcome.exitPrice === realOutcome.takeProfit
                                  ? "Target Hit"
                                  : "Trailing SL (Win)"}
                              </span>
                            )}
                            {realOutcome.status === "loss" && (
                              <span className="inline-flex items-center gap-1 rounded bg-bear/15 px-2 py-0.5 text-[11px] font-bold text-bear">
                                <XIcon className="size-3" /> Invalidated
                              </span>
                            )}
                            {realOutcome.status === "filled" && (
                              <span className="inline-flex items-center gap-1.5 rounded bg-info/15 text-info px-2 py-0.5 text-[11px] font-bold">
                                <span className="relative flex size-2">
                                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-info/75"></span>
                                  <span className="relative inline-flex size-2 rounded-full bg-info"></span>
                                </span>
                                Position Active
                              </span>
                            )}
                            {realOutcome.status === "pending" && (
                              <span className="inline-flex items-center gap-1 rounded bg-warn/15 px-2 py-0.5 text-[11px] font-bold text-warn">
                                <ClockIcon className="size-3" /> Pending Entry
                              </span>
                            )}

                            {/* QUICK SYNC BUTTON IF REAL STATUS DIFFERENT FROM SAVED STATUS */}
                            {realOutcome.status !== r.status && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateStatus(r.id, realOutcome.status, {
                                    pnlUsd: realOutcome.pnlUsd != null ? realOutcome.pnlUsd : undefined,
                                    pnlPips: realOutcome.pnlPips != null ? realOutcome.pnlPips : undefined,
                                    exitPrice: realOutcome.exitPrice != null ? realOutcome.exitPrice : undefined,
                                    rrRatio: realOutcome.realizedRrRatio != null ? realOutcome.realizedRrRatio : undefined,
                                  })
                                }
                                title={locale === "vi" ? "Đồng bộ trạng thái đối chiếu thực tế" : "Sync evaluated real status"}
                                className="rounded bg-primary/10 hover:bg-primary/20 px-1.5 py-0.5 text-[10px] font-bold text-primary flex items-center gap-1 transition-all"
                              >
                                <RefreshCwIcon className="size-2.5" /> Sync
                              </button>
                            )}
                          </div>

                          {/* REAL PNL VALUE IN USD */}
                          {realOutcome.pnlUsd != null && realOutcome.status !== "pending" ? (
                            <div
                              className={cn(
                                "text-xs font-bold",
                                realOutcome.pnlUsd > 0 && "text-bull",
                                realOutcome.pnlUsd < 0 && "text-bear",
                                realOutcome.pnlUsd === 0 && "text-muted-foreground",
                              )}
                            >
                              {realOutcome.pnlUsd > 0
                                ? `+$${realOutcome.pnlUsd.toFixed(2)}`
                                : realOutcome.pnlUsd < 0
                                  ? `-$${Math.abs(realOutcome.pnlUsd).toFixed(2)}`
                                  : "$0.00"}
                              {realOutcome.realizedRrRatio != null
                                ? ` (${realOutcome.realizedRrRatio > 0 ? `+${realOutcome.realizedRrRatio}` : realOutcome.realizedRrRatio} R)`
                                : ""}
                            </div>
                          ) : (
                            <div className="text-[11px] text-muted-foreground font-semibold">
                              $0.00
                            </div>
                          )}

                          {/* PRICE READOUT */}
                          <div className="text-[10px] text-muted-foreground font-sans truncate">
                            {realOutcome.exitPrice
                              ? `Exit: ${realOutcome.exitPrice}`
                              : realOutcome.currentPrice
                                ? `Live: ${realOutcome.currentPrice}`
                                : locale === "vi"
                                  ? "Chờ khớp Entry"
                                  : "Pending Entry"}
                          </div>
                        </div>
                      </td>

                      {/* SAVED STATUS & QUICK ACTIONS */}
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          {renderStatusBadge(r.status)}
                          {r.pnlUsd != null && r.status !== "pending" ? (
                            <div
                              className={cn(
                                "font-mono text-[11px] font-bold",
                                r.pnlUsd > 0
                                  ? "text-bull"
                                  : r.pnlUsd < 0
                                    ? "text-bear"
                                    : "text-muted-foreground",
                              )}
                            >
                              {r.pnlUsd > 0
                                ? `+$${r.pnlUsd.toFixed(2)}`
                                : r.pnlUsd < 0
                                  ? `-$${Math.abs(r.pnlUsd).toFixed(2)}`
                                  : "$0.00"}
                              {r.rrRatio != null
                                ? ` (${r.rrRatio > 0 ? `+${r.rrRatio}` : r.rrRatio} R)`
                                : ""}
                            </div>
                          ) : null}

                          {activeSourceTab === "manual" ? (
                            <div className="flex items-center gap-1 pt-1">
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(r.id, "win")}
                                title="Mark Win"
                                className="rounded bg-bull/10 px-1.5 py-0.5 text-[10px] font-bold text-bull hover:bg-bull/25"
                              >
                                +Win
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(r.id, "loss")}
                                title="Mark Loss"
                                className="rounded bg-bear/10 px-1.5 py-0.5 text-[10px] font-bold text-bear hover:bg-bear/25"
                              >
                                -Loss
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(r.id, "breakeven")}
                                title="Mark Breakeven"
                                className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground hover:bg-muted/80"
                              >
                                BE
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </td>

                      {/* ACTIONS */}
                      <td className="px-4 py-3.5 align-top text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-8 rounded-lg"
                                title="Actions"
                              >
                                <MoreHorizontalIcon className="size-4" />
                              </Button>
                            }
                          />
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onClick={() => onSelectRecord(r)}>
                              <EyeIcon className="mr-2 size-4" /> View Details
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel>Quick Outcome</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => onUpdateStatus(r.id, "win")}>
                              <CheckIcon className="mr-2 size-4 text-bull" /> Mark Win
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onUpdateStatus(r.id, "loss")}>
                              <XIcon className="mr-2 size-4 text-bear" /> Mark Loss
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onUpdateStatus(r.id, "breakeven")}>
                              <MinusIcon className="mr-2 size-4 text-muted-foreground" /> Mark BE
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onClick={() => onDeleteRecord(r.id)}>
                              <Trash2Icon className="mr-2 size-4" /> Delete Trade
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARD LIST (< md) */}
          <div className="block md:hidden divide-y glass-hairline">
            {filteredRecords.map((r) => (
              <div key={r.id} className="p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded px-2 py-0.5 font-mono text-xs font-bold uppercase",
                        r.signal === "buy" && "bg-bull/20 text-bull",
                        r.signal === "sell" && "bg-bear/20 text-bear",
                        r.signal === "wait" && "bg-warn/20 text-warn",
                      )}
                    >
                      {r.signal}
                    </span>
                    <span className="font-bold text-sm text-foreground">
                      {r.symbol}
                    </span>
                    <span className="text-xs text-muted-foreground uppercase font-semibold">
                      {r.timeframe}
                    </span>
                  </div>

                  <div>{renderStatusBadge(r.status)}</div>
                </div>

                <p className="text-xs text-foreground/90 font-medium line-clamp-2">
                  {r.headline}
                </p>

                <div className="text-[11px] font-mono text-muted-foreground">
                  Signal Price:{" "}
                  <span className="font-bold text-foreground">
                    {r.priceAtSignal.toLocaleString(undefined, {
                      minimumFractionDigits: r.decimals,
                    })}
                  </span>
                  {r.entryZone ? ` · Zone: ${r.entryZone}` : ""}
                </div>

                <div className="flex items-center justify-between text-xs font-mono text-muted-foreground pt-1">
                  <span>
                    Lot: {r.lotSize || 0.1} | PnL:{" "}
                    {r.pnlUsd != null ? `$${r.pnlUsd}` : "Pending"}
                  </span>
                  <div className="flex items-center gap-1">
                    {activeSourceTab === "manual" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(r.id, "win")}
                          className="rounded bg-bull/15 px-2 py-1 text-[11px] font-bold text-bull"
                        >
                          Win
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(r.id, "loss")}
                          className="rounded bg-bear/15 px-2 py-1 text-[11px] font-bold text-bear"
                        >
                          Loss
                        </button>
                      </>
                    ) : null}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onSelectRecord(r)}
                      className="size-7"
                    >
                      <EyeIcon className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
