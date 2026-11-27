"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  CheckIcon,
  ChevronDownIcon,
  CoinsIcon,
  DownloadIcon,
  KeyRoundIcon,
  LandmarkIcon,
  LayoutGridIcon,
  RadioIcon,
  RefreshCwIcon,
  SendIcon,
  Settings2Icon,
  WifiOffIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Menu } from "@/components/panelui/menu";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildGateEarnInterestCsv,
  buildGateOrdersCsv,
  buildGatePositionsCsv,
  buildGateTransactionsCsv,
  downloadCsv,
} from "@/lib/gate/csv-export";
import { formatDateTime } from "@/lib/gate/format";
import type { DisplayCurrency } from "@/lib/gate/types";
import { useGateAccount, type GateRefreshInterval } from "@/lib/gate/use-gate-account";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { GateChartsRow } from "./gate-charts-row";
import { GateConfigDialog } from "./gate-config-dialog";
import { GateCryptoEarnPanel } from "./gate-crypto-earn-panel";
import { GateKpiStrip } from "./gate-kpi-strip";
import { GateOverviewBottomRow } from "./gate-overview-bottom-row";
import { GateStocksPanel } from "./gate-stocks-panel";

type GateViewTab = "overview" | "stocks" | "wallets";

function parseGateSubtab(searchStr: string): GateViewTab {
  const sub = new URLSearchParams(searchStr).get("subtab");
  if (sub === "stocks") return "stocks";
  if (sub === "wallets") return "wallets";
  return "overview";
}

