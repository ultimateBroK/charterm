"use client";

import type { RefObject } from "react";
import { CheckIcon, ChevronsRightIcon, RotateCcwIcon } from "lucide-react";
import { Menu } from "@/components/panelui/menu";
import type { AuroraTheme, PriceScaleConfig, PriceScaleMode } from "@auroragl/core";
import { cn } from "@/lib/utils";

export function AxisSettingsHexIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M5.4 3.25h7.2l3.15 5.75-3.15 5.75H5.4L2.25 9 5.4 3.25Z" />
      <circle cx="9" cy="9" r="2.25" />
    </svg>
  );
}

export type AuroraCornerScaleMenuProps = {
  cornerScaleRef?: RefObject<HTMLDivElement | null>;
  theme: Pick<AuroraTheme, "isDark" | "scaleBackground" | "scaleText">;
  isVi: boolean;
  effectivePriceScale: PriceScaleConfig;
  isManualYScale: boolean;
  isAwayFromLive: boolean;
  updatePriceScale: (patch: Partial<PriceScaleConfig>) => void;
  handleResetAutoYOnly: () => void;
  handleResetScale: () => void;
  handleJumpToLive: () => void;
  onOpenChartSettings?: () => void;
  defaultOpen?: boolean;
};

export function AuroraCornerScaleMenu({
  cornerScaleRef,
  theme,
  isVi,
  effectivePriceScale,
  isManualYScale,
  isAwayFromLive,
  updatePriceScale,
  handleResetAutoYOnly,
  handleResetScale,
  handleJumpToLive,
  onOpenChartSettings,
  defaultOpen,
}: AuroraCornerScaleMenuProps) {
  const currentScaleMode: PriceScaleMode = effectivePriceScale.mode ?? "normal";
  const isAutoScale = !isManualYScale && effectivePriceScale.autoScale !== false;
  const isInvertedScale = Boolean(effectivePriceScale.invertScale);
  const hasScaleOverride = currentScaleMode !== "normal" || isInvertedScale || !isAutoScale;

  const scaleModeOptions: ReadonlyArray<{
    mode: PriceScaleMode;
    label: string;
    shortcut?: string;
  }> = [
    { mode: "normal", label: isVi ? "Thông thường" : "Regular" },
    { mode: "percentage", label: isVi ? "Phần trăm" : "Percent", shortcut: "Alt + P" },
    { mode: "indexedTo100", label: isVi ? "Chỉ số gốc 100" : "Indexed to 100" },
    { mode: "logarithmic", label: isVi ? "Logarit" : "Logarithmic" },
  ];

  return (
    <div
      ref={cornerScaleRef}
      data-aurora-corner-scale="true"
      className="absolute right-0 bottom-0 z-[7] flex h-[21px] w-[59px] sm:w-[65px] items-center justify-center p-[2px] font-mono text-micro leading-none select-none"
      style={{
        backgroundColor: theme.scaleBackground,
        color: theme.scaleText,
      }}
    >
      <Menu defaultOpen={defaultOpen}>
        <Menu.Trigger
          data-aurora-scale-trigger="true"
          title={isVi ? "Tùy chọn trục giá" : "Price scale settings"}
          aria-label={isVi ? "Tùy chọn trục giá" : "Price scale settings"}
          style={hasScaleOverride ? undefined : { color: theme.scaleText }}
          className={cn(
            "flex size-full items-center justify-center rounded-sm transition-colors touch-manipulation",
            theme.isDark
              ? "hover:bg-white/[0.08] data-popup-open:bg-white/[0.12]"
              : "hover:bg-black/[0.06] data-popup-open:bg-black/[0.09]",
            "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/70",
            hasScaleOverride && "text-primary",
          )}
        >
          <AxisSettingsHexIcon className="size-3.5" />
        </Menu.Trigger>
        <Menu.Content
          side="top"
          align="end"
          sideOffset={6}
          data-aurora-scale-menu="true"
          className="min-w-[232px] border-border-strong/80 bg-popover/76 dark:bg-popover/62 p-1 text-xs text-popover-foreground backdrop-blur-xl backdrop-saturate-150 shadow-xl"
        >
          <Menu.Item
            closeOnClick={false}
            role="menuitemcheckbox"
            aria-checked={isAutoScale}
            onClick={() => {
              if (isAutoScale) {
                updatePriceScale({ autoScale: false });
              } else {
                handleResetAutoYOnly();
              }
            }}
            className="min-h-7.5 gap-2 rounded-lg px-2 py-1 text-body font-normal aria-checked:bg-(--tab-active-bg)/60 aria-checked:font-medium aria-checked:text-foreground"
          >
            <span className="inline-flex size-4 shrink-0 items-center justify-center">
              {isAutoScale ? <CheckIcon className="size-3.5 text-foreground" /> : null}
            </span>
            <span className="truncate">
              {isVi ? "Tự động (khớp dữ liệu)" : "Auto (fits data to screen)"}
            </span>
          </Menu.Item>
          <Menu.Item
            closeOnClick={false}
            role="menuitemcheckbox"
            aria-checked={isInvertedScale}
            onClick={() => updatePriceScale({ invertScale: !isInvertedScale })}
            className="min-h-7.5 gap-2 rounded-lg px-2 py-1 text-body font-normal aria-checked:bg-(--tab-active-bg)/60 aria-checked:font-medium aria-checked:text-foreground"
          >
            <span className="inline-flex size-4 shrink-0 items-center justify-center">
              {isInvertedScale ? <CheckIcon className="size-3.5 text-foreground" /> : null}
            </span>
            <span>{isVi ? "Đảo ngược trục giá" : "Invert scale"}</span>
            <Menu.Shortcut className="font-sans text-micro text-muted-foreground/85">
              Alt + I
            </Menu.Shortcut>
          </Menu.Item>

          <Menu.Separator className="my-1" />

          <Menu.Group role="radiogroup" aria-label={isVi ? "Chế độ trục giá" : "Price scale mode"}>
            {scaleModeOptions.map((option) => {
              const selected = currentScaleMode === option.mode;
              return (
                <Menu.Item
                  key={option.mode}
                  closeOnClick={false}
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => updatePriceScale({ mode: option.mode })}
                  className="min-h-7.5 gap-2 rounded-lg px-2 py-1 text-body font-normal aria-checked:bg-(--tab-active-bg)/60 aria-checked:font-medium aria-checked:text-foreground"
                >
                  <span className="inline-flex size-4 shrink-0 items-center justify-center">
                    {selected ? <CheckIcon className="size-3.5 text-foreground" /> : null}
                  </span>
                  <span>{option.label}</span>
                  {option.shortcut ? (
                    <Menu.Shortcut className="font-sans text-micro text-muted-foreground/85">
                      {option.shortcut}
                    </Menu.Shortcut>
                  ) : null}
                </Menu.Item>
              );
            })}
          </Menu.Group>

          <Menu.Separator className="my-1" />

          <Menu.Item
            onClick={handleResetScale}
            className="min-h-7.5 gap-2 rounded-lg px-2 py-1 text-body font-normal"
          >
            <span className="inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground">
              <RotateCcwIcon className="size-3.5" />
            </span>
            <span>{isVi ? "Đặt lại góc nhìn" : "Reset chart view"}</span>
            <Menu.Shortcut className="font-sans text-micro text-muted-foreground/85">
              R
            </Menu.Shortcut>
          </Menu.Item>
          {isAwayFromLive ? (
            <Menu.Item
              onClick={handleJumpToLive}
              className="min-h-7.5 gap-2 rounded-lg px-2 py-1 text-body font-normal"
            >
              <span className="inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground">
                <ChevronsRightIcon className="size-3.5" />
              </span>
              <span>{isVi ? "Về nến mới nhất" : "Jump to latest"}</span>
              <Menu.Shortcut className="font-sans text-micro text-muted-foreground/85">
                G
              </Menu.Shortcut>
            </Menu.Item>
          ) : null}

          {onOpenChartSettings ? (
            <>
              <Menu.Separator className="my-1" />
              <Menu.Item
                onClick={onOpenChartSettings}
                className="min-h-7.5 gap-2 rounded-lg px-2 py-1 text-body font-normal"
              >
                <span className="inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground">
                  <AxisSettingsHexIcon className="size-3.5" />
                </span>
                <span>{isVi ? "Cài đặt biểu đồ..." : "More settings..."}</span>
              </Menu.Item>
            </>
          ) : null}
        </Menu.Content>
      </Menu>
    </div>
  );
}
