"use client";

import { useMemo } from "react";
import { ArrowRightIcon, CoinsIcon, LandmarkIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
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
        cell: (pos) => (
          <div className="flex items-center gap-1.5 min-w-[110px]">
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
            <div className="min-w-0">
              <div className="font-semibold text-xs text-foreground">{pos.symbol}</div>
              <div className="max-w-[132px] truncate text-micro text-muted-foreground">
                {pos.symbolDesc}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "volume",
        header: isVi ? "SL" : "Qty",
        accessorKey: "volume",
        sortable: true,
        align: "right",
        cell: (pos) => <span>{pos.volume.toFixed(pos.volume < 1 ? 4 : 2)}</span>,
      },
      {
        id: "avgCostPrice",
        header: isVi ? "Vốn" : "Cost",
        accessorKey: "avgCostPrice",
        sortable: true,
        align: "right",
        cell: (pos) => (
          <span className="text-muted-foreground">${pos.avgCostPrice.toFixed(2)}</span>
        ),
      },
      {
        id: "lastPrice",
        header: isVi ? "Giá" : "Last",
        accessorKey: "lastPrice",
        sortable: true,
        align: "right",
        cell: (pos) => <span className="font-medium">${pos.lastPrice.toFixed(2)}</span>,
      },
      {
        id: "marketValue",
        header: isVi ? "Giá Trị" : "Value",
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
          <div className="flex items-center justify-end gap-1.5 min-w-[78px]">
            <div className="h-1.5 w-10 overflow-hidden rounded-full bg-muted">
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
      .slice(0, 20);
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

  return (
    <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:flex-[54] lg:min-h-[280px]">
      {/* Left: Active Positions Table */}
      <Card className="lg:col-span-7 rounded-2xl p-3 flex flex-col min-h-0 lg:h-full overflow-hidden">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <LandmarkIcon className="size-4 text-muted-foreground shrink-0" />
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              {isVi ? "Cổ phiếu và ETF" : "Stocks and ETFs"}
            </h3>
            <Badge
              size="sm"
              variant={snapshot.metrics.stocksRoiPct >= 0 ? "success" : "destructive"}
              className="font-mono"
            >
              ROI {snapshot.metrics.stocksRoiPct >= 0 ? "+" : ""}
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
            {isVi ? "Chi tiết" : "Full view"}
            <ArrowRightIcon className="size-3" />
          </Button>
        </div>

        <TradingTable
          data={snapshot.stockPositions}
          className="[&_td]:px-1 [&_th]:px-1"
          columns={positionColumns}
          compact={{ fields: ["symbol", "positionPnl"], below: 760, isVi }}
          rowKey={(pos) => pos.symbol}
          defaultSort={{ field: "marketValue", direction: "desc" }}
          stickyHeader
          containerClassName="flex-1 min-h-0"
          emptyText={isVi ? "Chưa có vị thế Stocks/ETF nào." : "No active Stocks/ETF positions."}
        />
      </Card>

      {/* Right: Wallets Strip + Recent Activity Ledger */}
      <Card className="lg:col-span-5 rounded-2xl p-3 flex flex-col min-h-0 lg:h-full overflow-hidden">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <CoinsIcon className="size-4 text-muted-foreground shrink-0" />
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              {isVi ? "Dòng tiền và ví" : "Cash flow and wallets"}
            </h3>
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
        </div>

        {/* 3-Cell Wallet Summary Strip */}
        <div className="mb-2 grid sm:grid-cols-3 gap-1.5 shrink-0 max-sm:*:flex max-sm:*:flex-wrap max-sm:*:justify-between max-sm:*:gap-1">
          <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-1.5 py-1.5">
            <div className="text-micro text-muted-foreground">Simple Earn</div>
            <div className="font-mono text-[11px] font-semibold tabular-nums">
              {formatMoney(snapshot.metrics.earnTotalUsdt, currency, fx)}
            </div>
            <div className="text-micro text-muted-foreground font-mono">
              {snapshot.earnLends.length} {isVi ? "gói" : "lends"}
            </div>
          </div>
          <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-1.5 py-1.5">
            <div className="text-micro text-muted-foreground">Spot &amp; Dust</div>
            <div className="font-mono text-[11px] font-semibold tabular-nums">
              {formatMoney(snapshot.metrics.spotTotalUsdt, currency, fx)}
            </div>
            <div className="text-micro text-muted-foreground font-mono">
              {snapshot.spotBalances.length} {isVi ? "coin" : "assets"}
            </div>
          </div>
          <div className="rounded-lg border border-border/60 dark:border-white/[0.075] bg-muted/20 dark:bg-black/48 px-1.5 py-1.5">
            <div className="text-micro text-muted-foreground">Maker / Taker</div>
            <div className="font-mono text-[11px] font-semibold tabular-nums">
              {snapshot.feeInfo
                ? `${(snapshot.feeInfo.makerFee * 100).toFixed(2)}% / ${(snapshot.feeInfo.takerFee * 100).toFixed(2)}%`
                : "—"}
            </div>
            <div className="text-micro text-muted-foreground font-mono">
              {snapshot.smallBalances.length} {isVi ? "bụi GT" : "dust"}
            </div>
          </div>
        </div>

        <TradingTable
          data={activityRows}
          columns={activityColumns}
          compact={{ fields: ["label", "amountUsdt"], below: 460, isVi }}
          rowKey={(row) => row.id}
          defaultSort={{ field: "timeMs", direction: "desc" }}
          stickyHeader
          containerClassName="flex-1 min-h-0 [mask-image:linear-gradient(to_bottom,black_88%,transparent)]"
          emptyText={isVi ? "Chưa có dòng tiền gần đây." : "No recent account activity."}
        />
      </Card>
    </div>
  );
}
