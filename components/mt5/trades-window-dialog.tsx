"use client";

import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Mt5Position, Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import { formatToLocalDateTime, formatTradeDuration } from "@/lib/telegram/formatters";
import { isMatchingSymbol, normalizeMt5Symbol } from "@/lib/desk/trade-overlays";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  SearchIcon,
  CrosshairIcon,
  HistoryIcon,
  BarChart3Icon,
  TrendingUpIcon,
  TrendingDownIcon,
  ClockIcon,
  LayersIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ArrowUpDownIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  LayoutGridIcon,
  TableIcon,
  EyeIcon,
  WalletIcon,
  ScaleIcon,
  AwardIcon,
  ShieldCheckIcon,
} from "lucide-react";

export type TradesWindowDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  account?: Mt5AccountSummary | null;
  currentSymbol?: string;
  onSelectSymbol?: (symbol: string) => void;
  initialTab?: "positions" | "history" | "analytics";
};

type HistoryTimeFilter = "all" | "today" | "7d" | "30d";
type HistoryOutcomeFilter = "all" | "win" | "loss";
type SortFieldPositions = "profit" | "volume" | "openTime" | "ticket";
type SortFieldHistory = "closeTime" | "profit" | "volume" | "openTime";

function calculatePips(
  openPrice: number,
  targetPrice: number,
  symbol: string,
  type: "BUY" | "SELL"
): number {
  const diff = type === "BUY" ? targetPrice - openPrice : openPrice - targetPrice;
  const sym = symbol.toUpperCase();
  if (sym.includes("XAU") || sym.includes("GOLD")) {
    return parseFloat((diff * 10).toFixed(1));
  }
  if (sym.includes("JPY")) {
    return parseFloat((diff * 100).toFixed(1));
  }
  if (sym.includes("BTC") || sym.includes("ETH")) {
    return parseFloat(diff.toFixed(1));
  }
  return parseFloat((diff * 10000).toFixed(1));
}

