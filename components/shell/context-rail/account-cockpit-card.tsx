"use client";

import React, { useState, useCallback, useEffect } from "react";
import { WalletIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import {
  DEFAULT_RISK_GUARD_CONFIG,
  PROP_FIRM_MODELS,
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
  defaultCollapsed?: boolean;
};

export function AccountCockpitCard({
  account,
  risk,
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

  const balance = Number(account?.balance) || 100000;
  const equity = Number(account?.equity) || 101250;
  const floating =
    account?.floatingProfit != null && !isNaN(Number(account.floatingProfit))
      ? Number(account.floatingProfit)
      : equity - balance;
  const margin = Number(account?.margin) || 0;
  const freeMargin = Number(account?.freeMargin) || equity - margin;
  const marginLevel =
    Number(account?.marginLevel) || (margin > 0 ? (equity / margin) * 100 : 0);

  const floatingPct = balance > 0 ? (floating / balance) * 100 : 0;
  const marginUtilPct =
    equity > 0 ? Math.min(100, Math.max(0, (margin / equity) * 100)) : 0;

  const brokerName = account?.broker || account?.server || "Goat Funded Ltd.";

  // Prop Firm Phase & Model Recognition
  const currentPhase: RiskPhaseId =
    (risk?.config?.phase as RiskPhaseId) || "phase1";
  const isFunded = currentPhase === "funded";

  const phaseMeta = (() => {
    switch (currentPhase) {
      case "phase1":
        return {
          label: isVi ? "Phase 1 · Đánh giá" : "Phase 1 · Evaluation",
          shortLabel: "P1",
          badgeClass: "text-info bg-info/15 border-info/30",
        };
      case "phase2":
        return {
          label: isVi ? "Phase 2 · Xác minh" : "Phase 2 · Verification",
          shortLabel: "P2",
          badgeClass: "text-warn bg-warn/15 border-warn/30",
        };
      case "phase3":
        return {
          label: isVi ? "Phase 3 · Thử thách 3" : "Phase 3 · Challenge 3",
          shortLabel: "P3",
          badgeClass: "text-primary bg-primary/15 border-primary/30",
        };
      case "funded":
      default:
        return {
          label: isVi ? "Funded · Tài khoản thật" : "Funded · Live",
          shortLabel: "LIVE",
          badgeClass: "text-bull bg-bull/15 border-bull/30",
        };
    }
  })();

  const firmName =
    risk?.brandTheme?.firmName ||
    (risk?.config?.firm ? risk.config.firm.toUpperCase() : "GOAT FUNDED");

  const modelDisplayName = risk?.selectedModel
    ? isVi
      ? risk.selectedModel.nameVi
      : risk.selectedModel.name
    : risk?.config?.presetName ||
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
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2.5 text-card-foreground">
      {/* Header — clean title on left, status on right */}
      <div className="flex items-center justify-between text-[11px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <WalletIcon className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="tracking-wider whitespace-nowrap">
            {isVi ? "Tài Khoản" : "Account"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center gap-1 text-[10px] font-mono text-emerald-400"
            title="MT5 WebSocket/Polling Active"
          >
            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-bold">LIVE</span>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapse}
            className="text-muted-foreground"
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
            {isCollapsed ? (
              <ChevronDownIcon className="w-3.5 h-3.5" />
            ) : (
              <ChevronUpIcon className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>
      </div>

      {/* Hero Metric: Equity & Floating PnL Pill */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px]">
          <span className="uppercase font-semibold text-muted-foreground tracking-wider whitespace-nowrap">
            {isVi ? "Vốn thực (Equity)" : "Equity"}
          </span>
          <span
            className="font-mono text-muted-foreground/75 truncate max-w-[160px]"
            title={brokerName}
          >
            {brokerName}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1">
          <span className="text-xl font-semibold font-sans tracking-tight text-foreground tabular-nums whitespace-nowrap">
            <RollingNumber value={equity} format={{ style: "currency", currency: "USD" }} />
          </span>

          <div
            className={cn(
              "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-sans font-semibold tabular-nums border shrink-0 whitespace-nowrap",
              floating > 0
                ? "text-bull bg-bull/15 border-bull/30"
                : floating < 0
                  ? "text-bear bg-bear/15 border-bear/30"
                  : "text-muted-foreground bg-muted/20 border-border/30",
            )}
            title={
              isVi
                ? "Lãi / Lỗ tạm tính của các vị thế đang mở"
                : "Floating PnL of open positions"
            }
          >
            <RollingNumber
              value={floating}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero" }}
            />
            <span className="text-[9.5px] opacity-80">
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
      </div>

      {/* Prop Firm Phase & Model Recognition Strip with Quick Switcher */}
      <div className="flex flex-col gap-1.5 p-2 rounded-lg bg-muted/20 border border-border/30">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="font-semibold text-foreground text-[10.5px] truncate"
              title={`${firmName} · ${modelDisplayName}`}
            >
              {firmName}
            </span>
            <span
              className={cn(
                "font-mono font-bold px-1.5 py-0.5 rounded text-[9.5px] border leading-none tracking-tight whitespace-nowrap shrink-0",
                phaseMeta.badgeClass,
              )}
            >
              {phaseMeta.label}
            </span>
          </div>
          <span className="text-[9.5px] font-mono text-muted-foreground/90 shrink-0">
            {isFunded
              ? isVi
                ? "Tài khoản Live"
                : "Live Account"
              : isVi
                ? `Mục tiêu: ${risk?.profitTarget?.targetPercent ?? 8}%`
                : `Target: ${risk?.profitTarget?.targetPercent ?? 8}%`}
          </span>
        </div>

        {/* Phase Quick Switch Buttons */}
        <div className="flex items-center justify-between gap-1 pt-1 border-t border-border/25">
          <span className="text-[9.5px] uppercase font-bold text-muted-foreground tracking-wider shrink-0">
            {isVi ? "Chuyển Phase:" : "Phase:"}
          </span>
          <div className="flex items-center gap-1">
            {availablePhases.map((p) => {
              const isActive = currentPhase === p.id;
              return (
                <Button
                  key={p.id}
                  variant={isActive ? "outline" : "ghost"}
                  size="sm"
                  onClick={() => handleSwitchPhase(p.id)}
                  title={p.tooltip}
                  className={cn(
                    "h-auto px-2 py-0.5 rounded text-[9.5px] font-mono font-bold border whitespace-nowrap",
                    isActive
                      ? p.id === "phase1"
                        ? "bg-sky-500/20 text-sky-300 border-sky-500/50 shadow-xs hover:not-disabled:bg-sky-500/25 hover:not-disabled:text-sky-300"
                        : p.id === "phase2"
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-xs hover:not-disabled:bg-amber-500/25 hover:not-disabled:text-amber-300"
                          : p.id === "phase3"
                            ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/50 shadow-xs hover:not-disabled:bg-indigo-500/25 hover:not-disabled:text-indigo-300"
                            : "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-xs hover:not-disabled:bg-emerald-500/25 hover:not-disabled:text-emerald-300"
                      : "bg-muted/30 text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/60 border-border/30",
                  )}
                >
                  {p.label}
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      {!isCollapsed && (
        <div className="flex flex-col gap-2 pt-1 border-t border-border/40 animate-in fade-in-50 duration-200">
          {/* Secondary Metrics: 2x2 Clean Grid */}
          <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
            <div className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[9.5px] whitespace-nowrap">
                {isVi ? "Số dư (Balance)" : "Balance"}
              </span>
              <span className="font-sans font-semibold tabular-nums text-[11px] text-foreground truncate">
                <RollingNumber value={balance} format={{ style: "currency", currency: "USD" }} />
              </span>
            </div>

            <div className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[9.5px] whitespace-nowrap">
                {isVi ? "Ký quỹ đã dùng" : "Used Margin"}
              </span>
              <span className="font-sans font-semibold tabular-nums text-[11px] text-foreground truncate">
                <RollingNumber value={margin} format={{ style: "currency", currency: "USD" }} />
              </span>
            </div>

            <div className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[9.5px] whitespace-nowrap">
                {isVi ? "Ký quỹ khả dụng" : "Free Margin"}
              </span>
              <span className="font-sans font-semibold tabular-nums text-[11px] text-foreground truncate">
                <RollingNumber value={freeMargin} format={{ style: "currency", currency: "USD" }} />
              </span>
            </div>
            <div className="flex flex-col gap-0.5 p-1.5 rounded-lg bg-muted/20 border border-border/25">
              <span className="text-muted-foreground text-[9.5px] whitespace-nowrap">
                {isVi ? "Tỷ lệ ký quỹ" : "Margin Level"}
              </span>
              <span
                className={cn(
                  "font-sans font-semibold tabular-nums text-[11px] truncate",
                  margin === 0
                    ? "text-bull"
                    : marginLevel > 300
                      ? "text-bull"
                      : marginLevel > 150
                        ? "text-warn"
                        : "text-bear",
                )}
              >
                {margin === 0 ? (
                  isVi ? (
                    "100% An toàn"
                  ) : (
                    "100% Safe"
                  )
                ) : (
                  <RollingNumber
                    value={marginLevel / 100}
                    format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                  />
                )}
              </span>
            </div>
          </div>

          {/* Micro-meter: Margin Utilization */}
          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-muted-foreground font-medium whitespace-nowrap">
                {isVi ? "Sử dụng ký quỹ:" : "Margin Utilization:"}
              </span>
              <div className="flex items-center gap-1.5 font-sans tabular-nums shrink-0 whitespace-nowrap">
                <span className="font-semibold text-foreground">
                  <RollingNumber
                    value={marginUtilPct / 100}
                    format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                  />
                </span>
                <span
                  className={cn(
                    "text-[9.5px] font-medium",
                    marginUtilPct < 30
                      ? "text-bull"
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

            <Progress
              value={Math.max(2, marginUtilPct)}
              size="sm"
              color={
                marginUtilPct < 30
                  ? "success"
                  : marginUtilPct < 70
                    ? "warning"
                    : "destructive"
              }
            />
          </div>
        </div>
      )}
    </section>
  );
}
