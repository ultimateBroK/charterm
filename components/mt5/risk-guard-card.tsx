"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRiskGuardConfig } from "@/hooks/use-risk-guard-config";
import { RollingNumber } from "@/components/panelui/rolling-number";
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
  DEFAULT_RISK_GUARD_CONFIG,
  FIRM_BRAND_THEMES,
  PROP_FIRM_MODELS,
  getModelsForFirm,
  getFirmDisplayName,
  getFirmShortName,
  getPresetDisplayName,
  getModelDrawdownTypeName,
  getModelNewsRule,
  getModelHoldingRule,
  getModelResetTime,
  getProductNewsRule,
  getProductWeekendRule,
  type RiskGuardConfig,
  type RiskFirmId,
  type RiskPhaseId,
  type RiskAssetCategory,
  type RiskStatusLevel,
} from "@/lib/mt5/risk-calc";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { RangeMeter, type RangeMeterColor } from "@/components/panelui/range-meter";
import { Frame } from "@/components/panelui/frame";

function riskStatusToMeterColor(status: RiskStatusLevel): RangeMeterColor {
  if (status === "safe") return "success";
  if (status === "warning") return "warning";
  return "destructive";
}
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Menu } from "@/components/panelui/menu";
import { Select } from "@/components/panelui/select";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/panelui/popover";
import { formatCurrency } from "@/lib/mt5/format";

interface RiskGuardCardProps {
  account: Mt5AccountSummary;
  history?: Mt5HistoryTrade[];
  positions?: Mt5Position[];
  overrideConfig?: RiskGuardConfig | null;
  className?: string;
  isFullView?: boolean;
}

