"use client";

import React, { useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import { Button } from "@/components/panelui/button";
import {
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import { useI18n } from "@/lib/i18n";
import {
  SERIES_STYLES,
  getSeriesStyleMeta,
  type SeriesStyleGroup,
} from "@auroragl/core";
import type { SeriesStyle } from "@auroragl/core";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

const GROUP_ORDER: readonly SeriesStyleGroup[] = [
  "candles",
  "lines",
  "area",
  "bars",
  "heikin_ashi",
];

export function renderSeriesStyleIcon(
  style: SeriesStyle,
  className = "size-4 shrink-0",
): React.ReactNode {
  switch (style) {
    case "bars":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <line x1="5" y1="4" x2="5" y2="14" />
          <line x1="2.5" y1="11" x2="5" y2="11" />
          <line x1="5" y1="7" x2="7.5" y2="7" />
          <line x1="13" y1="3" x2="13" y2="13" />
          <line x1="10.5" y1="6" x2="13" y2="6" />
          <line x1="13" y1="10" x2="15.5" y2="10" />
        </svg>
      );
    case "candles":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round">
          <line x1="5.5" y1="3" x2="5.5" y2="6" />
          <rect x="3.75" y="6" width="3.5" height="6" rx="0.5" fill="currentColor" />
          <line x1="5.5" y1="12" x2="5.5" y2="15" />
          <line x1="12.5" y1="2.5" x2="12.5" y2="5" />
          <rect x="10.75" y="5" width="3.5" height="6" rx="0.5" />
          <line x1="12.5" y1="11" x2="12.5" y2="14" />
        </svg>
      );
    case "hollow_candles":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round">
          <line x1="5.5" y1="3" x2="5.5" y2="5.5" />
          <rect x="3.75" y="5.5" width="3.5" height="6.5" rx="0.5" />
          <line x1="5.5" y1="12" x2="5.5" y2="15" />
          <line x1="12.5" y1="2.5" x2="12.5" y2="5.5" />
          <rect x="10.75" y="5.5" width="3.5" height="5.5" rx="0.5" fill="currentColor" />
          <line x1="12.5" y1="11" x2="12.5" y2="14" />
        </svg>
      );
    case "hlc_bars":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <line x1="5" y1="4" x2="5" y2="14" />
          <line x1="5" y1="7" x2="8" y2="7" />
          <line x1="12" y1="3" x2="12" y2="13" />
          <line x1="12" y1="10" x2="15" y2="10" />
        </svg>
      );
    case "line":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="2.5,12.5 6.5,8.5 10.5,10.5 15.5,5" />
        </svg>
      );
    case "line_markers":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="2.5,12.5 6.5,8.5 10.5,10.5 15.5,5" />
          <circle cx="6.5" cy="8.5" r="1.4" fill="currentColor" />
          <circle cx="10.5" cy="10.5" r="1.4" fill="currentColor" />
          <circle cx="15.5" cy="5" r="1.4" fill="currentColor" />
        </svg>
      );
    case "step_line":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="2.5,13 6,13 6,8 11,8 11,10.5 15.5,10.5 15.5,5" />
        </svg>
      );
    case "area":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="2.5,14 2.5,12 6.5,8 10.5,10 15.5,5 15.5,14" fill="currentColor" fillOpacity="0.24" stroke="none" />
          <polyline points="2.5,12 6.5,8 10.5,10 15.5,5" />
        </svg>
      );
    case "hlc_area":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="2.5,9.5 7,5 11.5,7 15.5,3.5 15.5,8.5 11.5,12 7,10 2.5,14" fill="currentColor" fillOpacity="0.22" stroke="none" />
          <polyline points="2.5,9.5 7,5 11.5,7 15.5,3.5" />
          <polyline points="2.5,14 7,10 11.5,12 15.5,8.5" />
        </svg>
      );
    case "baseline":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <line x1="2" y1="9.5" x2="16" y2="9.5" strokeDasharray="2 2" strokeOpacity="0.7" />
          <polyline points="2.5,12 5.5,12.5 8,6 11.5,12 15.5,5.5" />
        </svg>
      );
    case "columns":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.35">
          <rect x="3" y="9" width="2.8" height="5.5" rx="0.4" />
          <rect x="7.6" y="4.5" width="2.8" height="10" rx="0.4" fill="currentColor" fillOpacity="0.3" />
          <rect x="12.2" y="7" width="2.8" height="7.5" rx="0.4" />
        </svg>
      );
    case "high_low":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.35">
          <rect x="3.5" y="5" width="3" height="8" rx="0.5" />
          <rect x="8" y="3.5" width="3" height="7.5" rx="0.5" fill="currentColor" fillOpacity="0.3" />
          <rect x="12.5" y="6.5" width="3" height="7" rx="0.5" />
        </svg>
      );
    case "heikin_ashi":
      return (
        <svg viewBox="0 0 18 18" className={className} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round">
          <line x1="5.5" y1="5" x2="5.5" y2="7" />
          <rect x="3.75" y="7" width="3.5" height="6" rx="0.5" />
          <line x1="12.5" y1="3" x2="12.5" y2="5" />
          <rect x="10.75" y="5" width="3.5" height="6.5" rx="0.5" fill="currentColor" fillOpacity="0.3" />
        </svg>
      );
  }
}

