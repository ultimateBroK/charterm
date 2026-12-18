"use client";

import React, { memo, useState, useCallback, useEffect } from "react";
import { WalletIcon } from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { GaugeTickFill, LinearGauge } from "@/components/gauge";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import {
  DEFAULT_RISK_GUARD_CONFIG,
  PROP_FIRM_MODELS,
  getFirmDisplayName,
  getPresetDisplayName,
  type RiskGuardConfig,
  type RiskPhaseId,
} from "@/lib/mt5/risk-calc";
import {
  saveRiskGuardConfigToStorage,
  saveRiskGuardConfigToServer,
} from "@/lib/mt5/risk-guard-storage";

export type AccountCockpitCardProps = {
  account: Mt5AccountSummary | null;
  risk?: RiskGuardCalculation | null;
  provider?: "mt5" | "propr";
  defaultCollapsed?: boolean;
};

export const AccountCockpitCard = memo(function AccountCockpitCard({
  account,
  risk,
  provider,
  defaultCollapsed = false,
}: AccountCockpitCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [isCollapsed, setIsCollapsed] = useState<boolean>(defaultCollapsed);

  useEffect(() => {
    try {
      const saved = getMigratedLocalStorageItem(
        "charterm:rail-card-account",
        "chat-lab:rail-card-account",
      );
      if (saved !== null) setIsCollapsed(saved === "true" || saved === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            "charterm:rail-card-account",
            next ? "true" : "false",
          );
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }, []);

  const isProprAccount =
    provider === "propr" ||
    Boolean(account?.broker?.toLowerCase().includes("propr"));

  const fallbackBalance = risk?.currentBalance ?? risk?.config?.initialBalance ?? 100000;
  const fallbackEquity = risk?.currentEquity ?? (risk ? fallbackBalance : 101250);
  const balance =
    account?.balance != null && Number.isFinite(Number(account.balance))
      ? Number(account.balance)
      : fallbackBalance;
  const equity =
    account?.equity != null && Number.isFinite(Number(account.equity))
      ? Number(account.equity)
      : fallbackEquity;
  const floating =
    account?.floatingProfit != null && !isNaN(Number(account.floatingProfit))
      ? Number(account.floatingProfit)
      : equity - balance;
  const margin =
    account?.margin != null && Number.isFinite(Number(account.margin))
      ? Number(account.margin)
      : 0;
  const freeMargin =
    account?.freeMargin != null && Number.isFinite(Number(account.freeMargin))
      ? Number(account.freeMargin)
      : Math.max(0, equity - margin);
  const marginLevel =
    account?.marginLevel != null &&
    Number.isFinite(Number(account.marginLevel)) &&
    Number(account.marginLevel) > 0
      ? Number(account.marginLevel)
      : margin > 0
        ? (equity / margin) * 100
        : 0;

  const floatingPct = balance > 0 ? (floating / balance) * 100 : 0;
  const marginUtilPct =
    equity > 0 ? Math.min(100, Math.max(0, (margin / equity) * 100)) : 0;

  const brokerName = account?.broker || account?.server || "Goat Funded Ltd.";

  // Prop Firm Phase & Model Recognition
  const currentPhase: RiskPhaseId =
    (risk?.config?.phase as RiskPhaseId) || "phase1";
  const isFunded = currentPhase === "funded";

  const phaseMeta: { label: string; shortLabel: string; variant: BadgeVariant } = (() => {
    switch (currentPhase) {
      case "phase1":
        return {
          label: isVi ? "Phase 1 · Đánh giá" : "Phase 1 · Evaluation",
          shortLabel: "P1",
          variant: "outline" as const,
        };
      case "phase2":
        return {
          label: isVi ? "Phase 2 · Xác minh" : "Phase 2 · Verification",
          shortLabel: "P2",
          variant: "outline" as const,
        };
      case "phase3":
        return {
          label: isVi ? "Phase 3 · Thử thách 3" : "Phase 3 · Challenge 3",
          shortLabel: "P3",
          variant: "outline" as const,
        };
      case "funded":
      default:
        return {
          label: isVi ? "Funded · Tài khoản thật" : "Funded · Live",
          shortLabel: "LIVE",
          variant: "secondary" as const,
        };
    }
  })();

  const firmName = isProprAccount
    ? account?.name || risk?.config?.presetName || "Propr Live"
    : risk?.brandTheme
      ? getFirmDisplayName(risk.brandTheme, isVi ? "vi" : "en")
      : (risk?.config?.firm ? risk.config.firm.toUpperCase() : "GOAT FUNDED");

  const modelDisplayName = risk?.selectedModel
    ? isVi
      ? risk.selectedModel.nameVi
      : risk.selectedModel.name
    : (risk ? getPresetDisplayName(risk, isVi ? "vi" : "en") : "") ||
      (isVi ? "2-Step Evaluation" : "2-Step Evaluation");

  const handleSwitchPhase = useCallback(
    (targetPhase: RiskPhaseId) => {
      const currentConfig = risk?.config || DEFAULT_RISK_GUARD_CONFIG;
      const activeModel =
        (currentConfig.modelId && PROP_FIRM_MODELS[currentConfig.modelId]) ||
        PROP_FIRM_MODELS["goat_2step_goat"];

      let targetPct = 0;
      if (targetPhase === "phase1") {
        targetPct = activeModel ? activeModel.profitTargetPhase1Percent : 10;
      } else if (targetPhase === "phase2") {
        targetPct = activeModel
          ? (activeModel.profitTargetPhase2Percent ??
            activeModel.profitTargetPhase1Percent)
          : 5;
      } else if (targetPhase === "phase3") {
        targetPct = activeModel
          ? (activeModel.profitTargetPhase3Percent ??
            activeModel.profitTargetPhase1Percent)
          : 5;
      } else {
        targetPct = 0;
      }

      const phaseLabel =
        targetPhase === "phase1"
          ? "Phase 1"
          : targetPhase === "phase2"
            ? "Phase 2"
            : targetPhase === "phase3"
              ? "Phase 3"
              : "Funded";

      const updatedConfig: RiskGuardConfig = {
        ...currentConfig,
        phase: targetPhase,
        profitTargetPercent: targetPct,
        presetName: `${activeModel?.name || currentConfig.firm} · ${phaseLabel}`,
        customProfitTargetAmount: null,
        customProfitTargetPercent: null,
      };

      saveRiskGuardConfigToStorage(updatedConfig, account?.login);
      saveRiskGuardConfigToServer(updatedConfig, account?.login).catch(
        () => {},
      );
    },
    [risk?.config, account?.login],
  );

  const totalSteps = risk?.selectedModel?.totalSteps ?? 2;
  const availablePhases: { id: RiskPhaseId; label: string; tooltip: string }[] =
    [
      {
        id: "phase1",
        label: "P1",
        tooltip: isVi
          ? "Phase 1 · Đánh giá (Evaluation)"
          : "Phase 1 · Evaluation",
      },
      ...(totalSteps >= 2
        ? [
            {
              id: "phase2" as RiskPhaseId,
              label: "P2",
              tooltip: isVi
                ? "Phase 2 · Xác minh (Verification)"
                : "Phase 2 · Verification",
            },
          ]
        : []),
      ...(totalSteps >= 3 || currentPhase === "phase3"
        ? [
            {
              id: "phase3" as RiskPhaseId,
              label: "P3",
              tooltip: isVi ? "Phase 3 · Thử thách 3" : "Phase 3 · Challenge 3",
            },
          ]
        : []),
      {
        id: "funded",
        label: "Funded",
        tooltip: isVi
          ? "Funded · Tài khoản thật (Live / Cấp vốn)"
          : "Funded · Live Account",
      },
    ];

  return (
    <section className="flex flex-col gap-1.5 p-2 text-card-foreground">
      {/* Avionics Bay 01 Header — index chip + title + broker inline + LIVE + chevron */}
      <div className="flex items-center justify-between gap-1.5 text-micro text-muted-foreground font-semibold min-h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-micro font-bold px-1 py-0.5 rounded bg-muted/60 border border-border-subtle text-muted-foreground leading-none shrink-0">
            01
          </span>
          <WalletIcon className="size-3.5 text-muted-foreground shrink-0" />
          <span className="uppercase tracking-wide whitespace-nowrap">
            {isVi ? "Tài Khoản" : "Account"}
          </span>
          <span
            className="normal-case font-normal text-micro text-muted-foreground/85 truncate"
            title={brokerName}
          >
            · {brokerName}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {account?.isLive ? (
            <Badge
              variant="success"
              size="sm"
              dot
              title={isProprAccount ? "Propr Live (Hyperliquid)" : "MT5 WebSocket/Polling Active"}
              className="font-semibold"
            >
              LIVE
            </Badge>
          ) : (
            <Badge
              variant="outline"
              size="sm"
              title={
                account
                  ? isProprAccount
                    ? "Propr Read-Only Feed"
                    : "MT5 Demo / Evaluation Feed"
                  : "Offline (Preview Fallback)"
              }
              className="font-mono font-semibold text-muted-foreground"
            >
              {account ? "DEMO" : "SIM"}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapse}
            aria-expanded={!isCollapsed}
            className="size-5 text-muted-foreground transition-colors duration-150"
            title={
              isCollapsed
                ? isVi
                  ? "Mở rộng"
                  : "Expand"
                : isVi
                  ? "Thu gọn"
                  : "Collapse"
            }
            aria-label={
              isCollapsed
                ? isVi
                  ? "Mở rộng khối tài khoản"
                  : "Expand account block"
                : isVi
                  ? "Thu gọn khối tài khoản"
                  : "Collapse account block"
            }
          >
            <ToggleChevron open={!isCollapsed} className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Primary Machined Equity Readout Well */}
      <div className={cn("rounded-xl p-2 flex flex-col gap-1.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.3)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]", FROSTED_PANEL_SUBCARD)}>
        <div className="flex items-end justify-between gap-2">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-micro font-medium text-muted-foreground leading-none whitespace-nowrap">
              {isVi ? "Vốn thực" : "Equity"}
            </span>
            <span className="text-kpi-hero leading-none font-bold font-mono tracking-tight text-foreground tabular-nums whitespace-nowrap">
              <RollingNumber value={equity} format={{ style: "currency", currency: "USD" }} />
            </span>
          </div>

          <div
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono font-semibold tabular-nums border shrink-0 whitespace-nowrap",
              floating > 0
                ? "text-bull bg-bull/12 border-bull/25"
                : floating < 0
                  ? "text-bear bg-bear/12 border-bear/25"
                  : "text-muted-foreground bg-muted/25 border-border-subtle",
            )}
            title={
              isVi
                ? "Lãi / Lỗ tạm tính của các vị thế đang mở"
                : "Floating PnL of open positions"
            }
          >
            {floating !== 0 && (
              <span className="text-micro leading-none" aria-hidden="true">
                {floating > 0 ? "▲" : "▼"}
              </span>
            )}
            <RollingNumber
              value={floating}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero" }}
            />
            <span className="text-micro opacity-85">
              {Math.abs(floatingPct) < 0.05 ? (
                "(0.0%)"
              ) : (
                <span className="inline-flex items-baseline">
                  <span>(</span>
                  <RollingNumber
                    value={floatingPct / 100}
                    format={{
                      style: "percent",
                      signDisplay: "exceptZero",
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    }}
                  />
                  <span>)</span>
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Integrated Prop Firm & Phase Console */}
        <div className="flex flex-col gap-1 pt-1.5 border-t border-border-subtle">
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-semibold text-foreground text-xs leading-tight"
              title={`${firmName} · ${modelDisplayName}`}
            >
              {firmName}
            </span>
            <Badge variant={phaseMeta.variant} size="sm" className="font-semibold shrink-0">
              {phaseMeta.label}
            </Badge>
          </div>

          {!isProprAccount && (
            <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-border-subtle/70">
              <span className="text-micro font-semibold text-muted-foreground shrink-0">
                {isVi ? "Chuyển Phase:" : "Phase:"}
              </span>
              <ButtonGroup aria-label={isVi ? "Chuyển Phase" : "Switch Phase"}>
                {availablePhases.map((p) => {
                  const isActive = currentPhase === p.id;
                  return (
                    <Button
                      key={p.id}
                      variant={isActive ? "secondary" : "ghost"}
                      size="xs"
                      aria-pressed={isActive}
                      data-active={isActive || undefined}
                      onClick={() => handleSwitchPhase(p.id)}
                      title={p.tooltip}
                      className={cn(
                        "h-5.5 px-2 text-micro font-semibold whitespace-nowrap",
                        isActive
                          ? p.id === "phase1"
                            ? "text-info"
                            : p.id === "phase2"
                              ? "text-warn"
                              : p.id === "phase3"
                                ? "text-primary"
                                : "text-bull"
                          : "text-muted-foreground hover:not-disabled:text-foreground",
                      )}
                    >
                      {p.label}
                    </Button>
                  );
                })}
              </ButtonGroup>
            </div>
          )}
        </div>
      </div>

      <CollapsibleContent open={!isCollapsed} keepMountedAfterOpen innerClassName="flex flex-col gap-1.5">
          {/* Compact Recessed 2x2 Hairline Ledger — stacked label/value so VN labels + 6-figure balances never clip */}
          <div className={cn("grid grid-cols-2 rounded-xl divide-x divide-border-subtle dark:divide-white/[0.08] text-xs overflow-hidden", FROSTED_PANEL_SUBCARD)}>
            <div className="flex flex-col divide-y divide-border-subtle dark:divide-white/[0.08] min-w-0">
              <div className="flex flex-col gap-0.5 px-2 py-1.5 min-w-0">
                <span className="text-muted-foreground text-micro leading-tight whitespace-nowrap">
                  {isVi ? "Số dư (Balance)" : "Balance"}
                </span>
                <span className="font-mono font-semibold tabular-nums text-xs leading-tight text-foreground whitespace-nowrap">
                  <RollingNumber value={balance} format={{ style: "currency", currency: "USD" }} />
                </span>
              </div>
              <div className="flex flex-col gap-0.5 px-2 py-1.5 min-w-0">
                <span className="text-muted-foreground text-micro leading-tight whitespace-nowrap">
                  {isVi ? "Ký quỹ khả dụng" : "Free Margin"}
                </span>
                <span className="font-mono font-semibold tabular-nums text-xs leading-tight text-foreground whitespace-nowrap">
                  <RollingNumber value={freeMargin} format={{ style: "currency", currency: "USD" }} />
                </span>
              </div>
            </div>

            <div className="flex flex-col divide-y divide-border-subtle min-w-0">
              <div className="flex flex-col gap-0.5 px-2 py-1.5 min-w-0">
                <span className="text-muted-foreground text-micro leading-tight whitespace-nowrap">
                  {isVi ? "Ký quỹ đã dùng" : "Used Margin"}
                </span>
                <span className="font-mono font-semibold tabular-nums text-xs leading-tight text-foreground whitespace-nowrap">
                  <RollingNumber value={margin} format={{ style: "currency", currency: "USD" }} />
                </span>
              </div>
              <div className="flex flex-col gap-0.5 px-2 py-1.5 min-w-0">
                <span className="text-muted-foreground text-micro leading-tight whitespace-nowrap">
                  {isVi ? "Tỷ lệ ký quỹ" : "Margin Level"}
                </span>
                <span
                  className={cn(
                    "font-semibold text-xs leading-tight whitespace-nowrap inline-flex items-center gap-1.5",
                    margin === 0
                      ? "text-foreground"
                      : marginLevel > 300
                        ? "text-foreground"
                        : marginLevel > 150
                          ? "text-warn"
                          : "text-bear",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full shrink-0",
                      margin === 0
                        ? "bg-muted-foreground/60"
                        : marginLevel > 300
                          ? "bg-bull"
                          : marginLevel > 150
                            ? "bg-warn"
                            : "bg-bear",
                    )}
                    aria-hidden="true"
                  />
                  {margin === 0 ? (
                    <>
                      <span className="font-mono tabular-nums">100%</span>{" "}
                      {isVi ? "An toàn" : "Safe"}
                    </>
                  ) : (
                    <RollingNumber
                      value={marginLevel / 100}
                      format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                      className="font-mono tabular-nums"
                    />
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Avionics Segmented Linear Margin Load Gauge */}
          <div className="flex flex-col gap-1 px-2 py-1.5 rounded-lg bg-muted/20 border border-border-subtle">
            <div className="flex items-center justify-between text-micro">
              <span className="text-muted-foreground font-medium whitespace-nowrap">
                {isVi ? "Sử dụng ký quỹ:" : "Margin Util:"}
              </span>
              <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
                <span className="font-mono tabular-nums font-semibold text-foreground">
                  <RollingNumber
                    value={marginUtilPct / 100}
                    format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                  />
                </span>
                <span
                  className={cn(
                    "text-micro font-medium",
                    marginUtilPct <= 0
                      ? "text-muted-foreground"
                      : marginUtilPct < 30
                        ? "text-foreground/85"
                        : marginUtilPct < 70
                          ? "text-warn"
                          : "text-bear",
                  )}
                >
                  {marginUtilPct < 30
                    ? isVi
                      ? "· An toàn"
                      : "· Safe"
                    : marginUtilPct < 70
                      ? isVi
                        ? "· Cảnh báo"
                        : "· Warning"
                      : isVi
                        ? "· Nguy hiểm"
                        : "· Danger"}
                </span>
              </div>
            </div>

            <LinearGauge
              value={marginUtilPct}
              min={0}
              max={100}
              orientation="horizontal"
              length={280}
              padding={{ top: 7, right: 4, bottom: 7, left: 4 }}
              className="w-full h-3.5"
              aria-label={isVi ? "Mức sử dụng ký quỹ" : "Margin utilization"}
            >
              <GaugeTickFill
                count={28}
                length={9}
                litLength={12}
                width={4.5}
                cap="round"
                color={(v) =>
                  marginUtilPct <= 0
                    ? "color-mix(in oklab, var(--muted-foreground) 18%, transparent)"
                    : v < 30
                      ? "var(--bull)"
                      : v < 70
                        ? "var(--warn)"
                        : "var(--bear)"
                }
                dimColor="color-mix(in oklab, var(--muted-foreground) 18%, transparent)"
              />
            </LinearGauge>
          </div>
      </CollapsibleContent>
    </section>
  );
});
