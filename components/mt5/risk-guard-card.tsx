"use client";

import { RiskSettings } from "./risk-guard-settings";
import { RiskQuota } from "./risk-guard-quota";
import { RiskPlaybook } from "./risk-guard-playbook";

import { useState, useEffect } from "react";
import {
  ShieldCheckIcon,
  ShieldAlertIcon,
  AlertTriangleIcon,
  XCircleIcon,
  RotateCcwIcon,
  FlameIcon,
  ChevronDownIcon,
  ZapIcon,
  CoinsIcon,
  TrendingUpIcon,
  CpuIcon,
  CheckIcon,
  type LucideIcon,
} from "lucide-react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import {
  FIRM_BRAND_THEMES,
  getModelsForFirm,
  getFirmDisplayName,
  getFirmShortName,
  getPresetDisplayName,
  getModelDrawdownTypeName,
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
import { Frame } from "@/components/panelui/frame";

import { Menu } from "@/components/panelui/menu";

import { useRiskGuardEditor } from "./use-risk-guard-editor";

interface RiskGuardCardProps {
  account: Mt5AccountSummary;
  history?: Mt5HistoryTrade[];
  positions?: Mt5Position[];
  overrideConfig?: RiskGuardConfig | null;
  className?: string;
  isFullView?: boolean;
}

function useRiskCardModel({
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

  const {
    autoDet,
    config,
    flushPendingConfigSave,
    updateTempConfigAndAutoSave,
    flushPendingTargetSave,
    scheduleCustomTargetAutoSave,
    handleResetCustomTarget,
    handleSelectModel,
    handleSelectPhase,
    handleSelectAssetClass,
    handleResetToAutoDetect,
    risk,
    liveCountdown,
    overridePreview,
    isTargetPopoverOpen,
    setIsTargetPopoverOpen,
    customTargetAmountInput,
    setCustomTargetAmountInput,
    customTargetPercentInput,
    setCustomTargetPercentInput,
    isConfigOpen,
    setIsConfigOpen,
    tempConfig,
    dbStatus,
  } = useRiskGuardEditor(account, history, positions, overrideConfig, isVi);

  const theme = risk.brandTheme;
  const effectiveAccentColor = isDark ? theme.accentColor : (theme.accentColorLight || theme.accentColor);
  const localeKey = isVi ? "vi" : "en";
  const displayFirmName = getFirmDisplayName(theme, localeKey);
  const displayFirmShort = getFirmShortName(theme, localeKey);
  const isLiveProprOverride = Boolean(overrideConfig && !overridePreview && config.firm === "propr");
  const displayModelTitle = (
    isLiveProprOverride
      ? config.presetName.replace(/^Propr\s+/i, "")
      : risk.selectedModel
        ? isVi
          ? risk.selectedModel.nameVi
          : risk.selectedModel.name
        : getPresetDisplayName(risk, localeKey)
  ).replace(/\s*·\s*/g, " - ");
  const headerHeading =
    displayModelTitle && displayModelTitle !== displayFirmName
      ? `${displayFirmName} - ${displayModelTitle}`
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

  const assetsList: { id: RiskAssetCategory; labelVi: string; labelEn: string; icon: LucideIcon }[] = [
    { id: "forex", labelVi: "Forex (Ngoại hối)", labelEn: "Forex FX", icon: CoinsIcon },
    { id: "metals", labelVi: "Vàng (XAUUSD)", labelEn: "Gold (XAU)", icon: FlameIcon },
    { id: "indices", labelVi: "Chỉ số (US30/NAS)", labelEn: "Indices", icon: TrendingUpIcon },
    { id: "crypto", labelVi: "Crypto (BTC/ETH)", labelEn: "Crypto", icon: CpuIcon },
  ];

  return {
    isConfigOpen, flushPendingConfigSave, setIsConfigOpen, isVi, effectiveAccentColor,
    updateTempConfigAndAutoSave, tempConfig, localeKey, risk, liveCountdown, config,
    isTargetPopoverOpen, flushPendingTargetSave, setIsTargetPopoverOpen, account,
    customTargetAmountInput, setCustomTargetAmountInput, setCustomTargetPercentInput,
    customTargetPercentInput, scheduleCustomTargetAutoSave, handleResetCustomTarget,
    displayFirmShort, isFullView, drawdownBadgeLabel, assetsList, handleSelectAssetClass, isDark,
    theme, displayFirmName, className, headerHeading, statusBadge, dbStatus, isLiveProprOverride,
    displayModelTitle, handleSelectModel, autoDet, overridePreview, handleResetToAutoDetect,
    visiblePhases, handleSelectPhase,
  } as const;
}

export type RiskCardModel = ReturnType<typeof useRiskCardModel>;

export function RiskGuardCard(props: RiskGuardCardProps) {
  const model = useRiskCardModel(props);
  const {
    className, isDark, theme, effectiveAccentColor, headerHeading, statusBadge, isVi,
    drawdownBadgeLabel, risk, dbStatus, displayFirmShort, isLiveProprOverride, displayModelTitle,
    config, handleSelectModel, localeKey, autoDet, overridePreview, handleResetToAutoDetect,
    visiblePhases, handleSelectPhase,
  } = model;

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
                  <ZapIcon className="size-2.5 text-warn" />
                  <span>{isVi ? "Tự nhận diện" : "Auto-detect"}</span>
                </Badge>
              )}

              {/* SQLite DB Status Indicator */}
              {dbStatus === "saving" && (
                <Badge variant="warning" size="sm" dot className="font-mono">
                  {isVi ? "Đang lưu DB..." : "Saving DB..."}
                </Badge>
              )}
              {dbStatus === "saved" && (
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-micro font-mono border border-bull/30 bg-bull/10 text-bull">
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
                  className="px-2.5 text-xs font-semibold gap-1.5 max-w-full h-auto py-2"
                />
              }
            >
              <span className="font-bold">{displayFirmShort}</span>
              <span className="font-medium text-left whitespace-normal">
                {isLiveProprOverride
                  ? displayModelTitle
                  : risk.selectedModel
                    ? (isVi ? risk.selectedModel.nameVi : risk.selectedModel.name)
                    : (isVi ? "Chọn Model" : "Select Model")}
              </span>
              <ChevronDownIcon className="size-3 opacity-60 ml-0.5" />
            </Menu.Trigger>
            <Menu.Content align="end" className="w-88 max-w-[calc(100vw-1.5rem)] max-h-[min(460px,var(--available-height))] overflow-y-auto">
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
                                <Badge variant="warning" size="sm" className="h-4 px-1 text-micro font-mono">
                                  User
                                </Badge>
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground tabular-nums truncate">
                              {isVi ? "Ngày" : "Daily"} {model.maxDailyLossPercent}%, Max {model.maxTotalLossPercent}%, {getModelDrawdownTypeName(model, localeKey)}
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
                  className="h-6 px-2.5 text-micro font-mono font-bold"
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

          <RiskSettings model={model} />
        </div>
      </div>

      <RiskQuota model={model} />
        </Frame.Panel>
      </Frame>

      <RiskPlaybook model={model} />
    </div>
  );
}
