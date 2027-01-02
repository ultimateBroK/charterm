"use client";

import { selectRiskPhase } from "@charterm/risk";
import React, { memo, useState, useCallback, useEffect, useRef } from "react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import {
  DEFAULT_RISK_GUARD_CONFIG,
  getFirmDisplayName,
  getPresetDisplayName,
  type RiskPhaseId,
} from "@/lib/mt5/risk-calc";
import {
  saveRiskGuardConfigToStorage,
  saveRiskGuardConfigToServerDetailed,
} from "@/lib/mt5/risk-guard-storage";
import { SaveStatusBadge, type SaveStatus } from "@/components/ui/save-status-badge";
import { deskToast } from "@/lib/ui/toaster";

export type AccountCockpitCardProps = {
  account: Mt5AccountSummary | null;
  risk?: RiskGuardCalculation | null;
  provider?: "mt5" | "propr";
  defaultCollapsed?: boolean;
  firmLabel?: string;
  metaLabel?: string;
  headerAction?: React.ReactNode;
  consoleBadges?: React.ReactNode;
};

export const AccountCockpitCard = memo(function AccountCockpitCard({
  account,
  risk,
  provider,
  defaultCollapsed = false,
  firmLabel,
  metaLabel,
  headerAction,
  consoleBadges,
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

  const phaseMeta: { label: string; shortLabel: string; variant: BadgeVariant } = (() => {
    switch (currentPhase) {
      case "phase1":
        return {
          label: isVi ? "Phase 1: Đánh giá" : "Phase 1: Evaluation",
          shortLabel: "P1",
          variant: "outline" as const,
        };
      case "phase2":
        return {
          label: isVi ? "Phase 2: Xác minh" : "Phase 2: Verification",
          shortLabel: "P2",
          variant: "outline" as const,
        };
      case "phase3":
        return {
          label: isVi ? "Phase 3: Thử thách 3" : "Phase 3: Challenge 3",
          shortLabel: "P3",
          variant: "outline" as const,
        };
      case "funded":
      default:
        return {
          label: isVi ? "Funded: Tài khoản thật" : "Funded: Live",
          shortLabel: "LIVE",
          variant: "secondary" as const,
        };
    }
  })();

  const isDemo = account?.server === "gate-demo";
  const isExness = account?.server === "exness-api";
  const rawCurrency = isExness ? account?.currency?.trim().toUpperCase() : "USD";
  const currency = rawCurrency && /^[A-Z]{3}$/.test(rawCurrency) ? rawCurrency : "USD";
  const moneyFmt = { style: "currency" as const, currency };
  const firmName = firmLabel ?? (isDemo ? "Gate TradFi" : isProprAccount
    ? account?.name || risk?.config?.presetName || "Propr Live"
    : risk?.brandTheme
      ? getFirmDisplayName(risk.brandTheme, isVi ? "vi" : "en")
      : (risk?.config?.firm ? risk.config.firm.toUpperCase() : "GOAT FUNDED"));

  const modelDisplayName = risk?.selectedModel
    ? isVi
      ? risk.selectedModel.nameVi
      : risk.selectedModel.name
    : (risk ? getPresetDisplayName(risk, isVi ? "vi" : "en") : "") ||
      (isVi ? "2-Step Evaluation" : "2-Step Evaluation");

  const [phaseSaveStatus, setPhaseSaveStatus] = useState<SaveStatus>("idle");
  const [phaseSaveError, setPhaseSaveError] = useState<string | null>(null);
  const phaseResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseSaveSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (phaseResetTimerRef.current) clearTimeout(phaseResetTimerRef.current);
    };
  }, []);

  const persistPhaseConfig = useCallback(
    async (updatedConfig: ReturnType<typeof selectRiskPhase>) => {
      saveRiskGuardConfigToStorage(updatedConfig, account?.login);
      if (phaseResetTimerRef.current) {
        clearTimeout(phaseResetTimerRef.current);
        phaseResetTimerRef.current = null;
      }
      const seq = ++phaseSaveSeqRef.current;
      setPhaseSaveStatus("saving");
      setPhaseSaveError(null);
      const res = await saveRiskGuardConfigToServerDetailed(updatedConfig, account?.login);
      if (seq !== phaseSaveSeqRef.current) return;
      if (res.ok) {
        setPhaseSaveStatus("saved");
        phaseResetTimerRef.current = setTimeout(() => {
          setPhaseSaveStatus((cur) => (cur === "saved" ? "idle" : cur));
        }, 2500);
      } else {
        const msg = res.error ?? (isVi ? "Không thể lưu giai đoạn vào DB" : "Failed to save phase to DB");
        setPhaseSaveStatus("error");
        setPhaseSaveError(msg);
        deskToast.error(isVi ? "Lỗi lưu giai đoạn tài khoản" : "Failed to save account phase", {
          description: msg,
        });
      }
    },
    [account?.login, isVi],
  );

  const handleSwitchPhase = useCallback(
    (targetPhase: RiskPhaseId) => {
      const currentConfig = risk?.config || DEFAULT_RISK_GUARD_CONFIG;
      const updatedConfig = selectRiskPhase(currentConfig, targetPhase);
      void persistPhaseConfig(updatedConfig);
    },
    [risk?.config, persistPhaseConfig],
  );

  const totalSteps = risk?.selectedModel?.totalSteps ?? 2;
  const availablePhases: { id: RiskPhaseId; label: string; tooltip: string }[] =
    [
      {
        id: "phase1",
        label: "P1",
        tooltip: isVi
          ? "Phase 1: Đánh giá (Evaluation)"
          : "Phase 1: Evaluation",
      },
      ...(totalSteps >= 2
        ? [
            {
              id: "phase2" as RiskPhaseId,
              label: "P2",
              tooltip: isVi
                ? "Phase 2: Xác minh (Verification)"
                : "Phase 2: Verification",
            },
          ]
        : []),
      ...(totalSteps >= 3 || currentPhase === "phase3"
        ? [
            {
              id: "phase3" as RiskPhaseId,
              label: "P3",
              tooltip: isVi ? "Phase 3: Thử thách 3" : "Phase 3: Challenge 3",
            },
          ]
        : []),
      {
        id: "funded",
        label: "Funded",
        tooltip: isVi
          ? "Funded: Tài khoản thật (Live / Cấp vốn)"
          : "Funded: Live Account",
      },
    ];

  return (
    <section className="flex flex-col gap-3 px-3.5 py-3 text-card-foreground">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground font-medium min-h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-foreground font-semibold tracking-tight whitespace-nowrap">
            {isVi ? "Tài khoản" : "Account"}
          </span>
          <span
            className="font-normal text-micro text-muted-foreground/85 truncate"
            title={brokerName}
          >
            {brokerName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isExness ? null : account?.isLive ? (
            <span
              title={isProprAccount ? "Propr Live (Hyperliquid)" : "MT5 WebSocket/Polling Active"}
              className="inline-flex items-center gap-1 text-micro font-medium text-bull"
            >
              <span className="size-1.5 rounded-full bg-bull" aria-hidden="true" />
              Live
            </span>
          ) : account ? (
            <span
              title={isDemo ? "Gate Demo" : isProprAccount ? "Propr Read-Only Feed" : "MT5 Demo / Evaluation Feed"}
              className="text-micro font-mono text-muted-foreground"
            >
              Demo
            </span>
          ) : (
            <Badge
              variant="outline"
              size="sm"
              title={isVi ? "Chưa kết nối tài khoản giao dịch" : "No trading account connected"}
              className="h-5 px-1.5 border-border/75 bg-transparent font-sans text-micro font-medium text-muted-foreground"
            >
              {isVi ? "Chưa kết nối" : "Offline"}
            </Badge>
          )}
          {headerAction}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapse}
            aria-expanded={!isCollapsed}
            className="size-6 pointer-coarse:size-8 text-muted-foreground transition-colors duration-150"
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

      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-micro font-medium text-muted-foreground shrink-0">
              {isVi ? (isDemo ? "Vốn demo" : "Vốn thực") : "Equity"}
            </span>
            <span className="text-micro text-muted-foreground text-right truncate">
              {metaLabel ?? (isDemo ? "Stop-out 50%" : phaseMeta.label)}
            </span>
          </div>
          <span data-slot="account-equity" className="text-[1.625rem] leading-[1.08] tracking-[-0.03em] font-semibold font-mono tabular-nums text-foreground">
            <RollingNumber value={equity} format={moneyFmt} />
          </span>
          <div
            data-slot="account-floating-pnl"
            className={cn(
              "flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-mono font-medium tabular-nums pt-0.5",
              floating > 0 ? "text-bull" : floating < 0 ? "text-bear" : "text-muted-foreground",
            )}
            title={
              isVi
                ? "Lãi / Lỗ tạm tính của các vị thế đang mở"
                : "Floating profit and loss of open positions"
            }
          >
            <span className="text-micro font-sans font-normal text-muted-foreground">
              {isVi ? "Lãi/lỗ tạm tính" : "Floating profit & loss"}
            </span>
            <RollingNumber
              value={floating}
              format={{ ...moneyFmt, signDisplay: "exceptZero" }}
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
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border/60">
          <div className="flex flex-col min-w-0">
            <span
              className="font-semibold text-foreground text-xs leading-tight tracking-tight truncate"
              title={`${firmName} (${modelDisplayName})`}
            >
              {firmName}
            </span>
            {!isDemo && !isExness && !isProprAccount && (
              <span className="text-micro text-muted-foreground leading-tight truncate mt-0.5">
                {isVi ? "Giai đoạn" : "Phase"}
              </span>
            )}
          </div>

          {consoleBadges ? (
            <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
              {consoleBadges}
            </div>
          ) : !isDemo && !isExness && !isProprAccount && (
            <div className="flex flex-col items-end gap-1 shrink-0">
              <div
                role="group"
                aria-label={isVi ? "Chuyển giai đoạn" : "Switch Phase"}
                className="inline-flex items-center p-0.5 rounded-lg border border-border/65 bg-muted/45 dark:bg-white/[0.03] shrink-0"
              >
                {availablePhases.map((p) => {
                  const isActive = currentPhase === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={isActive}
                      data-active={isActive || undefined}
                      onClick={() => handleSwitchPhase(p.id)}
                      title={p.tooltip}
                      className={cn(
                        "h-6 px-2 rounded-md text-micro font-medium whitespace-nowrap cursor-pointer transition-[background-color,color,box-shadow] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        isActive
                          ? "bg-card dark:bg-white/[0.11] text-foreground font-semibold shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <SaveStatusBadge
                status={phaseSaveStatus}
                error={phaseSaveError}
                isVi={isVi}
                scopeLabel="DB"
                compact
                onRetry={() => handleSwitchPhase(currentPhase)}
              />
            </div>
          )}
        </div>
      </div>

      <CollapsibleContent open={!isCollapsed} keepMountedAfterOpen innerClassName="flex flex-col gap-3">
          {/* Open Hairline 2x2 Capital Ledger — zero nested box slab */}
          <div className="grid grid-cols-2 border-y border-border/60 divide-x divide-border/60 text-xs">
            <div className="flex flex-col divide-y divide-border/50 min-w-0">
              <div className="flex flex-col gap-0.5 py-2 pr-3 min-w-0">
                <span className="text-muted-foreground text-micro leading-none whitespace-nowrap">
                  {isVi ? "Số dư" : "Balance"}
                </span>
                <span className="font-mono font-semibold tabular-nums text-xs leading-tight text-foreground whitespace-nowrap">
                  <RollingNumber value={balance} format={moneyFmt} />
                </span>
              </div>
              <div className="flex flex-col gap-0.5 py-2 pr-3 min-w-0">
                <span className="text-muted-foreground text-micro leading-none whitespace-nowrap">
                  {isVi ? "Ký quỹ khả dụng" : "Free Margin"}
                </span>
                <span className="font-mono font-semibold tabular-nums text-xs leading-tight text-foreground whitespace-nowrap">
                  <RollingNumber value={freeMargin} format={moneyFmt} />
                </span>
              </div>
            </div>

            <div className="flex flex-col divide-y divide-border/50 min-w-0">
              <div className="flex flex-col gap-0.5 py-2 pl-3 min-w-0">
                <span className="text-muted-foreground text-micro leading-none whitespace-nowrap">
                  {isVi ? "Ký quỹ đã dùng" : "Used Margin"}
                </span>
                <span className="font-mono font-semibold tabular-nums text-xs leading-tight text-foreground whitespace-nowrap">
                  <RollingNumber value={margin} format={moneyFmt} />
                </span>
              </div>
              <div className="flex flex-col gap-0.5 py-2 pl-3 min-w-0">
                <span className="text-muted-foreground text-micro leading-none whitespace-nowrap">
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
                  {(isDemo || isExness) && margin === 0 ? "—" : margin === 0 ? (
                    <>
                      <span className="font-mono tabular-nums">100%</span>{" "}
                      <span className="font-sans font-medium text-muted-foreground">{isVi ? "An toàn" : "Safe"}</span>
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

          {/* Equity & Margin Composition Ribbon — shown only when margin is actively used */}
          {margin > 0 && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-micro">
              <span className="text-muted-foreground font-medium whitespace-nowrap">
                {isVi ? "Sử dụng ký quỹ" : "Margin utilization"}
              </span>
              <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                <span className="font-mono tabular-nums font-semibold text-foreground">
                  <RollingNumber
                    value={marginUtilPct / 100}
                    format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                  />
                </span>
                <span
                  className={cn(
                    "text-micro font-medium",
                    marginUtilPct < 30
                      ? "text-bull"
                      : marginUtilPct < 70
                        ? "text-warn"
                        : "text-bear",
                  )}
                >
                  {marginUtilPct < 30
                    ? isVi ? "An toàn" : "Safe"
                    : marginUtilPct < 70
                      ? isVi ? "Cảnh báo" : "Warn"
                      : isVi ? "Nguy hiểm" : "Risk"}
                </span>
              </div>
            </div>

            <div
              role="meter"
              aria-label={isVi ? "Mức sử dụng ký quỹ" : "Margin utilization"}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(marginUtilPct * 10) / 10}
              className="relative h-2 w-full rounded-full bg-muted/75 dark:bg-white/[0.06] overflow-hidden"
            >
              <span
                className={cn(
                  "block h-full rounded-full transition-[width] duration-300 ease-out",
                  marginUtilPct < 30
                    ? "bg-bull"
                    : marginUtilPct < 70
                      ? "bg-warn"
                      : "bg-bear",
                )}
                style={{ width: `${Math.max(2, marginUtilPct).toFixed(1)}%` }}
              />
              {/* 30% & 70% threshold hairline ticks */}
              <span className="pointer-events-none absolute inset-y-0 left-[30%] w-px bg-background/80" aria-hidden="true" />
              <span className="pointer-events-none absolute inset-y-0 left-[70%] w-px bg-background/80" aria-hidden="true" />
            </div>

            <div className="flex items-center justify-between text-micro font-mono tabular-nums text-muted-foreground/80">
              <span>
                <span className="font-sans">{isVi ? "Đang dùng " : "Used "}</span>
                {`${marginUtilPct.toFixed(1)}%`}
              </span>
              <span>
                <span className="font-sans">{isVi ? "Trống " : "Free "}</span>
                {`${(100 - marginUtilPct).toFixed(1)}%`}
              </span>
            </div>
          </div>
          )}
      </CollapsibleContent>
    </section>
  );
});
