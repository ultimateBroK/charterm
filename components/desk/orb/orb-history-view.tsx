"use client";

import { useMemo, useState } from "react";
import { RefreshCwIcon, SearchIcon } from "lucide-react";
import {
  ORB_SYMBOL_CONFIG,
  ORB_SYMBOLS,
  type OrbPortfolioStats,
  type OrbSignalRecord,
  type OrbSymbol,
} from "@/lib/orb/orb-engine";
import { cn } from "@/lib/utils";
import { AreaChart } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Kpi } from "@/components/panelui/kpi";
import { RollingNumber } from "@/components/panelui/rolling-number";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { orbStatusBadgeVariant, orbStatusLabel, type OrbRiskPreset } from "./orb-command-deck";

export interface OrbHistoryViewProps {
  signals: OrbSignalRecord[];
  stats: OrbPortfolioStats;
  riskPercent?: OrbRiskPreset;
  scanningAll: boolean;
  isVi: boolean;
  onScanAll: () => void;
  onSelectSymbolForChart: (sym: OrbSymbol) => void;
}

type StatusFilter = "all" | "open" | "tp" | "sl" | "void";

function formatShortTs(ts: number | null): string {
  if (!ts) return "—";
  const d = new Date(ts + 7 * 3_600_000);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${dd}/${mm} ${hh}:${mi}`;
}

export function OrbHistoryView({
  signals,
  stats,
  riskPercent = 0.5,
  scanningAll,
  isVi,
  onScanAll,
  onSelectSymbolForChart,
}: OrbHistoryViewProps) {
  const [symbolFilter, setSymbolFilter] = useState<OrbSymbol | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const riskLabel = riskPercent === 0.5 ? (isVi ? "0,5%" : "0.5%") : "1.0%";

  const filteredSignals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return signals.filter((s) => {
      if (symbolFilter !== "ALL" && s.symbol !== symbolFilter) return false;
      if (statusFilter === "open" && s.status !== "PENDING" && s.status !== "ACTIVE") return false;
      if (statusFilter === "tp" && s.status !== "TP_HIT") return false;
      if (statusFilter === "sl" && s.status !== "SL_HIT") return false;
      if (
        statusFilter === "void" &&
        s.status !== "EXPIRED" &&
        s.status !== "INVALIDATED" &&
        s.status !== "CANCELLED"
      ) {
        return false;
      }
      if (q) {
        const hay = `${s.symbol} ${s.sessionDate} ${s.stance} ${s.status} ${s.invalidationReason ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, signals, statusFilter, symbolFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredSignals.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredSignals.slice((safePage - 1) * pageSize, safePage * pageSize);

  const equityChartData = useMemo(() => {
    const base = [
      {
        label: isVi ? "Gốc" : "Start",
        balance: stats.initialBalance,
      },
    ];
    for (const pt of stats.equityCurve) {
      base.push({
        label: formatShortTs(pt.timestamp),
        balance: pt.balance,
      });
    }
    return base;
  }, [isVi, stats.equityCurve, stats.initialBalance]);

  const sparklineValues = useMemo(() => {
    const vals = [stats.initialBalance, ...stats.equityCurve.map((pt) => pt.balance)];
    return vals.length >= 2 ? vals.slice(-32) : [];
  }, [stats.equityCurve, stats.initialBalance]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto space-y-2 pr-0.5">
      {/* Hierarchical PanelUI KPI Strip: 1 Hero Equity Card (2 cols) + 4 Secondary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-1.5">
        <Kpi surface className="col-span-2 p-3 gap-1.5 border-border/80">
          <Kpi.Header>
            <Kpi.Title className="text-xs">
              {isVi ? "Số dư mô phỏng ($10K)" : "Simulated Equity ($10K)"}
            </Kpi.Title>
            <Kpi.Actions>
              <Kpi.Trend
                value={stats.returnPct}
                goodDirection="up"
                variant="badge"
              />
            </Kpi.Actions>
          </Kpi.Header>
          <Kpi.Content className="items-center">
            <Kpi.Stat className="gap-0.5">
              <Kpi.Value className="font-mono text-xl sm:text-2xl font-bold">
                $<RollingNumber value={stats.finalBalance} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
              </Kpi.Value>
              <span
                className={cn(
                  "text-[11px] font-mono font-semibold tabular-nums",
                  stats.netPnlUsd >= 0 ? "text-bull" : "text-bear",
                )}
              >
                {stats.netPnlUsd >= 0 ? `+$${stats.netPnlUsd}` : `-$${Math.abs(stats.netPnlUsd)}`} · Risk {riskLabel}
              </span>
            </Kpi.Stat>
            {sparklineValues.length >= 2 ? (
              <Kpi.Chart
                data={sparklineValues}
                color={stats.netPnlUsd >= 0 ? "success" : "destructive"}
                filled
                inline
                height={42}
                label={isVi ? "Biến động số dư $10K" : "$10K equity curve sparkline"}
              />
            ) : null}
          </Kpi.Content>
        </Kpi>

        <Kpi surface className="p-3 gap-1.5 border-border/80 justify-between">
          <Kpi.Header>
            <Kpi.Title className="text-xs">
              {isVi ? "Tổng R & PF" : "Total R & PF"}
            </Kpi.Title>
          </Kpi.Header>
          <Kpi.Value
            className={cn(
              "font-mono text-lg font-bold",
              stats.totalPnlR >= 0 ? "text-bull" : "text-bear",
            )}
          >
            {stats.totalPnlR >= 0 ? `+${stats.totalPnlR}R` : `${stats.totalPnlR}R`}
          </Kpi.Value>
          <Kpi.Footer className="font-mono text-[11px] tabular-nums">
            PF {stats.profitFactor} · Exp {stats.expectancyR}R
          </Kpi.Footer>
        </Kpi>

        <Kpi surface className="p-3 gap-1.5 border-border/80 justify-between">
          <Kpi.Header>
            <Kpi.Title className="text-xs">Win Rate</Kpi.Title>
          </Kpi.Header>
          <Kpi.Value className="font-mono text-lg font-bold">
            {stats.winRatePct}%
          </Kpi.Value>
          <Kpi.Footer className="font-mono text-[11px] tabular-nums">
            {stats.wins}W / {stats.losses}L ({stats.totalTrades})
          </Kpi.Footer>
        </Kpi>

        <Kpi surface className="p-3 gap-1.5 border-border/80 justify-between">
          <Kpi.Header>
            <Kpi.Title className="text-xs">Max Drawdown</Kpi.Title>
          </Kpi.Header>
          <Kpi.Content className="items-baseline gap-2">
            <Kpi.Value className="font-mono text-lg font-bold text-warn">
              {stats.maxDrawdownPct}%
            </Kpi.Value>
            <Kpi.Trend
              value={stats.maxDrawdownPct}
              goodDirection="down"
              format={() => `-$${stats.maxDrawdownUsd}`}
              className="font-mono text-[11px] tabular-nums"
            />
          </Kpi.Content>
          <Kpi.Footer className="font-mono text-[11px] tabular-nums">
            {isVi ? `Giới hạn Risk ${riskLabel}` : `Risk cap ${riskLabel}`}
          </Kpi.Footer>
        </Kpi>

        <Kpi surface className="p-3 gap-1.5 border-border/80 justify-between">
          <Kpi.Header>
            <Kpi.Title className="text-xs">
              {isVi ? "Tracking Live" : "Live / Void"}
            </Kpi.Title>
          </Kpi.Header>
          <Kpi.Value className="font-mono text-lg font-bold text-primary">
            {stats.openCount + stats.pendingCount}
          </Kpi.Value>
          <Kpi.Footer className="font-mono text-[11px] tabular-nums">
            {stats.openCount}A · {stats.pendingCount}P · {stats.voidCount}V
          </Kpi.Footer>
        </Kpi>
      </div>

      {/* 4-Symbol Breakdown + Equity Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-1.5">
        <Frame variant="band">
          <Frame.Header>
            <Frame.Title className="text-xs font-semibold">
              {isVi
                ? `Đường cong vốn Portfolio 4 mã ($10.000 · Risk ${riskLabel})`
                : `4-Symbol Equity Curve ($10,000 · ${riskLabel} Risk)`}
            </Frame.Title>
            <Frame.Action>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={scanningAll}
                onClick={onScanAll}
                className="h-9 sm:h-7 touch-manipulation gap-1 text-[11px]"
              >
                <RefreshCwIcon className={cn("size-3", scanningAll && "animate-spin")} aria-hidden="true" />
                <span>{isVi ? "Đồng bộ 65N Gate" : "Sync 65D Gate"}</span>
              </Button>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="p-3">
            {equityChartData.length > 1 ? (
              <AreaChart
                data={equityChartData}
                xDataKey="label"
                aspectRatio={3.2}
                className="w-full"
              >
                <AreaChart.Grid />
                <AreaChart.ReferenceLine
                  y={stats.initialBalance}
                  color="muted-foreground"
                  label="$10K"
                />
                <AreaChart.Area dataKey="balance" color="chart-1" />
                <AreaChart.XAxis />
                <AreaChart.YAxis />
                <AreaChart.Tooltip />
              </AreaChart>
            ) : (
              <div className="flex min-h-[140px] items-center justify-center text-xs text-muted-foreground">
                {isVi
                  ? "Chưa có lệnh đã đóng để vẽ đường cong vốn. Nhấn Đồng bộ 65N Gate."
                  : "No closed trades yet to plot equity curve. Click Sync 65D Gate."}
              </div>
            )}
          </Frame.Panel>
        </Frame>

        <Frame variant="band">
          <Frame.Header>
            <Frame.Title className="text-xs font-semibold">
              {isVi ? "Hiệu suất theo từng mã (click để lọc)" : "Per-Symbol Breakdown"}
            </Frame.Title>
          </Frame.Header>
          <Frame.Panel className="p-2 grid grid-cols-2 gap-1.5">
            {stats.bySymbol.map((row) => {
              const active = symbolFilter === row.symbol;
              return (
                <div
                  key={row.symbol}
                  className={cn(
                    "rounded-xl border p-2.5 flex flex-col justify-between gap-1 transition-colors",
                    active ? "border-primary/70 bg-primary/8" : "border-border/70 bg-card/50",
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSymbolFilter(active ? "ALL" : row.symbol);
                        setPage(1);
                      }}
                      className="font-mono text-xs font-bold text-foreground hover:text-primary text-left touch-manipulation"
                    >
                      {row.symbol} · {row.timeframe.toUpperCase()}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSymbolForChart(row.symbol)}
                      className="text-[11px] font-medium text-primary hover:underline touch-manipulation px-1 py-0.5"
                    >
                      Chart
                    </button>
                  </div>
                  <div className="font-mono text-xs font-bold tabular-nums">
                    <span className={row.totalPnlR >= 0 ? "text-bull" : "text-bear"}>
                      {row.totalPnlR >= 0 ? `+${row.totalPnlR}R` : `${row.totalPnlR}R`}
                    </span>{" "}
                    <span className="text-muted-foreground font-normal">
                      ({row.totalPnlUsd >= 0 ? `+$${row.totalPnlUsd}` : `-$${Math.abs(row.totalPnlUsd)}`})
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-muted-foreground tabular-nums">
                    {row.tradesCount}L · WR {row.winRatePct}% · PF {row.profitFactor} · DD {row.maxDrawdownPct}%
                  </div>
                </div>
              );
            })}
          </Frame.Panel>
        </Frame>
      </div>

      {/* Trade History & Live Signal Ledger */}
      <Frame variant="band">
        <Frame.Header>
          <Frame.Title className="text-xs font-semibold">
            {isVi ? "Sổ lệnh Tracking trực tiếp & Lịch sử tín hiệu NY ORB + FVG" : "Live Signal Tracking & Trade History Ledger"}
          </Frame.Title>
          <Frame.Action>
            <Badge variant="outline" size="sm" className="font-mono text-[10px] tabular-nums">
              {filteredSignals.length} {isVi ? "tín hiệu" : "signals"}
            </Badge>
          </Frame.Action>
        </Frame.Header>

        {/* Dedicated responsive filter toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-muted/15 px-3 py-2">
          <ButtonGroup className="max-w-full overflow-x-auto">
            {(["ALL", ...ORB_SYMBOLS] as const).map((sym) => (
              <Button
                key={sym}
                type="button"
                size="xs"
                variant={symbolFilter === sym ? "default" : "outline"}
                onClick={() => {
                  setSymbolFilter(sym);
                  setPage(1);
                }}
                className="h-9 sm:h-7 touch-manipulation font-mono text-[11px] sm:text-[10px]"
              >
                {sym}
              </Button>
            ))}
          </ButtonGroup>

          <ButtonGroup className="max-w-full overflow-x-auto">
            {(
              [
                { id: "all", vi: "Tất cả", en: "All" },
                { id: "open", vi: "Đang mở/Chờ", en: "Open" },
                { id: "tp", vi: "Thắng TP", en: "TP" },
                { id: "sl", vi: "Thua SL", en: "SL" },
                { id: "void", vi: "Hết hạn/Hủy", en: "Void" },
              ] as const
            ).map((st) => (
              <Button
                key={st.id}
                type="button"
                size="xs"
                variant={statusFilter === st.id ? "default" : "outline"}
                onClick={() => {
                  setStatusFilter(st.id);
                  setPage(1);
                }}
                className="h-9 sm:h-7 touch-manipulation text-[11px] sm:text-[10px]"
              >
                {isVi ? st.vi : st.en}
              </Button>
            ))}
          </ButtonGroup>

          <div className="relative min-w-[160px] flex-1 sm:flex-initial sm:w-48 sm:ml-auto">
            <SearchIcon className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={isVi ? "Tìm ngày / mã..." : "Search date / symbol..."}
              className="h-9 sm:h-7 pl-7 text-xs"
            />
          </div>
        </div>

        {/* Mobile Signal Card List (< 640px) */}
        <Frame.Panel className="sm:hidden p-2 space-y-1.5">
          {pageRows.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {isVi ? "Không có tín hiệu khớp bộ lọc." : "No matching signals."}
            </div>
          ) : (
            pageRows.map((sig) => {
              const dec = ORB_SYMBOL_CONFIG[sig.symbol].decimals;
              const pnl = sig.pnlUsd ?? 0;
              const rr = sig.realizedRr;
              return (
                <article
                  key={sig.id}
                  className="rounded-xl border border-border/70 bg-card/70 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectSymbolForChart(sig.symbol)}
                        className="font-mono text-xs font-bold text-foreground hover:text-primary touch-manipulation"
                      >
                        {sig.symbol}
                      </button>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {sig.timeframe.toUpperCase()}
                      </span>
                      <Badge
                        variant={sig.stance === "buy" ? "success" : "destructive"}
                        size="sm"
                        className="font-mono text-[10px]"
                      >
                        {sig.stance === "buy" ? "BUY" : "SELL"}
                      </Badge>
                    </div>
                    <Badge variant={orbStatusBadgeVariant(sig.status)} size="sm" className="text-[10px]">
                      {orbStatusLabel(sig, isVi)}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
                    <div className="text-muted-foreground">
                      NY {sig.sessionDate} · {formatShortTs(sig.confirmedBarTime)}
                    </div>
                    <div className="text-right font-semibold">
                      {rr === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className={pnl > 0 ? "text-bull" : pnl < 0 ? "text-bear" : "text-muted-foreground"}>
                          {rr >= 0 ? `+${rr.toFixed(2)}R` : `${rr.toFixed(2)}R`} ·{" "}
                          {pnl >= 0 ? `+$${pnl.toFixed(2)}` : `-$${Math.abs(pnl).toFixed(2)}`}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-muted-foreground">E: </span>
                      <span className="text-foreground font-medium">{sig.entryPrice.toFixed(dec)}</span>
                    </div>
                    <div className="text-right text-muted-foreground">
                      OR {sig.orLow.toFixed(dec)}–{sig.orHigh.toFixed(dec)}
                    </div>
                    <div className="text-bear">SL {sig.stopLoss.toFixed(dec)}</div>
                    <div className="text-right text-bull">TP {sig.takeProfit.toFixed(dec)}</div>
                  </div>

                  {sig.invalidationReason ? (
                    <div className="text-[10px] text-muted-foreground border-t border-border/50 pt-1">
                      {sig.invalidationReason}
                    </div>
                  ) : null}
                </article>
              );
            })
          )}
        </Frame.Panel>

        {/* Desktop & Tablet Data Table (>= 640px) */}
        <Frame.Panel className="hidden sm:block overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isVi ? "Phiên NY" : "NY Session"}</TableHead>
                <TableHead>{isVi ? "Mã" : "Symbol"}</TableHead>
                <TableHead>{isVi ? "Hướng" : "Side"}</TableHead>
                <TableHead>{isVi ? "Trạng thái" : "Status"}</TableHead>
                <TableHead>OR 30m (L – H)</TableHead>
                <TableHead>Entry Limit</TableHead>
                <TableHead>SL / TP 2R</TableHead>
                <TableHead>{isVi ? "Đóng lệnh" : "Exit"}</TableHead>
                <TableHead className="text-right">PnL (R / $)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-xs text-muted-foreground py-6">
                    {isVi ? "Không có tín hiệu khớp bộ lọc." : "No matching signals."}
                  </TableCell>
                </TableRow>
              ) : (
                pageRows.map((sig) => {
                  const dec = ORB_SYMBOL_CONFIG[sig.symbol].decimals;
                  const pnl = sig.pnlUsd ?? 0;
                  const rr = sig.realizedRr;
                  return (
                    <TableRow key={sig.id}>
                      <TableCell className="font-mono text-[11px] whitespace-nowrap">
                        <div>{sig.sessionDate}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {formatShortTs(sig.confirmedBarTime)} VN
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectSymbolForChart(sig.symbol)}
                          className="hover:text-primary"
                        >
                          {sig.symbol} <span className="font-normal text-muted-foreground">{sig.timeframe.toUpperCase()}</span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={sig.stance === "buy" ? "success" : "destructive"}
                          size="sm"
                          className="font-mono text-[10px]"
                        >
                          {sig.stance === "buy" ? "BUY" : "SELL"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={orbStatusBadgeVariant(sig.status)} size="sm" className="text-[10px]">
                          {orbStatusLabel(sig, isVi)}
                        </Badge>
                        {sig.invalidationReason ? (
                          <div className="text-[10px] text-muted-foreground mt-0.5 max-w-[160px] truncate" title={sig.invalidationReason}>
                            {sig.invalidationReason}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] tabular-nums whitespace-nowrap">
                        {sig.orLow.toFixed(dec)} – {sig.orHigh.toFixed(dec)}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] tabular-nums whitespace-nowrap">
                        <div>{sig.entryPrice.toFixed(dec)}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {sig.lotSize} · ${sig.riskUsd}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-[11px] tabular-nums whitespace-nowrap">
                        <div className="text-bear">{sig.stopLoss.toFixed(dec)}</div>
                        <div className="text-bull">{sig.takeProfit.toFixed(dec)}</div>
                      </TableCell>
                      <TableCell className="font-mono text-[11px] tabular-nums whitespace-nowrap">
                        <div>{sig.exitPrice ? sig.exitPrice.toFixed(dec) : "—"}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {formatShortTs(sig.exitAt)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap">
                        {rr === null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <span className={pnl > 0 ? "text-bull" : pnl < 0 ? "text-bear" : "text-muted-foreground"}>
                            {rr >= 0 ? `+${rr.toFixed(2)}R` : `${rr.toFixed(2)}R`} ·{" "}
                            {pnl >= 0 ? `+$${pnl.toFixed(2)}` : `-$${Math.abs(pnl).toFixed(2)}`}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </Frame.Panel>

        <footer className="flex items-center justify-between px-3 py-2 border-t border-border/60 text-xs">
          <span className="text-muted-foreground font-mono text-[11px] tabular-nums">
            {filteredSignals.length} {isVi ? "tín hiệu" : "signals"} · {isVi ? "Trang" : "Page"} {safePage}/{totalPages}
          </span>
          <ButtonGroup>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-9 sm:h-7 touch-manipulation"
            >
              {isVi ? "Trước" : "Prev"}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-9 sm:h-7 touch-manipulation"
            >
              {isVi ? "Sau" : "Next"}
            </Button>
          </ButtonGroup>
        </footer>
      </Frame>
    </div>
  );
}
