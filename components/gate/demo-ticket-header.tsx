"use client";

import {
  FileTextIcon,
  HistoryIcon,
  InfoIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  RulerIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Menu } from "@/components/panelui/menu";
import { Select } from "@/components/panelui/select";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";
import { DemoStatsDialog } from "@/components/gate/demo-stats-dialog";
import { formatDemoSymbol, leverage, type GateDemoMarket, type OrderSizeUnit } from "@/lib/gate/demo";
import { BalanceDialog, ResetAccountDialog, ClearHistoryDialog } from "./demo-account-dialogs";
import { ContractDetailsBody } from "./demo-contract-details";
import type { DemoTicketModel } from "./demo-desk";

export function DemoTicketHeader({ model }: { model: DemoTicketModel }) {
  const {
    symbol, demo, isFutures, isMarketOpen, vi, statusText, leverageItems, lev, locked, spec,
    setDetailsDialogOpen, sizeUnit, switchSizeUnit, unitLabel, setStatsDialogOpen,
    setBalanceDialogOpen, account, setClearHistoryDialogOpen, setResetDialogOpen, statsDialogOpen,
    data, balanceDialogOpen, clearHistoryDialogOpen, resetDialogOpen, detailsDialogOpen, quote,
    maximum, precision, price, hoursTz, setHoursTz, formatBoundary, boundaryTs,
  } = model;

  return (
    <>
      {/* Header: Symbol, Live Status, Leverage, Info, Options */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <strong className="shrink-0 font-mono text-heading font-bold tracking-tight text-foreground">
            {formatDemoSymbol(symbol)}
          </strong>
          <span
            title={isMarketOpen ? (vi ? "Mở" : "Open") : statusText}
            className={
              "inline-flex min-w-0 max-w-[132px] items-center gap-1 rounded-full px-1.5 py-0.5 text-micro font-medium leading-none " +
              (demo.offline
                ? "bg-warn/12 text-warn"
                : isMarketOpen
                  ? "bg-bull/12 text-bull"
                  : "bg-muted text-muted-foreground")
            }
          >
            <span
              aria-hidden="true"
              className={
                "size-1.5 shrink-0 rounded-full " +
                (demo.offline ? "bg-warn" : isMarketOpen ? "bg-bull" : "bg-muted-foreground")
              }
            />
            <span className="truncate">{isMarketOpen ? (vi ? "Mở" : "Open") : statusText}</span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Select
            items={leverageItems}
            value={String(lev)}
            disabled={locked || demo.pending || spec.leverages.length === 1}
            onValueChange={(v) => {
              if (v) {
                void demo.send({ action: "leverage", leverage: Number(v) });
              }
            }}
          >
            <Tooltip>
              <Tooltip.Trigger
                render={
                  <Select.Trigger
                    variant="pill"
                    size="sm"
                    aria-label={vi ? "Đòn bẩy hợp đồng" : "Contract leverage"}
                    className="h-7 gap-1 px-2 font-mono text-caption tabular-nums"
                  />
                }
              >
                <Select.Value />
              </Tooltip.Trigger>
              <Tooltip.Content variant="outline">
                {locked
                  ? vi
                    ? "Đóng lệnh trước khi đổi đòn bẩy"
                    : "Close orders before changing leverage"
                  : vi
                    ? "Đòn bẩy hợp đồng"
                    : "Contract leverage"}
              </Tooltip.Content>
            </Tooltip>
            <Select.Content align="end" alignItemWithTrigger={false}>
              <Select.Group>
                <Select.GroupLabel>
                  {vi ? "Chọn đòn bẩy" : "Select leverage"}
                </Select.GroupLabel>
                {spec.leverages.map((n) => (
                  <Select.Item
                    key={n}
                    value={String(n)}
                    className="font-mono tabular-nums"
                  >
                    1:{n}
                  </Select.Item>
                ))}
              </Select.Group>
            </Select.Content>
          </Select>

          <Tooltip>
            <Tooltip.Trigger
              render={
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={vi ? "Thông số hợp đồng" : "Contract details"}
                  onClick={() => setDetailsDialogOpen(true)}
                  className="text-muted-foreground hover:text-foreground"
                />
              }
            >
              <InfoIcon className="size-3.5" />
            </Tooltip.Trigger>
            <Tooltip.Content variant="outline">
              {vi ? `Thông số ${formatDemoSymbol(symbol)}` : `${formatDemoSymbol(symbol)} specs`}
            </Tooltip.Content>
          </Tooltip>

          <Menu>
            <Tooltip>
              <Tooltip.Trigger
                render={
                  <Menu.Trigger
                    render={
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        aria-label={vi ? "Tùy chọn demo" : "Demo options"}
                      />
                    }
                  />
                }
              >
                <MoreHorizontalIcon />
              </Tooltip.Trigger>
              <Tooltip.Content variant="outline">
                {vi ? "Tùy chọn hợp đồng & tài khoản" : "Contract & account menu"}
              </Tooltip.Content>
            </Tooltip>
            <Menu.Content align="end">
              <Menu.Item onClick={() => setDetailsDialogOpen(true)}>
                <FileTextIcon />
                {vi ? "Thông số hợp đồng" : "Contract details"}
              </Menu.Item>
              <Menu.Sub>
                <Menu.SubTrigger
                  end={
                    <Menu.Badge>
                      {sizeUnit === "lots"
                        ? "Lot"
                        : sizeUnit === "value"
                          ? "USD"
                          : "Cost"}
                    </Menu.Badge>
                  }
                >
                  <RulerIcon />
                  {vi ? "Đơn vị khối lượng" : "Order unit"}
                </Menu.SubTrigger>
                <Menu.SubContent>
                  <Menu.RadioGroup
                    value={sizeUnit}
                    onValueChange={(v) => switchSizeUnit(v as OrderSizeUnit)}
                  >
                    {(["lots", "value", "cost"] as const).map((u) => (
                      <Menu.RadioItem key={u} value={u}>
                        {unitLabel(u)}
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.SubContent>
              </Menu.Sub>
              <Menu.Separator />
              <Menu.Item onClick={() => setStatsDialogOpen(true)}>
                <TrendingUpIcon />
                {vi ? "Thống kê & Shadow Audit" : "Analytics & Shadow Audit"}
              </Menu.Item>
              <Menu.Item onClick={() => setBalanceDialogOpen(true)}>
                <WalletIcon />
                {vi ? "Cấu hình số dư demo" : "Configure demo balance"}
              </Menu.Item>
              <Menu.Item
                disabled={account.history.length === 0}
                onClick={() => setClearHistoryDialogOpen(true)}
              >
                <HistoryIcon />
                {vi ? "Xoá lịch sử trade" : "Reset trade history"}
              </Menu.Item>
              <Menu.Item
                variant="destructive"
                onClick={() => setResetDialogOpen(true)}
              >
                <RotateCcwIcon />
                {vi ? "Đặt lại tài khoản demo" : "Reset demo account"}
              </Menu.Item>
            </Menu.Content>
          </Menu>
        </div>
      </div>

      {/* Gate Demo Market Switcher: CFD vs Perpetual Futures */}
      <Tabs
        variant="segmented"
        value={demo.market}
        onValueChange={(next) => {
          if (next === "cfd" || next === "futures") {
            demo.setMarket(next as GateDemoMarket);
          }
        }}
        className="gap-0"
      >
        <Tabs.List
          aria-label={vi ? "Loại thị trường Gate Demo" : "Gate Demo market type"}
          className="grid w-full grid-cols-2 rounded-xl"
        >
          <Tabs.Trigger
            value="cfd"
            className="h-7 rounded-lg px-2 font-sans text-caption font-medium"
          >
            CFD (TradFi)
          </Tabs.Trigger>
          <Tabs.Trigger
            value="futures"
            className="h-7 rounded-lg px-2 font-sans text-caption font-medium"
          >
            Perps (24/7)
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs>

      {/* Dialogs */}
      <DemoStatsDialog
        open={statsDialogOpen}
        onOpenChange={setStatsDialogOpen}
        data={data}
        vi={vi}
      />
      <BalanceDialog
        open={balanceDialogOpen}
        onOpenChange={setBalanceDialogOpen}
        data={data}
        vi={vi}
      />
      <ClearHistoryDialog
        open={clearHistoryDialogOpen}
        onOpenChange={setClearHistoryDialogOpen}
        data={data}
        vi={vi}
      />
      <ResetAccountDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        data={data}
        vi={vi}
      />
      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <Dialog.Content
          variant="inset"
          size="md"
          aria-label={vi ? "Thông số hợp đồng" : "Contract details"}
          className="sm:max-w-[500px]"
        >
          <Dialog.Header
            title={`${vi ? "Thông số hợp đồng" : "Contract details"}: ${formatDemoSymbol(symbol)}`}
            description={
              isFutures
                ? "Gate USDT Perpetual"
                : quote?.category
                  ? `CFD (${quote.category})`
                  : "TradFi CFD"
            }
          />
          <Dialog.Body>
            <ContractDetailsBody
              spec={spec}
              quote={quote}
              maximum={maximum}
              precision={precision}
              price={price}
              hoursTz={hoursTz}
              setHoursTz={setHoursTz}
              formatBoundary={formatBoundary}
              boundaryTs={boundaryTs}
              vi={vi}
            />
          </Dialog.Body>
          <Dialog.Footer>
            <Dialog.Close render={<Button variant="secondary" />}>
              {vi ? "Đóng" : "Close"}
            </Dialog.Close>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>

    </>
  );
}