export function GateFinanceDashboard() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();

  const {
    configured,
    configStatus,
    snapshot,
    history,
    fx,
    stale,
    loading,
    refreshing,
    error,
    range,
    setRange,
    currency,
    setCurrency,
    refreshSec,
    setRefreshSec,
    refresh,
    saveConfig,
    sendTelegramReport,
  } = useGateAccount();

  const [activeView, setActiveView] = useState<GateViewTab>(() =>
    parseGateSubtab(location.searchStr),
  );
  const [configOpen, setConfigOpen] = useState(false);
  const [sendingTelegram, setSendingTelegram] = useState(false);

  useEffect(() => {
    setActiveView(parseGateSubtab(location.searchStr));
  }, [location.searchStr]);

  const handleSelectView = useCallback(
    (view: GateViewTab) => {
      setActiveView(view);
      navigate({
        to: (location.pathname || "/portfolio") as any,
        search: ((prev: Record<string, unknown>) => {
          const next = { ...prev, tab: "gate" };
          if (view === "overview") delete (next as Record<string, unknown>).subtab;
          else (next as Record<string, unknown>).subtab = view;
          return next;
        }) as any,
        replace: true,
      });
    },
    [location.pathname, navigate],
  );

  const handleTelegram = async () => {
    setSendingTelegram(true);
    try {
      const msg = await sendTelegramReport();
      toast.success(msg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Telegram send failed");
    } finally {
      setSendingTelegram(false);
    }
  };

  const handleExport = (kind: "positions" | "orders" | "transactions" | "earn") => {
    if (!snapshot) return;
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === "positions") {
      downloadCsv(`gate-stocks-positions-${stamp}.csv`, buildGatePositionsCsv(snapshot));
    } else if (kind === "orders") {
      downloadCsv(`gate-stocks-orders-${stamp}.csv`, buildGateOrdersCsv(snapshot));
    } else if (kind === "transactions") {
      downloadCsv(`gate-stocks-transactions-${stamp}.csv`, buildGateTransactionsCsv(snapshot));
    } else {
      downloadCsv(`gate-earn-interest-${stamp}.csv`, buildGateEarnInterestCsv(snapshot));
    }
    toast.success(isVi ? "Đã xuất tệp CSV." : "CSV exported.");
  };

  const viewTabs = useMemo(
    () => [
      {
        id: "overview" as const,
        label: isVi ? "Tổng quan" : "Overview",
        icon: LayoutGridIcon,
        count: undefined as number | undefined,
      },
      {
        id: "stocks" as const,
        label: "Stocks / ETF",
        icon: LandmarkIcon,
        count: snapshot?.stockPositions.length,
      },
      {
        id: "wallets" as const,
        label: isVi ? "Earn & Spot" : "Earn & Spot",
        icon: CoinsIcon,
        count: snapshot ? snapshot.earnLends.length + snapshot.spotBalances.length : undefined,
      },
    ],
    [isVi, snapshot],
  );

  return (
    <div className="flex flex-col gap-1.5 min-w-0 lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden">
      {/* Unified Zero-Scroll Cockpit Toolbar */}
      <div className="flex flex-col gap-1.5 pb-1.5 border-b border-border/80 min-w-0 shrink-0 md:flex-row md:items-center md:justify-between">
        {/* Left: View Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <div
            role="group"
            aria-label={isVi ? "Chế độ xem tài khoản Gate" : "Gate account views"}
            className="flex flex-wrap items-center gap-0.5 rounded-xl border border-border/60 bg-muted/50 dark:bg-white/[0.03] p-0.5 w-full md:w-auto"
          >
            {viewTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeView === tab.id;
              return (
                <Button
                  key={tab.id}
                  type="button"
                  variant="ghost"
                  size="xs"
                  aria-pressed={isActive}
                  onClick={() => handleSelectView(tab.id)}
                  className={cn(
                    "h-7 gap-1.5 px-2 text-caption select-none shrink-0 rounded-lg border transition-colors touch-manipulation",
                    isActive
                      ? "border-primary/40 bg-primary/15 text-primary font-semibold shadow-xs hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                      : "border-transparent text-muted-foreground font-medium hover:not-disabled:text-foreground hover:not-disabled:bg-background/70 dark:hover:not-disabled:bg-white/[0.06]",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-micro font-mono leading-none tabular-nums",
                        isActive
                          ? "bg-primary/20 text-primary font-semibold"
                          : "bg-background/60 text-muted-foreground",
                      )}
                    >
                      <RollingNumber
                        value={tab.count}
                        format={{ maximumFractionDigits: 0 }}
                        duration={240}
                      />
                    </span>
                  )}
                </Button>
              );
            })}
          </div>

          {snapshot && (
            <span className="hidden xl:inline font-mono text-micro text-muted-foreground tabular-nums">
              {formatDateTime(snapshot.fetchedAt)}
              {fx && (
                <>
                  {" · "}BTC ${Math.round(fx.btcUsdt).toLocaleString("en-US")}
                  {" · "}VND {Math.round(fx.usdVnd).toLocaleString("en-US")}
                </>
              )}
            </span>
          )}
        </div>

        {/* Right: Live status + Currency + Refresh + CSV + Telegram + API Key */}
        <div className="flex flex-wrap items-center gap-1 shrink-0">
          {/* Live / Auto-Refresh Menu */}
          <Menu>
            <Menu.Trigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className={cn(
                    "h-7 text-micro font-mono gap-1.5",
                    configured && !stale
                      ? "border-bull/30 bg-bull/10 text-bull hover:not-disabled:bg-bull/15"
                      : stale
                        ? "border-warning/30 bg-warning/10 text-warning"
                        : "text-muted-foreground",
                  )}
                />
              }
            >
              {!configured ? (
                <WifiOffIcon className="size-3" />
              ) : stale ? (
                <RadioIcon className="size-3" />
              ) : (
                <span className="size-1.5 rounded-full bg-bull animate-pulse" />
              )}
              <span className="font-semibold">
                {!configured ? "OFFLINE" : stale ? "STALE" : "LIVE"}
                {refreshSec > 0 ? ` · ${refreshSec}s` : ""}
              </span>
              <ChevronDownIcon className="size-3 opacity-65" />
            </Menu.Trigger>
            <Menu.Content align="end" className="w-44 font-mono text-caption">
              <Menu.Group>
                <Menu.GroupLabel className="font-sans text-micro text-muted-foreground font-semibold px-2 py-1.5">
                  {isVi ? "Tự động làm mới" : "Auto Refresh"}
                </Menu.GroupLabel>
                <Menu.Separator />
                {([0, 30, 60] as GateRefreshInterval[]).map((sec) => (
                  <Menu.Item
                    key={sec}
                    onClick={() => setRefreshSec(sec)}
                    className={cn(
                      "flex items-center justify-between px-2.5 py-1.5 cursor-pointer rounded-md text-caption",
                      refreshSec === sec && "font-bold text-primary bg-primary/10",
                    )}
                  >
                    <span>
                      {sec === 0
                        ? isVi
                          ? "Tắt (Thủ công)"
                          : "Off (Manual)"
                        : `${sec}s (${sec} ${isVi ? "giây" : "sec"})`}
                    </span>
                    {refreshSec === sec && <CheckIcon className="size-3.5 text-primary" />}
                  </Menu.Item>
                ))}
              </Menu.Group>
            </Menu.Content>
          </Menu>

          {/* Display Currency */}
          <div
            className="inline-flex items-center gap-0.5 rounded-lg border border-border/70 bg-muted/40 p-0.5"
            role="group"
            aria-label={isVi ? "Đơn vị hiển thị" : "Display currency"}
          >
            {(["USDT", "BTC", "VND"] as DisplayCurrency[]).map((c) => (
              <Button
                key={c}
                type="button"
                size="xs"
                variant={currency === c ? "default" : "ghost"}
                onClick={() => setCurrency(c)}
                className="h-6 font-mono text-micro px-1.5"
              >
                {c}
              </Button>
            ))}
          </div>

          <Button
            type="button"
            size="icon-xs"
            variant="outline"
            disabled={!configured || refreshing}
            onClick={() => void refresh()}
            className="size-7"
            title={isVi ? "Làm mới dữ liệu" : "Refresh data"}
            aria-label={isVi ? "Làm mới dữ liệu" : "Refresh data"}
          >
            <RefreshCwIcon className={cn("size-3.5", refreshing && "animate-spin text-primary")} />
          </Button>

          {snapshot && (
            <Menu>
              <Menu.Trigger render={<Button type="button" size="xs" variant="outline" className="h-7" />}>
                <DownloadIcon className="size-3.5" />
                CSV
              </Menu.Trigger>
              <Menu.Content align="end">
                <Menu.Item onClick={() => handleExport("positions")}>
                  {isVi ? "Vị thế Stocks / ETF" : "Stocks / ETF Positions"}
                </Menu.Item>
                <Menu.Item onClick={() => handleExport("orders")}>
                  {isVi ? "Lịch sử lệnh Stocks" : "Stocks Order History"}
                </Menu.Item>
                <Menu.Item onClick={() => handleExport("transactions")}>
                  {isVi ? "Dòng tiền & Cổ tức" : "Cashflow & Dividends"}
                </Menu.Item>
                <Menu.Item onClick={() => handleExport("earn")}>
                  {isVi ? "Lịch sử lãi Simple Earn" : "Simple Earn Interest"}
                </Menu.Item>
              </Menu.Content>
            </Menu>
          )}

          {snapshot && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="h-7"
              loading={sendingTelegram}
              onClick={() => void handleTelegram()}
            >
              <SendIcon className="size-3.5" />
              Telegram
            </Button>
          )}

          <Button
            type="button"
            size="xs"
            variant="secondary"
            className="h-7"
            onClick={() => setConfigOpen(true)}
          >
            <Settings2Icon className="size-3.5" />
            API Key
          </Button>
        </div>
      </div>

      {error && (
        <Alert tone="destructive" variant="plain" className="shrink-0">
          <Alert.Icon>
            <WifiOffIcon />
          </Alert.Icon>
          <Alert.Title className="text-xs">{isVi ? "Lỗi kết nối Gate.io" : "Gate.io Error"}</Alert.Title>
          <Alert.Description className="text-xs">{error}</Alert.Description>
        </Alert>
      )}

      {stale && snapshot?.staleReason && (
        <Alert tone="warning" variant="plain" className="shrink-0">
          <Alert.Description className="text-xs">
            {isVi
              ? `Đang hiển thị dữ liệu cache gần nhất do Gate API tạm gián đoạn (${snapshot.staleReason}).`
              : `Showing last cached snapshot due to temporary Gate API issue (${snapshot.staleReason}).`}
          </Alert.Description>
        </Alert>
      )}

      {loading && !snapshot ? (
        <div className="flex flex-col gap-2 lg:flex-1 lg:min-h-0">
          <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-4 shrink-0">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:flex-1 lg:min-h-0">
            <Skeleton className="h-64 lg:h-full rounded-2xl lg:col-span-5" />
            <Skeleton className="h-64 lg:h-full rounded-2xl lg:col-span-7" />
          </div>
        </div>
      ) : !configured || !snapshot ? (
        <Card className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed p-10 text-center shadow-none lg:flex-1">
          <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-foreground">
            <KeyRoundIcon className="size-5" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-sm font-semibold text-foreground">
              {isVi ? "Chưa kết nối tài khoản Gate.io" : "Gate.io Account Not Connected"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isVi
                ? "Nhập API Key & Secret (khuyến nghị Read-Only) để theo dõi Tổng NAV, Gate Stocks/ETF, cổ tức, Simple Earn và ví Spot theo thời gian thực."
                : "Enter a Read-Only Gate API Key & Secret to track Total NAV, Gate Stocks/ETF, dividends, Simple Earn, and Spot balances live."}
            </p>
          </div>
          <Button type="button" size="sm" onClick={() => setConfigOpen(true)}>
            <KeyRoundIcon />
            {isVi ? "Cấu hình Gate API Key" : "Configure Gate API Key"}
          </Button>
        </Card>
      ) : (
        <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
          {activeView === "overview" && (
            <>
              <GateKpiStrip snapshot={snapshot} fx={fx} currency={currency} compact />
              <GateChartsRow
                snapshot={snapshot}
                history={history}
                fx={fx}
                currency={currency}
                range={range}
                onRangeChange={setRange}
              />
              <GateOverviewBottomRow
                snapshot={snapshot}
                fx={fx}
                currency={currency}
                onNavigateView={handleSelectView}
              />
            </>
          )}
          {activeView === "stocks" && (
            <GateStocksPanel snapshot={snapshot} fx={fx} currency={currency} />
          )}
          {activeView === "wallets" && (
            <GateCryptoEarnPanel snapshot={snapshot} fx={fx} currency={currency} />
          )}
        </div>
      )}

      <GateConfigDialog
        open={configOpen}
        onOpenChange={setConfigOpen}
        configStatus={configStatus}
        onSave={saveConfig}
      />
    </div>
  );
}