export type ChartStyleButtonProps = {
  seriesStyle: SeriesStyle;
  onSeriesStyleChange: (style: SeriesStyle) => void;
  openOnHover?: boolean;
  placement?: "toolbar" | "menu";
  surface?: "pill" | "island";
  className?: string;
};

export function ChartStyleButton({
  seriesStyle,
  onSeriesStyleChange,
  openOnHover = false,
  placement = "toolbar",
  surface = "pill",
  className,
}: ChartStyleButtonProps) {
  const [open, setOpen] = useState(false);
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const activeMeta = getSeriesStyleMeta(seriesStyle);
  const activeLabel = isVi ? activeMeta.labelVi : activeMeta.labelEn;

  const triggerButton = (
    <Button
      variant={placement === "toolbar" && surface === "island" ? "ghost" : "outline"}
      size={placement === "menu" ? "md" : "xs"}
      onFocus={openOnHover ? (e) => e.preventDefault() : undefined}
      className={cn(
        placement === "menu"
          ? "w-full justify-between px-3 rounded-lg border-border/75 bg-background/60 font-mono text-xs font-semibold touch-manipulation"
          : surface === "island"
            ? `gap-1 px-2 h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} rounded-lg border border-transparent bg-transparent shadow-none backdrop-blur-none font-mono text-xs touch-manipulation hover:not-disabled:bg-foreground/[0.06] dark:hover:not-disabled:bg-white/[0.08]`
            : `gap-1 px-2 h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} rounded-lg border-border/75 bg-background/60 font-mono text-xs touch-manipulation`,
        open && "border-primary/50 bg-accent text-primary",
        className,
      )}
      title={isVi ? `Kiểu biểu đồ: ${activeLabel}` : `Chart style: ${activeLabel}`}
      aria-label={isVi ? "Kiểu hiển thị nến" : "Chart style"}
      data-testid="chart-style-trigger"
    >
      <span className="inline-flex items-center gap-1.5 min-w-0">
        {renderSeriesStyleIcon(seriesStyle, "size-3.5 shrink-0")}
        {placement === "menu" && (
          <span className="font-semibold text-xs truncate">{activeLabel}</span>
        )}
      </span>
      <ChevronDownIcon
        className={cn(
          "size-3 text-muted-foreground shrink-0 transition-transform duration-200",
          open && "rotate-180 text-foreground",
        )}
      />
    </Button>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        openOnHover={openOnHover}
        delay={80}
        closeDelay={180}
        render={triggerButton}
      />
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={8}
        className="w-[228px] p-1.5 rounded-xl z-[110] flex flex-col gap-0.5 pointer-events-auto overflow-y-auto"
      >
        {GROUP_ORDER.map((group, groupIdx) => {
          const items = SERIES_STYLES.filter((s) => s.group === group);
          return (
            <React.Fragment key={group}>
              {groupIdx > 0 && <div className="my-0.5 border-t border-border/50" />}
              {items.map((item) => {
                const isSelected = item.id === seriesStyle;
                const label = isVi ? item.labelVi : item.labelEn;
                return (
                  <Button
                    key={item.id}
                    type="button"
                    variant={isSelected ? "secondary" : "ghost"}
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onSeriesStyleChange(item.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "h-7 justify-between px-2.5 rounded-lg text-xs font-medium",
                      isSelected
                        ? cn(FROSTED_PANEL_CARD_ACTIVE, "text-foreground font-semibold")
                        : cn(FROSTED_PANEL_CARD_INTERACTIVE, "border-transparent text-muted-foreground hover:text-foreground"),
                    )}
                    data-testid={`chart-style-option-${item.id}`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      {renderSeriesStyleIcon(item.id, "size-4 shrink-0")}
                      <span className="truncate">{label}</span>
                    </span>
                    {isSelected && <CheckIcon className="size-3.5 text-primary shrink-0" />}
                  </Button>
                );
              })}
            </React.Fragment>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
