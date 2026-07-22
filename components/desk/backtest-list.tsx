"use client";

import { useMemo, useState } from "react";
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
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  type BacktestRecord,
  type BacktestStatus,
  formatConciseEntryZone,
} from "@/lib/desk/backtest";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Props = {
  records: BacktestRecord[];
  activeSourceTab: "ai_signal" | "manual";
  onUpdateStatus: (id: string, status: BacktestStatus) => void;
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
  const { t } = useI18n();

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
          <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 text-[11px] font-bold">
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
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border/60 bg-card p-3 shadow-sm">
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
          <select
            value={symbolFilter}
            onChange={(e) => setSymbolFilter(e.target.value)}
            className="h-9 rounded-xl border border-border/60 bg-background px-2.5 text-xs font-medium outline-none focus:border-primary"
          >
            <option value="ALL">{t.backtest.filterSymbol}</option>
            {uniqueSymbols.map((sym) => (
              <option key={sym} value={sym}>
                {sym}
              </option>
            ))}
          </select>

          {/* TIMEFRAME FILTER */}
          <select
            value={tfFilter}
            onChange={(e) => setTfFilter(e.target.value)}
            className="h-9 rounded-xl border border-border/60 bg-background px-2.5 text-xs font-medium outline-none focus:border-primary"
          >
            <option value="ALL">{t.backtest.filterTF}</option>
            {uniqueTimeframes.map((tf) => (
              <option key={tf} value={tf}>
                {tf.toUpperCase()}
              </option>
            ))}
          </select>

          {/* SIGNAL FILTER */}
          <select
            value={signalFilter}
            onChange={(e) => setSignalFilter(e.target.value)}
            className="h-9 rounded-xl border border-border/60 bg-background px-2.5 text-xs font-medium outline-none focus:border-primary"
          >
            <option value="ALL">{t.backtest.filterSignal}</option>
            <option value="buy">BUY</option>
            <option value="sell">SELL</option>
            <option value="wait">WAIT</option>
          </select>

          {/* STATUS FILTER */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-border/60 bg-background px-2.5 text-xs font-medium outline-none focus:border-primary"
          >
            <option value="ALL">{t.backtest.filterStatus}</option>
            <option value="pending">{t.backtest.statusPending}</option>
            <option value="win">{t.backtest.statusWin}</option>
            <option value="loss">{t.backtest.statusLoss}</option>
            <option value="breakeven">{t.backtest.statusBE}</option>
            <option value="canceled">{t.backtest.statusCanceled}</option>
          </select>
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
        <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
          {/* DESKTOP TABLE */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/60 bg-muted/30 font-semibold text-muted-foreground uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Time & Pair</th>
                  <th className="px-4 py-3">Signal & Source</th>
                  <th className="px-4 py-3">Signal Price & Entry Zone</th>
                  <th className="px-4 py-3">TP & SL</th>
                  <th className="px-4 py-3">Lot & CFD PnL ($)</th>
                  <th className="px-4 py-3">Status & Result</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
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

                      {/* LOT & CFD PNL ($) */}
                      <td className="px-4 py-3.5 align-top font-mono">
                        <div className="font-semibold text-foreground text-xs">
                          {r.lotSize || 0.1} Lot
                        </div>
                        {r.pnlUsd != null && r.status !== "pending" ? (
                          <div
                            className={cn(
                              "font-bold text-xs",
                              r.pnlUsd > 0
                                ? "text-bull"
                                : r.pnlUsd < 0
                                  ? "text-bear"
                                  : "text-muted-foreground",
                            )}
                          >
                            {r.pnlUsd > 0 ? `+$${r.pnlUsd}` : `$${r.pnlUsd}`}
                          </div>
                        ) : (
                          <div className="text-[10px] text-muted-foreground">
                            Pending
                          </div>
                        )}
                      </td>

                      {/* STATUS & QUICK ACTIONS */}
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          {renderStatusBadge(r.status)}
                          {r.pnlPips != null && r.status !== "pending" ? (
                            <div
                              className={cn(
                                "font-mono text-[11px] font-bold",
                                r.pnlPips > 0
                                  ? "text-bull"
                                  : r.pnlPips < 0
                                    ? "text-bear"
                                    : "text-muted-foreground",
                              )}
                            >
                              {r.pnlPips > 0 ? `+${r.pnlPips}` : r.pnlPips} pips
                              {r.rrRatio != null ? ` (${r.rrRatio} R)` : ""}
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
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => onSelectRecord(r)}
                            className="size-8"
                            title="View / Edit details"
                          >
                            <EyeIcon className="size-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => onDeleteRecord(r.id)}
                            className="size-8 text-destructive hover:text-destructive"
                            title="Delete"
                          >
                            <Trash2Icon className="size-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARD LIST (< md) */}
          <div className="block md:hidden divide-y divide-border/40">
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