export function TradesWindowDialog({
  open,
  onOpenChange,
  positions = [],
  history = [],
  account,
  currentSymbol,
  onSelectSymbol,
  initialTab = "positions",
}: TradesWindowDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  // Tab state
  const [activeTab, setActiveTab] = useState<"positions" | "history" | "analytics">(initialTab);

  // Symbol scope filter: false = all symbols, true = only currentSymbol
  const [onlyCurrentSymbol, setOnlyCurrentSymbol] = useState(false);

  // Position state
  const [positionSearch, setPositionSearch] = useState("");
  const [posSortField, setPosSortField] = useState<SortFieldPositions>("profit");
  const [posSortAsc, setPosSortAsc] = useState(false);

  // History state
  const [historySearch, setHistorySearch] = useState("");
  const [histSortField, setHistSortField] = useState<SortFieldHistory>("closeTime");
  const [histSortAsc, setHistSortAsc] = useState(false);
  const [timeFilter, setTimeFilter] = useState<HistoryTimeFilter>("all");
  const [outcomeFilter, setOutcomeFilter] = useState<HistoryOutcomeFilter>("all");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [selectedAuditTicket, setSelectedAuditTicket] = useState<number | null>(null);

  // Filter positions by symbol scope
  const scopedPositions = useMemo(() => {
    if (!onlyCurrentSymbol || !currentSymbol) return positions;
    return positions.filter((p) => isMatchingSymbol(p.symbol, currentSymbol));
  }, [positions, onlyCurrentSymbol, currentSymbol]);

  // Filter history by symbol scope
  const scopedHistory = useMemo(() => {
    if (!onlyCurrentSymbol || !currentSymbol) return history;
    return history.filter((h) => isMatchingSymbol(h.symbol, currentSymbol));
  }, [history, onlyCurrentSymbol, currentSymbol]);

  // Position search & sort
  const displayPositions = useMemo(() => {
    const q = positionSearch.trim().toLowerCase();
    const filtered = scopedPositions.filter((p) => {
      if (!q) return true;
      return (
        p.symbol.toLowerCase().includes(q) ||
        p.ticket.toString().includes(q) ||
        p.type.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      let va = a[posSortField] as number | string;
      let vb = b[posSortField] as number | string;
      if (posSortField === "openTime") {
        va = new Date(a.openTime || 0).getTime();
        vb = new Date(b.openTime || 0).getTime();
      }
      if (va < vb) return posSortAsc ? -1 : 1;
      if (va > vb) return posSortAsc ? 1 : -1;
      return 0;
    });
  }, [scopedPositions, positionSearch, posSortField, posSortAsc]);

  // History time & outcome filter
  const displayHistory = useMemo(() => {
    const now = Date.now();
    const q = historySearch.trim().toLowerCase();

    const filtered = scopedHistory.filter((h) => {
      // Search
      if (q) {
        const matches =
          h.symbol.toLowerCase().includes(q) ||
          h.ticket.toString().includes(q) ||
          h.type.toLowerCase().includes(q);
        if (!matches) return false;
      }

      // Net PnL
      const netPnl = h.profit + (h.swap || 0) + (h.commission || 0);

      // Outcome filter
      if (outcomeFilter === "win" && netPnl < 0) return false;
      if (outcomeFilter === "loss" && netPnl >= 0) return false;

      // Time filter
      if (timeFilter !== "all" && h.closeTime) {
        const closeTs = new Date(h.closeTime).getTime();
        if (Number.isFinite(closeTs)) {
          if (timeFilter === "today") {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);
            if (closeTs < startOfDay.getTime()) return false;
          } else if (timeFilter === "7d") {
            if (now - closeTs > 7 * 86400 * 1000) return false;
          } else if (timeFilter === "30d") {
            if (now - closeTs > 30 * 86400 * 1000) return false;
          }
        }
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      let va: number = 0;
      let vb: number = 0;
      if (histSortField === "closeTime") {
        va = new Date(a.closeTime || 0).getTime();
        vb = new Date(b.closeTime || 0).getTime();
      } else if (histSortField === "openTime") {
        va = new Date(a.openTime || 0).getTime();
        vb = new Date(b.openTime || 0).getTime();
      } else if (histSortField === "profit") {
        va = a.profit + (a.swap || 0) + (a.commission || 0);
        vb = b.profit + (b.swap || 0) + (b.commission || 0);
      } else if (histSortField === "volume") {
        va = a.volume;
        vb = b.volume;
      }
      if (va < vb) return histSortAsc ? -1 : 1;
      if (va > vb) return histSortAsc ? 1 : -1;
      return 0;
    });
  }, [scopedHistory, historySearch, histSortField, histSortAsc, timeFilter, outcomeFilter]);

  // Overall Performance KPI stats
  const historyStats = useMemo(() => {
    let totalWins = 0;
    let totalLosses = 0;
    let grossWin = 0;
    let grossLoss = 0;
    let totalNetPnl = 0;
    let maxWin = 0;
    let maxLoss = 0;

    for (const h of scopedHistory) {
      const net = h.profit + (h.swap || 0) + (h.commission || 0);
      totalNetPnl += net;
      if (net >= 0) {
        totalWins += 1;
        grossWin += net;
        if (net > maxWin) maxWin = net;
      } else {
        totalLosses += 1;
        grossLoss += Math.abs(net);
        if (net < maxLoss) maxLoss = net;
      }
    }

    const totalTrades = totalWins + totalLosses;
    const winRate = totalTrades > 0 ? (totalWins / totalTrades) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 99.9 : 0;

    return {
      totalTrades,
      totalWins,
      totalLosses,
      winRate,
      grossWin,
      grossLoss,
      totalNetPnl,
      profitFactor,
      maxWin,
      maxLoss,
    };
  }, [scopedHistory]);

  // Total floating PnL & volume of positions
  const positionsTotals = useMemo(() => {
    let volume = 0;
    let profit = 0;
    for (const p of scopedPositions) {
      volume += p.volume;
      profit += p.profit;
    }
    return { volume, profit };
  }, [scopedPositions]);

  // Selected audit trade
  const auditTrade = useMemo(() => {
    if (!selectedAuditTicket) return null;
    return (
      history.find((h) => h.ticket === selectedAuditTicket) ??
      positions.find((p) => p.ticket === selectedAuditTicket) ??
      null
    );
  }, [selectedAuditTicket, history, positions]);

  const handleSelectSymbol = (sym: string) => {
    if (onSelectSymbol) {
      onSelectSymbol(normalizeMt5Symbol(sym));
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[85vh] p-0 flex flex-col gap-0 overflow-hidden bg-background border border-border shadow-[var(--glass-shadow-elevated)]">
        <DialogHeader className="p-4 border-b border-border/50 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div>
              <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <span>{isVi ? "Trung Tâm Quản Lý Lệnh" : "Trades Management Center"}</span>
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  MT5 Live
                </span>
              </DialogTitle>
              <p className="text-[11px] text-muted-foreground">
                {isVi
                  ? "Giám sát vị thế thực tế, kiểm toán lịch sử và phân tích hiệu suất giao dịch"
                  : "Real-time position monitoring, trade audit log and performance analytics"}
              </p>
            </div>

            {/* Scope Filter Switch: All vs Current Symbol */}
            {currentSymbol && (
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                <button
                  type="button"
                  onClick={() => setOnlyCurrentSymbol(false)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer",
                    !onlyCurrentSymbol
                      ? "bg-background text-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isVi ? "Tất cả các cặp" : "All Symbols"}
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyCurrentSymbol(true)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1",
                    onlyCurrentSymbol
                      ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{isVi ? "Chỉ" : "Only"}</span>
                  <span className="font-mono font-bold uppercase">{currentSymbol}</span>
                </button>
              </div>
            )}
          </div>

          {/* Account KPI Ribbon */}
          {account && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
              <div className="flex flex-col p-2 rounded-xl bg-muted/30 border border-border/40">
                <span className="text-[10.5px] text-muted-foreground flex items-center gap-1">
                  <WalletIcon className="size-3 text-muted-foreground/80" />
                  {isVi ? "Số dư (Balance)" : "Balance"}
                </span>
                <span className="font-mono font-bold text-sm text-foreground">
                  ${account.balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex flex-col p-2 rounded-xl bg-muted/30 border border-border/40">
                <span className="text-[10.5px] text-muted-foreground flex items-center gap-1">
                  <ScaleIcon className="size-3 text-muted-foreground/80" />
                  {isVi ? "Tài sản (Equity)" : "Equity"}
                </span>
                <span className="font-mono font-bold text-sm text-foreground">
                  ${account.equity.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex flex-col p-2 rounded-xl bg-muted/30 border border-border/40">
                <span className="text-[10.5px] text-muted-foreground flex items-center gap-1">
                  <TrendingUpIcon className="size-3 text-muted-foreground/80" />
                  {isVi ? "Lợi nhuận thả nổi" : "Floating P/L"}
                </span>
                <span
                  className={cn(
                    "font-mono font-bold text-sm",
                    account.floatingProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                  )}
                >
                  {account.floatingProfit >= 0 ? "+" : ""}
                  ${account.floatingProfit.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex flex-col p-2 rounded-xl bg-muted/30 border border-border/40">
                <span className="text-[10.5px] text-muted-foreground flex items-center gap-1">
                  <ShieldCheckIcon className="size-3 text-muted-foreground/80" />
                  {isVi ? "Ký quỹ khả dụng" : "Free Margin"}
                </span>
                <span className="font-mono font-bold text-sm text-foreground">
                  ${account.freeMargin.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 pt-1 border-t border-border/30">
            <button
              type="button"
              onClick={() => setActiveTab("positions")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer",
                activeTab === "positions"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/30 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <CrosshairIcon className="size-3.5" />
              <span>{isVi ? "Vị Thế Đang Mở" : "Open Positions"}</span>
              <span
                className={cn(
                  "px-1.5 py-0.2 rounded-full font-mono text-[10px]",
                  activeTab === "positions"
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted text-foreground"
                )}
              >
                {scopedPositions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer",
                activeTab === "history"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/30 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <HistoryIcon className="size-3.5" />
              <span>{isVi ? "Lịch Sử Lệnh Đóng" : "Trade History"}</span>
              <span
                className={cn(
                  "px-1.5 py-0.2 rounded-full font-mono text-[10px]",
                  activeTab === "history"
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted text-foreground"
                )}
              >
                {scopedHistory.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("analytics")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer",
                activeTab === "analytics"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/30 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <BarChart3Icon className="size-3.5" />
              <span>{isVi ? "Tổng Quan Phân Bổ" : "Performance Analytics"}</span>
            </button>
          </div>
        </DialogHeader>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto min-h-[360px] p-5">
          {/* ============================================================== */}
          {/* TAB 1: OPEN POSITIONS */}
          {/* ============================================================== */}
          {activeTab === "positions" && (
            <div className="flex flex-col gap-4">
              {/* Filter bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <SearchIcon className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70" />
                  <input
                    type="text"
                    value={positionSearch}
                    onChange={(e) => setPositionSearch(e.target.value)}
                    placeholder={isVi ? "Tìm theo mã lệnh, cặp tiền, BUY/SELL..." : "Search ticket, symbol, type..."}
                    className="w-full h-8 pl-9 pr-3 text-xs rounded-xl bg-muted/40 border border-border/60 text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Totals ribbon */}
                <div className="flex items-center gap-3 text-xs bg-muted/20 px-3 py-1.5 rounded-xl border border-border/40">
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <span>{isVi ? "Tổng khối lượng:" : "Total Volume:"}</span>
                    <span className="font-mono font-bold text-foreground">
                      {positionsTotals.volume.toFixed(2)}L
                    </span>
                  </div>
                  <div className="h-3 w-px bg-border/60" />
                  <div className="flex items-center gap-1">
                    <span className="text-muted-foreground">{isVi ? "Tổng thả nổi:" : "Total Floating:"}</span>
                    <span
                      className={cn(
                        "font-mono font-bold",
                        positionsTotals.profit >= 0 ? "text-emerald-400" : "text-rose-400"
                      )}
                    >
                      {positionsTotals.profit >= 0 ? "+" : ""}${positionsTotals.profit.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Table */}
              {displayPositions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground gap-2">
                  <CrosshairIcon className="size-10 text-muted-foreground/40 stroke-1" />
                  <p className="text-sm font-medium">
                    {isVi ? "Không có vị thế nào đang mở" : "No open positions found"}
                  </p>
                  <p className="text-xs text-muted-foreground/70">
                    {onlyCurrentSymbol && currentSymbol
                      ? isVi
                        ? `Không có lệnh nào cho cặp ${currentSymbol}. Hãy thử chuyển sang "Tất cả các cặp".`
                        : `No active positions for ${currentSymbol}. Try toggling "All Symbols".`
                      : isVi
                      ? "Khi mở vị thế mới trên MT5, thông tin sẽ cập nhật tức thì tại đây."
                      : "New positions from MT5 will appear here automatically."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/30 text-[11px] font-semibold text-muted-foreground">
                        <th className="py-2.5 px-3">Ticket</th>
                        <th className="py-2.5 px-3">{isVi ? "Cặp tiền" : "Symbol"}</th>
                        <th className="py-2.5 px-3">{isVi ? "Loại" : "Type"}</th>
                        <th className="py-2.5 px-3">{isVi ? "Khối lượng" : "Volume"}</th>
                        <th className="py-2.5 px-3">{isVi ? "Giá vào" : "Open Price"}</th>
                        <th className="py-2.5 px-3">{isVi ? "Giá hiện tại" : "Current"}</th>
                        <th className="py-2.5 px-3">SL</th>
                        <th className="py-2.5 px-3">TP</th>
                        <th className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (posSortField === "profit") {
                                setPosSortAsc(!posSortAsc);
                              } else {
                                setPosSortField("profit");
                                setPosSortAsc(false);
                              }
                            }}
                            className="flex items-center gap-1 hover:text-foreground cursor-pointer font-semibold"
                          >
                            <span>PnL ($ / pips)</span>
                            <ArrowUpDownIcon className="size-3" />
                          </button>
                        </th>
                        <th className="py-2.5 px-3">{isVi ? "Thời gian" : "Time"}</th>
                        <th className="py-2.5 px-3 text-right">{isVi ? "Hành động" : "Action"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 font-mono text-[11.5px]">
                      {displayPositions.map((pos) => {
                        const isBuy = pos.type === "BUY";
                        const isProfitable = pos.profit >= 0;
                        const pips = calculatePips(pos.openPrice, pos.currentPrice, pos.symbol, pos.type);

                        return (
                          <tr
                            key={pos.ticket}
                            className="hover:bg-muted/20 transition-colors group"
                          >
                            <td className="py-2 px-3 text-muted-foreground font-semibold">
                              #{pos.ticket}
                            </td>
                            <td className="py-2 px-3 font-sans font-bold text-foreground">
                              {pos.symbol}
                            </td>
                            <td className="py-2 px-3 font-sans">
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-md text-[10.5px] font-bold uppercase",
                                  isBuy
                                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                    : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                )}
                              >
                                {pos.type}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-foreground font-semibold">
                              {pos.volume.toFixed(2)}L
                            </td>
                            <td className="py-2 px-3 text-muted-foreground">
                              {pos.openPrice}
                            </td>
                            <td className="py-2 px-3 text-foreground font-medium">
                              {pos.currentPrice}
                            </td>
                            <td className="py-2 px-3 text-rose-400/90">
                              {pos.sl && pos.sl > 0 ? pos.sl : "-"}
                            </td>
                            <td className="py-2 px-3 text-emerald-400/90">
                              {pos.tp && pos.tp > 0 ? pos.tp : "-"}
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex flex-col">
                                <span
                                  className={cn(
                                    "font-bold",
                                    isProfitable ? "text-emerald-400" : "text-rose-400"
                                  )}
                                >
                                  {isProfitable ? "+" : ""}${pos.profit.toFixed(2)}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                  {pips >= 0 ? `+${pips}` : `${pips}`} pips
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-muted-foreground text-[10.5px] font-sans">
                              {pos.openTime ? formatToLocalDateTime(pos.openTime, false) : "-"}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleSelectSymbol(pos.symbol)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 text-[11px] font-sans font-semibold transition-all cursor-pointer shadow-2xs"
                                title={isVi ? `Chuyển biểu đồ sang ${pos.symbol}` : `View ${pos.symbol} on chart`}
                              >
                                <EyeIcon className="size-3" />
                                <span>{isVi ? "Xem biểu đồ" : "View"}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: TRADE HISTORY */}
          {/* ============================================================== */}
          {activeTab === "history" && (
            <div className="flex flex-col gap-4">
              {/* Performance Summary Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3.5 rounded-2xl bg-muted/20 border border-border/50 text-xs">
                <div className="flex flex-col">
                  <span className="text-[10.5px] text-muted-foreground flex items-center gap-1">
                    <AwardIcon className="size-3 text-amber-400" />
                    {isVi ? "Tỷ lệ thắng (Win Rate)" : "Win Rate"}
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="font-mono font-bold text-base text-foreground">
                      {historyStats.winRate.toFixed(1)}%
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      ({historyStats.totalWins}W / {historyStats.totalLosses}L)
                    </span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10.5px] text-muted-foreground flex items-center gap-1">
                    <TrendingUpIcon className="size-3 text-emerald-400" />
                    {isVi ? "Tổng PnL đã chốt" : "Net Realized PnL"}
                  </span>
                  <span
                    className={cn(
                      "font-mono font-bold text-base mt-0.5",
                      historyStats.totalNetPnl >= 0 ? "text-emerald-400" : "text-rose-400"
                    )}
                  >
                    {historyStats.totalNetPnl >= 0 ? "+" : ""}${historyStats.totalNetPnl.toFixed(2)}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10.5px] text-muted-foreground">
                    {isVi ? "Hệ số Profit Factor" : "Profit Factor"}
                  </span>
                  <span className="font-mono font-bold text-base text-foreground mt-0.5">
                    {historyStats.profitFactor.toFixed(2)}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10.5px] text-muted-foreground">
                    {isVi ? "Lệnh thắng lớn nhất" : "Max Win"}
                  </span>
                  <span className="font-mono font-bold text-sm text-emerald-400 mt-0.5">
                    +${historyStats.maxWin.toFixed(2)}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10.5px] text-muted-foreground">
                    {isVi ? "Lệnh thua lớn nhất" : "Max Loss"}
                  </span>
                  <span className="font-mono font-bold text-sm text-rose-400 mt-0.5">
                    -${Math.abs(historyStats.maxLoss).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Filter controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  {/* Search */}
                  <div className="relative min-w-[160px] max-w-xs">
                    <SearchIcon className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder={isVi ? "Tìm ticket, symbol..." : "Search..."}
                      className="w-full h-8 pl-9 pr-3 text-xs rounded-xl bg-muted/40 border border-border/60 text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  {/* Outcome filter: All / Win / Loss */}
                  <div className="flex items-center p-0.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                    {(["all", "win", "loss"] as const).map((mode) => {
                      const active = outcomeFilter === mode;
                      const label =
                        mode === "all"
                          ? isVi ? "Tất cả" : "All"
                          : mode === "win"
                          ? isVi ? "Thắng" : "Wins"
                          : isVi ? "Thua" : "Losses";
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setOutcomeFilter(mode)}
                          className={cn(
                            "px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer",
                            active
                              ? mode === "win"
                                ? "bg-emerald-500/20 text-emerald-400 font-semibold shadow-xs"
                                : mode === "loss"
                                ? "bg-rose-500/20 text-rose-400 font-semibold shadow-xs"
                                : "bg-background text-foreground font-semibold shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Time Range Filter */}
                  <div className="flex items-center p-0.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                    {(["all", "today", "7d", "30d"] as const).map((t) => {
                      const active = timeFilter === t;
                      const label =
                        t === "all"
                          ? isVi ? "Toàn bộ" : "All"
                          : t === "today"
                          ? isVi ? "Hôm nay" : "Today"
                          : t === "7d"
                          ? "7D"
                          : "30D";
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTimeFilter(t)}
                          className={cn(
                            "px-2 py-1 rounded-lg font-medium transition-all cursor-pointer",
                            active
                              ? "bg-background text-foreground font-semibold shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* View Switch: Table vs Cards */}
                <div className="flex items-center gap-1 p-0.5 rounded-xl bg-muted/40 border border-border/60">
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    className={cn(
                      "p-1.5 rounded-lg transition-all cursor-pointer",
                      viewMode === "table"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                    title={isVi ? "Dạng Bảng" : "Table View"}
                  >
                    <TableIcon className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("cards")}
                    className={cn(
                      "p-1.5 rounded-lg transition-all cursor-pointer",
                      viewMode === "cards"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                    title={isVi ? "Dạng Thẻ" : "Card View"}
                  >
                    <LayoutGridIcon className="size-3.5" />
                  </button>
                </div>
              </div>

              {/* Audit Details Drawer (if a trade is clicked) */}
              {auditTrade && (() => {
                const isClosedTrade = "closeTime" in auditTrade;
                const closePriceDisplay = isClosedTrade ? auditTrade.closePrice : auditTrade.currentPrice;
                const closeTimeDisplay = isClosedTrade ? auditTrade.closeTime : null;
                const durationDisplay = isClosedTrade
                  ? (formatTradeDuration(auditTrade.openTime, auditTrade.closeTime, isVi) || "-")
                  : (isVi ? "Đang mở" : "Running");
                const pipsDisplay = calculatePips(auditTrade.openPrice, closePriceDisplay, auditTrade.symbol, auditTrade.type);
                return (
                  <div className="flex flex-col gap-3 p-4 rounded-2xl bg-primary/5 border border-primary/30 text-xs animate-in fade-in-50">
                    <div className="flex items-center justify-between border-b border-primary/20 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-foreground">
                          #{auditTrade.ticket} - {auditTrade.symbol}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md font-bold uppercase text-[10px]",
                            auditTrade.type === "BUY"
                              ? "bg-emerald-500/20 text-emerald-400"
                              : "bg-rose-500/20 text-rose-400"
                          )}
                        >
                          {auditTrade.type} {auditTrade.volume.toFixed(2)}L
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedAuditTicket(null)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
                        >
                          {isVi ? "Đóng chi tiết" : "Close"}
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <span className="text-muted-foreground text-[10.5px]">
                          {isVi ? "Giá vào lệnh (Open)" : "Open Price"}
                        </span>
                        <p className="font-mono font-bold text-foreground">
                          {auditTrade.openPrice}
                        </p>
                        <span className="text-[10px] text-muted-foreground font-sans">
                          {auditTrade.openTime ? formatToLocalDateTime(auditTrade.openTime, false) : "-"}
                        </span>
                      </div>

                      <div>
                        <span className="text-muted-foreground text-[10.5px]">
                          {isVi
                            ? (isClosedTrade ? "Giá đóng lệnh (Close)" : "Giá hiện tại (Current)")
                            : (isClosedTrade ? "Close Price" : "Current Price")}
                        </span>
                        <p className="font-mono font-bold text-foreground">
                          {closePriceDisplay}
                        </p>
                        <span className="text-[10px] text-muted-foreground font-sans">
                          {closeTimeDisplay ? formatToLocalDateTime(closeTimeDisplay, false) : "-"}
                        </span>
                      </div>

                      <div>
                        <span className="text-muted-foreground text-[10.5px]">
                          {isVi ? "Thời gian giữ lệnh" : "Holding Duration"}
                        </span>
                        <p className="font-mono font-bold text-foreground">
                          {durationDisplay}
                        </p>
                        <span className="text-[10px] text-muted-foreground font-sans">
                          {pipsDisplay} pips
                        </span>
                      </div>

                      <div>
                        <span className="text-muted-foreground text-[10.5px]">
                          {isVi ? "Lợi nhuận ròng (Net PnL)" : "Net Realized PnL"}
                        </span>
                        <p
                          className={cn(
                            "font-mono font-bold text-sm",
                            auditTrade.profit + (auditTrade.swap || 0) + (auditTrade.commission || 0) >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          )}
                        >
                          {(auditTrade.profit + (auditTrade.swap || 0) + (auditTrade.commission || 0)) >= 0 ? "+" : ""}
                          ${(auditTrade.profit + (auditTrade.swap || 0) + (auditTrade.commission || 0)).toFixed(2)}
                        </p>
                        <span className="text-[10px] text-muted-foreground font-sans">
                          Swap: ${auditTrade.swap?.toFixed(2) || "0.00"} | Comm: ${auditTrade.commission?.toFixed(2) || "0.00"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* History Table View */}
              {viewMode === "table" && (
                displayHistory.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground gap-2">
                    <HistoryIcon className="size-10 text-muted-foreground/40 stroke-1" />
                    <p className="text-sm font-medium">
                      {isVi ? "Không tìm thấy lịch sử lệnh phù hợp" : "No trade history found"}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-border/60">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-border/60 bg-muted/30 text-[11px] font-semibold text-muted-foreground">
                          <th className="py-2.5 px-3">Ticket</th>
                          <th className="py-2.5 px-3">{isVi ? "Cặp tiền" : "Symbol"}</th>
                          <th className="py-2.5 px-3">{isVi ? "Loại" : "Type"}</th>
                          <th className="py-2.5 px-3">{isVi ? "Khối lượng" : "Volume"}</th>
                          <th className="py-2.5 px-3">{isVi ? "Giá vào" : "Open Price"}</th>
                          <th className="py-2.5 px-3">{isVi ? "Giá đóng" : "Close Price"}</th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => {
                                if (histSortField === "profit") {
                                  setHistSortAsc(!histSortAsc);
                                } else {
                                  setHistSortField("profit");
                                  setHistSortAsc(false);
                                }
                              }}
                              className="flex items-center gap-1 hover:text-foreground cursor-pointer font-semibold"
                            >
                              <span>PnL ($ / pips)</span>
                              <ArrowUpDownIcon className="size-3" />
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => {
                                if (histSortField === "closeTime") {
                                  setHistSortAsc(!histSortAsc);
                                } else {
                                  setHistSortField("closeTime");
                                  setHistSortAsc(false);
                                }
                              }}
                              className="flex items-center gap-1 hover:text-foreground cursor-pointer font-semibold"
                            >
                              <span>{isVi ? "Thời gian đóng" : "Closed Time"}</span>
                              <ArrowUpDownIcon className="size-3" />
                            </button>
                          </th>
                          <th className="py-2.5 px-3 text-right">{isVi ? "Chi tiết" : "Audit"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40 font-mono text-[11.5px]">
                        {displayHistory.map((trade) => {
                          const isBuy = trade.type === "BUY";
                          const netPnl = trade.profit + (trade.swap || 0) + (trade.commission || 0);
                          const isWin = netPnl >= 0;
                          const pips = calculatePips(trade.openPrice, trade.closePrice, trade.symbol, trade.type);
                          const isSelected = selectedAuditTicket === trade.ticket;

                          return (
                            <tr
                              key={trade.ticket}
                              onClick={() => setSelectedAuditTicket(isSelected ? null : trade.ticket)}
                              className={cn(
                                "hover:bg-muted/20 transition-colors cursor-pointer group",
                                isSelected && "bg-primary/10"
                              )}
                            >
                              <td className="py-2 px-3 text-muted-foreground font-semibold">
                                #{trade.ticket}
                              </td>
                              <td className="py-2 px-3 font-sans font-bold text-foreground">
                                {trade.symbol}
                              </td>
                              <td className="py-2 px-3 font-sans">
                                <span
                                  className={cn(
                                    "px-2 py-0.5 rounded-md text-[10.5px] font-bold uppercase",
                                    isBuy
                                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                      : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                  )}
                                >
                                  {trade.type}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-foreground font-semibold">
                                {trade.volume.toFixed(2)}L
                              </td>
                              <td className="py-2 px-3 text-muted-foreground">
                                {trade.openPrice}
                              </td>
                              <td className="py-2 px-3 text-foreground font-medium">
                                {trade.closePrice}
                              </td>
                              <td className="py-2 px-3">
                                <div className="flex flex-col">
                                  <span
                                    className={cn(
                                      "font-bold",
                                      isWin ? "text-emerald-400" : "text-rose-400"
                                    )}
                                  >
                                    {isWin ? "+" : ""}${netPnl.toFixed(2)}
                                  </span>
                                  <span className="text-[10px] text-muted-foreground">
                                    {pips >= 0 ? `+${pips}` : `${pips}`} pips
                                  </span>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-muted-foreground text-[10.5px] font-sans">
                                {trade.closeTime ? formatToLocalDateTime(trade.closeTime, false) : "-"}
                              </td>
                              <td className="py-2 px-3 text-right">
                                <span className="inline-flex items-center text-primary group-hover:translate-x-0.5 transition-transform">
                                  <ChevronRightIcon className="size-4" />
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )
              )}

              {/* History Cards View */}
              {viewMode === "cards" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {displayHistory.map((trade) => {
                    const isBuy = trade.type === "BUY";
                    const netPnl = trade.profit + (trade.swap || 0) + (trade.commission || 0);
                    const isWin = netPnl >= 0;
                    const pips = calculatePips(trade.openPrice, trade.closePrice, trade.symbol, trade.type);
                    const isSelected = selectedAuditTicket === trade.ticket;

                    return (
                      <div
                        key={trade.ticket}
                        onClick={() => setSelectedAuditTicket(isSelected ? null : trade.ticket)}
                        className={cn(
                          "flex flex-col p-3 rounded-2xl border transition-all cursor-pointer gap-2",
                          isSelected
                            ? "bg-primary/10 border-primary/50 shadow-md ring-1 ring-primary/40"
                            : "bg-muted/20 border-border/60 hover:bg-muted/30 hover:border-border"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-sm text-foreground">
                              {trade.symbol}
                            </span>
                            <span
                              className={cn(
                                "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase",
                                isBuy
                                  ? "bg-emerald-500/20 text-emerald-400"
                                  : "bg-rose-500/20 text-rose-400"
                              )}
                            >
                              {trade.type} {trade.volume.toFixed(2)}L
                            </span>
                          </div>
                          <span
                            className={cn(
                              "font-mono font-bold text-sm",
                              isWin ? "text-emerald-400" : "text-rose-400"
                            )}
                          >
                            {isWin ? "+" : ""}${netPnl.toFixed(2)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-muted-foreground pt-1 border-t border-border/30">
                          <div>
                            <span>In: {trade.openPrice}</span>
                          </div>
                          <div className="text-right">
                            <span>Out: {trade.closePrice}</span>
                          </div>
                          <div>
                            <span className="text-[10px]">
                              {pips >= 0 ? `+${pips}` : `${pips}`} pips
                            </span>
                          </div>
                          <div className="text-right text-[10px] text-muted-foreground font-sans">
                            {formatTradeDuration(trade.openTime, trade.closeTime, isVi)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: PERFORMANCE ANALYTICS */}
          {/* ============================================================== */}
          {activeTab === "analytics" && (
            <div className="flex flex-col gap-5">
              {/* Top analytics row: Win/loss distribution */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Win vs Loss Pie/Card */}
                <div className="flex flex-col p-4 rounded-2xl bg-muted/20 border border-border/60 gap-3">
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <AwardIcon className="size-4 text-amber-400" />
                    {isVi ? "Tỷ lệ Thắng / Thua" : "Win / Loss Ratio"}
                  </span>
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-emerald-400 font-bold">
                      {historyStats.totalWins} {isVi ? "Lệnh Thắng" : "Wins"}
                    </span>
                    <span className="text-rose-400 font-bold">
                      {historyStats.totalLosses} {isVi ? "Lệnh Thua" : "Losses"}
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div className="h-3 w-full bg-rose-500/30 rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${historyStats.winRate}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{historyStats.winRate.toFixed(1)}% Win Rate</span>
                    <span>{historyStats.totalTrades} {isVi ? "tổng lệnh" : "total trades"}</span>
                  </div>
                </div>

                {/* Profit vs Loss Gross */}
                <div className="flex flex-col p-4 rounded-2xl bg-muted/20 border border-border/60 gap-3">
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <ScaleIcon className="size-4 text-primary" />
                    {isVi ? "Lợi Nhuận Gộp vs Thua Lỗ Gộp" : "Gross Profit vs Loss"}
                  </span>
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-emerald-400 font-bold">
                      +${historyStats.grossWin.toFixed(2)}
                    </span>
                    <span className="text-rose-400 font-bold">
                      -${historyStats.grossLoss.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 text-[11px] text-muted-foreground font-mono pt-2 border-t border-border/30">
                    <div className="flex justify-between">
                      <span>Profit Factor:</span>
                      <span className="font-bold text-foreground">{historyStats.profitFactor.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Net Realized PnL:</span>
                      <span
                        className={cn(
                          "font-bold",
                          historyStats.totalNetPnl >= 0 ? "text-emerald-400" : "text-rose-400"
                        )}
                      >
                        {historyStats.totalNetPnl >= 0 ? "+" : ""}${historyStats.totalNetPnl.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Account health */}
                <div className="flex flex-col p-4 rounded-2xl bg-muted/20 border border-border/60 gap-3">
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <ShieldCheckIcon className="size-4 text-emerald-400" />
                    {isVi ? "Sức Khỏe Tài Khoản" : "Account Health"}
                  </span>
                  {account ? (
                    <div className="flex flex-col gap-2 text-xs font-mono">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Margin Level:</span>
                        <span className="font-bold text-foreground">
                          {account.marginLevel ? `${account.marginLevel.toFixed(1)}%` : "N/A"}
                        </span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Free Margin:</span>
                        <span className="font-bold text-foreground">${account.freeMargin.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Floating PnL:</span>
                        <span
                          className={cn(
                            "font-bold",
                            account.floatingProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                          )}
                        >
                          {account.floatingProfit >= 0 ? "+" : ""}${account.floatingProfit.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {isVi ? "Không có dữ liệu tài khoản." : "No account data available."}
                    </p>
                  )}
                </div>
              </div>

              {/* Breakdown by symbol */}
              <div className="flex flex-col p-4 rounded-2xl bg-muted/20 border border-border/60 gap-3">
                <span className="text-xs font-semibold text-foreground">
                  {isVi ? "Phân Bổ Lợi Nhuận Theo Cặp Tiền" : "PnL Breakdown by Symbol"}
                </span>

                {(() => {
                  const symbolMap = new Map<string, { pnl: number; count: number; volume: number }>();
                  for (const h of scopedHistory) {
                    const sym = normalizeMt5Symbol(h.symbol);
                    const net = h.profit + (h.swap || 0) + (h.commission || 0);
                    const cur = symbolMap.get(sym) || { pnl: 0, count: 0, volume: 0 };
                    cur.pnl += net;
                    cur.count += 1;
                    cur.volume += h.volume;
                    symbolMap.set(sym, cur);
                  }

                  const symbolList = Array.from(symbolMap.entries()).sort((a, b) => b[1].pnl - a[1].pnl);

                  if (symbolList.length === 0) {
                    return (
                      <p className="text-xs text-muted-foreground py-4 text-center">
                        {isVi ? "Chưa có dữ liệu giao dịch để phân tích." : "No trades to analyze."}
                      </p>
                    );
                  }

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {symbolList.map(([sym, data]) => {
                        const isProfitable = data.pnl >= 0;
                        return (
                          <div
                            key={sym}
                            onClick={() => handleSelectSymbol(sym)}
                            className="flex flex-col p-3 rounded-xl bg-background/50 border border-border/40 hover:border-primary/50 transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-xs text-foreground group-hover:text-primary transition-colors">
                                {sym}
                              </span>
                              <span
                                className={cn(
                                  "font-mono font-bold text-xs",
                                  isProfitable ? "text-emerald-400" : "text-rose-400"
                                )}
                              >
                                {isProfitable ? "+" : ""}${data.pnl.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10.5px] text-muted-foreground font-mono mt-1 pt-1 border-t border-border/30">
                              <span>{data.count} {isVi ? "lệnh" : "trades"}</span>
                              <span>{data.volume.toFixed(2)}L</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
