"use client";

import { useMemo } from "react";
import { ArrowRightIcon, CoinsIcon, LandmarkIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import { formatDateTime, formatMoney } from "@/lib/gate/format";
import type {
  DisplayCurrency,
  GateAccountSnapshot,
  GateFxRates,
  GateStockPosition,
} from "@/lib/gate/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type GateOverviewBottomRowProps = {
  snapshot: GateAccountSnapshot;
  fx: GateFxRates | null;
  currency: DisplayCurrency;
  onNavigateView: (view: "stocks" | "wallets") => void;
};

type ActivityRow = {
  id: string;
  timeMs: number;
  kind: string;
  label: string;
  symbol: string;
  amountUsdt: number;
  amountText?: string;
};

export function GateOverviewBottomRow({
  snapshot,
  fx,
  currency,
  onNavigateView,
}: GateOverviewBottomRowProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const positionColumns = useMemo<ColumnDef<GateStockPosition>[]>(
    () => [
      {
        id: "symbol",
        header: isVi ? "Mã" : "Symbol",
        accessorKey: "symbol",
        sortable: true,
        headerClassName: "w-[26%]",
        cell: (pos) => (
          <div className="flex items-center gap-1.5 min-w-0">
            {pos.iconLink ? (
              <img
                src={pos.iconLink}
                alt={pos.symbol}
                className="size-5 rounded-full bg-muted object-cover shrink-0"
                loading="lazy"
              />
            ) : (
              <div className="flex size-5 items-center justify-center rounded-full bg-secondary text-micro font-bold shrink-0">
                {pos.symbol.slice(0, 2)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-xs text-foreground truncate">{pos.symbol}</div>
              <div className="truncate text-micro text-muted-foreground" title={pos.symbolDesc}>
                {pos.symbolDesc}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "volume",
        header: isVi ? "Số lượng" : "Quantity",
        accessorKey: "volume",
        sortable: true,
        align: "right",
        headerClassName: "w-[11%]",
        cell: (pos) => (
          <span className="font-mono text-xs tabular-nums">
            {pos.volume.toFixed(pos.volume < 1 ? 4 : 2)}
          </span>
        ),
      },
      {
        id: "lastPrice",
        header: isVi ? "Vốn → Hiện tại" : "Cost → Last",
        accessorKey: "lastPrice",
        sortable: true,
        align: "right",
        headerClassName: "w-[15%]",
        cell: (pos) => (
          <div className="inline-flex flex-col items-end leading-tight font-mono tabular-nums whitespace-nowrap">
            <span className="text-xs font-medium text-foreground">${pos.lastPrice.toFixed(2)}</span>
            <span className="text-micro text-muted-foreground">
              {isVi ? "Vốn" : "Cost"} ${pos.avgCostPrice.toFixed(2)}
            </span>
          </div>
        ),
      },
      {
        id: "marketValue",
        header: isVi ? "Giá Trị" : "Value",
        accessorKey: "marketValue",
        sortable: true,
        align: "right",
        headerClassName: "w-[11%]",
        cell: (pos) => (
          <span className="font-semibold">{formatMoney(pos.marketValue, currency, fx)}</span>
        ),
      },
      {
        id: "positionPnl",
        header: isVi ? "Lãi / Lỗ" : "Profit & Loss",
        accessorKey: "positionPnl",
        sortable: true,
        align: "right",
        headerClassName: "w-[15%]",
        cell: (pos) => (
          <div className="leading-tight">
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
        headerClassName: "w-[10%]",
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
        headerClassName: "w-[12%]",
        cell: (pos) => (
          <div className="flex items-center justify-end gap-1 min-w-0">
            <div className="h-1.5 w-6 shrink-0 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.max(3, pos.weightPct))}%` }}
              />
            </div>
            <span className="text-micro text-muted-foreground tabular-nums shrink-0">{pos.weightPct.toFixed(1)}%</span>
          </div>
        ),
      },
    ],
    [currency, fx, isVi],
  );

  const activityRows = useMemo<ActivityRow[]>(() => {
    const stockItems: ActivityRow[] = snapshot.stockTransactions.map((tx, idx) => ({
      id: `tx-${tx.time}-${tx.type}-${idx}`,
      timeMs: tx.time > 1e12 ? tx.time : tx.time * 1000,
      kind: tx.type,
      label: tx.typeDesc,
      symbol: tx.symbolDisplay || tx.symbol || tx.asset,
      amountUsdt: tx.change,
    }));

    const earnItems: ActivityRow[] = snapshot.earnInterestRecords.slice(0, 8).map((r, idx) => ({
      id: `earn-${r.createTime}-${r.currency}-${idx}`,
      timeMs: r.createTime > 1e12 ? r.createTime : r.createTime * 1000,
      kind: "earn",
      label: "Earn Interest",
      symbol: r.currency,
      amountUsdt: r.valueUsdt,
      amountText: `+${r.interest.toFixed(8)} ${r.currency}`,
    }));

    return [...stockItems, ...earnItems]
      .sort((a, b) => b.timeMs - a.timeMs)
      .slice(0, 6);
  }, [snapshot.earnInterestRecords, snapshot.stockTransactions]);

  const activityColumns = useMemo<ColumnDef<ActivityRow>[]>(
    () => [
      {
        id: "timeMs",
        header: isVi ? "Thời Gian (ISO)" : "Date / Time",
        accessorKey: "timeMs",
        sortable: true,
        cell: (row) => (
          <span className="font-mono text-micro text-muted-foreground whitespace-nowrap">
            {formatDateTime(row.timeMs)}
          </span>
        ),
      },
      {
        id: "label",
        header: isVi ? "Hoạt Động" : "Activity",
        accessorKey: "label",
        sortable: true,
        cell: (row) => (
          <Badge
            size="sm"
            variant={
              row.kind === "dividend" || row.kind === "earn"
                ? "success"
                : row.kind === "deposit"
                  ? "info"
                  : row.kind === "fee"
                    ? "warning"
                    : "secondary"
            }
          >
            {row.label}
          </Badge>
        ),
      },
      {
        id: "symbol",
        header: isVi ? "Mã" : "Asset",
        accessorKey: "symbol",
        sortable: true,
        cell: (row) => <span className="font-mono text-xs font-medium">{row.symbol}</span>,
      },
      {
        id: "amountUsdt",
        header: isVi ? "Giá Trị" : "Amount",
        accessorKey: "amountUsdt",
        sortable: true,
        align: "right",
        cell: (row) =>
          row.amountText ? (
            <span className="text-[var(--success)] font-mono text-xs">{row.amountText}</span>
          ) : (
            <span
              className={cn(
                "font-medium",
                row.amountUsdt >= 0 ? "text-[var(--success)]" : "text-destructive",
              )}
            >
              {formatMoney(row.amountUsdt, currency, fx, {
                signed: true,
                decimals: currency === "USDT" ? 4 : undefined,
              })}
            </span>
          ),
      },
    ],
    [currency, fx, isVi],
  );

  const totalMarketValue = snapshot.stockPositions.reduce((s, p) => s + p.marketValue, 0);
  const totalPositionPnl = snapshot.stockPositions.reduce((s, p) => s + p.positionPnl, 0);
  const totalTodayPnl = snapshot.stockPositions.reduce((s, p) => s + p.todayPnl, 0);

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-stretch shrink-0">
      {/* Left: Active Positions Table */}
      <Frame variant="band" className="lg:col-span-7 flex flex-col min-w-0 overflow-hidden">
        <Frame.Header className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <LandmarkIcon className="size-4 shrink-0" />
            <Frame.Title className="text-sm font-semibold tracking-tight text-foreground">
              {isVi ? "Cổ phiếu và Quỹ ETF" : "Stocks and ETFs"}
            </Frame.Title>
            <Badge
              size="sm"
              variant={snapshot.metrics.stocksRoiPct >= 0 ? "success" : "destructive"}
              className="font-mono"
            >
              {isVi ? "Tỷ suất" : "Return"} {snapshot.metrics.stocksRoiPct >= 0 ? "+" : ""}
              {snapshot.metrics.stocksRoiPct.toFixed(2)}%
            </Badge>
          </div>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="h-6 text-micro text-muted-foreground hover:text-foreground shrink-0"
            onClick={() => onNavigateView("stocks")}
          >
            {isVi ? "Xem đầy đủ" : "Full view"}
            <ArrowRightIcon className="size-3" />
          </Button>
        </Frame.Header>

        <Frame.Panel className="flex flex-col flex-1 justify-between min-h-0 overflow-hidden">
          <TradingTable
            data={snapshot.stockPositions}
            className="table-fixed [&_td]:px-1 [&_th]:px-1 [&_th>button]:px-1 [&_td:first-child]:ps-3 [&_th:first-child>button]:ps-3 [&_th:first-child]:ps-0 [&_td:last-child]:pe-3 [&_th:last-child>button]:pe-3 [&_th:last-child]:pe-0"
            columns={positionColumns}
            compact={{ fields: ["symbol", "positionPnl"], below: 760, isVi }}
            rowKey={(pos) => pos.symbol}
            defaultSort={{ field: "marketValue", direction: "desc" }}
            containerClassName="border-0 rounded-none bg-transparent"
            emptyText={isVi ? "Chưa có vị thế cổ phiếu hoặc quỹ ETF nào." : "No active Stocks or ETF positions."}
          />

          {snapshot.stockPositions.length > 0 && (
            <div className="mt-auto border-t border-border/60 bg-muted/20 px-4 py-2.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-micro">
              <div>
                <div className="text-muted-foreground">{isVi ? "Tổng giá trị" : "Total Value"}</div>
                <div className="font-mono text-xs font-semibold text-foreground tabular-nums mt-0.5">
                  {formatMoney(totalMarketValue, currency, fx)}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">{isVi ? "Lãi lỗ chưa chốt" : "Unrealized Return"}</div>
                <div
                  className={cn(
                    "font-mono text-xs font-semibold tabular-nums mt-0.5",
                    totalPositionPnl >= 0 ? "text-[var(--success)]" : "text-destructive",
                  )}
                >
                  {formatMoney(totalPositionPnl, currency, fx, { signed: true })}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">{isVi ? "Biến động hôm nay" : "Today Change"}</div>
                <div
                  className={cn(
                    "font-mono text-xs font-semibold tabular-nums mt-0.5",
                    totalTodayPnl > 0
                      ? "text-[var(--success)]"
                      : totalTodayPnl < 0
                        ? "text-destructive"
                        : "text-muted-foreground",
                  )}
                >
                  {formatMoney(totalTodayPnl, currency, fx, { signed: true })}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">{isVi ? "Tiền mặt khả dụng" : "Cash Available"}</div>
                <div className="font-mono text-xs font-semibold text-foreground tabular-nums mt-0.5">
                  {formatMoney(snapshot.metrics.stocksCashUsdt, currency, fx)}
                </div>
              </div>
            </div>
          )}
        </Frame.Panel>
      </Frame>

      {/* Right: Wallets Strip + Recent Activity Ledger */}
      <Frame variant="band" className="lg:col-span-5 flex flex-col min-w-0 overflow-hidden">
        <Frame.Header className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <CoinsIcon className="size-4 shrink-0" />
            <Frame.Title className="text-sm font-semibold tracking-tight text-foreground">
              {isVi ? "Dòng tiền và ví" : "Cash flow and wallets"}
            </Frame.Title>
          </div>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="h-6 text-micro text-muted-foreground hover:text-foreground shrink-0"
            onClick={() => onNavigateView("wallets")}
          >
            Earn &amp; Spot
            <ArrowRightIcon className="size-3" />
          </Button>
        </Frame.Header>

        <Frame.Panel className="p-3 flex flex-col gap-2.5 flex-1 min-h-0 overflow-hidden">
          {/* 3-Cell Wallet Summary Strip */}
          <div className="grid sm:grid-cols-3 gap-1.5 shrink-0 max-sm:*:flex max-sm:*:flex-wrap max-sm:*:justify-between max-sm:*:gap-1">
            <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-muted/80 px-2.5 py-1.5">
              <div className="text-micro text-muted-foreground">Simple Earn</div>
              <div className="font-mono text-micro font-semibold tabular-nums">
                {formatMoney(snapshot.metrics.earnTotalUsdt, currency, fx)}
              </div>
              <div className="text-micro text-muted-foreground font-mono">
                {snapshot.earnLends.length} {isVi ? "gói" : "lends"}
              </div>
            </div>
            <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-muted/80 px-2.5 py-1.5">
              <div className="text-micro text-muted-foreground">Spot &amp; Dust</div>
              <div className="font-mono text-micro font-semibold tabular-nums">
                {formatMoney(snapshot.metrics.spotTotalUsdt, currency, fx)}
              </div>
              <div className="text-micro text-muted-foreground font-mono">
                {snapshot.spotBalances.length} {isVi ? "tài sản" : "assets"}
              </div>
            </div>
            <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-muted/80 px-2.5 py-1.5">
              <div className="text-micro text-muted-foreground">Maker / Taker</div>
              <div className="font-mono text-micro font-semibold tabular-nums">
                {snapshot.feeInfo
                  ? `${(snapshot.feeInfo.makerFee * 100).toFixed(2)}% / ${(snapshot.feeInfo.takerFee * 100).toFixed(2)}%`
                  : "—"}
              </div>
              <div className="text-micro text-muted-foreground font-mono">
                {snapshot.smallBalances.length} {isVi ? "số dư nhỏ" : "dust"}
              </div>
            </div>
          </div>

          <TradingTable
            data={activityRows}
            columns={activityColumns}
            compact={{ fields: ["label", "amountUsdt"], below: 460, isVi }}
            rowKey={(row) => row.id}
            defaultSort={{ field: "timeMs", direction: "desc" }}
            containerClassName="border-0 rounded-none bg-transparent"
            emptyText={isVi ? "Chưa có dòng tiền gần đây." : "No recent account activity."}
          />
        </Frame.Panel>
      </Frame>
    </div>
  );
}
