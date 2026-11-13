"use client";

import React, { useState } from "react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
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
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "inline-flex items-center gap-1.5 px-2 h-9 sm:h-7 rounded-md border border-border/60 bg-muted/40 font-mono text-xs text-foreground hover:bg-muted/70 hover:border-primary/40 transition-colors cursor-pointer shrink-0 active:scale-95",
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
        </button>
      </HoverCardTrigger>

      <HoverCardContent
        align="end"
        sideOffset={6}
        className="w-[min(21.25rem,calc(100vw-1rem))] sm:w-[380px] p-3 rounded-xl border border-border/70 bg-popover/95 backdrop-blur-xl shadow-2xl z-50 flex flex-col gap-2.5 pointer-events-auto"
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
            <button
              type="button"
              onClick={() => handleSelectPreset("clean")}
              className="text-[11px] font-mono text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded hover:bg-muted/60 transition-colors cursor-pointer"
            >
              {isVi ? "Nến trơn" : "Clean"}
            </button>
          )}
        </div>

        {/* 6 Presets Grid (2 cols x 3 rows) */}
        <div className="grid grid-cols-2 gap-2">
          {PRESET_ORDER.map((id) => {
            const meta = ADHD_PRESETS_META[id];
            const isSelected = activePreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectPreset(id)}
                className={cn(
                  "flex flex-col text-left p-2.5 rounded-lg border transition-all cursor-pointer relative group",
                  isSelected
                    ? "border-primary/50 bg-primary/15 text-primary shadow-xs ring-1 ring-primary/30"
                    : "border-border/60 bg-muted/20 hover:bg-muted/50 hover:border-border/80 text-foreground"
                )}
              >
                <div className="flex items-center justify-between w-full mb-1">
                  <div className="flex items-center gap-1.5">
                    {renderPresetIcon(id, "size-3.5 shrink-0")}
                    <span className="font-bold text-xs">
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
              </button>
            );
          })}
        </div>

        {/* Footer: Customize Indicators Button */}
        <div className="pt-1.5 border-t border-border/50">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenAdvancedSettings?.();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <SlidersHorizontalIcon className="size-3.5 text-primary" />
              <span>{isVi ? "Tùy chỉnh chỉ báo..." : "Customize indicators..."}</span>
            </span>
            <span className="text-[10px] font-mono text-muted-foreground/70">
              {isVi ? "Chi tiết" : "Advanced"}
            </span>
          </button>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
