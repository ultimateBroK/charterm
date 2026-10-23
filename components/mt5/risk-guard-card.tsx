"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRiskGuardConfig } from "@/hooks/use-risk-guard-config";
import {
  ShieldCheckIcon,
  ShieldAlertIcon,
  AlertTriangleIcon,
  SlidersHorizontalIcon,
  CheckCircle2Icon,
  XCircleIcon,
  RotateCcwIcon,
  FlameIcon,
  TargetIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  SparklesIcon,
  ZapIcon,
  LayersIcon,
  CoinsIcon,
  TrendingUpIcon,
  CpuIcon,
  PencilIcon,
  DatabaseIcon,
  CheckIcon,
  ClockIcon,
  InfoIcon,
} from "lucide-react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import {
  calculateRiskGuard,
  autoDetectPropFirm,
  RISK_GUARD_PRESETS,
  DEFAULT_RISK_GUARD_CONFIG,
  FIRM_BRAND_THEMES,
  PRODUCT_RISK_RULES,
  PROP_FIRM_MODELS,
  getModelsForFirm,
  getModelDrawdownTypeName,
  getModelNewsRule,
  getModelHoldingRule,
  getModelResetTime,
  getProductNewsRule,
  getProductWeekendRule,
  type RiskGuardConfig,
  type RiskPresetId,
  type RiskFirmId,
  type RiskPhaseId,
  type RiskAssetCategory,
  type RiskStatusLevel,
  type PropFirmAccountModel,
  type DrawdownType,
} from "@/lib/mt5/risk-calc";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { formatCurrency } from "@/lib/mt5/format";

interface RiskGuardCardProps {
  account: Mt5AccountSummary;
  history?: Mt5HistoryTrade[];
  positions?: Mt5Position[];
  className?: string;
  isFullView?: boolean;
}

