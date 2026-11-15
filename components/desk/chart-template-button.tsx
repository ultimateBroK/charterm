"use client";

import React, { useState } from "react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
import {
  PRESETS,
  ADHD_PRESETS_META,
  type IndicatorPresetId,
  type IndicatorVisibility,
  detectPreset,
} from "@/lib/desk/indicator-profiles";
import { renderPresetIcon } from "@/components/desk/preset-icon";
import {
  ChevronDownIcon,
  LayoutTemplateIcon,
  CheckIcon,
  SlidersHorizontalIcon,
} from "lucide-react";

export type ChartTemplateButtonProps = {
  indicators: IndicatorVisibility;
  onIndicatorsChange: (next: IndicatorVisibility) => void;
  onOpenAdvancedSettings?: () => void;
  className?: string;
};

const PRESET_ORDER: IndicatorPresetId[] = [
  "smc_blocks",
  "smc_pro",
  "trend_mtf",
  "key_levels",
  "vwap",
  "pivots",
  "clean",
  "full",
];

export function ChartTemplateButton({
  indicators,
  onIndicatorsChange,
  onOpenAdvancedSettings,
  className,
}: ChartTemplateButtonProps) {
  const [open, setOpen] = useState(false);
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const activePreset = detectPreset(indicators);

  const activeLabel =
    activePreset === "custom"
      ? isVi
        ? "Tùy biến"
        : "Custom"
      : isVi
        ? ADHD_PRESETS_META[activePreset].shortLabelVi
        : ADHD_PRESETS_META[activePreset].shortLabelEn;

  const handleSelectPreset = (presetId: IndicatorPresetId) => {
    onIndicatorsChange({ ...PRESETS[presetId] });
    setOpen(false);
  };

  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={80} closeDelay={180}>
      <HoverCardTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "gap-1.5 px-2 h-9 sm:h-7 bg-muted/40 font-mono text-xs text-foreground hover:not-disabled:bg-muted/70 hover:not-disabled:border-primary/40",
            open && "border-primary/50 bg-muted/70 text-primary",
            className
          )}
          title={
            isVi
              ? `Mẫu biểu đồ: ${activeLabel} (Rê chuột hoặc click để chọn nhanh)`
              : `Chart Template: ${activeLabel} (Hover or click to switch)`
          }
          aria-label={isVi ? "Mẫu biểu đồ" : "Chart Template"}
        >
          {renderPresetIcon(activePreset, "size-3.5 shrink-0")}
          <span className="hidden sm:inline font-semibold text-xs truncate max-w-[100px]">
            {activeLabel}
          </span>
          <ChevronDownIcon
            className={cn(
              "size-3 text-muted-foreground ml-0.5 shrink-0 transition-transform duration-200",
              open && "rotate-180 text-foreground"
            )}
          />
        </Button>
      </HoverCardTrigger>

      <HoverCardContent
        align="end"
        sideOffset={6}
        className="w-[min(21.25rem,calc(100dvw-1rem))] sm:w-[380px] p-3 rounded-xl border border-border/70 bg-popover/95 backdrop-blur-xl shadow-2xl z-50 flex flex-col gap-2.5 pointer-events-auto"
      >
        {/* Header with Title and Quick Clean Button */}
        <div className="flex items-center justify-between pb-2 border-b border-border/50">
          <div className="flex items-center gap-1.5">
            <LayoutTemplateIcon className="size-3.5 text-primary" />
            <span className="text-xs font-bold text-foreground">
              {isVi ? "Mẫu biểu đồ" : "Chart Templates"}
            </span>
          </div>
          {activePreset !== "clean" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleSelectPreset("clean")}
              className="h-6 px-1.5 text-[11px] font-mono text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/60"
            >
              {isVi ? "Nến trơn" : "Clean"}
            </Button>
          )}
        </div>

        {/* Presets Grid (2 cols x 4 rows) */}
        <div className="grid grid-cols-2 gap-2">
          {PRESET_ORDER.map((id) => {
            const meta = ADHD_PRESETS_META[id];
            const isSelected = activePreset === id;
            return (
              <Button
                key={id}
                variant="outline"
                size="sm"
                onClick={() => handleSelectPreset(id)}
                className={cn(
                  "w-full min-w-0 h-auto flex-col items-start justify-start gap-1 whitespace-normal text-left p-2.5 rounded-lg group",
                  isSelected
                    ? "border-primary/50 bg-primary/15 text-primary ring-1 ring-primary/30 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                    : "border-border/60 bg-muted/20 hover:not-disabled:bg-muted/50 hover:not-disabled:border-border/80 text-foreground"
                )}
              >
                <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {renderPresetIcon(id, "size-3.5 shrink-0")}
                    <span className="font-bold text-xs truncate">
                      {isVi ? meta.labelVi : meta.labelEn}
                    </span>
                  </div>
                  {isSelected && (
                    <CheckIcon className="size-3 text-primary shrink-0" />
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground line-clamp-2 leading-tight">
                  {isVi ? meta.descVi : meta.descEn}
                </p>
              </Button>
            );
          })}
        </div>

        {/* Footer: Customize Indicators Button */}
        <div className="pt-1.5 border-t border-border/50">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setOpen(false);
              onOpenAdvancedSettings?.();
            }}
            className="w-full h-8 justify-between px-2.5 rounded-lg text-xs font-medium text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/50"
          >
            <span className="flex items-center gap-1.5">
              <SlidersHorizontalIcon className="size-3.5 text-primary" />
              <span>{isVi ? "Tùy chỉnh chỉ báo..." : "Customize indicators..."}</span>
            </span>
            <span className="text-[10px] font-mono text-muted-foreground/70">
              {isVi ? "Chi tiết" : "Advanced"}
            </span>
          </Button>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
