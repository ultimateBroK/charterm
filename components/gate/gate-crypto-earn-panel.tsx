"use client";

import { useMemo } from "react";
import { CoinsIcon, LayersIcon, PercentIcon, ShieldCheckIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { Tabs } from "@/components/panelui/tabs";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import { formatDateTime, formatMoney } from "@/lib/gate/format";
import type {
  DisplayCurrency,
  GateAccountSnapshot,
  GateEarnInterestRecord,
  GateEarnLend,
  GateFxRates,
  GateModuleStatus,
  GateSpotBalance,
  GateTransferRecord,
} from "@/lib/gate/types";
import { useI18n } from "@/lib/i18n";

type GateCryptoEarnPanelProps = {
  snapshot: GateAccountSnapshot;
  fx: GateFxRates | null;
  currency: DisplayCurrency;
};

function ModuleBadge({ mod, isVi }: { mod?: GateModuleStatus; isVi: boolean }) {
  if (!mod) {
    return (
      <span className="text-caption text-muted-foreground">—</span>
    );
  }
  if (mod.state === "ok") {
    return (
      <span className="text-caption font-medium text-bull">
        {isVi ? "Hoạt động" : "Active"}
      </span>
    );
  }
  if (mod.state === "no_permission") {
    return (
      <Badge size="sm" variant="warning">
        {isVi ? "Chưa cấp quyền API" : "No API Permission"}
      </Badge>
    );
  }
  if (mod.state === "not_activated") {
    return (
      <Badge size="sm" variant="outline">
        {isVi ? "Chưa kích hoạt ví" : "Not Activated"}
      </Badge>
    );
  }
  if (mod.state === "rate_limited") {
    return (
      <Badge size="sm" variant="warning">
        Rate Limited (429)
      </Badge>
    );
  }
  return (
    <Badge size="sm" variant="destructive">
      {mod.errorLabel || "Error"}
    </Badge>
  );
}

export function GateCryptoEarnPanel({ snapshot, fx, currency }: GateCryptoEarnPanelProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const transfers = useMemo(
    () =>
      [...snapshot.deposits, ...snapshot.withdrawals].sort((a, b) => b.timestamp - a.timestamp),
    [snapshot.deposits, snapshot.withdrawals],
  );

  const earnLendColumns = useMemo<ColumnDef<GateEarnLend>[]>(
    () => [
      {
        id: "currency",
        header: isVi ? "Đồng" : "Asset",
        accessorKey: "currency",
        sortable: true,
        cell: (l) => <span className="font-semibold text-xs">{l.currency}</span>,
      },
      {
        id: "amount",
        header: isVi ? "Số Lượng" : "Amount",
        accessorKey: "amount",
        sortable: true,
        align: "right",
        cell: (l) => <span>{l.amount.toFixed(6)}</span>,
      },
      {
        id: "valueUsdt",
        header: isVi ? "Giá Trị" : "Value",
        accessorKey: "valueUsdt",
        sortable: true,
        align: "right",
        cell: (l) => (
          <span className="font-medium">
            {formatMoney(l.valueUsdt, currency, fx, {
              decimals: currency === "USDT" ? 4 : undefined,
            })}
          </span>
        ),
      },
      {
        id: "interestStatus",
        header: isVi ? "Trạng Thái" : "Status",
        accessorKey: "interestStatus",
        cell: (l) => (
          <span className="text-caption text-muted-foreground">
            {l.interestStatus.replaceAll("_", " ")}
          </span>
        ),
      },
    ],
    [currency, fx, isVi],
  );

  const earnInterestColumns = useMemo<ColumnDef<GateEarnInterestRecord>[]>(
    () => [
      {
        id: "createTime",
        header: isVi ? "Thời Gian (ISO)" : "Date / Time",
        accessorKey: "createTime",
        sortable: true,
        cell: (r) => (
          <span className="font-mono text-micro text-muted-foreground whitespace-nowrap">
            {formatDateTime(r.createTime)}
          </span>
        ),
      },
      {
        id: "currency",
        header: isVi ? "Đồng" : "Asset",
        accessorKey: "currency",
        sortable: true,
        cell: (r) => <span className="font-semibold text-xs">{r.currency}</span>,
      },
      {
        id: "interest",
        header: isVi ? "Tiền Lãi" : "Interest",
        accessorKey: "interest",
        sortable: true,
        align: "right",
        cell: (r) => (
          <span className="text-[var(--success)]">+{r.interest.toFixed(8)}</span>
        ),
      },
      {
        id: "actualRate",
        header: isVi ? "Lãi Suất Giờ" : "Hourly Rate",
        accessorKey: "actualRate",
        sortable: true,
        align: "right",
        cell: (r) => (
          <span className="text-muted-foreground">{(r.actualRate * 100).toFixed(5)}%</span>
        ),
      },
    ],
    [isVi],
  );

  const spotColumns = useMemo<ColumnDef<GateSpotBalance>[]>(
    () => [
      {
        id: "currency",
        header: isVi ? "Đồng" : "Asset",
        accessorKey: "currency",
        sortable: true,
        cell: (b) => <span className="font-semibold text-xs">{b.currency}</span>,
      },
      {
        id: "available",
        header: isVi ? "Khả Dụng" : "Available",
        accessorKey: "available",
        sortable: true,
        align: "right",
        cell: (b) => (
          <span>{b.available < 0.001 ? b.available.toExponential(2) : b.available.toFixed(6)}</span>
        ),
      },
      {
        id: "locked",
        header: isVi ? "Đang Khóa" : "Locked",
        accessorKey: "locked",
        sortable: true,
        align: "right",
        cell: (b) => (
          <span className="text-muted-foreground">{b.locked > 0 ? b.locked.toFixed(6) : "0"}</span>
        ),
      },
      {
        id: "priceUsdt",
        header: isVi ? "Giá (USDT)" : "Price",
        accessorKey: "priceUsdt",
        sortable: true,
        align: "right",
        cell: (b) => (
          <span className="text-muted-foreground">
            {b.priceUsdt > 0 ? `$${b.priceUsdt.toFixed(4)}` : "—"}
          </span>
        ),
      },
      {
        id: "valueUsdt",
        header: isVi ? "Giá Trị" : "Value",
        accessorKey: "valueUsdt",
        sortable: true,
        align: "right",
        cell: (b) => (
          <span className="font-medium">
            {formatMoney(b.valueUsdt, currency, fx, {
              decimals: currency === "USDT" ? 4 : undefined,
            })}
          </span>
        ),
      },
    ],
    [currency, fx, isVi],
  );

  const transferColumns = useMemo<ColumnDef<GateTransferRecord>[]>(
    () => [
      {
        id: "timestamp",
        header: isVi ? "Thời Gian (ISO)" : "Date / Time",
        accessorKey: "timestamp",
        sortable: true,
        cell: (tr) => (
          <span className="font-mono text-micro text-muted-foreground whitespace-nowrap">
            {formatDateTime(tr.timestamp)}
          </span>
        ),
      },
      {
        id: "kind",
        header: isVi ? "Loại" : "Kind",
        accessorKey: "kind",
        sortable: true,
        cell: (tr) => (
          <Badge size="sm" variant={tr.kind === "deposit" ? "success" : "warning"}>
            {tr.kind === "deposit" ? "DEPOSIT" : "WITHDRAW"}
          </Badge>
        ),
      },
      {
        id: "currency",
        header: isVi ? "Đồng" : "Asset",
        accessorKey: "currency",
        sortable: true,
        cell: (tr) => <span className="font-semibold text-xs">{tr.currency}</span>,
      },
      {
        id: "chain",
        header: isVi ? "Mạng" : "Chain",
        accessorKey: "chain",
        cell: (tr) => <span className="font-mono text-micro">{tr.chain || "—"}</span>,
      },
      {
        id: "amount",
        header: isVi ? "Số Lượng" : "Amount",
        accessorKey: "amount",
        sortable: true,
        align: "right",
        cell: (tr) => <span>{tr.amount}</span>,
      },
      {
        id: "status",
        header: isVi ? "Trạng Thái" : "Status",
        accessorKey: "status",
        cell: (tr) => (
          <span className="text-caption text-muted-foreground">
            {tr.status}
          </span>
        ),
      },
    ],
    [isVi],
  );

  return (
    <Card className="flex flex-col min-h-0 lg:flex-1 lg:h-full overflow-hidden rounded-2xl p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex size-7 items-center justify-center rounded-lg bg-secondary text-foreground shrink-0">
            <CoinsIcon className="size-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              {isVi ? "Simple Earn, Spot & Ví Tài Khoản" : "Simple Earn, Spot & Account Wallets"}
            </h3>
            <p className="text-micro text-muted-foreground">
              {`Simple Earn ${formatMoney(snapshot.metrics.earnTotalUsdt, currency, fx)}, Spot ${formatMoney(snapshot.metrics.spotTotalUsdt, currency, fx)}, Futures ${formatMoney(snapshot.metrics.futuresTotalUsdt, currency, fx)}`}
            </p>
          </div>
        </div>
        {snapshot.feeInfo && (
          <Badge size="sm" variant="secondary" className="font-mono shrink-0">
            Maker {(snapshot.feeInfo.makerFee * 100).toFixed(2)}% / Taker{" "}
            {(snapshot.feeInfo.takerFee * 100).toFixed(2)}%
          </Badge>
        )}
      </div>

      <Tabs defaultValue="earn" variant="underline" className="flex-1 min-h-0 gap-2">
        <Tabs.List className="shrink-0 max-md:w-full max-md:justify-between max-md:gap-0">
          <Tabs.Trigger className="max-md:px-1 max-md:text-micro max-md:h-10" value="earn">
            <span className="hidden md:inline">Simple </span>Earn
            <Tabs.Badge className="max-md:hidden">{snapshot.earnLends.length}</Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger className="max-md:px-1 max-md:text-micro max-md:h-10" value="spot">
            Spot<span className="hidden md:inline"> &amp; Dust</span>
            <Tabs.Badge className="max-md:hidden">{snapshot.spotBalances.length}</Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger className="max-md:px-1 max-md:text-micro max-md:h-10" value="fees">
            {isVi ? "Nạp/Rút" : "Transfers"}<span className="hidden md:inline">{isVi ? " & phí" : " & Fees"}</span>
            <Tabs.Badge className="max-md:hidden">{transfers.length}</Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger className="max-md:px-1 max-md:text-micro max-md:h-10" value="derivatives">Futures<span className="hidden md:inline"> / Unified / CFD</span></Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content
          value="earn"
          className="flex-1 min-h-0 flex flex-col overflow-hidden [&[hidden]]:hidden"
        >
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 flex-1 min-h-0">
            <div className="lg:col-span-5 flex flex-col min-h-0 gap-1">
              <div className="text-micro font-medium text-muted-foreground shrink-0">
                {isVi ? "Khoản Cho Vay Đang Chạy" : "Active Earn Lends"}
              </div>
              <TradingTable
                data={snapshot.earnLends}
                columns={earnLendColumns}
                compact={{ fields: ["currency", "valueUsdt"], below: 460, isVi }}
                rowKey={(l) => l.currency}
                defaultSort={{ field: "valueUsdt", direction: "desc" }}
                stickyHeader
                containerClassName="flex-1 min-h-0"
                emptyText={isVi ? "Chưa có khoản Simple Earn nào." : "No active Simple Earn lends."}
              />
            </div>

            <div className="lg:col-span-7 flex flex-col min-h-0 gap-1">
              <div className="text-micro font-medium text-muted-foreground shrink-0">
                {isVi ? "Lịch Sử Trả Lãi Gần Nhất" : "Recent Interest Payouts"}
              </div>
              <TradingTable
                data={snapshot.earnInterestRecords}
                columns={earnInterestColumns}
                compact={{ fields: ["currency", "interest"], below: 480, isVi }}
                rowKey={(r, idx) => `${r.createTime}-${r.currency}-${idx}`}
                defaultSort={{ field: "createTime", direction: "desc" }}
                stickyHeader
                containerClassName="flex-1 min-h-0"
                emptyText={isVi ? "Chưa có lịch sử trả lãi." : "No interest payouts yet."}
              />
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content
          value="spot"
          className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden [&[hidden]]:hidden"
        >
          <TradingTable
            data={snapshot.spotBalances}
            columns={spotColumns}
            compact={{ fields: ["currency", "valueUsdt"], below: 530, isVi }}
            rowKey={(b) => b.currency}
            defaultSort={{ field: "valueUsdt", direction: "desc" }}
            stickyHeader
            containerClassName="flex-1 min-h-0"
            emptyText={isVi ? "Ví Spot đang trống." : "Spot wallet is empty."}
          />

          {snapshot.smallBalances.length > 0 && (
            <div className="rounded-xl border border-border/70 bg-muted/20 p-2 shrink-0">
              <div className="mb-1 text-micro font-medium text-muted-foreground">
                {isVi
                  ? `Số Dư Bụi Có Thể Đổi Sang GT (${snapshot.smallBalances.length})`
                  : `Convertible Dust to GT (${snapshot.smallBalances.length})`}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {snapshot.smallBalances.map((d) => (
                  <Badge key={d.currency} size="sm" variant="outline" className="font-mono">
                    {d.currency}: ~${d.estimatedAsUsdt.toFixed(4)} ({d.convertibleToGt.toFixed(5)} GT)
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </Tabs.Content>

        <Tabs.Content
          value="fees"
          className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden [&[hidden]]:hidden"
        >
          {snapshot.feeInfo && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 shrink-0">
              <div className="rounded-xl border border-border/70 bg-muted/20 p-2">
                <div className="flex items-center gap-1 text-micro text-muted-foreground">
                  <ShieldCheckIcon className="size-3" /> UID
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                  {snapshot.feeInfo.userId}
                </div>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/20 p-2">
                <div className="flex items-center gap-1 text-micro text-muted-foreground">
                  <PercentIcon className="size-3" /> Spot Maker / Taker
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                  {(snapshot.feeInfo.makerFee * 100).toFixed(2)}% /{" "}
                  {(snapshot.feeInfo.takerFee * 100).toFixed(2)}%
                </div>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/20 p-2">
                <div className="flex items-center gap-1 text-micro text-muted-foreground">
                  <LayersIcon className="size-3" /> Futures Maker / Taker
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                  {(snapshot.feeInfo.futuresMakerFee * 100).toFixed(3)}% /{" "}
                  {(snapshot.feeInfo.futuresTakerFee * 100).toFixed(3)}%
                </div>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/20 p-2">
                <div className="text-micro text-muted-foreground">GT Fee Discount</div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                  {snapshot.feeInfo.gtDiscount
                    ? isVi
                      ? "Đang bật"
                      : "Enabled"
                    : isVi
                      ? "Chưa bật"
                      : "Off"}
                </div>
              </div>
            </div>
          )}

          <TradingTable
            data={transfers}
            columns={transferColumns}
            compact={{ fields: ["currency", "amount"], below: 630, isVi }}
            rowKey={(tr) => `${tr.kind}-${tr.id}`}
            defaultSort={{ field: "timestamp", direction: "desc" }}
            stickyHeader
            containerClassName="flex-1 min-h-0"
            emptyText={
              isVi
                ? "Chưa có giao dịch Nạp / Rút on-chain gần đây."
                : "No recent on-chain deposit/withdrawal records."
            }
          />
        </Tabs.Content>

        <Tabs.Content
          value="derivatives"
          className="flex-1 min-h-0 overflow-hidden [&[hidden]]:hidden"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Futures (USDT-M)</span>
                <ModuleBadge mod={snapshot.modules.futures} isVi={isVi} />
              </div>
              {snapshot.futures ? (
                <div className="space-y-0.5 font-mono text-xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span>Total: {formatMoney(snapshot.futures.total, currency, fx)}</span>
                    <span>Avail: {formatMoney(snapshot.futures.available, currency, fx)}</span>
                  </div>
                  <div className="text-muted-foreground">
                    Open positions: {snapshot.futures.openPositionsCount}
                  </div>
                </div>
              ) : (
                <p className="text-micro text-muted-foreground">
                  {isVi
                    ? "Tự động hiển thị số dư & vị thế khi bạn chuyển vốn sang ví Futures."
                    : "Automatically populates once Futures wallet is funded."}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Unified Account</span>
                <ModuleBadge mod={snapshot.modules.unified} isVi={isVi} />
              </div>
              {snapshot.unified ? (
                <div className="font-mono text-xs">
                  Equity: {formatMoney(snapshot.unified.totalEquityUsdt ?? 0, currency, fx)}
                </div>
              ) : (
                <p className="text-micro text-muted-foreground">
                  {isVi
                    ? `Chế độ hiện tại: ${snapshot.unifiedMode.toUpperCase()}.`
                    : `Current mode: ${snapshot.unifiedMode.toUpperCase()}.`}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">TradFi CFD / MT5</span>
                <ModuleBadge mod={snapshot.modules.tradfi} isVi={isVi} />
              </div>
              {snapshot.tradfiAssets ? (
                <pre className="max-h-20 overflow-auto font-mono text-micro text-muted-foreground">
                  {JSON.stringify(snapshot.tradfiAssets)}
                </pre>
              ) : (
                <p className="text-micro text-muted-foreground">
                  {isVi
                    ? "Tự động hiển thị nếu tài khoản kích hoạt Gate TradFi CFD."
                    : "Automatically populates if Gate TradFi CFD is activated."}
                </p>
              )}
            </div>
          </div>
        </Tabs.Content>
      </Tabs>
    </Card>
  );
}