export function RiskGuardCard({
  account,
  history = [],
  positions = [],
  className,
  isFullView = false,
}: RiskGuardCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const isDark = mounted ? resolvedTheme !== "light" : true;

  // Auto-detect prop firm and phase from account server & broker
  const autoDet = useMemo(() => autoDetectPropFirm(account), [account]);

  const {
    config,
    setConfig,
    isManualOverride,
    setIsManualOverride,
    dbStatus,
    saveConfig,
    resetToAutoDetect,
  } = useRiskGuardConfig(account);

  const [isTargetPopoverOpen, setIsTargetPopoverOpen] = useState(false);
  const [customTargetAmountInput, setCustomTargetAmountInput] = useState<string>("");
  const [customTargetPercentInput, setCustomTargetPercentInput] = useState<string>("");

  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [tempConfig, setTempConfig] = useState<RiskGuardConfig>(config);

  useEffect(() => {
    setTempConfig(config);
  }, [config, isConfigOpen]);

  // Sync inputs when target popover opens
  useEffect(() => {
    if (isTargetPopoverOpen) {
      if (config.customProfitTargetAmount != null && config.customProfitTargetAmount > 0) {
        setCustomTargetAmountInput(String(config.customProfitTargetAmount));
      } else {
        const initialCap = (account.initialBalance && account.initialBalance > 0) ? account.initialBalance : (account.balance || 10000);
        const amt = initialCap * (config.profitTargetPercent / 100);
        setCustomTargetAmountInput(String(Math.round(amt)));
      }

      if (config.customProfitTargetPercent != null && config.customProfitTargetPercent > 0) {
        setCustomTargetPercentInput(String(config.customProfitTargetPercent));
      } else {
        setCustomTargetPercentInput(String(config.profitTargetPercent));
      }
    }
  }, [isTargetPopoverOpen, config, account.initialBalance, account.balance]);

  const handleSaveConfig = async (newConfig: RiskGuardConfig) => {
    await saveConfig(newConfig);
    setIsConfigOpen(false);
  };

  const handleSaveCustomTarget = async (amtVal?: number, pctVal?: number) => {
    const updated: RiskGuardConfig = {
      ...config,
      customProfitTargetAmount: amtVal !== undefined && amtVal > 0 ? amtVal : undefined,
      customProfitTargetPercent: pctVal !== undefined && pctVal > 0 ? pctVal : undefined,
    };
    await handleSaveConfig(updated);
    setIsTargetPopoverOpen(false);
  };

  const handleResetCustomTarget = async () => {
    const updated: RiskGuardConfig = {
      ...config,
      customProfitTargetAmount: null,
      customProfitTargetPercent: null,
    };
    await handleSaveConfig(updated);
    setIsTargetPopoverOpen(false);
  };

  const handleSelectModel = (modelId: string) => {
    const model = PROP_FIRM_MODELS[modelId];
    if (!model) return;

    let targetPct = 0;
    if (config.phase === "phase1") {
      targetPct = model.profitTargetPhase1Percent;
    } else if (config.phase === "phase2") {
      targetPct = model.profitTargetPhase2Percent ?? model.profitTargetPhase1Percent;
    } else if (config.phase === "phase3") {
      targetPct = model.profitTargetPhase3Percent ?? model.profitTargetPhase1Percent;
    } else {
      targetPct = 0;
    }

    const phaseLabel =
      config.phase === "phase1"
        ? "Phase 1"
        : config.phase === "phase2"
        ? "Phase 2"
        : config.phase === "phase3"
        ? "Phase 3"
        : "Funded";

    const updated: RiskGuardConfig = {
      ...config,
      firm: model.firmId,
      modelId: model.id,
      presetName: `${model.name} · ${phaseLabel}`,
      maxDailyLossPercent: model.maxDailyLossPercent,
      maxTotalLossPercent: model.maxTotalLossPercent,
      profitTargetPercent: targetPct,
      drawdownType: model.drawdownType,
      minTradingDays: model.minTradingDays,
      customProfitTargetAmount: null,
      customProfitTargetPercent: null,
    };
    handleSaveConfig(updated);
  };

  const handleSelectPhase = (phase: RiskPhaseId) => {
    const activeModel =
      PROP_FIRM_MODELS[config.modelId || ""] ||
      PROP_FIRM_MODELS["goat_2step_goat"];

    let targetPct = 0;
    if (phase === "phase1") {
      targetPct = activeModel ? activeModel.profitTargetPhase1Percent : 10;
    } else if (phase === "phase2") {
      targetPct = activeModel ? (activeModel.profitTargetPhase2Percent ?? activeModel.profitTargetPhase1Percent) : 5;
    } else if (phase === "phase3") {
      targetPct = activeModel ? (activeModel.profitTargetPhase3Percent ?? activeModel.profitTargetPhase1Percent) : 5;
    } else {
      targetPct = 0;
    }

    const phaseLabel =
      phase === "phase1"
        ? "Phase 1"
        : phase === "phase2"
        ? "Phase 2"
        : phase === "phase3"
        ? "Phase 3"
        : "Funded";

    const updated: RiskGuardConfig = {
      ...config,
      phase,
      profitTargetPercent: targetPct,
      presetName: `${activeModel?.name || config.firm} · ${phaseLabel}`,
      customProfitTargetAmount: null,
      customProfitTargetPercent: null,
    };
    handleSaveConfig(updated);
  };

  const handleSelectFirmAndPhase = (firm: RiskFirmId, phase: RiskPhaseId) => {
    const key = `${firm}_${phase === "phase1" ? "p1" : phase === "phase2" ? "p2" : "funded"}` as RiskPresetId;
    const target = RISK_GUARD_PRESETS[key] || RISK_GUARD_PRESETS.custom;
    handleSaveConfig({
      ...target,
      activeAssetClass: config.activeAssetClass || target.activeAssetClass,
    });
  };

  const handleSelectAssetClass = (asset: RiskAssetCategory) => {
    const updated: RiskGuardConfig = {
      ...config,
      activeAssetClass: asset,
    };
    handleSaveConfig(updated);
  };

  const handleResetToAutoDetect = () => {
    resetToAutoDetect();
  };

  // Calculate metrics
  const risk = useMemo(
    () => calculateRiskGuard(account, history, positions, config, isVi ? "vi" : "en"),
    [account, history, positions, config, isVi]
  );
  const [resetTicker, setResetTicker] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setResetTicker((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const liveCountdown = useMemo(() => {
    if (!risk?.resetInfo?.nextResetTime) return risk?.resetInfo?.countdownFormatted || "";
    const nextMs = new Date(risk.resetInfo.nextResetTime).getTime();
    const diffMs = Math.max(0, nextMs - Date.now());
    const totalMinutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}h ${minutes}m`;
  }, [risk?.resetInfo?.nextResetTime, risk?.resetInfo?.countdownFormatted, resetTicker]);

  const theme = risk.brandTheme;
  const effectiveAccentColor = isDark ? theme.accentColor : (theme.accentColorLight || theme.accentColor);

  const getStatusBadge = (status: RiskStatusLevel) => {
    switch (status) {
      case "safe":
        return {
          bg: "bg-bull/15 text-bull border-bull/30",
          dot: "bg-bull",
          label: isVi ? "AN TOÀN" : "SAFE",
          icon: ShieldCheckIcon,
        };
      case "warning":
        return {
          bg: "bg-warn/15 text-warn border-warn/30",
          dot: "bg-warn",
          label: isVi ? "CẢNH BÁO" : "WARNING",
          icon: AlertTriangleIcon,
        };
      case "danger":
        return {
          bg: "bg-bear/15 text-bear border-bear/30",
          dot: "bg-bear",
          label: isVi ? "NGUY HIỂM" : "DANGER",
          icon: ShieldAlertIcon,
        };
      case "breached":
        return {
          bg: "bg-bear/25 text-bear border-bear/50 font-black animate-pulse",
          dot: "bg-bear",
          label: isVi ? "VI PHẠM" : "BREACHED",
          icon: XCircleIcon,
        };
    }
  };

  const statusBadge = getStatusBadge(risk.overallStatus);

  const firmsList: { id: RiskFirmId; name: string }[] = [
    { id: "goat", name: "Goat Funded" },
    { id: "ftmo", name: "FTMO" },
    { id: "the5ers", name: "The 5%ers" },
    { id: "e8", name: "E8 Markets" },
    { id: "custom", name: "Tùy biến" },
  ];

  const phasesList: { id: RiskPhaseId; nameVi: string; nameEn: string }[] = [
    { id: "phase1", nameVi: "Phase 1 (Đánh giá)", nameEn: "Phase 1" },
    { id: "phase2", nameVi: "Phase 2 (Xác minh)", nameEn: "Phase 2" },
    { id: "funded", nameVi: "Funded (Tài khoản thật)", nameEn: "Funded" },
  ];

  const assetsList: { id: RiskAssetCategory; labelVi: string; labelEn: string; icon: any }[] = [
    { id: "forex", labelVi: "Forex (Ngoại hối)", labelEn: "Forex FX", icon: CoinsIcon },
    { id: "metals", labelVi: "Vàng (XAUUSD)", labelEn: "Gold (XAU)", icon: FlameIcon },
    { id: "indices", labelVi: "Chỉ số (US30/NAS)", labelEn: "Indices", icon: TrendingUpIcon },
    { id: "crypto", labelVi: "Crypto (BTC/ETH)", labelEn: "Crypto", icon: CpuIcon },
  ];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border/80 bg-card/85 text-card-foreground dark:bg-card/70 p-4 sm:p-5 backdrop-blur-2xl transition-all duration-300 hover:border-border",
        className
      )}
      style={{
        boxShadow: "var(--glass-shadow)",
      }}
    >
      {/* Top Specular Hairline Accent */}
      <div
        className="absolute inset-x-0 top-0 h-[1.5px] opacity-75 transition-all duration-500"
        style={{
          background: isDark
            ? `linear-gradient(90deg, transparent 0%, ${theme.accentColor}70 25%, ${theme.accentColor} 50%, ${theme.accentColor}70 75%, transparent 100%)`
            : `linear-gradient(90deg, transparent 0%, ${effectiveAccentColor}60 25%, ${effectiveAccentColor} 50%, ${effectiveAccentColor}60 75%, transparent 100%)`,
        }}
      />

      {/* Ambient Radial Glow */}
      <div
        className="absolute -top-24 left-1/2 -translate-x-1/2 w-[550px] h-32 rounded-full blur-3xl pointer-events-none opacity-10 dark:opacity-20 transition-all duration-700"
        style={{ background: effectiveAccentColor }}
      />

      {/* ─────────────────────────────────────────────────────────────────────────────
          1. HEADER ROW: Firm Brand Badge, Auto-detect Status, Controls
         ───────────────────────────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80 dark:border-white/[0.08]">
        {/* Left: Brand Identity & Auto-detect Pill */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Brand Icon Shield */}
          <div
            className="size-9 rounded-xl flex items-center justify-center shrink-0 border shadow-inner transition-colors duration-300"
            style={{
              backgroundColor: isDark ? `${theme.accentColor}18` : `${effectiveAccentColor}15`,
              borderColor: isDark ? `${theme.accentColor}40` : `${effectiveAccentColor}35`,
              color: effectiveAccentColor,
            }}
          >
            <ShieldCheckIcon className="size-5" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-foreground dark:text-white tracking-tight font-sans">
                {theme.firmName} · {risk.selectedModel?.name || config.presetName}
              </h3>

              {/* Status Badge */}
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider font-mono border",
                  statusBadge.bg
                )}
              >
                <span className={cn("size-1.5 rounded-full", statusBadge.dot)} />
                <span>{statusBadge.label}</span>
              </span>

              {/* Drawdown Type Badge */}
              <span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border border-border/80 dark:border-white/15 bg-muted/60 dark:bg-white/[0.06] text-foreground/90 dark:text-zinc-200"
                title={isVi ? `Cơ chế drawdown: ${getModelDrawdownTypeName(risk.selectedModel, "vi")}` : `Drawdown rule: ${getModelDrawdownTypeName(risk.selectedModel, "en")}`}
              >
                <span className="size-1.5 rounded-full" style={{ backgroundColor: effectiveAccentColor }} />
                <span>{getModelDrawdownTypeName(risk.selectedModel, isVi ? "vi" : "en")}</span>
              </span>

              {/* Auto-detected Pill Badge */}
              {risk.autoDetection.isAutoDetected && (
                <div
                  className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border border-border/80 dark:border-white/15 bg-muted/60 dark:bg-white/[0.06] text-muted-foreground dark:text-zinc-300"
                  title={isVi ? `Khớp tự động từ thông tin tài khoản MT5 (${risk.autoDetection.detectedFrom})` : `Auto-detected from MT5 account (${risk.autoDetection.detectedFrom})`}
                >
                  <ZapIcon className="size-2.5 text-warn animate-pulse" />
                  <span>Auto-detect</span>
                </div>
              )}

              {/* SQLite DB Status Indicator */}
              {dbStatus === "saving" && (
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono border border-border/80 dark:border-white/15 bg-muted/60 dark:bg-white/[0.06] text-muted-foreground dark:text-zinc-300">
                  <span className="size-1.5 rounded-full bg-warn animate-ping" />
                  <span>{isVi ? "Đang lưu DB..." : "Saving DB..."}</span>
                </div>
              )}
              {dbStatus === "saved" && (
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono border border-bull/30 bg-bull/10 text-bull">
                  <CheckIcon className="size-2.5" />
                  <span>{isVi ? "Đã lưu DB" : "Saved DB"}</span>
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground dark:text-zinc-300 font-medium mt-0.5">
              {risk.statusMessage}
            </p>
          </div>
        </div>

        {/* Right: Model Selector & Phase Toggle & Settings */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Account Model Selector Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs font-semibold gap-1.5 border border-border/80 dark:border-white/12 hover:border-border dark:hover:border-white/25 bg-background/80 dark:bg-white/[0.04] text-foreground dark:text-white rounded-lg cursor-pointer transition-all shadow-2xs backdrop-blur-md"
              >
                <SparklesIcon className="size-3.5" style={{ color: effectiveAccentColor }} />
                <span className="font-bold">{theme.shortName}</span>
                <span className="text-muted-foreground dark:text-zinc-500">·</span>
                <span className="font-semibold truncate max-w-[120px] sm:max-w-[150px]">
                  {risk.selectedModel?.name || (isVi ? "Chọn Model" : "Select Model")}
                </span>
                <ChevronDownIcon className="size-3 opacity-60 ml-0.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 max-h-[460px] overflow-y-auto text-xs font-sans bg-popover text-popover-foreground border-border/70 backdrop-blur-2xl p-1.5 shadow-[var(--glass-shadow-elevated)]">
              <DropdownMenuLabel className="text-[11px] text-muted-foreground dark:text-muted-foreground uppercase tracking-wider font-bold px-2 py-1 flex items-center justify-between">
                <span>{isVi ? "Chọn Loại Tài Khoản (Model)" : "Select Account Model"}</span>
                <span className="text-[10px] opacity-70 font-mono">Playbook 2026</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border dark:bg-white/10" />

              {/* Grouped by 4 Prop Firms */}
              {(["goat", "ftmo", "the5ers", "e8"] as RiskFirmId[]).map((firmId) => {
                const f = FIRM_BRAND_THEMES[firmId];
                const models = getModelsForFirm(firmId);
                const isCurrentFirm = config.firm === firmId;

                return (
                  <div key={firmId} className="my-1.5 first:mt-0">
                    <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold text-foreground/90 dark:text-white/90 bg-muted/60 dark:bg-white/[0.03] rounded-md mb-1">
                      <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ backgroundColor: isDark ? f.accentColor : (f.accentColorLight || f.accentColor) }} />
                        {f.firmName}
                      </span>
                      {isCurrentFirm && (
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground dark:bg-white/10 dark:text-white/70">
                          {isVi ? "Đang chọn" : "Active"}
                        </span>
                      )}
                    </div>
                    <div className="space-y-0.5 pl-1">
                      {models.map((model) => {
                        const isSelectedModel = config.modelId === model.id || (!config.modelId && risk.selectedModel?.id === model.id);
                        return (
                          <button
                            key={model.id}
                            onClick={() => handleSelectModel(model.id)}
                            className={cn(
                              "w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-left transition-all cursor-pointer border text-xs",
                              isSelectedModel
                                ? "bg-primary/10 text-foreground border-primary/30 font-bold shadow-2xs dark:bg-white/15 dark:text-white dark:border-white/30"
                                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60 dark:text-white/70 dark:hover:text-white dark:hover:bg-white/5"
                            )}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-1.5 font-medium">
                                <span className="truncate">{model.name}</span>
                                {model.id === "goat_2step_goat" && (
                                  <span className="text-[9px] px-1 py-0.2 rounded bg-warn/20 text-warn border border-warn/30 font-mono">
                                    User
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-muted-foreground dark:text-muted-foreground font-mono truncate">
                                Daily {model.maxDailyLossPercent}% · Max {model.maxTotalLossPercent}% · {getModelDrawdownTypeName(model, isVi ? "vi" : "en")}
                              </div>
                            </div>
                            <span className="shrink-0 text-[10px] font-mono font-semibold opacity-70">
                              {model.totalSteps === 0 ? "Instant" : `${model.totalSteps}-Step`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <DropdownMenuSeparator className="bg-border dark:bg-white/10 my-1" />

              {/* Reset to Auto-detect option */}
              {autoDet.isAutoDetected && (
                <DropdownMenuItem
                  onClick={handleResetToAutoDetect}
                  className="flex items-center justify-between px-2 py-1.5 cursor-pointer rounded-md text-[11px] text-warn hover:bg-warn/10"
                >
                  <span className="flex items-center gap-1.5">
                    <RotateCcwIcon className="size-3 text-warn" />
                    <span>{isVi ? "Tự động khớp lại từ MT5" : "Reset to Auto-detect"}</span>
                  </span>
                  <span className="text-[10px] font-mono opacity-70">
                    {autoDet.suggestedModelId}
                  </span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Phase Quick Toggle (P1 | P2 | P3? | Funded) */}
          <div className="flex items-center p-0.5 rounded-lg bg-muted/60 dark:bg-white/[0.03] border border-border/80 dark:border-white/10 shadow-inner">
            {(["phase1", "phase2", ...(risk.selectedModel?.totalSteps === 3 ? (["phase3"] as RiskPhaseId[]) : []), "funded"] as RiskPhaseId[]).map((phaseId) => {
              const isActive = config.phase === phaseId;
              const label = phaseId === "phase1" ? "P1" : phaseId === "phase2" ? "P2" : phaseId === "phase3" ? "P3" : "Funded";
              return (
                <button
                  key={phaseId}
                  onClick={() => handleSelectPhase(phaseId)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-mono font-bold transition-all cursor-pointer",
                    isActive
                      ? "shadow-2xs border font-black"
                      : "text-muted-foreground hover:text-foreground dark:text-zinc-400 dark:hover:text-white hover:bg-muted/80 dark:hover:bg-white/10"
                  )}
                  style={
                    isActive
                      ? {
                          backgroundColor: isDark ? `${theme.accentColor}25` : `${effectiveAccentColor}18`,
                          borderColor: isDark ? `${theme.accentColor}60` : `${effectiveAccentColor}45`,
                          color: isDark ? "#ffffff" : effectiveAccentColor,
                          boxShadow: isDark ? `0 0 10px -2px ${theme.glowColor}` : undefined,
                        }
                      : undefined
                  }
                  title={
                    phaseId === "phase1"
                      ? (isVi ? "Phase 1 (Đánh giá)" : "Phase 1 (Evaluation)")
                      : phaseId === "phase2"
                      ? (isVi ? "Phase 2 (Xác minh)" : "Phase 2 (Verification)")
                      : phaseId === "phase3"
                      ? "Phase 3"
                      : (isVi ? "Funded (Tài khoản thật)" : "Funded (Live account)")
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Settings Popover */}
          <Popover open={isConfigOpen} onOpenChange={setIsConfigOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs font-semibold gap-1.5 border border-border/80 dark:border-white/12 hover:border-border dark:hover:border-white/25 bg-background/80 dark:bg-white/[0.04] text-foreground dark:text-zinc-100 rounded-lg cursor-pointer transition-all shadow-2xs backdrop-blur-md"
                title={isVi ? "Cấu hình chi tiết thông số quỹ" : "Custom parameters"}
              >
                <SlidersHorizontalIcon className="size-3.5" style={{ color: effectiveAccentColor }} />
                <span className="hidden sm:inline">{isVi ? "Tùy biến" : "Config"}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-4 space-y-3.5 text-xs bg-popover text-popover-foreground border-border/70 backdrop-blur-2xl shadow-[var(--glass-shadow-elevated)]">
              <div className="flex items-center justify-between pb-2 border-b border-border/80 dark:border-white/10">
                <span className="font-bold text-sm text-foreground dark:text-white">
                  {isVi ? "Cài đặt thông số rủi ro" : "Risk Parameters"}
                </span>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => setTempConfig(DEFAULT_RISK_GUARD_CONFIG)}
                  className="h-6 text-[10px] text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground"
                >
                  <RotateCcwIcon className="size-3 mr-1" />
                  Reset
                </Button>
              </div>

              <div className="space-y-2.5">
                <div>
                  <Label className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium">
                    {isVi ? "Model Quỹ (Playbook 2026)" : "Account Model (Playbook 2026)"}
                  </Label>
                  <select
                    value={tempConfig.modelId || ""}
                    onChange={(e) => {
                      const m = PROP_FIRM_MODELS[e.target.value];
                      if (m) {
                        const targetPct =
                          tempConfig.phase === "phase1"
                            ? m.profitTargetPhase1Percent
                            : tempConfig.phase === "phase2"
                            ? (m.profitTargetPhase2Percent ?? m.profitTargetPhase1Percent)
                            : tempConfig.phase === "phase3"
                            ? (m.profitTargetPhase3Percent ?? m.profitTargetPhase1Percent)
                            : 0;
                        setTempConfig({
                          ...tempConfig,
                          firm: m.firmId,
                          modelId: m.id,
                          maxDailyLossPercent: m.maxDailyLossPercent,
                          maxTotalLossPercent: m.maxTotalLossPercent,
                          drawdownType: m.drawdownType,
                          minTradingDays: m.minTradingDays,
                          profitTargetPercent: targetPct,
                          presetName: `${m.name} · ${tempConfig.phase === "phase1" ? "Phase 1" : tempConfig.phase === "phase2" ? "Phase 2" : "Funded"}`,
                        });
                      }
                    }}
                    className="w-full h-8 font-sans text-xs mt-1 bg-background border border-input rounded-md text-foreground px-2 focus:outline-none"
                  >
                    <option value="" className="text-muted-foreground dark:text-muted-foreground">
                      -- {isVi ? "Chọn Model chính xác" : "Select Model"} --
                    </option>
                    {(["goat", "ftmo", "the5ers", "e8"] as RiskFirmId[]).map((firmId) => (
                      <optgroup key={firmId} label={FIRM_BRAND_THEMES[firmId].firmName} className="bg-popover text-foreground">
                        {getModelsForFirm(firmId).map((m) => (
                          <option key={m.id} value={m.id} className="bg-popover text-foreground">
                            {m.name} (Daily {m.maxDailyLossPercent}%, Max {m.maxTotalLossPercent}%)
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <Label className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium">
                    {isVi ? "Vốn ban đầu ($ Initial Capital)" : "Initial Capital ($)"}
                  </Label>
                  <Input
                    type="number"
                    value={tempConfig.initialBalance}
                    onChange={(e) =>
                      setTempConfig({
                        ...tempConfig,
                        preset: "custom",
                        firm: "custom",
                        presetName: isVi ? "Tùy biến" : "Custom",
                        initialBalance: Number(e.target.value) || 0,
                      })
                    }
                    className="h-8 font-mono text-xs mt-1 bg-background dark:bg-white/[0.05] border-input dark:border-white/10 text-foreground dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium">
                      {isVi ? "Lỗ ngày tối đa (%)" : "Max Daily Loss (%)"}
                    </Label>
                    <Input
                      type="number"
                      step="0.5"
                      value={tempConfig.maxDailyLossPercent}
                      onChange={(e) =>
                        setTempConfig({
                          ...tempConfig,
                          preset: "custom",
                          firm: "custom",
                          presetName: isVi ? "Tùy biến" : "Custom",
                          maxDailyLossPercent: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 font-mono text-xs mt-1 bg-background dark:bg-white/[0.05] border-input dark:border-white/10 text-foreground dark:text-white"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium">
                      {isVi ? "Lỗ tổng tối đa (%)" : "Max Total Loss (%)"}
                    </Label>
                    <Input
                      type="number"
                      step="0.5"
                      value={tempConfig.maxTotalLossPercent}
                      onChange={(e) =>
                        setTempConfig({
                          ...tempConfig,
                          preset: "custom",
                          firm: "custom",
                          presetName: isVi ? "Tùy biến" : "Custom",
                          maxTotalLossPercent: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 font-mono text-xs mt-1 bg-background dark:bg-white/[0.05] border-input dark:border-white/10 text-foreground dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium">
                      {isVi ? "Mục tiêu lãi (%)" : "Profit Target (%)"}
                    </Label>
                    <Input
                      type="number"
                      step="1"
                      value={tempConfig.profitTargetPercent}
                      onChange={(e) =>
                        setTempConfig({
                          ...tempConfig,
                          preset: "custom",
                          firm: "custom",
                          presetName: isVi ? "Tùy biến" : "Custom",
                          profitTargetPercent: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 font-mono text-xs mt-1 bg-background dark:bg-white/[0.05] border-input dark:border-white/10 text-foreground dark:text-white"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium">
                      {isVi ? "Kích thước 1R ($)" : "1R Risk Amount ($)"}
                    </Label>
                    <Input
                      type="number"
                      step="50"
                      value={tempConfig.oneRAmount}
                      onChange={(e) =>
                        setTempConfig({
                          ...tempConfig,
                          preset: "custom",
                          firm: "custom",
                          presetName: isVi ? "Tùy biến" : "Custom",
                          oneRAmount: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 font-mono text-xs mt-1 bg-background dark:bg-white/[0.05] border-input dark:border-white/10 text-foreground dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-border/80 dark:border-white/10">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsConfigOpen(false)}
                  className="h-7 text-xs text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground"
                >
                  {isVi ? "Hủy" : "Cancel"}
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleSaveConfig(tempConfig)}
                  className="h-7 text-xs font-semibold bg-primary text-primary-foreground dark:bg-white dark:text-black hover:opacity-90"
                >
                  {isVi ? "Lưu cài đặt" : "Save"}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          PLAYBOOK 2026 RULES RIBBON (Reset Time, Drawdown Type, News, Holding Time)
         ───────────────────────────────────────────────────────────────────────────── */}
      {risk.selectedModel && (
        <div className="relative z-10 mt-3 p-2.5 sm:p-3 rounded-xl bg-muted/40 dark:bg-white/[0.02] border border-border/80 dark:border-white/10 text-xs font-sans shadow-2xs dark:shadow-md transition-all duration-300">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
            {/* Drawdown & Daily hard stop */}
            <div className="flex items-start gap-2.5 p-2 rounded-lg bg-card/60 dark:bg-white/[0.03] border border-border/80 dark:border-white/10 hover:border-border dark:hover:border-white/20 transition-all shadow-2xs">
              <div
                className="size-6 rounded-md flex items-center justify-center shrink-0 mt-0.5"
                style={{
                  backgroundColor: isDark ? `${theme.accentColor}18` : `${effectiveAccentColor}15`,
                  color: effectiveAccentColor,
                  boxShadow: `inset 0 0 0 1px ${effectiveAccentColor}35`,
                }}
              >
                <ShieldCheckIcon className="size-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-muted-foreground dark:text-zinc-400 block text-[10px] uppercase font-bold tracking-wider">
                  {isVi ? "Cơ chế Drawdown" : "Drawdown Rule"}
                </span>
                <div className="truncate text-xs font-semibold text-foreground dark:text-zinc-100">
                  <span>{getModelDrawdownTypeName(risk.selectedModel, isVi ? "vi" : "en")}</span>
                  <span className="text-muted-foreground dark:text-zinc-400 font-mono text-[10px] ml-1">
                    ({risk.config.maxDailyLossPercent}% / {risk.config.maxTotalLossPercent}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Daily Reset Time */}
            <div className="flex items-start gap-2.5 p-2 rounded-lg bg-card/60 dark:bg-white/[0.03] border border-border/80 dark:border-white/10 hover:border-border dark:hover:border-white/20 transition-all shadow-2xs">
              <div className="size-6 rounded-md bg-warn/15 text-warn ring-1 ring-warn/30 flex items-center justify-center shrink-0 mt-0.5">
                <ClockIcon className="size-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-muted-foreground dark:text-zinc-400 block text-[10px] uppercase font-bold tracking-wider">
                  {isVi ? "Giờ Reset ngày" : "Daily Reset"}
                </span>
                <span
                  className="text-foreground dark:text-zinc-100 font-semibold font-mono text-xs truncate block"
                  title={`${risk.resetInfo?.ruleExplanationVi || ""} (${risk.resetInfo?.isDstActive ? (isVi ? "Đang áp dụng giờ mùa hè DST" : "Daylight Saving active") : (isVi ? "Giờ mùa đông tiêu chuẩn" : "Standard winter time")})`}
                >
                  {risk.resetInfo?.resetTimeFormatted || getModelResetTime(risk.selectedModel, isVi ? "vi" : "en")}
                  {liveCountdown ? ` · ${isVi ? `Còn ${liveCountdown}` : `${liveCountdown} left`}` : ""}
                </span>
                <span className="text-[10px] text-muted-foreground dark:text-zinc-400 font-mono block truncate">
                  {risk.resetInfo?.isDstActive
                    ? (isVi ? "Giờ mùa hè (DST)" : "Daylight Saving (DST)")
                    : (isVi ? "Giờ mùa đông tiêu chuẩn" : "Standard winter time")}
                </span>
              </div>
            </div>
            {/* News Rule */}
            <div className="flex items-start gap-2.5 p-2 rounded-lg bg-card/60 dark:bg-white/[0.03] border border-border/80 dark:border-white/10 hover:border-border dark:hover:border-white/20 transition-all shadow-2xs">
              <div className="size-6 rounded-md bg-amber-400/15 text-amber-500 dark:text-amber-400 ring-1 ring-amber-400/30 flex items-center justify-center shrink-0 mt-0.5">
                <ZapIcon className="size-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-muted-foreground dark:text-zinc-400 block text-[10px] uppercase font-bold tracking-wider">
                  {isVi ? "Luật Tin tức" : "News Rule"}
                </span>
                <span className="text-foreground dark:text-zinc-100 font-semibold text-xs truncate block" title={getModelNewsRule(risk.selectedModel, isVi ? "vi" : "en")}>
                  {getModelNewsRule(risk.selectedModel, isVi ? "vi" : "en")}
                </span>
              </div>
            </div>

            {/* Min Holding Time / Consistency */}
            <div className="flex items-start gap-2.5 p-2 rounded-lg bg-card/60 dark:bg-white/[0.03] border border-border/80 dark:border-white/10 hover:border-border dark:hover:border-white/20 transition-all shadow-2xs">
              <div className="size-6 rounded-md bg-sky-400/15 text-sky-500 dark:text-sky-400 ring-1 ring-sky-400/30 flex items-center justify-center shrink-0 mt-0.5">
                <InfoIcon className="size-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-muted-foreground dark:text-zinc-400 block text-[10px] uppercase font-bold tracking-wider">
                  {isVi ? "Quy định giữ lệnh" : "Holding Rule"}
                </span>
                <span className="text-foreground dark:text-zinc-100 font-semibold text-xs truncate block" title={getModelHoldingRule(risk.selectedModel, isVi ? "vi" : "en")}>
                  {getModelHoldingRule(risk.selectedModel, isVi ? "vi" : "en")}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          2. PRODUCT-SPECIFIC CONFIG BAR (Forex, Metals, Indices, Crypto)
         ───────────────────────────────────────────────────────────────────────────── */}
      <div className="relative z-10 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2.5">
        {/* Product selector buttons */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-muted/50 dark:bg-white/[0.03] border border-border/80 dark:border-white/10 shadow-inner">
          {assetsList.map((asset) => {
            const Icon = asset.icon;
            const isSelected = (config.activeAssetClass || "forex") === asset.id;
            return (
              <button
                key={asset.id}
                onClick={() => handleSelectAssetClass(asset.id)}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer select-none",
                  isSelected
                    ? "shadow-2xs border font-bold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/70 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/5 border border-transparent"
                )}
                style={
                  isSelected
                    ? {
                        backgroundColor: isDark ? `${theme.accentColor}22` : `${effectiveAccentColor}18`,
                        borderColor: isDark ? `${theme.accentColor}60` : `${effectiveAccentColor}45`,
                        boxShadow: isDark ? `0 0 10px -2px ${theme.glowColor}` : undefined,
                        color: isDark ? "#ffffff" : effectiveAccentColor,
                      }
                    : undefined
                }
              >
                <Icon className="size-3.5" style={{ color: isSelected ? (isDark ? theme.accentColor : effectiveAccentColor) : "currentColor" }} />
                <span>{isVi ? asset.labelVi.split("(")[0].trim() : asset.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Product-specific rule snippet */}
        <div
          className="text-xs font-mono px-3 py-1.5 rounded-xl bg-muted/40 dark:bg-card/40 border flex flex-wrap items-center gap-3 text-muted-foreground shadow-2xs"
          style={{ borderColor: isDark ? `${theme.accentColor}30` : `${effectiveAccentColor}25` }}
        >
          <span>
            {isVi ? "Đòn bẩy:" : "Lev:"}{" "}
            <strong className="text-foreground dark:text-zinc-100 font-bold">{risk.activeProductRule.maxLeverage}</strong>
          </span>
          <span className="text-border dark:text-white/20">|</span>
          <span>
            {isVi ? "Max Lot đề xuất:" : "Max Lot:"}{" "}
            <strong className="text-foreground dark:text-zinc-100 font-bold">{risk.activeProductRule.maxRecommendedLots} lots</strong>
          </span>
          <span className="text-border dark:text-white/20">|</span>
          <span>
            {isVi ? "1R đề xuất:" : "Rec 1R:"}{" "}
            <strong className="text-foreground dark:text-zinc-100 font-bold">{risk.activeProductRule.recommendedRiskPerTrade}</strong>
          </span>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          3. METRICS 4-COLUMN BENTO GRID
         ───────────────────────────────────────────────────────────────────────────── */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-3">
        {/* Card 1: Khoảng đệm lỗ ngày (Daily Drawdown) */}
        <div className="rounded-xl p-3.5 flex flex-col justify-between border border-border/80 dark:border-white/10 bg-card/60 dark:bg-white/[0.03] hover:border-border dark:hover:border-white/20 transition-all shadow-2xs dark:shadow-md relative overflow-hidden group">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-foreground dark:text-zinc-300 font-semibold flex items-center gap-2">
                <div className="size-6 rounded-md bg-warn/15 text-warn ring-1 ring-warn/30 flex items-center justify-center shrink-0">
                  <FlameIcon className="size-3.5" />
                </div>
                <span>{isVi ? "Đệm lỗ ngày" : "Daily DD Buffer"}</span>
              </span>
              <span
                className={cn(
                  "font-mono font-bold text-xs px-2 py-0.5 rounded border",
                  risk.daily.status === "safe" && "text-bull bg-bull/15 border-bull/30",
                  risk.daily.status === "warning" && "text-warn bg-warn/15 border-warn/30",
                  (risk.daily.status === "danger" || risk.daily.status === "breached") &&
                    "text-bear bg-bear/15 border-bear/30"
                )}
                title={
                  isVi
                    ? `Đệm lỗ ngày còn ${formatCurrency(risk.daily.bufferRemaining)} (~${risk.daily.remainingInR.toFixed(1)}R với 1R = $${config.oneRAmount})`
                    : `Daily buffer: ${formatCurrency(risk.daily.bufferRemaining)} (~${risk.daily.remainingInR.toFixed(1)}R @ 1R = $${config.oneRAmount})`
                }
              >
                {isVi ? "Đệm" : "Buffer"} {formatCurrency(risk.daily.bufferRemaining)}
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-black font-mono tracking-tight tabular-nums",
                  risk.daily.status === "safe" && "text-bull",
                  risk.daily.status === "warning" && "text-warn",
                  (risk.daily.status === "danger" || risk.daily.status === "breached") &&
                    "text-bear"
                )}
              >
                {formatCurrency(risk.daily.bufferRemaining)}
              </div>
              <span className="text-[11px] text-muted-foreground dark:text-zinc-400 font-mono font-semibold">
                max -{risk.daily.limitPercent}%
              </span>
            </div>
          </div>
          {/* Live countdown & prop firm formula bar */}
          <div className="mt-2 flex items-center justify-between px-2 py-1 rounded bg-muted/40 dark:bg-white/[0.04] border border-border/40 text-[10px] font-mono">
            <span className="flex items-center gap-1.5 text-muted-foreground dark:text-zinc-400">
              <ClockIcon className="size-3 shrink-0 text-warn" />
              <span>
                {isVi ? "Reset sau" : "Reset in"}{" "}
                <strong className="text-foreground dark:text-white font-bold">{liveCountdown || risk.resetInfo?.countdownFormatted}</strong>
              </span>
            </span>
            <span className="text-muted-foreground text-[9.5px]">
              {risk.resetInfo?.resetTimeLocalFormatted}
            </span>
          </div>

          {/* Prop Firm Base Mode Pill */}
          <div
            className="mt-1 px-2 py-0.5 rounded bg-muted/20 border border-border/20 text-[9.5px] font-mono text-muted-foreground truncate"
            title={risk.resetInfo?.ruleExplanationVi}
          >
            {risk.config.firm === "goat" && (isVi ? "Mốc: max(Balance, Equity) lúc 17:00 EST" : "Base: max(Balance, Equity) @ 17:00 EST")}
            {risk.config.firm === "ftmo" && (isVi ? `Mốc: Balance 00:00 CE(S)T − 5% vốn gốc` : `Base: 00:00 CE(S)T Balance − 5% initial`)}
            {risk.config.firm === "the5ers" && (isVi ? `Mốc: Midnight Balance 00:00 EET − ${risk.daily.limitPercent}%` : `Base: Midnight Balance − ${risk.daily.limitPercent}%`)}
            {risk.config.firm === "e8" && (isVi ? `Mốc: Balance 00:00 server − ${risk.daily.limitPercent}%` : `Base: 00:00 server Balance − ${risk.daily.limitPercent}%`)}
            {risk.config.firm === "custom" && (isVi ? "Mốc: Balance đầu ngày chu kỳ 17:00 NY" : "Base: Day start @ 17:00 NY")}
          </div>

          {/* Daily Pause soft breach banner */}
          {risk.daily.isSoftPause && (
            <div
              className="mt-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[9.5px] font-mono font-semibold truncate"
              title={risk.daily.softPauseExplanationVi}
            >
              {isVi ? "Daily Pause (Soft: Tạm dừng giao dịch trong ngày)" : "Daily Pause (Soft: Resumes after reset)"}
            </div>
          )}

          <div className="mt-2.5 space-y-1.5">
            <div className="w-full bg-muted dark:bg-white/10 rounded-full h-1.5 overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  risk.daily.status === "safe" && "bg-bull",
                  risk.daily.status === "warning" && "bg-warn",
                  (risk.daily.status === "danger" || risk.daily.status === "breached") && "bg-bear"
                )}
                style={{ width: `${Math.min(100, Math.max(3, risk.daily.bufferPercent))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground dark:text-zinc-400 font-mono">
              <span>
                {isVi ? "Đầu ngày:" : "Day start:"}{" "}
                <strong className="text-foreground dark:text-white font-bold">
                  {formatCurrency(risk.daily.startingCapital)}
                </strong>
              </span>
              <span>
                {isVi ? "Ngưỡng rớt:" : "Breach at:"}{" "}
                <strong className="text-foreground dark:text-white font-bold">
                  {formatCurrency(risk.daily.breachThresholdLevel)}
                </strong>
              </span>
            </div>
            <div className="flex items-center justify-between text-[9.5px] text-muted-foreground dark:text-zinc-400 font-mono pt-1 border-t border-border/20">
              <span title={isVi ? "Đã chốt kể từ giờ reset" : "Realized since reset"}>
                {isVi ? "Chốt:" : "Clsd:"}{" "}
                <strong className={cn(risk.daily.closedPnlToday >= 0 ? "text-bull" : "text-bear", "font-bold font-mono")}>
                  {formatCurrency(risk.daily.closedPnlToday, { showSign: true })}
                </strong>
              </span>
              <span title={isVi ? "Thả nổi các lệnh đang mở" : "Floating of open trades"}>
                {isVi ? "Nổi:" : "Flt:"}{" "}
                <strong className={cn(risk.daily.floatingPnlToday >= 0 ? "text-bull" : "text-bear", "font-bold font-mono")}>
                  {formatCurrency(risk.daily.floatingPnlToday, { showSign: true })}
                </strong>
              </span>
              <span>
                {isVi ? "Tổng:" : "Total:"}{" "}
                <strong
                  className={cn(
                    risk.todayPnl >= 0 ? "text-bull" : "text-bear",
                    "font-bold font-mono"
                  )}
                >
                  {formatCurrency(risk.todayPnl, { showSign: true })}
                </strong>
                <span className="text-muted-foreground dark:text-zinc-400 font-mono ml-0.5">
                  / {formatCurrency(-risk.daily.limitAmount)}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Khoảng đệm lỗ tối đa (Max Drawdown) */}
        <div className="rounded-xl p-3.5 flex flex-col justify-between border border-border/80 dark:border-white/10 bg-card/60 dark:bg-white/[0.03] hover:border-border dark:hover:border-white/20 transition-all shadow-2xs dark:shadow-md relative overflow-hidden group">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-foreground dark:text-zinc-300 font-semibold flex items-center gap-2">
                <div
                  className="size-6 rounded-md flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isDark ? `${theme.accentColor}18` : `${effectiveAccentColor}15`,
                    color: effectiveAccentColor,
                    boxShadow: `inset 0 0 0 1px ${effectiveAccentColor}35`,
                  }}
                >
                  <ShieldAlertIcon className="size-3.5" />
                </div>
                <span>{isVi ? "Đệm lỗ tối đa (Max DD)" : "Max DD Buffer"}</span>
              </span>
              <span
                className={cn(
                  "font-mono font-bold text-xs px-2 py-0.5 rounded border",
                  risk.maxDrawdown.status === "safe" && "text-bull bg-bull/15 border-bull/30",
                  risk.maxDrawdown.status === "warning" && "text-warn bg-warn/15 border-warn/30",
                  (risk.maxDrawdown.status === "danger" || risk.maxDrawdown.status === "breached") &&
                    "text-bear bg-bear/15 border-bear/30"
                )}
                title={
                  isVi
                    ? `Đệm lỗ tối đa còn ${formatCurrency(risk.maxDrawdown.bufferRemaining)} (~${risk.maxDrawdown.remainingInR.toFixed(1)}R với 1R = $${config.oneRAmount})`
                    : `Max loss buffer: ${formatCurrency(risk.maxDrawdown.bufferRemaining)} (~${risk.maxDrawdown.remainingInR.toFixed(1)}R @ 1R = $${config.oneRAmount})`
                }
              >
                {isVi ? "Đệm" : "Buffer"} {formatCurrency(risk.maxDrawdown.bufferRemaining)}
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-black font-mono tracking-tight tabular-nums",
                  risk.maxDrawdown.status === "safe" && "text-bull",
                  risk.maxDrawdown.status === "warning" && "text-warn",
                  (risk.maxDrawdown.status === "danger" || risk.maxDrawdown.status === "breached") &&
                    "text-bear"
                )}
              >
                {formatCurrency(risk.maxDrawdown.bufferRemaining)}
              </div>
              <span className="text-[11px] text-muted-foreground dark:text-zinc-400 font-mono font-semibold">
                max -{risk.maxDrawdown.limitPercent}%
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="w-full bg-muted dark:bg-white/10 rounded-full h-1.5 overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  risk.maxDrawdown.status === "safe" && "bg-bull",
                  risk.maxDrawdown.status === "warning" && "bg-warn",
                  (risk.maxDrawdown.status === "danger" || risk.maxDrawdown.status === "breached") &&
                    "bg-bear"
                )}
                style={{ width: `${Math.min(100, Math.max(3, risk.maxDrawdown.bufferPercent))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground dark:text-zinc-400 font-mono">
              <span>
                {isVi ? "Ngưỡng vi phạm:" : "Hard stop:"}{" "}
                <strong className="text-foreground dark:text-white font-bold">
                  {formatCurrency(risk.maxDrawdown.breachThresholdLevel, { roundWhole: true })}
                </strong>
              </span>
              <span className="text-foreground/90 dark:text-zinc-300 font-semibold font-mono">
                {risk.maxDrawdown.bufferPercent.toFixed(0)}% {isVi ? "đệm" : "buffer"}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Tiến độ mục tiêu (Profit Target) */}
        <div className="rounded-xl p-3.5 flex flex-col justify-between border border-border/80 dark:border-white/10 bg-card/60 dark:bg-white/[0.03] hover:border-border dark:hover:border-white/20 transition-all shadow-2xs dark:shadow-md relative overflow-hidden group">
          <div>
            <div className="flex items-center justify-between text-xs gap-1">
              <div className="flex items-center gap-2 min-w-0">
                <div className="size-6 rounded-md bg-bull/15 text-bull ring-1 ring-bull/30 flex items-center justify-center shrink-0">
                  <TargetIcon className="size-3.5" />
                </div>
                <span className="text-foreground dark:text-zinc-300 font-semibold truncate">{isVi ? "Mục tiêu lợi nhuận" : "Profit Target"}</span>
                {risk.profitTarget.isCustom && (
                  <span
                    className="inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.5 rounded bg-bull/15 text-bull border border-bull/30"
                    title={isVi ? "Mục tiêu tùy chỉnh đã lưu trong database SQLite" : "Custom target saved to SQLite DB"}
                  >
                    <DatabaseIcon className="size-2.5" />
                    Custom
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={cn(
                    "font-mono font-bold text-xs px-2 py-0.5 rounded border",
                    risk.profitTarget.isAchieved
                      ? "text-bull bg-bull/15 border-bull/30"
                      : "text-muted-foreground bg-muted border-border dark:text-zinc-300 dark:bg-white/5 dark:border-white/10"
                  )}
                >
                  {config.profitTargetPercent === 0 && !risk.profitTarget.isCustom
                    ? isVi
                      ? "Tài khoản Funded"
                      : "Funded"
                    : `${risk.profitTarget.progressPercent.toFixed(1)}%`}
                </span>

                {/* Quick Edit Popover */}
                <Popover open={isTargetPopoverOpen} onOpenChange={setIsTargetPopoverOpen}>
                  <PopoverTrigger asChild>
                    <button
                      className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer border border-border/80 bg-background"
                      title={isVi ? "Tự chỉnh mục tiêu & lưu vào DB" : "Custom target & save to DB"}
                    >
                      <PencilIcon className="size-3" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    className="w-80 p-4 text-xs font-sans bg-popover text-popover-foreground border-border/70 backdrop-blur-2xl shadow-[var(--glass-shadow-elevated)] rounded-xl space-y-3 z-50"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-border/80 dark:border-white/10">
                      <div className="flex items-center gap-1.5">
                        <TargetIcon className="size-4 text-bull" />
                        <span className="font-bold text-foreground dark:text-white text-xs">
                          {isVi ? "Mục tiêu Lợi nhuận (Lưu DB)" : "Custom Profit Target"}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-muted-foreground dark:text-zinc-400">#{account.login}</span>
                    </div>

                    <p className="text-[11px] text-muted-foreground dark:text-zinc-300 leading-relaxed">
                      {isVi
                        ? "Thiết lập mục tiêu lợi nhuận riêng cho tài khoản. Dữ liệu sẽ được lưu vĩnh viễn vào SQLite database."
                        : "Set a custom profit target. Persisted permanently to SQLite DB."}
                    </p>

                    <div className="space-y-2.5 pt-1">
                      <div>
                        <Label className="text-[11px] text-muted-foreground dark:text-zinc-300 font-medium">
                          {isVi ? "Mục tiêu bằng tiền ($ USD)" : "Target Profit ($ USD)"}
                        </Label>
                        <div className="relative mt-1">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-zinc-400 font-mono text-xs">$</span>
                          <Input
                            type="number"
                            step="50"
                            min="0"
                            placeholder="500"
                            value={customTargetAmountInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomTargetAmountInput(val);
                              const cap = (account.initialBalance && account.initialBalance > 0) ? account.initialBalance : (account.balance || 10000);
                              if (val && !isNaN(Number(val)) && cap > 0) {
                                setCustomTargetPercentInput(((Number(val) / cap) * 100).toFixed(1));
                              }
                            }}
                            className="h-8 pl-6 font-mono text-xs bg-background dark:bg-black/80 border-input dark:border-white/10 text-foreground dark:text-white focus-visible:ring-1 focus-visible:ring-bull"
                          />
                        </div>
                      </div>

                      <div>
                        <Label className="text-[11px] text-muted-foreground dark:text-zinc-300 font-medium">
                          {isVi ? "Hoặc theo tỷ lệ vốn ban đầu (%)" : "Or Target Percentage (%)"}
                        </Label>
                        <div className="relative mt-1">
                          <Input
                            type="number"
                            step="0.5"
                            min="0"
                            placeholder="5.0"
                            value={customTargetPercentInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomTargetPercentInput(val);
                              const cap = (account.initialBalance && account.initialBalance > 0) ? account.initialBalance : (account.balance || 10000);
                              if (val && !isNaN(Number(val)) && cap > 0) {
                                setCustomTargetAmountInput(String(Math.round(cap * (Number(val) / 100))));
                              }
                            }}
                            className="h-8 pr-7 font-mono text-xs bg-background dark:bg-black/80 border-input dark:border-white/10 text-foreground dark:text-white focus-visible:ring-1 focus-visible:ring-bull"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-zinc-400 font-mono text-xs">%</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-2 border-t border-border/80 dark:border-white/10">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleResetCustomTarget}
                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground dark:text-zinc-400 dark:hover:text-white hover:bg-muted dark:hover:bg-white/5"
                        title={isVi ? "Xóa tùy chỉnh, quay về chuẩn quỹ" : "Reset to firm preset"}
                      >
                        <RotateCcwIcon className="size-3 mr-1" />
                        {isVi ? "Mặc định quỹ" : "Reset"}
                      </Button>

                      <Button
                        size="sm"
                        onClick={() => {
                          const amt = Number(customTargetAmountInput);
                          const pct = Number(customTargetPercentInput);
                          handleSaveCustomTarget(
                            !isNaN(amt) && amt > 0 ? amt : undefined,
                            !isNaN(pct) && pct > 0 ? pct : undefined
                          );
                        }}
                        className="h-7 px-3 text-[11px] font-bold bg-bull text-white dark:text-black hover:bg-bull/90 shadow-md gap-1"
                      >
                        <DatabaseIcon className="size-3" />
                        {dbStatus === "saving" ? (isVi ? "Đang lưu..." : "Saving...") : isVi ? "Lưu vào DB" : "Save to DB"}
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-black font-mono tracking-tight tabular-nums",
                  risk.profitTarget.currentProfit >= 0 ? "text-bull" : "text-bear"
                )}
              >
                {formatCurrency(risk.profitTarget.currentProfit, { showSign: true })}
              </div>
              <span className="text-[11px] text-muted-foreground dark:text-zinc-400 font-mono font-semibold">
                {config.profitTargetPercent > 0 || risk.profitTarget.isCustom
                  ? `/ ${formatCurrency(risk.profitTarget.targetAmount, { roundWhole: true })}`
                  : isVi
                  ? "Không áp target"
                  : "No target"}
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="w-full bg-muted dark:bg-white/10 rounded-full h-1.5 overflow-hidden">
              <div
                className="h-full bg-bull rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, risk.profitTarget.progressPercent))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground dark:text-zinc-400 font-mono">
              <span>
                {risk.profitTarget.isAchieved ? (
                  <strong className="text-bull font-bold flex items-center gap-1">
                    <CheckCircle2Icon className="size-3" />
                    {isVi ? "Đã đạt mục tiêu!" : "Target reached!"}
                  </strong>
                ) : (
                  <>
                    {isVi ? "Còn thiếu:" : "Remaining:"}{" "}
                    <strong className="text-foreground dark:text-white font-bold">
                      {formatCurrency(risk.profitTarget.remainingAmount)}
                    </strong>
                  </>
                )}
              </span>
              <span className="text-foreground/90 dark:text-zinc-300 font-semibold font-mono">
                {config.profitTargetPercent > 0 || risk.profitTarget.isCustom ? `+${risk.profitTarget.targetPercent.toFixed(1)}% target` : "Live P&L"}
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Ngày hợp lệ (Minimum Trading Days / Profitable Days) */}
        <div className="rounded-xl p-3.5 flex flex-col justify-between border border-border/80 dark:border-white/10 bg-card/60 dark:bg-white/[0.03] hover:border-border dark:hover:border-white/20 transition-all shadow-2xs dark:shadow-md relative overflow-hidden group">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span
                className="text-foreground dark:text-zinc-300 font-semibold flex items-center gap-2"
                title={
                  risk.tradingDays.type === "profitable_days"
                    ? isVi
                      ? `Yêu cầu ngày có lãi: Đóng tối thiểu 1 lệnh và tổng lãi ròng ngày ≥0.5% vốn gốc (≥ +${formatCurrency(risk.tradingDays.minDailyProfitAmount || 50)})`
                      : `Profitable day: Closed trades net profit ≥0.5% of initial cap (≥ +${formatCurrency(risk.tradingDays.minDailyProfitAmount || 50)})`
                    : isVi
                    ? "Mỗi ngày đóng ít nhất 1 lệnh"
                    : "At least 1 closed trade per day"
                }
              >
                <div className="size-6 rounded-md bg-sky-400/15 text-sky-500 dark:text-sky-400 ring-1 ring-sky-400/30 flex items-center justify-center shrink-0">
                  <CalendarDaysIcon className="size-3.5" />
                </div>
                <span>
                  {risk.tradingDays.type === "profitable_days"
                    ? isVi
                      ? "Ngày có lãi (≥0.5%)"
                      : "Min Profitable Days"
                    : isVi
                    ? "Ngày giao dịch hợp lệ"
                    : "Valid Trading Days"}
                </span>
              </span>
              <span
                className={cn(
                  "font-mono font-bold text-xs px-2 py-0.5 rounded border",
                  risk.tradingDays.isRequirementMet
                    ? "text-bull bg-bull/15 border-bull/30"
                    : "text-muted-foreground bg-muted border-border dark:text-zinc-300 dark:bg-white/5 dark:border-white/10"
                )}
              >
                {config.minTradingDays === 0
                  ? isVi
                    ? "Không bắt buộc"
                    : "No min days"
                  : risk.tradingDays.isRequirementMet
                  ? isVi
                    ? "Đạt yêu cầu"
                    : "Passed"
                  : isVi
                  ? `Còn ${risk.tradingDays.daysRemaining} ngày`
                  : `${risk.tradingDays.daysRemaining} ${risk.tradingDays.daysRemaining === 1 ? "day" : "days"} left`}
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between">
              <div className="text-xl sm:text-2xl font-black font-mono tracking-tight tabular-nums text-foreground dark:text-white">
                {risk.tradingDays.currentDays}{" "}
                <span className="text-xs text-muted-foreground dark:text-zinc-400 font-sans font-medium">
                  / {risk.tradingDays.minRequiredDays} {isVi ? "ngày" : "days"}
                </span>
              </div>
              <span className="text-xs font-mono">
                {risk.tradingDays.isRequirementMet ? (
                  <CheckCircle2Icon className="size-4 text-bull" />
                ) : (
                  <span className="text-muted-foreground dark:text-zinc-400 font-bold">✗</span>
                )}
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="w-full bg-muted dark:bg-white/10 rounded-full h-1.5 overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  risk.tradingDays.isRequirementMet ? "bg-bull" : "bg-info"
                )}
                style={{
                  width: `${
                    risk.tradingDays.minRequiredDays > 0
                      ? Math.min(
                          100,
                          Math.max(
                            5,
                            (risk.tradingDays.currentDays / risk.tradingDays.minRequiredDays) * 100
                          )
                        )
                      : 100
                  }%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground dark:text-zinc-400 font-mono">
              <span>
                {risk.tradingDays.type === "profitable_days" ? (
                  <span>
                    {isVi ? "Cần:" : "Need:"}{" "}
                    <strong className="text-foreground dark:text-white font-bold">
                      ≥+{formatCurrency(risk.tradingDays.minDailyProfitAmount || 50)}{isVi ? "/ngày" : "/day"}
                    </strong>
                  </span>
                ) : (
                  <span>
                    1R = <strong className="text-foreground dark:text-white font-bold">${config.oneRAmount}</strong>
                  </span>
                )}
              </span>
              <span className="text-muted-foreground dark:text-zinc-300 font-medium font-mono">
                {theme.shortName} · {config.phase === "phase1" ? "Phase 1" : config.phase === "phase2" ? "Phase 2" : config.phase === "phase3" ? "Phase 3" : "Funded"}
              </span>
            </div>
          </div>
            {/* Account Age Display */}
            <div className="flex items-center justify-between text-[10px] font-mono border-t border-border/30 dark:border-white/10 pt-1.5 mt-1 text-muted-foreground dark:text-zinc-400">
              <span className="flex items-center gap-1">
                <ClockIcon className="size-3 text-primary" />
                <span>{isVi ? "Tuổi tài khoản:" : "Account age:"}</span>
              </span>
              <span className="font-bold text-foreground dark:text-white">
                {risk.accountAgeDays > 0
                  ? (isVi ? `${risk.accountAgeDays} ngày` : `${risk.accountAgeDays} ${risk.accountAgeDays === 1 ? "day" : "days"}`)
                  : (isVi ? "Chưa vào lệnh" : "No trades")}
                {risk.firstTradeDate ? (
                  <span className="text-[9px] text-muted-foreground dark:text-zinc-400 font-normal ml-1">
                    ({isVi ? `từ ${risk.firstTradeDate}` : `since ${risk.firstTradeDate}`})
                  </span>
                ) : null}
              </span>
            </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          4. PRODUCT RULES DRAWER / EXPANDED SECTION (Shown in full focus view)
         ───────────────────────────────────────────────────────────────────────────── */}
      {isFullView && (
        <div className="relative z-10 mt-5 pt-4 border-t border-border/80 dark:border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl p-3.5 bg-card/60 dark:bg-white/[0.03] border border-border/80 dark:border-white/10 space-y-2 shadow-2xs dark:shadow-md">
            <div className="font-bold text-foreground dark:text-white flex items-center gap-2">
              <div
                className="size-7 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: isDark ? `${theme.accentColor}18` : `${effectiveAccentColor}15`,
                  color: effectiveAccentColor,
                  boxShadow: `inset 0 0 0 1px ${effectiveAccentColor}35`,
                }}
              >
                <ShieldCheckIcon className="size-4" />
              </div>
              <span>
                {isVi ? `Quy định tin tức & cuối tuần (${theme.firmName})` : `News & Weekend Rules (${theme.firmName})`}
              </span>
            </div>
            <div className="space-y-1.5 text-muted-foreground dark:text-zinc-300 text-[11px] leading-relaxed">
              <div>
                • <strong className="text-foreground dark:text-white font-bold">{isVi ? "Tin tức:" : "News:"}</strong> {getProductNewsRule(risk.activeProductRule, isVi ? "vi" : "en")}
              </div>
              <div>
                • <strong className="text-foreground dark:text-white font-bold">{isVi ? "Cuối tuần:" : "Weekend:"}</strong> {getProductWeekendRule(risk.activeProductRule, isVi ? "vi" : "en")}
              </div>
            </div>
          </div>

          <div className="rounded-xl p-3.5 bg-card/60 dark:bg-white/[0.03] border border-border/80 dark:border-white/10 space-y-2 shadow-2xs dark:shadow-md">
            <div className="font-bold text-foreground dark:text-white flex items-center gap-2">
              <div className="size-7 rounded-lg flex items-center justify-center shrink-0 bg-bull/15 text-bull ring-1 ring-bull/30">
                <TargetIcon className="size-4" />
              </div>
              <span>{isVi ? "Khuyến nghị quản trị vốn cho sản phẩm" : "Capital Allocation Tip"}</span>
            </div>
            <p className="text-muted-foreground dark:text-zinc-300 text-[11px] leading-relaxed">
              {isVi
                ? `Với ${risk.activeProductRule.nameVi}, mức rủi ro tối ưu là ${risk.activeProductRule.recommendedRiskPerTrade}. Đệm ngày hiện còn ${formatCurrency(risk.daily.bufferRemaining)}, khuyến nghị chỉ đi tối đa ${Math.max(1, Math.min(3, Math.floor(risk.daily.bufferRemaining / (config.oneRAmount || 500))))} vị thế với khối lượng chuẩn để đảm bảo an toàn.`
                : `For ${risk.activeProductRule.name}, recommended risk is ${risk.activeProductRule.recommendedRiskPerTrade}. Daily buffer is ${formatCurrency(risk.daily.bufferRemaining)}; recommend at most ${Math.max(1, Math.min(3, Math.floor(risk.daily.bufferRemaining / (config.oneRAmount || 500))))} standard position(s).`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
