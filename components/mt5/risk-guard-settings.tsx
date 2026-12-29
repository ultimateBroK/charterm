"use client";

import { SlidersHorizontalIcon, RotateCcwIcon } from "lucide-react";
import {
  DEFAULT_RISK_GUARD_CONFIG,
  FIRM_BRAND_THEMES,
  PROP_FIRM_MODELS,
  getModelsForFirm,
  getFirmDisplayName,
  type RiskFirmId,
} from "@/lib/mt5/risk-calc";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Select } from "@/components/panelui/select";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/panelui/popover";
import type { RiskCardModel } from "./risk-guard-card";

export function RiskSettings({ model }: { model: RiskCardModel }) {
  const {
    isConfigOpen, flushPendingConfigSave, setIsConfigOpen, isVi, effectiveAccentColor,
    updateTempConfigAndAutoSave, tempConfig, localeKey,
  } = model;

  return (
    <>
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
              className="px-2.5 text-xs font-semibold gap-1.5 max-w-full h-auto py-2"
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
              className="h-6 px-2 text-micro text-muted-foreground"
            >
              <RotateCcwIcon className="size-3" />
              {isVi ? "Mặc định" : "Reset"}
            </Button>
          </div>

          <div className="space-y-2.5">
            <div>
              <Label className="text-micro text-muted-foreground dark:text-muted-foreground font-medium">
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
                      presetName: `${m.name} (${phaseLabel})`,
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
                      <Select.GroupLabel className="text-micro font-bold text-muted-foreground px-2 py-1">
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
              <Label className="text-micro text-muted-foreground dark:text-muted-foreground font-medium">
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
                <Label className="text-micro text-muted-foreground dark:text-muted-foreground font-medium">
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
                <Label className="text-micro text-muted-foreground dark:text-muted-foreground font-medium">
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
                <Label className="text-micro text-muted-foreground dark:text-muted-foreground font-medium">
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
                <Label className="text-micro text-muted-foreground dark:text-muted-foreground font-medium">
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
    </>
  );
}
