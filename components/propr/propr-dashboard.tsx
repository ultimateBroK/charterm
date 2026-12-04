"use client";

import { useState } from "react";
import {
  ActivityIcon,
  KeyRoundIcon,
  LayersIcon,
  RadioIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  WifiOffIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/lib/i18n";
import { useProprAccount } from "@/lib/propr/use-propr-account";
import { cn } from "@/lib/utils";
import { ProprConfigDialog } from "./propr-config-dialog";
import { ProprKpiStrip } from "./propr-kpi-strip";
import { ProprOrderTicket } from "./propr-order-ticket";
import { ProprPositionsOrdersPanel } from "./propr-positions-orders-panel";

type ProprViewTab = "trade" | "history" | "rules";

export function ProprDashboard() {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const {
    configured,
    configStatus,
    snapshot,
    selectedAccountId,
    selectAccount,
    liveMarks,
    wsConnected,
    derivedPositions,
    derivedRisk,
    loading,
    refreshing,
    error,
    refresh,
    saveConfig,
    placeOrder,
    cancelOrder,
    closePosition,
    updateMargin,
  } = useProprAccount();

  const [view, setView] = useState<ProprViewTab>("trade");
  const [configOpen, setConfigOpen] = useState(false);
  const [liveArmed, setLiveArmed] = useState(false);

  const selectedAccount = snapshot?.selectedAccount ?? null;
  const accounts = snapshot?.accounts ?? [];

  if (loading && !snapshot) {
    return (
      <div className="space-y-2 p-2">
        <Skeleton className="h-11 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto lg:overflow-hidden">
      {/* Top Gateway Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card/70 px-3 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5">
            <LayersIcon className="size-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Propr Live
            </span>
          </div>

          <Badge size="sm" variant={wsConnected ? "success" : "secondary"} dot={wsConnected}>
            {wsConnected ? "WS ~4Hz" : "REST"}
          </Badge>

          {configStatus?.hasBuilderCode && (
            <Badge size="sm" variant="info">
              Builder · {configStatus.builderCodePreview}
            </Badge>
          )}

          {snapshot?.user?.profile?.username && (
            <span className="hidden sm:inline font-mono text-xs text-muted-foreground">
              @{snapshot.user.profile.username}
            </span>
          )}

          {/* Account Switcher */}
          {accounts.length > 0 && (
            <div className="flex items-center gap-1 overflow-x-auto">
              {accounts.map((acc) => {
                const active = acc.accountId === selectedAccountId;
                const isFunded = acc.kind !== "challenge";
                return (
                  <button
                    key={acc.accountId}
                    type="button"
                    onClick={() => void selectAccount(acc.accountId)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition-colors whitespace-nowrap",
                      active
                        ? "border-foreground bg-foreground/10 text-foreground font-semibold"
                        : "border-border/70 bg-muted/20 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "rounded px-1 py-0.2 font-mono text-[9px] uppercase",
                        isFunded
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-blue-500/20 text-blue-300",
                      )}
                    >
                      {isFunded ? "FUNDED" : "CHALLENGE"}
                    </span>
                    <span>{acc.label}</span>
                    <span className="font-mono text-[10px] opacity-80">
                      ${acc.balance.toFixed(0)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Sub-view tabs */}
          <div className="inline-flex rounded-lg border border-border/70 bg-muted/20 p-0.5">
            {(
              [
                { id: "trade", label: isVi ? "Tổng Quan & Lệnh" : "Trade" },
                { id: "history", label: isVi ? "Lịch Sử Khớp" : "Fills" },
                { id: "rules", label: isVi ? "Luật & Đòn Bẩy" : "Rules" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setView(t.id)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                  view === t.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={refreshing}
            onClick={() => void refresh({ force: true })}
          >
            <RefreshCwIcon className={cn("size-3.5", refreshing && "animate-spin")} />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setConfigOpen(true)}
          >
            <KeyRoundIcon className="size-3.5" />
            <span className="hidden sm:inline">{isVi ? "Cấu Hình" : "Config"}</span>
          </Button>
        </div>
      </div>

      {error && (
        <Alert tone="destructive" variant="plain" className="shrink-0">
          <Alert.Icon>
            <WifiOffIcon />
          </Alert.Icon>
          <Alert.Description className="text-xs">{error}</Alert.Description>
        </Alert>
      )}

      {!configured ? (
        <Card className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/80 bg-card/50 p-8 text-center">
          <RadioIcon className="size-8 text-muted-foreground" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">
              {isVi ? "Chưa Kết Nối Propr.xyz Live" : "Connect Propr.xyz Live Gateway"}
            </h3>
            <p className="max-w-md text-xs text-muted-foreground">
              {isVi
                ? "Nhập API Key (pk_live_...) và Builder Code (builder_...) để đồng bộ tài khoản Hyperliquid, theo dõi Daily Loss/Drawdown realtime và thực thi lệnh trực tiếp."
                : "Enter your Live API Key (pk_live_...) and Builder Code (builder_...) to sync Hyperliquid accounts, stream live marks, and execute orders."}
            </p>
          </div>
          <Button size="sm" onClick={() => setConfigOpen(true)}>
            <KeyRoundIcon className="size-3.5" />
            {isVi ? "Kết nối Propr Live" : "Connect Propr Live"}
          </Button>
        </Card>
      ) : (
        <>
          <ProprKpiStrip account={selectedAccount} risk={derivedRisk} />

          {view === "trade" && (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-12">
              <div className="flex min-h-0 flex-col lg:col-span-8">
                <ProprPositionsOrdersPanel
                  accountId={selectedAccountId}
                  positions={derivedPositions}
                  openOrders={snapshot?.openOrders ?? []}
                  trades={snapshot?.trades ?? []}
                  liveArmed={liveArmed}
                  onCancelOrder={cancelOrder}
                  onClosePosition={closePosition}
                  defaultSection="positions"
                />
              </div>
              <div className="lg:col-span-4 lg:overflow-auto">
                <ProprOrderTicket
                  account={selectedAccount}
                  leverageLimits={
                    snapshot?.leverageLimits ?? { defaults: {}, overrides: {} }
                  }
                  liveMarks={liveMarks}
                  liveArmed={liveArmed}
                  onLiveArmedChange={setLiveArmed}
                  onPlaceOrder={placeOrder}
                  onUpdateMargin={updateMargin}
                />
              </div>
            </div>
          )}

          {view === "history" && (
            <div className="flex min-h-0 flex-1 flex-col">
              <ProprPositionsOrdersPanel
                accountId={selectedAccountId}
                positions={derivedPositions}
                openOrders={snapshot?.openOrders ?? []}
                trades={snapshot?.trades ?? []}
                liveArmed={liveArmed}
                onCancelOrder={cancelOrder}
                onClosePosition={closePosition}
                defaultSection="trades"
              />
            </div>
          )}

          {view === "rules" && (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-auto lg:grid-cols-2">
              <Card className="rounded-xl border border-border/80 bg-card/70 p-3 shadow-none space-y-2.5">
                <div className="flex items-center gap-1.5 border-b border-border/60 pb-2">
                  <ShieldCheckIcon className="size-4 text-emerald-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    {isVi ? "Quy Tắc Tài Khoản Đang Chọn" : "Active Account Rules"}
                  </span>
                </div>
                {selectedAccount ? (
                  <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                    <div className="rounded-lg border border-border/60 bg-muted/15 p-2">
                      <div className="text-[10px] text-muted-foreground">Account ID</div>
                      <div className="truncate">{selectedAccount.accountId}</div>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-muted/15 p-2">
                      <div className="text-[10px] text-muted-foreground">Phase / Type</div>
                      <div>{selectedAccount.phaseName ?? selectedAccount.kind}</div>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-muted/15 p-2">
                      <div className="text-[10px] text-muted-foreground">Daily Loss Limit</div>
                      <div className="text-amber-400">
                        {selectedAccount.maxDailyLossPercent}% (Base $
                        {(derivedRisk?.dailyLossBase ?? 0).toFixed(2)})
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-muted/15 p-2">
                      <div className="text-[10px] text-muted-foreground">Max Drawdown</div>
                      <div className="text-rose-400">
                        {selectedAccount.maxDrawdownPercent}% ({selectedAccount.drawdownType})
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-muted/15 p-2">
                      <div className="text-[10px] text-muted-foreground">Profit Target</div>
                      <div className="text-emerald-400">
                        {selectedAccount.profitTargetPercent != null
                          ? `+${selectedAccount.profitTargetPercent}%`
                          : "None (Funded)"}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-muted/15 p-2">
                      <div className="text-[10px] text-muted-foreground">API Gateway Health</div>
                      <div className="text-emerald-400">
                        {snapshot?.health
                          ? Object.entries(snapshot.health)
                              .map(([k, v]) => `${k}:${v}`)
                              .join(" · ")
                          : "OK"}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No account loaded.</p>
                )}
              </Card>

              <Card className="rounded-xl border border-border/80 bg-card/70 p-3 shadow-none space-y-2.5">
                <div className="flex items-center gap-1.5 border-b border-border/60 pb-2">
                  <ActivityIcon className="size-4 text-blue-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    {isVi ? "Giới Hạn Đòn Bẩy Hiệu Lực" : "Effective Leverage Limits"}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  <div>
                    <div className="mb-1 text-[11px] text-muted-foreground">
                      {isVi ? "Mặc định theo nhóm tài sản" : "Category Defaults"}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(snapshot?.leverageLimits.defaults ?? {}).map(([cat, lev]) => (
                        <Badge key={cat} size="sm" variant="secondary">
                          {cat}: {lev}x
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] text-muted-foreground">
                      {isVi ? "Asset Overrides" : "Asset Overrides"}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(snapshot?.leverageLimits.overrides ?? {}).map(
                        ([sym, lev]) => (
                          <Badge key={sym} size="sm" variant="info">
                            {sym}: {lev}x
                          </Badge>
                        ),
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </>
      )}

      <ProprConfigDialog
        open={configOpen}
        onOpenChange={setConfigOpen}
        configStatus={configStatus}
        onSave={saveConfig}
      />
    </div>
  );
}