export function RiskGuardCard({
  account,
  history = [],
  positions = [],
  overrideConfig = null,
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
    config: storedConfig,
    dbStatus,
    saveConfig,
    resetToAutoDetect,
  } = useRiskGuardConfig(account);
  const [overridePreview, setOverridePreview] = useState<RiskGuardConfig | null>(null);
  useEffect(() => {
    setOverridePreview(null);
  }, [account.login, overrideConfig?.presetName, overrideConfig?.firm]);
  const config = overridePreview ?? overrideConfig ?? storedConfig;

  const [isTargetPopoverOpen, setIsTargetPopoverOpen] = useState(false);
  const [customTargetAmountInput, setCustomTargetAmountInput] = useState<string>("");
  const [customTargetPercentInput, setCustomTargetPercentInput] = useState<string>("");

  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [tempConfig, setTempConfig] = useState<RiskGuardConfig>(config);
  const configSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingConfigDraftRef = useRef<RiskGuardConfig | null>(null);
  const targetSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingTargetDraftRef = useRef<{ amt?: number; pct?: number } | null>(null);

  const autoSaveConfig = useCallback(
    async (newConfig: RiskGuardConfig) => {
      if (overrideConfig) {
        setOverridePreview(newConfig);
      }
      await saveConfig(newConfig);
    },
    [overrideConfig, saveConfig],
  );

  const flushPendingConfigSave = useCallback(() => {
    if (configSaveTimerRef.current) {
      clearTimeout(configSaveTimerRef.current);
      configSaveTimerRef.current = null;
    }
    if (pendingConfigDraftRef.current) {
      const pending = pendingConfigDraftRef.current;
      pendingConfigDraftRef.current = null;
      void autoSaveConfig(pending);
    }
  }, [autoSaveConfig]);

  const updateTempConfigAndAutoSave = useCallback(
    (nextConfig: RiskGuardConfig, immediate = false) => {
      setTempConfig(nextConfig);
      if (immediate) {
        if (configSaveTimerRef.current) {
          clearTimeout(configSaveTimerRef.current);
          configSaveTimerRef.current = null;
        }
        pendingConfigDraftRef.current = null;
        void autoSaveConfig(nextConfig);
        return;
      }
      pendingConfigDraftRef.current = nextConfig;
      if (configSaveTimerRef.current) {
        clearTimeout(configSaveTimerRef.current);
      }
      configSaveTimerRef.current = setTimeout(() => {
        configSaveTimerRef.current = null;
        const pending = pendingConfigDraftRef.current;
        pendingConfigDraftRef.current = null;
        if (pending) {
          void autoSaveConfig(pending);
        }
      }, 350);
    },
    [autoSaveConfig],
  );

  const flushPendingTargetSave = useCallback(() => {
    if (targetSaveTimerRef.current) {
      clearTimeout(targetSaveTimerRef.current);
      targetSaveTimerRef.current = null;
    }
    if (pendingTargetDraftRef.current) {
      const { amt, pct } = pendingTargetDraftRef.current;
      pendingTargetDraftRef.current = null;
      const updated: RiskGuardConfig = {
        ...config,
        customProfitTargetAmount: amt !== undefined && amt > 0 ? amt : undefined,
        customProfitTargetPercent: pct !== undefined && pct > 0 ? pct : undefined,
      };
      void autoSaveConfig(updated);
    }
  }, [autoSaveConfig, config]);

  const scheduleCustomTargetAutoSave = useCallback(
    (amtVal?: number, pctVal?: number) => {
      pendingTargetDraftRef.current = { amt: amtVal, pct: pctVal };
      if (targetSaveTimerRef.current) {
        clearTimeout(targetSaveTimerRef.current);
      }
      targetSaveTimerRef.current = setTimeout(() => {
        targetSaveTimerRef.current = null;
        const pending = pendingTargetDraftRef.current;
        pendingTargetDraftRef.current = null;
        if (pending) {
          const updated: RiskGuardConfig = {
            ...config,
            customProfitTargetAmount:
              pending.amt !== undefined && pending.amt > 0 ? pending.amt : undefined,
            customProfitTargetPercent:
              pending.pct !== undefined && pending.pct > 0 ? pending.pct : undefined,
          };
          void autoSaveConfig(updated);
        }
      }, 350);
    },
    [autoSaveConfig, config],
  );

  useEffect(() => {
    return () => {
      if (configSaveTimerRef.current) clearTimeout(configSaveTimerRef.current);
      if (targetSaveTimerRef.current) clearTimeout(targetSaveTimerRef.current);
    };
  }, []);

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
    await autoSaveConfig(newConfig);
    setIsConfigOpen(false);
  };

  const handleResetCustomTarget = async () => {
    if (targetSaveTimerRef.current) {
      clearTimeout(targetSaveTimerRef.current);
      targetSaveTimerRef.current = null;
    }
    pendingTargetDraftRef.current = null;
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

    const nextPhase: RiskPhaseId =
      model.totalSteps === 0
        ? "funded"
        : model.totalSteps === 1 && (config.phase === "phase2" || config.phase === "phase3")
          ? "phase1"
          : model.totalSteps === 2 && config.phase === "phase3"
            ? "phase2"
            : config.phase;

    let targetPct = 0;
    if (nextPhase === "phase1") {
      targetPct = model.profitTargetPhase1Percent;
    } else if (nextPhase === "phase2") {
      targetPct = model.profitTargetPhase2Percent ?? model.profitTargetPhase1Percent;
    } else if (nextPhase === "phase3") {
      targetPct = model.profitTargetPhase3Percent ?? model.profitTargetPhase1Percent;
    } else {
      targetPct = 0;
    }

    const phaseLabel =
      nextPhase === "phase1"
        ? "Phase 1"
        : nextPhase === "phase2"
        ? "Phase 2"
        : nextPhase === "phase3"
        ? "Phase 3"
        : "Funded";

    const updated: RiskGuardConfig = {
      ...config,
      firm: model.firmId,
      phase: nextPhase,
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

  const handleSelectAssetClass = (asset: RiskAssetCategory) => {
    const updated: RiskGuardConfig = {
      ...config,
      activeAssetClass: asset,
    };
    handleSaveConfig(updated);
  };

  const handleResetToAutoDetect = () => {
    setOverridePreview(null);
    resetToAutoDetect();
  };

  // Calculate metrics
  const risk = useMemo(
    () => calculateRiskGuard(account, history, positions, config, isVi ? "vi" : "en"),
    [account, history, positions, config, isVi]
  );

  useEffect(() => {
    setTempConfig({ ...config, oneRAmount: risk.config.oneRAmount });
  }, [config, risk.config.oneRAmount, isConfigOpen]);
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
  const localeKey = isVi ? "vi" : "en";
  const displayFirmName = getFirmDisplayName(theme, localeKey);
  const displayFirmShort = getFirmShortName(theme, localeKey);
  const isLiveProprOverride = Boolean(overrideConfig && !overridePreview && config.firm === "propr");
  const displayModelTitle = isLiveProprOverride
    ? config.presetName.replace(/^Propr\s+/i, "")
    : risk.selectedModel
      ? isVi
        ? risk.selectedModel.nameVi
        : risk.selectedModel.name
      : getPresetDisplayName(risk, localeKey);
  const headerHeading =
    displayModelTitle && displayModelTitle !== displayFirmName
      ? `${displayFirmName} · ${displayModelTitle}`
      : displayFirmName;
  const drawdownBadgeLabel = getModelDrawdownTypeName(
    risk.selectedModel,
    localeKey,
    risk.maxDrawdown.limitPercent,
    risk.config.drawdownType
  );
  const visiblePhases: RiskPhaseId[] =
    risk.selectedModel?.totalSteps === 0
      ? ["funded"]
      : risk.selectedModel?.totalSteps === 1
        ? ["phase1", "funded"]
        : [
            "phase1",
            "phase2",
            ...(risk.selectedModel?.totalSteps === 3 ? (["phase3"] as RiskPhaseId[]) : []),
            "funded",
          ];

  const getStatusBadge = (status: RiskStatusLevel) => {
    switch (status) {
      case "safe":
        return {
          variant: "success" as const,
          dot: true as const,
          label: isVi ? "AN TOÀN" : "SAFE",
          icon: ShieldCheckIcon,
        };
      case "warning":
        return {
          variant: "warning" as const,
          dot: true as const,
          label: isVi ? "CẢNH BÁO" : "WARNING",
          icon: AlertTriangleIcon,
        };
      case "danger":
        return {
          variant: "destructive" as const,
          dot: true as const,
          label: isVi ? "NGUY HIỂM" : "DANGER",
          icon: ShieldAlertIcon,
        };
      case "breached":
        return {
          variant: "destructive" as const,
          dot: "pulse" as const,
          className: "font-black",
          label: isVi ? "VI PHẠM" : "BREACHED",
          icon: XCircleIcon,
        };
    }
  };

  const statusBadge = getStatusBadge(risk.overallStatus);

  const assetsList: { id: RiskAssetCategory; labelVi: string; labelEn: string; icon: any }[] = [
    { id: "forex", labelVi: "Forex (Ngoại hối)", labelEn: "Forex FX", icon: CoinsIcon },
    { id: "metals", labelVi: "Vàng (XAUUSD)", labelEn: "Gold (XAU)", icon: FlameIcon },
    { id: "indices", labelVi: "Chỉ số (US30/NAS)", labelEn: "Indices", icon: TrendingUpIcon },
    { id: "crypto", labelVi: "Crypto (BTC/ETH)", labelEn: "Crypto", icon: CpuIcon },
  ];

  return (
    <div className={cn("flex flex-col gap-3 min-w-0", className)}>
      {/* Band 1: Unified Header + 4-Cell Risk Quota Bento */}
      <Frame variant="band" className="min-w-0">
        <Frame.Panel className="p-0 overflow-hidden">
          {/* 1. Header row: firm brand badge, auto-detect status, controls */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-border/60">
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
              <h3 className="text-sm sm:text-base font-extrabold text-foreground tracking-tight font-sans">
                {headerHeading}
              </h3>

              {/* Status Badge */}
              <Badge
                variant={statusBadge.variant}
                size="sm"
                dot={statusBadge.dot}
                className={cn("font-mono font-bold tracking-wider", statusBadge.className)}
              >
                {statusBadge.label}
              </Badge>

              {/* Drawdown Type Badge */}
              <Badge
                variant="outline"
                size="sm"
                className="font-mono font-bold border-border/40 bg-muted/40 text-foreground/90"
                title={isVi ? `Cơ chế drawdown: ${drawdownBadgeLabel}` : `Drawdown rule: ${drawdownBadgeLabel}`}
              >
                <span className="size-1.5 rounded-full" style={{ backgroundColor: effectiveAccentColor }} />
                <span>{drawdownBadgeLabel}</span>
              </Badge>

              {/* Auto-detected Pill Badge */}
              {risk.autoDetection.isAutoDetected && (
                <Badge
                  variant="outline"
                  size="sm"
                  className="hidden sm:inline-flex font-mono font-semibold border-border/40 bg-muted/40 text-muted-foreground"
                  title={isVi ? `Khớp tự động từ thông tin tài khoản (${risk.autoDetection.detectedFrom})` : `Auto-detected from account (${risk.autoDetection.detectedFrom})`}
                >
                  <ZapIcon className="size-2.5 text-warn animate-pulse" />
                  <span>{isVi ? "Tự nhận diện" : "Auto-detect"}</span>
                </Badge>
              )}

              {/* SQLite DB Status Indicator */}
              {dbStatus === "saving" && (
                <Badge variant="warning" size="sm" dot="pulse" className="font-mono">
                  {isVi ? "Đang lưu DB..." : "Saving DB..."}
                </Badge>
              )}
              {dbStatus === "saved" && (
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono border border-bull/30 bg-bull/10 text-bull">
                  <CheckIcon className="size-2.5" />
                  <span>{isVi ? "Đã lưu DB" : "Saved DB"}</span>
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground font-medium mt-0.5">
              {risk.statusMessage}
            </p>
          </div>
        </div>

        {/* Right: Model Selector & Phase Toggle & Settings */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Account Model Selector Dropdown */}
          <Menu>
            <Menu.Trigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="px-2.5 text-xs font-semibold gap-1.5"
                />
              }
            >
              <SparklesIcon className="size-3.5" style={{ color: effectiveAccentColor }} />
              <span className="font-bold">{displayFirmShort}</span>
              <span className="text-muted-foreground/60">·</span>
              <span className="font-semibold truncate max-w-[120px] sm:max-w-[150px]">
                {isLiveProprOverride
                  ? displayModelTitle
                  : risk.selectedModel
                    ? (isVi ? risk.selectedModel.nameVi : risk.selectedModel.name)
                    : (isVi ? "Chọn Model" : "Select Model")}
              </span>
              <ChevronDownIcon className="size-3 opacity-60 ml-0.5" />
            </Menu.Trigger>
            <Menu.Content align="end" className="w-88 max-h-[460px] overflow-y-auto">
              <Menu.Group>
                <Menu.GroupLabel className="flex items-center justify-between">
                  <span>{isVi ? "Chọn Loại Tài Khoản (Model)" : "Select Account Model"}</span>
                  <span className="font-mono opacity-75">Playbook 2026</span>
                </Menu.GroupLabel>
              </Menu.Group>
              <Menu.Separator />

              <Menu.RadioGroup
                value={config.modelId ?? risk.selectedModel?.id ?? ""}
                onValueChange={(value) => handleSelectModel(value)}
              >
                {/* Grouped by 5 Prop Firms */}
                {(["propr", "goat", "ftmo", "the5ers", "e8"] as RiskFirmId[]).map((firmId, idx) => {
                  const f = FIRM_BRAND_THEMES[firmId];
                  const models = getModelsForFirm(firmId);
                  const isCurrentFirm = config.firm === firmId;

                  return (
                    <Menu.Group key={firmId}>
                      {idx > 0 && <Menu.Separator />}
                      <Menu.GroupLabel className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-foreground/90">
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: isDark ? f.accentColor : (f.accentColorLight || f.accentColor) }}
                          />
                          <span>{getFirmDisplayName(f, localeKey)}</span>
                        </span>
                        {isCurrentFirm && (
                          <Menu.Badge>{isVi ? "Đang chọn" : "Active"}</Menu.Badge>
                        )}
                      </Menu.GroupLabel>
                      {models.map((model) => (
                        <Menu.RadioItem
                          key={model.id}
                          value={model.id}
                          closeOnClick
                        >
                          <div className="min-w-0 flex-1 flex flex-col">
                            <span className="flex items-center gap-1.5 font-medium truncate">
                              <span className="truncate">{isVi ? model.nameVi : model.name}</span>
                              {model.id === "goat_2step_goat" && (
                                <Badge variant="warning" size="sm" className="h-4 px-1 text-[10px] font-mono">
                                  User
                                </Badge>
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground tabular-nums truncate">
                              {isVi ? "Ngày" : "Daily"} {model.maxDailyLossPercent}% · Max {model.maxTotalLossPercent}% · {getModelDrawdownTypeName(model, localeKey)}
                            </span>
                          </div>
                          <Menu.Badge className="font-mono">
                            {model.totalSteps === 0 ? "Instant" : isVi ? `${model.totalSteps}-Bước` : `${model.totalSteps}-Step`}
                          </Menu.Badge>
                        </Menu.RadioItem>
                      ))}
                    </Menu.Group>
                  );
                })}
              </Menu.RadioGroup>

              {/* Reset to Live Propr or Auto-detect option */}
              {(autoDet.isAutoDetected || overridePreview) && (
                <>
                  <Menu.Separator />
                  <Menu.Item onClick={handleResetToAutoDetect}>
                    <RotateCcwIcon className="text-warn" />
                    <span className="text-warn">
                      {overridePreview
                        ? isVi
                          ? "Quay về thông số Propr Live"
                          : "Reset to Propr Live"
                        : isVi
                          ? "Tự động khớp lại từ tài khoản"
                          : "Reset to Auto-detect"}
                    </span>
                    <Menu.Badge className="font-mono">
                      {overridePreview ? "Live" : autoDet.suggestedModelId}
                    </Menu.Badge>
                  </Menu.Item>
                </>
              )}
            </Menu.Content>
          </Menu>

          {/* Phase Quick Toggle (P1 | P2 | P3? | Funded) */}
          <ButtonGroup aria-label={isVi ? "Giai đoạn tài khoản" : "Account phase"}>
            {visiblePhases.map((phaseId) => {
              const isActive = config.phase === phaseId;
              const label = phaseId === "phase1" ? "P1" : phaseId === "phase2" ? "P2" : phaseId === "phase3" ? "P3" : "Funded";
              return (
                <Button
                  key={phaseId}
                  variant="ghost"
                  size="xs"
                  aria-pressed={isActive}
                  onClick={() => handleSelectPhase(phaseId)}
                  className="h-6 px-2.5 text-[11px] font-mono font-bold"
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
                </Button>
              );
            })}
          </ButtonGroup>

          {/* Settings Popover */}
          <Popover
            open={isConfigOpen}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) flushPendingConfigSave();
              setIsConfigOpen(nextOpen);
            }}
          >
            <PopoverTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="px-2.5 text-xs font-semibold gap-1.5"
                  title={isVi ? "Cấu hình chi tiết thông số quỹ" : "Custom parameters"}
                >
                  <SlidersHorizontalIcon className="size-3.5" style={{ color: effectiveAccentColor }} />
                  <span className="hidden sm:inline">{isVi ? "Tùy biến" : "Config"}</span>
                </Button>
              }
            />
            <PopoverContent align="end" className="w-80 p-4 space-y-3.5 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-border/40">
                <span className="font-bold text-sm text-foreground">
                  {isVi ? "Cài đặt thông số rủi ro" : "Risk Parameters"}
                </span>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => updateTempConfigAndAutoSave(DEFAULT_RISK_GUARD_CONFIG, true)}
                  className="h-6 px-2 text-[11px] text-muted-foreground"
                >
                  <RotateCcwIcon className="size-3" />
                  {isVi ? "Mặc định" : "Reset"}
                </Button>
              </div>

              <div className="space-y-2.5">
                <div>
                  <Label className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium">
                    {isVi ? "Model Quỹ (Playbook 2026)" : "Account Model (Playbook 2026)"}
                  </Label>
                  <Select
                    items={(["propr", "goat", "ftmo", "the5ers", "e8"] as RiskFirmId[]).flatMap((firmId) =>
                      getModelsForFirm(firmId).map((m) => ({ value: m.id, label: isVi ? m.nameVi : m.name })),
                    )}
                    value={tempConfig.modelId || null}
                    onValueChange={(val) => {
                      if (!val) return;
                      const m = PROP_FIRM_MODELS[val];
                      if (m) {
                        const targetPct =
                          tempConfig.phase === "phase1"
                            ? m.profitTargetPhase1Percent
                            : tempConfig.phase === "phase2"
                            ? (m.profitTargetPhase2Percent ?? m.profitTargetPhase1Percent)
                            : tempConfig.phase === "phase3"
                            ? (m.profitTargetPhase3Percent ?? m.profitTargetPhase1Percent)
                            : 0;
                        const phaseLabel =
                          tempConfig.phase === "phase1"
                            ? "Phase 1"
                            : tempConfig.phase === "phase2"
                              ? "Phase 2"
                              : tempConfig.phase === "phase3"
                                ? "Phase 3"
                                : "Funded";
                        updateTempConfigAndAutoSave({
                          ...tempConfig,
                          firm: m.firmId,
                          modelId: m.id,
                          maxDailyLossPercent: m.maxDailyLossPercent,
                          maxTotalLossPercent: m.maxTotalLossPercent,
                          drawdownType: m.drawdownType,
                          minTradingDays: m.minTradingDays,
                          profitTargetPercent: targetPct,
                          presetName: `${m.name} · ${phaseLabel}`,
                        }, true);
                      }
                    }}
                  >
                    <Select.Trigger size="sm" className="w-full font-sans text-xs mt-1">
                      <Select.Value placeholder={isVi ? "-- Chọn Model chính xác --" : "-- Select Model --"} />
                    </Select.Trigger>
                    <Select.Content className="max-h-60">
                      {(["propr", "goat", "ftmo", "the5ers", "e8"] as RiskFirmId[]).map((firmId) => (
                        <Select.Group key={firmId}>
                          <Select.GroupLabel className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 py-1">
                            {getFirmDisplayName(FIRM_BRAND_THEMES[firmId], localeKey)}
                          </Select.GroupLabel>
                          {getModelsForFirm(firmId).map((m) => (
                            <Select.Item key={m.id} value={m.id} className="text-xs">
                              {isVi ? m.nameVi : m.name} ({isVi ? "Ngày" : "Daily"} {m.maxDailyLossPercent}%, Max {m.maxTotalLossPercent}%)
                            </Select.Item>
                          ))}
                        </Select.Group>
                      ))}
                    </Select.Content>
                  </Select>
                </div>

                <div>
                  <Label className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium">
                    {isVi ? "Vốn ban đầu ($ Initial Capital)" : "Initial Capital ($)"}
                  </Label>
                  <Input
                    type="number"
                    value={tempConfig.initialBalance}
                    onChange={(e) =>
                      updateTempConfigAndAutoSave({
                        ...tempConfig,
                        preset: "custom",
                        firm: "custom",
                        presetName: isVi ? "Tùy biến" : "Custom",
                        initialBalance: Number(e.target.value) || 0,
                      })
                    }
                    className="h-8 font-mono text-xs mt-1 bg-background border-input text-foreground"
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
                        updateTempConfigAndAutoSave({
                          ...tempConfig,
                          preset: "custom",
                          firm: "custom",
                          presetName: isVi ? "Tùy biến" : "Custom",
                          maxDailyLossPercent: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 font-mono text-xs mt-1 bg-background border-input text-foreground"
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
                        updateTempConfigAndAutoSave({
                          ...tempConfig,
                          preset: "custom",
                          firm: "custom",
                          presetName: isVi ? "Tùy biến" : "Custom",
                          maxTotalLossPercent: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 font-mono text-xs mt-1 bg-background border-input text-foreground"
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
                        updateTempConfigAndAutoSave({
                          ...tempConfig,
                          preset: "custom",
                          firm: "custom",
                          presetName: isVi ? "Tùy biến" : "Custom",
                          profitTargetPercent: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 font-mono text-xs mt-1 bg-background border-input text-foreground"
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
                        updateTempConfigAndAutoSave({
                          ...tempConfig,
                          preset: "custom",
                          firm: "custom",
                          presetName: isVi ? "Tùy biến" : "Custom",
                          oneRAmount: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 font-mono text-xs mt-1 bg-background border-input text-foreground"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-border-subtle">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    flushPendingConfigSave();
                    setIsConfigOpen(false);
                  }}
                  className="font-semibold"
                >
                  {isVi ? "Hoàn tất" : "Done"}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* 2. Unified 4-column Risk Quota Bento */}
      <div
        className={cn(
          "relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0",
          "divide-y sm:divide-y-0 lg:divide-x divide-border/60",
          "sm:[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(n+3)]:border-t",
          "lg:[&>*:nth-child(odd)]:border-r-0 lg:[&>*:nth-child(n+3)]:border-t-0"
        )}
      >
        {/* Cell 1: Daily DD Buffer */}
        <div className="p-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5 text-xs">
              <span className="text-foreground font-semibold flex items-center gap-2 min-w-0">
                <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0">
                  <FlameIcon className="size-3.5" />
                </div>
                <span className="truncate">{isVi ? "Đệm lỗ ngày" : "Daily DD Buffer"}</span>
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-bold text-[11px] px-1.5 py-0.5 rounded border shrink-0",
                  risk.daily.status === "safe" && "text-foreground/85 bg-muted/40 border-border/60",
                  risk.daily.status === "warning" && "text-warn bg-warn/15 border-warn/30",
                  (risk.daily.status === "danger" || risk.daily.status === "breached") &&
                    "text-bear bg-bear/15 border-bear/30"
                )}
                title={
                  isVi
                    ? `Đệm lỗ ngày còn ${formatCurrency(risk.daily.bufferRemaining)} (~${risk.daily.remainingInR.toFixed(1)}R với 1R = $${risk.config.oneRAmount})`
                    : `Daily buffer: ${formatCurrency(risk.daily.bufferRemaining)} (~${risk.daily.remainingInR.toFixed(1)}R @ 1R = $${risk.config.oneRAmount})`
                }
              >
                {risk.daily.remainingInR.toFixed(1)}R
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-bold font-sans tracking-tight tabular-nums leading-none",
                  risk.daily.status === "safe" && "text-foreground",
                  risk.daily.status === "warning" && "text-warn",
                  (risk.daily.status === "danger" || risk.daily.status === "breached") &&
                    "text-bear"
                )}
              >
                <RollingNumber value={risk.daily.bufferRemaining} format={{ style: "currency", currency: "USD" }} />
              </div>
              <span className="text-[11px] text-muted-foreground font-mono tabular-nums font-semibold shrink-0">
                {isVi ? "tối đa" : "max"} -{risk.daily.limitPercent}%
              </span>
            </div>

            <RangeMeter
              size="compact"
              ticks={25}
              min={0}
              max={100}
              value={Math.min(100, Math.max(0, risk.daily.bufferPercent))}
              color={riskStatusToMeterColor(risk.daily.status)}
              label={isVi ? "Mức đệm lỗ ngày" : "Daily DD Buffer Meter"}
              formatValue={(v) => `${v.toFixed(0)}%`}
            />
          </div>

          <div className="mt-auto pt-2 border-t border-border/40 space-y-1 text-[11px] font-mono tabular-nums text-muted-foreground">
            {risk.daily.isSoftPause && (
              <div
                className="px-2 py-0.5 rounded bg-warn/15 border border-warn/30 text-warn font-semibold truncate"
                title={isVi ? risk.daily.softPauseExplanationVi : risk.daily.softPauseExplanationEn}
              >
                {isVi ? "Daily Pause (Soft: Tạm dừng giao dịch trong ngày)" : "Daily Pause (Soft: Resumes after reset)"}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 min-w-0 truncate">
                <ClockIcon className="size-3 shrink-0 text-muted-foreground" />
                <span className="inline-flex items-baseline gap-1 truncate">
                  <span>{isVi ? "Reset sau" : "Reset in"}</span>
                  {(() => {
                    const cd = liveCountdown || risk.resetInfo?.countdownFormatted || "";
                    const m = cd.match(/(\d+)h\s*(\d+)m/i);
                    if (m) {
                      return (
                        <strong className="text-foreground font-bold inline-flex items-baseline">
                          <RollingNumber value={Number(m[1])} format={{ useGrouping: false, maximumFractionDigits: 0 }} duration={300} />
                          <span>h&nbsp;</span>
                          <RollingNumber value={Number(m[2])} format={{ useGrouping: false, maximumFractionDigits: 0 }} duration={300} />
                          <span>m</span>
                        </strong>
                      );
                    }
                    return <strong className="text-foreground font-bold">{cd}</strong>;
                  })()}
                </span>
              </span>
              <span className="shrink-0">{risk.resetInfo?.resetTimeLocalFormatted}</span>
            </div>
            <div
              className="truncate text-[10.5px] opacity-85"
              title={isVi ? risk.resetInfo?.ruleExplanationVi : risk.resetInfo?.ruleExplanationEn}
            >
              {risk.config.firm === "propr" && (
                isVi ? "Mốc: Balance lúc 00:00 UTC (07:00 VN)" : "Base: 00:00 UTC Balance (07:00 ICT)"
              )}
              {risk.config.firm === "goat" && (
                risk.config.modelId === "goat_1dollar"
                  ? (isVi ? "Mốc: 3% vốn ban đầu ($30 cố định)" : "Base: 3% initial ($30 static)")
                  : (isVi ? "Mốc: max(Balance, Equity) lúc 17:00 EST" : "Base: max(Balance, Equity) @ 17:00 EST")
              )}
              {risk.config.firm === "ftmo" && (isVi ? `Mốc: Balance 00:00 CE(S)T − 5% vốn gốc` : `Base: 00:00 CE(S)T Balance − 5% initial`)}
              {risk.config.firm === "the5ers" && (isVi ? `Mốc: max(Balance, Equity) 00:00 EET` : `Base: max(Balance, Equity) @ 00:00 EET`)}
              {risk.config.firm === "e8" && (isVi ? `Mốc: Balance 00:00 server − ${risk.daily.limitPercent}% vốn gốc` : `Base: 00:00 server Balance − ${risk.daily.limitPercent}% initial`)}
              {risk.config.firm === "custom" && (isVi ? "Mốc: Balance đầu ngày chu kỳ 17:00 NY" : "Base: Day start @ 17:00 NY")}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span>
                {isVi ? "Đầu ngày:" : "Day start:"}{" "}
                <strong className="text-foreground font-bold">
                  {formatCurrency(risk.daily.startingCapital)}
                </strong>
              </span>
              <span>
                {isVi ? "Ngưỡng rớt:" : "Breach at:"}{" "}
                <strong className="text-foreground font-bold">
                  {formatCurrency(risk.daily.breachThresholdLevel)}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 pt-1 border-t border-border/30">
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
                <span className="text-muted-foreground font-mono ml-0.5">
                  / {formatCurrency(-risk.daily.limitAmount)}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Cell 2: Max DD Buffer */}
        <div className="p-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5 text-xs">
              <span className="text-foreground font-semibold flex items-center gap-2 min-w-0">
                <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0">
                  <ShieldAlertIcon className="size-3.5" />
                </div>
                <span className="truncate">{isVi ? "Đệm lỗ tối đa (Max DD)" : "Max DD Buffer"}</span>
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-bold text-[11px] px-1.5 py-0.5 rounded border shrink-0",
                  risk.maxDrawdown.status === "safe" && "text-foreground/85 bg-muted/40 border-border/60",
                  risk.maxDrawdown.status === "warning" && "text-warn bg-warn/15 border-warn/30",
                  (risk.maxDrawdown.status === "danger" || risk.maxDrawdown.status === "breached") &&
                    "text-bear bg-bear/15 border-bear/30"
                )}
                title={
                  isVi
                    ? `Đệm lỗ tối đa còn ${formatCurrency(risk.maxDrawdown.bufferRemaining)} (~${risk.maxDrawdown.remainingInR.toFixed(1)}R với 1R = $${risk.config.oneRAmount})`
                    : `Max loss buffer: ${formatCurrency(risk.maxDrawdown.bufferRemaining)} (~${risk.maxDrawdown.remainingInR.toFixed(1)}R @ 1R = $${risk.config.oneRAmount})`
                }
              >
                {risk.maxDrawdown.remainingInR.toFixed(1)}R
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-bold font-sans tracking-tight tabular-nums leading-none",
                  risk.maxDrawdown.status === "safe" && "text-foreground",
                  risk.maxDrawdown.status === "warning" && "text-warn",
                  (risk.maxDrawdown.status === "danger" || risk.maxDrawdown.status === "breached") &&
                    "text-bear"
                )}
              >
                <RollingNumber value={risk.maxDrawdown.bufferRemaining} format={{ style: "currency", currency: "USD" }} />
              </div>
              <span className="text-[11px] text-muted-foreground font-mono tabular-nums font-semibold shrink-0">
                {isVi ? "tối đa" : "max"} -{risk.maxDrawdown.limitPercent}%
              </span>
            </div>

            <RangeMeter
              size="compact"
              ticks={25}
              min={0}
              max={100}
              value={Math.min(100, Math.max(0, risk.maxDrawdown.bufferPercent))}
              color={riskStatusToMeterColor(risk.maxDrawdown.status)}
              label={isVi ? "Mức đệm lỗ tối đa" : "Max DD Buffer Meter"}
              formatValue={(v) => `${v.toFixed(0)}%`}
            />
          </div>

          <div className="mt-auto pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground font-mono tabular-nums">
            <span>
              {isVi ? "Ngưỡng vi phạm:" : "Hard stop:"}{" "}
              <strong className="text-foreground font-bold">
                {formatCurrency(risk.maxDrawdown.breachThresholdLevel, { roundWhole: true })}
              </strong>
            </span>
            <span className="text-foreground/90 font-semibold">
              {risk.maxDrawdown.remainingInR.toFixed(1)}R · {risk.maxDrawdown.bufferPercent.toFixed(0)}% {isVi ? "đệm" : "buffer"}
            </span>
          </div>
        </div>

        {/* Cell 3: Profit Target */}
        <div className="p-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs gap-1">
              <div className="flex items-center gap-2 min-w-0">
                <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0">
                  <TargetIcon className="size-3.5" />
                </div>
                <span className="text-foreground font-semibold truncate">{isVi ? "Mục tiêu lợi nhuận" : "Profit Target"}</span>
                {risk.profitTarget.isCustom && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-bull/15 text-bull border border-bull/30 shrink-0"
                    title={isVi ? "Mục tiêu tùy chỉnh đã lưu trong database SQLite" : "Custom target saved to SQLite DB"}
                  >
                    <DatabaseIcon className="size-2.5" />
                    {isVi ? "Tùy chỉnh" : "Custom"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={cn(
                    "font-mono tabular-nums font-bold text-[11px] px-1.5 py-0.5 rounded border",
                    risk.profitTarget.isAchieved
                      ? "text-bull bg-bull/15 border-bull/30"
                      : "text-muted-foreground bg-muted/40 border-border/40"
                  )}
                >
                  {config.profitTargetPercent === 0 && !risk.profitTarget.isCustom
                    ? isVi
                      ? "Funded"
                      : "Funded"
                    : `${risk.profitTarget.progressPercent.toFixed(1)}%`}
                </span>

                {/* Quick Edit Popover */}
                <Popover
                  open={isTargetPopoverOpen}
                  onOpenChange={(nextOpen) => {
                    if (!nextOpen) flushPendingTargetSave();
                    setIsTargetPopoverOpen(nextOpen);
                  }}
                >
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon-xs"
                        className="size-6 text-muted-foreground"
                        title={isVi ? "Tự chỉnh mục tiêu & lưu vào DB" : "Custom target & save to DB"}
                      >
                        <PencilIcon className="size-3" />
                      </Button>
                    }
                  />
                  <PopoverContent
                    align="end"
                    className="w-80 p-4 text-xs font-sans rounded-xl space-y-3 z-50"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-border/40">
                      <div className="flex items-center gap-1.5">
                        <TargetIcon className="size-4 text-bull" />
                        <span className="font-bold text-foreground text-xs">
                          {isVi ? "Mục tiêu Lợi nhuận (Lưu DB)" : "Custom Profit Target"}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">#{account.login}</span>
                    </div>

                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {isVi
                        ? "Thiết lập mục tiêu lợi nhuận riêng cho tài khoản. Dữ liệu sẽ được lưu vĩnh viễn vào SQLite database."
                        : "Set a custom profit target. Persisted permanently to SQLite DB."}
                    </p>

                    <div className="space-y-2.5 pt-1">
                      <div>
                        <Label className="text-[11px] text-muted-foreground font-medium">
                          {isVi ? "Mục tiêu bằng tiền ($ USD)" : "Target Profit ($ USD)"}
                        </Label>
                        <div className="relative mt-1">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-xs">$</span>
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
                              let nextPctNum: number | undefined;
                              if (val && !isNaN(Number(val)) && cap > 0) {
                                const pctStr = ((Number(val) / cap) * 100).toFixed(1);
                                setCustomTargetPercentInput(pctStr);
                                nextPctNum = Number(pctStr);
                              } else {
                                const p = Number(customTargetPercentInput);
                                nextPctNum = !isNaN(p) && p > 0 ? p : undefined;
                              }
                              const amtNum = Number(val);
                              scheduleCustomTargetAutoSave(
                                !isNaN(amtNum) && amtNum > 0 ? amtNum : undefined,
                                nextPctNum && nextPctNum > 0 ? nextPctNum : undefined,
                              );
                            }}
                            className="h-8 pl-6 font-mono text-xs bg-background border-border/40 text-foreground focus-visible:ring-1 focus-visible:ring-bull"
                          />
                        </div>
                      </div>

                      <div>
                        <Label className="text-[11px] text-muted-foreground font-medium">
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
                              let nextAmtNum: number | undefined;
                              if (val && !isNaN(Number(val)) && cap > 0) {
                                const amtRounded = Math.round(cap * (Number(val) / 100));
                                setCustomTargetAmountInput(String(amtRounded));
                                nextAmtNum = amtRounded;
                              } else {
                                const a = Number(customTargetAmountInput);
                                nextAmtNum = !isNaN(a) && a > 0 ? a : undefined;
                              }
                              const pctNum = Number(val);
                              scheduleCustomTargetAutoSave(
                                nextAmtNum && nextAmtNum > 0 ? nextAmtNum : undefined,
                                !isNaN(pctNum) && pctNum > 0 ? pctNum : undefined,
                              );
                            }}
                            className="h-8 pr-7 font-mono text-xs bg-background border-border/40 text-foreground focus-visible:ring-1 focus-visible:ring-bull"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-xs">%</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-2 border-t border-border/40">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={handleResetCustomTarget}
                        className="px-2 text-[11px] text-muted-foreground"
                        title={isVi ? "Xóa tùy chỉnh, quay về chuẩn quỹ" : "Reset to firm preset"}
                      >
                        <RotateCcwIcon className="size-3" />
                        {isVi ? "Mặc định quỹ" : "Reset"}
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          flushPendingTargetSave();
                          setIsTargetPopoverOpen(false);
                        }}
                        className="h-7 px-3 text-[11px] font-semibold"
                      >
                        {isVi ? "Hoàn tất" : "Done"}
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-bold font-sans tracking-tight tabular-nums leading-none",
                  risk.profitTarget.currentProfit >= 0 ? "text-bull" : "text-bear"
                )}
              >
                <RollingNumber
                  value={risk.profitTarget.currentProfit}
                  format={{ style: "currency", currency: "USD", signDisplay: "exceptZero" }}
                />
              </div>
              <span className="text-[11px] text-muted-foreground font-mono tabular-nums font-semibold shrink-0">
                {config.profitTargetPercent > 0 || risk.profitTarget.isCustom
                  ? `/ ${formatCurrency(risk.profitTarget.targetAmount, { roundWhole: true })}`
                  : isVi
                  ? "Không áp target"
                  : "No target"}
              </span>
            </div>

            <RangeMeter
              size="compact"
              ticks={25}
              min={0}
              max={100}
              value={Math.min(100, Math.max(0, risk.profitTarget.progressPercent))}
              color={
                risk.profitTarget.isAchieved
                  ? "success"
                  : risk.profitTarget.currentProfit < 0
                    ? "warning"
                    : "success"
              }
              label={isVi ? "Tiến độ mục tiêu lợi nhuận" : "Profit Target Meter"}
              formatValue={(v) =>
                config.profitTargetPercent === 0 && !risk.profitTarget.isCustom
                  ? "Funded"
                  : `${v.toFixed(1)}%`
              }
            />
          </div>

          <div className="mt-auto pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground font-mono tabular-nums">
            <span>
              {risk.profitTarget.isAchieved ? (
                <strong className="text-bull font-bold flex items-center gap-1">
                  <CheckCircle2Icon className="size-3" />
                  {isVi ? "Đã đạt mục tiêu!" : "Target reached!"}
                </strong>
              ) : (
                <>
                  {isVi ? "Còn thiếu:" : "Remaining:"}{" "}
                  <strong className="text-foreground font-bold">
                    {formatCurrency(risk.profitTarget.remainingAmount)}
                  </strong>
                </>
              )}
            </span>
            <span className="text-foreground/90 font-semibold">
              {config.profitTargetPercent > 0 || risk.profitTarget.isCustom
                ? `+${risk.profitTarget.targetPercent.toFixed(1)}% ${isVi ? "mục tiêu" : "target"}`
                : isVi
                  ? "Lãi/Lỗ thực"
                  : "Live P&L"}
            </span>
          </div>
        </div>

        {/* Cell 4: Valid Trading Days */}
        <div className="p-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5 text-xs">
              <span
                className="text-foreground font-semibold flex items-center gap-2 min-w-0"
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
                <div className="size-6 rounded-md bg-info/15 text-info ring-1 ring-info/30 flex items-center justify-center shrink-0">
                  <CalendarDaysIcon className="size-3.5" />
                </div>
                <span className="truncate">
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
                  "font-mono tabular-nums font-bold text-[11px] px-1.5 py-0.5 rounded border shrink-0",
                  risk.tradingDays.isRequirementMet
                    ? "text-bull bg-bull/15 border-bull/30"
                    : "text-muted-foreground bg-muted/40 border-border/40"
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

            <div className="flex items-baseline justify-between gap-2">
              <div className="text-xl sm:text-2xl font-bold font-sans tracking-tight tabular-nums text-foreground leading-none">
                <RollingNumber value={risk.tradingDays.currentDays} />{" "}
                <span className="text-xs text-muted-foreground font-sans font-medium">
                  / {risk.tradingDays.minRequiredDays} {isVi ? "ngày" : "days"}
                </span>
              </div>
              <span className="text-xs font-mono shrink-0">
                {risk.tradingDays.isRequirementMet ? (
                  <CheckCircle2Icon className="size-4 text-bull" />
                ) : (
                  <span className="text-muted-foreground font-bold">✗</span>
                )}
              </span>
            </div>

            <RangeMeter
              size="compact"
              ticks={25}
              min={0}
              max={
                risk.tradingDays.minRequiredDays > 0
                  ? risk.tradingDays.minRequiredDays
                  : Math.max(5, risk.tradingDays.currentDays, risk.accountAgeDays)
              }
              value={
                risk.tradingDays.minRequiredDays > 0
                  ? Math.min(risk.tradingDays.minRequiredDays, risk.tradingDays.currentDays)
                  : risk.tradingDays.currentDays
              }
              color={risk.tradingDays.isRequirementMet ? "success" : "info"}
              label={isVi ? "Tiến độ ngày giao dịch" : "Trading Days Meter"}
              formatValue={(v) =>
                risk.tradingDays.minRequiredDays > 0
                  ? `${v}/${risk.tradingDays.minRequiredDays}d`
                  : `${v}d`
              }
            />
          </div>

          <div className="mt-auto pt-2 border-t border-border/40 space-y-1 text-[11px] text-muted-foreground font-mono tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span>
                {risk.tradingDays.type === "profitable_days" ? (
                  <span>
                    {isVi ? "Cần:" : "Need:"}{" "}
                    <strong className="text-foreground font-bold">
                      ≥+{formatCurrency(risk.tradingDays.minDailyProfitAmount || 50)}{isVi ? "/ngày" : "/day"}
                    </strong>
                  </span>
                ) : (
                  <span>
                    1R = <strong className="text-foreground font-bold">${risk.config.oneRAmount}</strong>
                  </span>
                )}
              </span>
              <span className="text-muted-foreground font-medium">
                {displayFirmShort} · {config.phase === "phase1" ? "Phase 1" : config.phase === "phase2" ? "Phase 2" : config.phase === "phase3" ? "Phase 3" : "Funded"}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-border/30">
              <span className="flex items-center gap-1">
                <ClockIcon className="size-3 text-muted-foreground" />
                <span>{isVi ? "Tuổi tài khoản:" : "Account age:"}</span>
              </span>
              <span className="font-bold text-foreground">
                {risk.accountAgeDays > 0
                  ? (isVi ? `${risk.accountAgeDays} ngày` : `${risk.accountAgeDays} ${risk.accountAgeDays === 1 ? "day" : "days"}`)
                  : (isVi ? "Chưa vào lệnh" : "No trades")}
                {risk.firstTradeDate ? (
                  <span className="text-[11px] text-muted-foreground font-normal ml-1">
                    ({isVi ? `từ ${risk.firstTradeDate}` : `since ${risk.firstTradeDate}`})
                  </span>
                ) : null}
              </span>
            </div>
          </div>
        </div>
      </div>
        </Frame.Panel>
      </Frame>

      {/* Band 2: Asymmetric 12-Col Tactical Workspace (Survival & Budget + Unified Rules & Asset Playbook) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch min-w-0">
        {isFullView && (() => {
          const corridorMin = risk.maxDrawdown.breachThresholdLevel;
          const rawTargetCap =
            risk.profitTarget.targetAmount > 0
              ? risk.accountStartingCapital + risk.profitTarget.targetAmount
              : risk.accountStartingCapital * 1.1;
          const corridorMax = Math.max(corridorMin + 1, rawTargetCap, risk.currentEquity);
          const clampedEquity = Math.min(corridorMax, Math.max(corridorMin, risk.currentEquity));
          const dailyFloorMarker =
            risk.daily.breachThresholdLevel > corridorMin &&
            risk.daily.breachThresholdLevel < corridorMax
              ? risk.daily.breachThresholdLevel
              : undefined;
          const oneR = Math.max(1, risk.config.oneRAmount);
          const targetRRemaining =
            risk.profitTarget.targetAmount > 0
              ? risk.profitTarget.remainingAmount / oneR
              : null;
          const runwayRows = [
            {
              id: "daily-runway",
              label: isVi ? "Đệm R trong ngày" : "Daily R Runway",
              valueText: `${risk.daily.remainingInR.toFixed(1)}R`,
              pct: risk.daily.bufferPercent,
              barCls:
                risk.daily.status === "safe"
                  ? "bg-bull"
                  : risk.daily.status === "warning"
                    ? "bg-warn"
                    : "bg-bear",
              toneCls:
                risk.daily.status === "safe"
                  ? "text-bull"
                  : risk.daily.status === "warning"
                    ? "text-warn"
                    : "text-bear",
            },
            {
              id: "max-runway",
              label: isVi ? "Đệm R toàn tài khoản" : "Max DD R Runway",
              valueText: `${risk.maxDrawdown.remainingInR.toFixed(1)}R`,
              pct: risk.maxDrawdown.bufferPercent,
              barCls:
                risk.maxDrawdown.status === "safe"
                  ? "bg-bull"
                  : risk.maxDrawdown.status === "warning"
                    ? "bg-warn"
                    : "bg-bear",
              toneCls:
                risk.maxDrawdown.status === "safe"
                  ? "text-bull"
                  : risk.maxDrawdown.status === "warning"
                    ? "text-warn"
                    : "text-bear",
            },
            {
              id: "target-runway",
              label: isVi ? "Tiến độ đạt Target" : "Target Progress",
              valueText:
                targetRRemaining != null
                  ? risk.profitTarget.isAchieved
                    ? isVi
                      ? "Đạt 100%"
                      : "Achieved"
                    : `${targetRRemaining.toFixed(1)}R ${isVi ? "còn lại" : "to go"}`
                  : isVi
                    ? "Không áp Target"
                    : "Funded",
              pct: risk.profitTarget.progressPercent,
              barCls: "bg-info",
              toneCls: risk.profitTarget.isAchieved ? "text-bull" : "text-info",
            },
          ];

          return (
            <Frame
              variant="band"
              data-slot="risk-survival-meters"
              className="lg:col-span-7 flex flex-col min-w-0"
            >
              <Frame.Header className="py-2 px-3">
                <Frame.Title className="text-xs font-semibold uppercase tracking-wider">
                  {isVi ? "Hành lang sinh tồn & Ngân sách R" : "Survival Corridor & Risk Budget"}
                </Frame.Title>
                <Frame.Action>
                  <Badge
                    variant={statusBadge.variant}
                    size="sm"
                    className="font-mono tabular-nums font-bold"
                  >
                    {isVi ? "An toàn" : "Safety"} {risk.safetyScore}/100
                  </Badge>
                </Frame.Action>
              </Frame.Header>

              <Frame.Panel className="flex-1 flex flex-col justify-between divide-y divide-border/60 p-0">
                {/* Section A: Equity Corridor & Survival Meter */}
                <div className="p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="size-6 rounded-md bg-bull/15 text-bull ring-1 ring-bull/30 flex items-center justify-center shrink-0">
                        <TrendingUpIcon className="size-3.5" />
                      </div>
                      <h4 className="text-xs font-bold text-foreground truncate">
                        {isVi ? "Thước đo sinh tồn & Hành lang Equity" : "Equity Corridor & Survival Meter"}
                      </h4>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
                      Equity: <strong className="text-bull">{formatCurrency(risk.currentEquity)}</strong>
                    </span>
                  </div>

                  <div className="px-0.5">
                    <RangeMeter
                      size="compact"
                      ticks={39}
                      min={corridorMin}
                      max={corridorMax}
                      value={clampedEquity}
                      marker={dailyFloorMarker}
                      color={riskStatusToMeterColor(risk.overallStatus)}
                      label={isVi ? "Vị trí Equity hiện tại trong hành lang rủi ro" : "Current equity position within survival corridor"}
                      formatValue={(v) => formatCurrency(v)}
                    />
                    <RangeMeter.Scale
                      className="mt-1 font-mono text-[11px] tabular-nums"
                      start={`Hard Stop ${formatCurrency(corridorMin, { roundWhole: true })}`}
                      end={`${
                        risk.profitTarget.targetAmount > 0
                          ? isVi
                            ? "Mục tiêu"
                            : "Target"
                          : isVi
                            ? "Mốc +10%"
                            : "+10% Ref"
                      } ${formatCurrency(corridorMax, { roundWhole: true })}`}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2 border-t border-border/40 text-[11px] font-mono tabular-nums text-muted-foreground">
                    <span>
                      {isVi ? "Sàn ngày:" : "Daily floor:"}{" "}
                      <strong className="text-foreground">{formatCurrency(risk.daily.breachThresholdLevel)}</strong>
                    </span>
                    <span>
                      {isVi ? "Vốn gốc:" : "Initial:"}{" "}
                      <strong className="text-foreground">{formatCurrency(risk.accountStartingCapital, { roundWhole: true })}</strong>
                    </span>
                    <span>
                      Equity:{" "}
                      <strong className="text-bull">{formatCurrency(risk.currentEquity)}</strong>
                    </span>
                  </div>
                </div>

                {/* Section B: R-Multiple Runway & Risk Budget */}
                <div className="p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="size-6 rounded-md bg-primary/15 text-primary ring-1 ring-primary/30 flex items-center justify-center shrink-0">
                        <SlidersHorizontalIcon className="size-3.5" />
                      </div>
                      <h4 className="text-xs font-bold text-foreground truncate">
                        {isVi ? "Độ bền R-Multiple & Ngân sách rủi ro" : "R-Multiple Runway & Risk Budget"}
                      </h4>
                    </div>
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-muted/50 border border-border/50 text-foreground tabular-nums shrink-0">
                      1R = ${oneR}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {runwayRows.map((row) => {
                      const clampedPct = Math.min(100, Math.max(0, row.pct));
                      const litCount = Math.round((clampedPct / 100) * 20);
                      return (
                        <div key={row.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                            <span className="text-muted-foreground truncate">{row.label}</span>
                            <span className={cn("font-bold shrink-0", row.toneCls)}>
                              {row.valueText} ({clampedPct.toFixed(0)}%)
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            className="flex h-2 w-full items-stretch gap-[2px]"
                          >
                            {Array.from({ length: 20 }, (_, idx) => (
                              <span
                                key={idx}
                                className={cn(
                                  "flex-1 rounded-[1.5px] transition-colors",
                                  idx < litCount ? row.barCls : "bg-muted-foreground/20",
                                )}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </Frame.Panel>
            </Frame>
          );
        })()}

        {/* Right Rail: Unified Firm Rules & Asset Class Playbook */}
        <Frame
          variant="band"
          className={cn(isFullView ? "lg:col-span-5 flex flex-col min-w-0" : "lg:col-span-12 flex flex-col min-w-0")}
        >
          <Frame.Header className="py-2 px-3">
            <Frame.Title className="text-xs font-semibold uppercase tracking-wider">
              {isVi ? `Quy định ${displayFirmShort} & Cỡ lệnh` : `${displayFirmShort} Rules & Asset Sizing`}
            </Frame.Title>
            <Frame.Action>
              <span className="font-mono text-[11px] text-muted-foreground">
                {drawdownBadgeLabel}
              </span>
            </Frame.Action>
          </Frame.Header>

          <Frame.Panel className="flex-1 flex flex-col divide-y divide-border/60 p-0">
            {/* Firm Rules 2x2 Hairline Matrix */}
            {(risk.selectedModel || risk.config.firm === "propr") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(n+3)]:border-t divide-border/60 text-xs">
                <div className="flex items-start gap-2.5 p-3 min-w-0">
                  <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheckIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block text-[10px] uppercase font-bold tracking-wider">
                      {isVi ? "Cơ chế Drawdown" : "Drawdown Rule"}
                    </span>
                    <div className="text-xs font-semibold text-foreground leading-snug">
                      <span>{drawdownBadgeLabel}</span>
                      <span className="text-muted-foreground font-mono text-[11px] ml-1">
                        ({risk.config.maxDailyLossPercent}% / {risk.config.maxTotalLossPercent}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 min-w-0">
                  <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0 mt-0.5">
                    <ClockIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block text-[10px] uppercase font-bold tracking-wider">
                      {isVi ? "Giờ Reset ngày" : "Daily Reset"}
                    </span>
                    <span
                      className="text-foreground font-semibold font-mono text-xs truncate block"
                      title={`${(isVi ? risk.resetInfo?.ruleExplanationVi : risk.resetInfo?.ruleExplanationEn) || ""} (${
                        risk.config.firm === "propr"
                          ? isVi
                            ? "Giờ UTC cố định (Không đổi DST)"
                            : "Fixed UTC (No DST)"
                          : risk.resetInfo?.isDstActive
                            ? isVi
                              ? "Đang áp dụng giờ mùa hè DST"
                              : "Daylight Saving active"
                            : isVi
                              ? "Giờ mùa đông tiêu chuẩn"
                              : "Standard winter time"
                      })`}
                    >
                      {risk.resetInfo?.resetTimeFormatted || getModelResetTime(risk.selectedModel, localeKey)}
                      {liveCountdown ? ` · ${isVi ? `Còn ${liveCountdown}` : `${liveCountdown} left`}` : ""}
                    </span>
                    <span className="text-[11px] text-muted-foreground font-mono block truncate">
                      {risk.config.firm === "propr"
                        ? isVi
                          ? "Giờ UTC cố định (Không đổi DST)"
                          : "Fixed UTC (No DST)"
                        : risk.resetInfo?.isDstActive
                          ? isVi
                            ? "Giờ mùa hè (DST)"
                            : "Daylight Saving (DST)"
                          : isVi
                            ? "Giờ mùa đông tiêu chuẩn"
                            : "Standard winter time"}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 min-w-0">
                  <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0 mt-0.5">
                    <ZapIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block text-[10px] uppercase font-bold tracking-wider">
                      {isVi ? "Luật Tin tức" : "News Rule"}
                    </span>
                    <span className="text-foreground font-semibold text-xs leading-snug block" title={getModelNewsRule(risk.selectedModel, localeKey)}>
                      {getModelNewsRule(risk.selectedModel, localeKey)}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 min-w-0">
                  <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0 mt-0.5">
                    <InfoIcon className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block text-[10px] uppercase font-bold tracking-wider">
                      {isVi ? "Quy định giữ lệnh" : "Holding Rule"}
                    </span>
                    <span className="text-foreground font-semibold text-xs leading-snug block" title={getModelHoldingRule(risk.selectedModel, localeKey)}>
                      {getModelHoldingRule(risk.selectedModel, localeKey)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Asset Class Selector + Sizing + Product Rules & Capital Tip */}
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <ButtonGroup
                  aria-label={isVi ? "Nhóm sản phẩm giao dịch" : "Asset class"}
                  className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {assetsList.map((asset) => {
                    const Icon = asset.icon;
                    const isSelected = (config.activeAssetClass || "forex") === asset.id;
                    return (
                      <Button
                        key={asset.id}
                        variant="ghost"
                        size="xs"
                        aria-pressed={isSelected}
                        onClick={() => handleSelectAssetClass(asset.id)}
                        className="h-7 flex-1 gap-1.5 px-2 text-xs font-semibold select-none shrink-0"
                      >
                        <Icon className={cn("size-3.5", isSelected ? "text-primary" : "text-current")} />
                        <span>{isVi ? asset.labelVi.split("(")[0].trim() : asset.labelEn}</span>
                      </Button>
                    );
                  })}
                </ButtonGroup>

                {/* Attached Asset Sizing Strip */}
                <div className="grid grid-cols-3 divide-x divide-border/60 rounded-lg border border-border/70 bg-muted/25 text-[11px] font-mono tabular-nums">
                  <div className="px-2.5 py-1.5 min-w-0">
                    <span className="text-muted-foreground block text-[10px] uppercase">
                      {isVi ? "Đòn bẩy" : "Leverage"}
                    </span>
                    <strong className="text-foreground font-bold truncate block">
                      {risk.activeProductRule.maxLeverage}
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 min-w-0">
                    <span className="text-muted-foreground block text-[10px] uppercase">
                      {isVi ? "Max Lot" : "Max Lot"}
                    </span>
                    <strong className="text-foreground font-bold truncate block">
                      {risk.activeProductRule.maxRecommendedLots} lots
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 min-w-0">
                    <span className="text-muted-foreground block text-[10px] uppercase">
                      {isVi ? "1R đề xuất" : "Rec 1R"}
                    </span>
                    <strong className="text-foreground font-bold truncate block">
                      {risk.activeProductRule.recommendedRiskPerTrade}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Product News & Weekend + Capital Allocation Tip */}
              <div className="space-y-2.5 pt-2 border-t border-border/40">
                <div className="space-y-1">
                  <div className="font-bold text-foreground flex items-center gap-2 text-xs">
                    <div
                      className="size-5 rounded flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isDark ? `${theme.accentColor}18` : `${effectiveAccentColor}15`,
                        color: effectiveAccentColor,
                        boxShadow: `inset 0 0 0 1px ${effectiveAccentColor}35`,
                      }}
                    >
                      <ShieldCheckIcon className="size-3" />
                    </div>
                    <span className="truncate">
                      {isVi ? `Quy định tin tức & cuối tuần (${displayFirmName})` : `News & Weekend Rules (${displayFirmName})`}
                    </span>
                  </div>
                  <div className="space-y-0.5 text-muted-foreground text-[11px] leading-snug">
                    <div>
                      • <strong className="text-foreground font-semibold">{isVi ? "Tin tức:" : "News:"}</strong>{" "}
                      {getProductNewsRule(risk.activeProductRule, isVi ? "vi" : "en")}
                    </div>
                    <div>
                      • <strong className="text-foreground font-semibold">{isVi ? "Cuối tuần:" : "Weekend:"}</strong>{" "}
                      {getProductWeekendRule(risk.activeProductRule, isVi ? "vi" : "en")}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/40 space-y-1">
                  <div className="font-bold text-foreground flex items-center gap-1.5 text-[11px]">
                    <TargetIcon className="size-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">
                      {isVi ? "Khuyến nghị quản trị vốn cho sản phẩm" : "Capital Allocation Tip"}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-[11px] leading-snug">
                    {isVi
                      ? `Với ${risk.activeProductRule.nameVi}, rủi ro tối ưu ${risk.activeProductRule.recommendedRiskPerTrade}. Đệm ngày ${formatCurrency(risk.daily.bufferRemaining)} → tối đa ${Math.max(1, Math.min(3, Math.floor(risk.daily.bufferRemaining / (risk.config.oneRAmount || 500))))} vị thế chuẩn.`
                      : `For ${risk.activeProductRule.name}, risk ${risk.activeProductRule.recommendedRiskPerTrade}. Daily buffer ${formatCurrency(risk.daily.bufferRemaining)} → max ${Math.max(1, Math.min(3, Math.floor(risk.daily.bufferRemaining / (risk.config.oneRAmount || 500))))} standard position(s).`}
                  </p>
                </div>
              </div>
            </div>
          </Frame.Panel>
        </Frame>
      </div>
    </div>
  );
}
