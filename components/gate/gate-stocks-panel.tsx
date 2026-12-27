"use client";

import { useMemo, useState } from "react";
import { ArrowDownLeftIcon, ArrowUpRightIcon, LandmarkIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Tabs } from "@/components/panelui/tabs";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import { formatDateTime, formatMoney } from "@/lib/gate/format";
import type {
  DisplayCurrency,
  GateAccountSnapshot,
  GateFxRates,
  GateStockOrder,
  GateStockPosition,
  GateStockTransaction,
} from "@/lib/gate/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type GateStocksPanelProps = {
  snapshot: GateAccountSnapshot;
  fx: GateFxRates | null;
  currency: DisplayCurrency;
};

type TxFilter = "all" | "dividend" | "trade" | "fee" | "deposit";

type StockOrderRow = GateStockOrder & { sortTime: number };

export function GateStocksPanel({ snapshot, fx, currency }: GateStocksPanelProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [txFilter, setTxFilter] = useState<TxFilter>("all");

  const filteredTx = useMemo(() => {
    return snapshot.stockTransactions.filter((tx) => {
      if (txFilter === "all") return true;
      if (txFilter === "dividend") return tx.type === "dividend";
      if (txFilter === "trade") return tx.type === "buy" || tx.type === "sell";
      if (txFilter === "fee") return tx.type === "fee";
      if (txFilter === "deposit") return tx.type === "deposit" || tx.type === "withdraw";
      return true;
    });
  }, [snapshot.stockTransactions, txFilter]);

  const allOrders = useMemo<StockOrderRow[]>(
    () =>
      [...snapshot.stockOpenOrders, ...snapshot.stockOrderHistory].map((o) => ({
        ...o,
        sortTime: o.timeDone || o.timeSetup,
      })),
    [snapshot.stockOpenOrders, snapshot.stockOrderHistory],
  );

  const positionColumns = useMemo<ColumnDef<GateStockPosition>[]>(
    () => [
      {
        id: "symbol",
        header: isVi ? "Mã" : "Symbol",
        accessorKey: "symbol",
        sortable: true,
        cell: (pos) => (
          <div className="flex items-center gap-2 min-w-[150px]">
            {pos.iconLink ? (
              <img
                src={pos.iconLink}
                alt={pos.symbol}
                className="size-6 rounded-full bg-muted object-cover shrink-0"
                loading="lazy"
              />
            ) : (
              <div className="flex size-6 items-center justify-center rounded-full bg-secondary text-micro font-bold shrink-0">
                {pos.symbol.slice(0, 2)}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-semibold text-xs text-foreground">{pos.symbol}</div>
              <div className="max-w-[190px] truncate text-micro text-muted-foreground">
                {pos.symbolDesc}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "tradeStatus",
        header: isVi ? "Phiên" : "Session",
        accessorKey: "tradeStatus",
        sortable: true,
        cell: (pos) => (
          <span className="font-mono text-micro text-muted-foreground">
            {pos.tradeStatus.replaceAll("_", " ") || pos.exchange}
          </span>
        ),
      },
      {
        id: "volume",
        header: isVi ? "Số Lượng" : "Qty",
        accessorKey: "volume",
        sortable: true,
        align: "right",
        cell: (pos) => <span>{pos.volume.toFixed(pos.volume < 1 ? 4 : 2)}</span>,
      },
      {
        id: "avgCostPrice",
        header: isVi ? "Giá Vốn" : "Avg Cost",
        accessorKey: "avgCostPrice",
        sortable: true,
        align: "right",
        cell: (pos) => (
          <span className="text-muted-foreground">${pos.avgCostPrice.toFixed(2)}</span>
        ),
      },
      {
        id: "lastPrice",
        header: isVi ? "Giá Hiện Tại" : "Last Price",
        accessorKey: "lastPrice",
        sortable: true,
        align: "right",
        cell: (pos) => <span className="font-medium">${pos.lastPrice.toFixed(2)}</span>,
      },
      {
        id: "marketValue",
        header: isVi ? "Giá Trị" : "Market Value",
        accessorKey: "marketValue",
        sortable: true,
        align: "right",
        cell: (pos) => (
          <span className="font-semibold">{formatMoney(pos.marketValue, currency, fx)}</span>
        ),
      },
      {
        id: "positionPnl",
        header: "PnL",
        accessorKey: "positionPnl",
        sortable: true,
        align: "right",
        cell: (pos) => (
          <div>
            <div
              className={cn(
                "font-semibold",
                pos.positionPnl >= 0 ? "text-[var(--success)]" : "text-destructive",
              )}
            >
              {formatMoney(pos.positionPnl, currency, fx, { signed: true })}
            </div>
            <div className="text-micro text-muted-foreground">
              {pos.pnlRatePct >= 0 ? "+" : ""}
              {pos.pnlRatePct.toFixed(2)}%
            </div>
          </div>
        ),
      },
      {
        id: "todayPnl",
        header: isVi ? "Hôm Nay" : "Today",
        accessorKey: "todayPnl",
        sortable: true,
        align: "right",
        cell: (pos) => (
          <span
            className={cn(
              pos.todayPnl > 0
                ? "text-[var(--success)]"
                : pos.todayPnl < 0
                  ? "text-destructive"
                  : "text-muted-foreground",
            )}
          >
            {formatMoney(pos.todayPnl, currency, fx, { signed: true })}
          </span>
        ),
      },
      {
        id: "weightPct",
        header: isVi ? "Tỷ Trọng" : "Weight",
        accessorKey: "weightPct",
        sortable: true,
        align: "right",
        cell: (pos) => (
          <div className="flex items-center justify-end gap-1.5 min-w-[90px]">
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.max(3, pos.weightPct))}%` }}
              />
            </div>
            <span className="text-micro text-muted-foreground">{pos.weightPct.toFixed(1)}%</span>
          </div>
        ),
      },
    ],
    [currency, fx, isVi],
  );

  const orderColumns = useMemo<ColumnDef<StockOrderRow>[]>(
    () => [
      {
        id: "sortTime",
        header: isVi ? "Thời Gian (ISO)" : "Date / Time",
        accessorKey: "sortTime",
        sortable: true,
        cell: (ord) => (
          <span className="font-mono text-micro text-muted-foreground whitespace-nowrap">
            {formatDateTime(ord.sortTime)}
          </span>
        ),
      },
      {
        id: "symbol",
        header: isVi ? "Mã" : "Symbol",
        accessorKey: "symbol",
        sortable: true,
        cell: (ord) => <span className="font-semibold text-xs">{ord.symbol}</span>,
      },
      {
        id: "side",
        header: isVi ? "Chiều" : "Side",
        accessorKey: "side",
        sortable: true,
        cell: (ord) => (
          <Badge size="sm" variant={ord.side === "buy" ? "success" : "destructive"}>
            {ord.side === "buy" ? (
              <ArrowDownLeftIcon className="size-3" />
            ) : (
              <ArrowUpRightIcon className="size-3" />
            )}
            {ord.side.toUpperCase()}
          </Badge>
        ),
      },
      {
        id: "statusDesc",
        header: isVi ? "Trạng Thái" : "Status",
        accessorKey: "statusDesc",
        sortable: true,
        cell: (ord) => (
          <span className="text-caption text-muted-foreground">
            {ord.statusDesc}
          </span>
        ),
      },
      {
        id: "fillVolume",
        header: isVi ? "Khớp / Đặt" : "Fill / Qty",
        accessorKey: "fillVolume",
        sortable: true,
        align: "right",
        cell: (ord) => (
          <span>
            {ord.fillVolume} / {ord.volume}
          </span>
        ),
      },
      {
        id: "avgFillPrice",
        header: isVi ? "Giá Khớp" : "Avg Price",
        accessorKey: "avgFillPrice",
        sortable: true,
        align: "right",
        cell: (ord) => <span>${(ord.avgFillPrice || ord.price).toFixed(2)}</span>,
      },
      {
        id: "commission",
        header: isVi ? "Phí" : "Commission",
        accessorKey: "commission",
        sortable: true,
        align: "right",
        cell: (ord) => <span className="text-muted-foreground">${ord.commission.toFixed(4)}</span>,
      },
    ],
    [isVi],
  );

  const txColumns = useMemo<ColumnDef<GateStockTransaction>[]>(
    () => [
      {
        id: "time",
        header: isVi ? "Thời Gian (ISO)" : "Date / Time",
        accessorKey: "time",
        sortable: true,
        cell: (tx) => (
          <span className="font-mono text-micro text-muted-foreground whitespace-nowrap">
            {formatDateTime(tx.time)}
          </span>
        ),
      },
      {
        id: "typeDesc",
        header: isVi ? "Loại" : "Type",
        accessorKey: "typeDesc",
        sortable: true,
        cell: (tx) => (
          <Badge
            size="sm"
            variant={
              tx.type === "dividend"
                ? "success"
                : tx.type === "deposit"
                  ? "info"
                  : tx.type === "fee"
                    ? "warning"
                    : "secondary"
            }
          >
            {tx.typeDesc}
          </Badge>
        ),
      },
      {
        id: "symbolDisplay",
        header: isVi ? "Mã" : "Symbol",
        accessorKey: "symbolDisplay",
        sortable: true,
        cell: (tx) => (
          <span className="font-mono text-xs">{tx.symbolDisplay || tx.symbol || "—"}</span>
        ),
      },
      {
        id: "change",
        header: isVi ? "Biến Động" : "Change",
        accessorKey: "change",
        sortable: true,
        align: "right",
        cell: (tx) => (
          <span
            className={cn(
              "font-medium",
              tx.change >= 0 ? "text-[var(--success)]" : "text-destructive",
            )}
          >
            {formatMoney(tx.change, currency, fx, {
              signed: true,
              decimals: currency === "USDT" ? 4 : undefined,
            })}
          </span>
        ),
      },
      {
        id: "balance",
        header: isVi ? "Số Dư Sau" : "Balance",
        accessorKey: "balance",
        sortable: true,
        align: "right",
        cell: (tx) => (
          <span className="text-muted-foreground">{formatMoney(tx.balance, currency, fx)}</span>
        ),
      },
    ],
    [currency, fx, isVi],
  );

  return (
    <Card className="flex flex-col min-h-0 lg:flex-1 lg:h-full overflow-hidden rounded-2xl p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex size-7 items-center justify-center rounded-lg bg-secondary text-foreground shrink-0">
            <LandmarkIcon className="size-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              {isVi ? "Danh Mục Gate Stocks / ETF" : "Gate Stocks / ETF Portfolio"}
            </h3>
            <p className="text-micro text-muted-foreground">
              {isVi
                ? `Giá trị vị thế ${formatMoney(snapshot.metrics.stocksMarketValueUsdt, currency, fx)} · Tiền mặt ${formatMoney(snapshot.metrics.stocksCashUsdt, currency, fx)} · Cổ tức ${formatMoney(snapshot.metrics.totalDividendsUsdt, currency, fx, { decimals: currency === "USDT" ? 4 : undefined })}`
                : `Market Value ${formatMoney(snapshot.metrics.stocksMarketValueUsdt, currency, fx)} · Cash ${formatMoney(snapshot.metrics.stocksCashUsdt, currency, fx)} · Dividends ${formatMoney(snapshot.metrics.totalDividendsUsdt, currency, fx, { decimals: currency === "USDT" ? 4 : undefined })}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-caption text-muted-foreground tabular-nums">
            {isVi ? "Giá vốn:" : "Cost:"} {formatMoney(snapshot.metrics.stocksCostBasisUsdt, currency, fx)}
          </span>
          <Badge
            size="sm"
            variant={snapshot.metrics.stocksRoiPct >= 0 ? "success" : "destructive"}
            className="font-mono"
          >
            ROI {snapshot.metrics.stocksRoiPct >= 0 ? "+" : ""}
            {snapshot.metrics.stocksRoiPct.toFixed(2)}%
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="positions" variant="underline" className="flex-1 min-h-0 gap-2">
        <Tabs.List className="shrink-0 max-md:w-full max-md:justify-between max-md:gap-0">
          <Tabs.Trigger className="max-md:px-1 max-md:text-micro max-md:h-10" value="positions">
            {isVi ? "Vị thế" : "Positions"}
            <Tabs.Badge className="max-md:hidden">{snapshot.stockPositions.length}</Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger className="max-md:px-1 max-md:text-micro max-md:h-10" value="orders">
            {isVi ? "Lịch sử lệnh" : "Orders"}
            <Tabs.Badge className="max-md:hidden">{allOrders.length}</Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger className="max-md:px-1 max-md:text-micro max-md:h-10" value="transactions">
            {isVi ? "Dòng tiền" : "Cashflow"}<span className="hidden md:inline">{isVi ? " & cổ tức" : " & Dividends"}</span>
            <Tabs.Badge className="max-md:hidden">{snapshot.stockTransactions.length}</Tabs.Badge>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content
          value="positions"
          className="flex-1 min-h-0 flex flex-col overflow-hidden [&[hidden]]:hidden"
        >
          <TradingTable
            data={snapshot.stockPositions}
            columns={positionColumns}
            compact={{ fields: ["symbol", "positionPnl"], below: 1030, isVi }}
            rowKey={(pos) => pos.symbol}
            defaultSort={{ field: "marketValue", direction: "desc" }}
            stickyHeader
            containerClassName="flex-1 min-h-0"
            emptyText={isVi ? "Chưa có vị thế Stocks/ETF nào đang nắm giữ." : "No active Stocks/ETF positions."}
          />
        </Tabs.Content>

        <Tabs.Content
          value="orders"
          className="flex-1 min-h-0 flex flex-col overflow-hidden [&[hidden]]:hidden"
        >
          <TradingTable
            data={allOrders}
            columns={orderColumns}
            compact={{ fields: ["symbol", "statusDesc"], below: 790, isVi }}
            rowKey={(ord) => ord.orderId}
            defaultSort={{ field: "sortTime", direction: "desc" }}
            stickyHeader
            containerClassName="flex-1 min-h-0"
            emptyText={isVi ? "Chưa có lịch sử lệnh." : "No stock order history."}
          />
        </Tabs.Content>

        <Tabs.Content
          value="transactions"
          className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden [&[hidden]]:hidden"
        >
          <div className="flex flex-wrap items-center gap-1 shrink-0">
            {(
              [
                ["all", isVi ? "Tất cả" : "All"],
                ["dividend", isVi ? "Cổ tức" : "Dividends"],
                ["trade", isVi ? "Mua / Bán" : "Trades"],
                ["fee", isVi ? "Phí" : "Fees"],
                ["deposit", isVi ? "Nạp / Rút" : "Transfers"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                size="xs"
                variant={txFilter === key ? "default" : "outline"}
                onClick={() => setTxFilter(key)}
              >
                {label}
              </Button>
            ))}
          </div>

          <TradingTable
            data={filteredTx}
            columns={txColumns}
            compact={{ fields: ["symbolDisplay", "change"], below: 630, isVi }}
            rowKey={(tx, idx) => `${tx.time}-${tx.type}-${tx.refId || idx}`}
            defaultSort={{ field: "time", direction: "desc" }}
            stickyHeader
            containerClassName="flex-1 min-h-0"
            emptyText={isVi ? "Không có bản ghi dòng tiền phù hợp." : "No matching cashflow records."}
          />
        </Tabs.Content>
      </Tabs>
    </Card>
  );
}
