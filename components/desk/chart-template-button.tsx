"use client";

import React, { useState } from "react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
} from "@/components/panelui/frosted-surface";
import { Switch } from "@/components/panelui/switch";
import {
  PRESETS,
  INDICATOR_PRESETS_META,
  INDICATOR_PRESET_ORDER,
  type IndicatorClarityMode,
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
  clarityMode?: IndicatorClarityMode;
  onClarityModeChange?: (mode: IndicatorClarityMode) => void;
  onOpenAdvancedSettings?: () => void;
  /** Disable hover/focus auto-open (e.g. inside mobile overflow popovers). */
  openOnHover?: boolean;
  /** Layout context: compact toolbar chip or full-width menu row. */
  placement?: "toolbar" | "menu";
  className?: string;
};

export function ChartTemplateButton({
  indicators,
  onIndicatorsChange,
  clarityMode = "focus",
  onClarityModeChange,
  onOpenAdvancedSettings,
  openOnHover = true,
  placement = "toolbar",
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
        ? INDICATOR_PRESETS_META[activePreset].shortLabelVi
        : INDICATOR_PRESETS_META[activePreset].shortLabelEn;

  const handleSelectPreset = (presetId: IndicatorPresetId) => {
    onIndicatorsChange({ ...PRESETS[presetId] });
    setOpen(false);
  };

  const triggerButton = (
    <Button
      variant="outline"
      size={placement === "menu" ? "md" : "xs"}
      onClick={openOnHover ? () => setOpen((prev) => !prev) : undefined}
      // Prevent HoverCardTrigger from auto-opening the template list on focus (e.g. Tab or Popover auto-focus)
      onFocus={openOnHover ? (e) => e.preventDefault() : undefined}
      className={cn(
        placement === "menu"
          ? "w-full justify-between px-3 rounded-lg border-border/75 bg-background/60 font-mono text-xs font-semibold touch-manipulation"
          : `gap-1.5 px-2 h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} rounded-lg border-border/75 bg-background/60 font-mono text-xs touch-manipulation`,
        open && "border-primary/50 bg-accent text-primary",
        className
      )}
      title={
        isVi
          ? openOnHover
            ? `Mẫu biểu đồ: ${activeLabel} (Rê chuột hoặc click để chọn nhanh)`
            : `Mẫu biểu đồ: ${activeLabel}`
          : openOnHover
            ? `Chart Template: ${activeLabel} (Hover or click to switch)`
            : `Chart Template: ${activeLabel}`
      }
      aria-label={isVi ? "Mẫu biểu đồ" : "Chart Template"}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        {renderPresetIcon(activePreset, "size-3.5 shrink-0")}
        <span className="font-semibold text-xs truncate max-w-[140px]">
          {activeLabel}
        </span>
      </span>
      <ChevronDownIcon
        className={cn(
          "size-3.5 text-muted-foreground shrink-0 transition-transform duration-200",
          open && "rotate-180 text-foreground"
        )}
      />
    </Button>
  );

  const panelBody = (
    <>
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
            size="xs"
            onClick={() => handleSelectPreset("clean")}
            className="px-1.5 text-[11px] font-mono text-muted-foreground"
          >
            {isVi ? "Nến trơn" : "Clean"}
          </Button>
        )}
      </div>

      {/* Presets Grid (2 cols x 3 rows) */}
      <div className="grid grid-cols-2 gap-2">
        {INDICATOR_PRESET_ORDER.map((id) => {
          const meta = INDICATOR_PRESETS_META[id];
          const isSelected = activePreset === id;
          return (
            <Button
              key={id}
              variant={isSelected ? "secondary" : "outline"}
              size="sm"
              fullWidth
              onClick={() => handleSelectPreset(id)}
              className={cn(
                "min-w-0 h-auto flex-col items-start justify-start gap-1 whitespace-normal text-left p-2.5 group",
                isSelected
                  ? cn(FROSTED_PANEL_CARD_ACTIVE, "text-primary")
                  : FROSTED_PANEL_CARD_INTERACTIVE,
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

      {onClarityModeChange && (
        <div className={cn("flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5", FROSTED_PANEL_CARD)}>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-foreground leading-tight">
              {isVi ? "Tự động lọc rối" : "Auto-Focus"}
            </div>
            <div className="text-[10px] text-muted-foreground leading-tight">
              {isVi
                ? "Gộp mức trùng & chỉ hiện vùng gần giá"
                : "Merge confluent levels & focus near price"}
            </div>
          </div>
          <Switch
            className="shrink-0"
            label={isVi ? "Tự động lọc rối" : "Auto-Focus"}
            checked={clarityMode !== "full"}
            onCheckedChange={(checked) =>
              onClarityModeChange(checked ? "focus" : "full")
            }
          />
        </div>
      )}

      {/* Footer: Customize Indicators Button */}
      <div className="pt-1.5 border-t border-border/50">
        <Button
          variant="ghost"
          size="sm"
          fullWidth
          onClick={() => {
            setOpen(false);
            onOpenAdvancedSettings?.();
          }}
          className="justify-between px-2.5 text-xs text-muted-foreground"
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
    </>
  );

  const contentClassName =
    "w-[min(21.25rem,calc(100dvw-1rem))] sm:w-[380px] p-3 rounded-xl z-[110] flex flex-col gap-2.5 pointer-events-auto";

  if (!openOnHover) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
        <PopoverContent align="end" sideOffset={6} className={contentClassName}>
          {panelBody}
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={80} closeDelay={180}>
      <HoverCardTrigger asChild>{triggerButton}</HoverCardTrigger>
      <HoverCardContent align="end" sideOffset={6} className={contentClassName}>
        {panelBody}
      </HoverCardContent>
    </HoverCard>
  );
}
