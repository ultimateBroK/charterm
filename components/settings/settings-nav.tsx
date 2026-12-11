"use client";

import type { ComponentType } from "react";
import {
  SlidersHorizontalIcon,
  BotIcon,
  AudioLinesIcon,
  CableIcon,
  SendIcon,
} from "lucide-react";

import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import { PROVIDERS } from "@/lib/ai/providers";
import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizeTradingSoundSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { cn } from "@/lib/utils";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import type { SettingsDeckId } from "./settings-types";

export type DeckNavItem = {
  id: SettingsDeckId;
  shortcut: string;
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
  meta: string;
  activeDot?: "bull" | "muted";
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
};

export function useSettingsDeckItems(settings: LabSettings): DeckNavItem[] {
  const { resolvedTheme } = useTheme();
  const tradingSound = sanitizeTradingSoundSettings(
    settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
  );
  const soundOn = tradingSound.enabled && tradingSound.volume > 0;
  const providerLabel = PROVIDERS[settings.provider]?.label ?? settings.provider;
  const themeTag = resolvedTheme === "light" ? "Light" : "AMOLED";

  return [
    {
      id: "desk",
      shortcut: "1",
      labelVi: "Desk & Hiển thị",
      labelEn: "Desk & Display",
      shortVi: "Desk",
      shortEn: "Desk",
      meta: `${themeTag} · ${settings.locale.toUpperCase()}`,
      icon: SlidersHorizontalIcon,
    },
    {
      id: "ai",
      shortcut: "2",
      labelVi: "AI Copilot",
      labelEn: "AI Copilot",
      shortVi: "AI",
      shortEn: "AI",
      meta: providerLabel,
      activeDot: settings.thinking ? "bull" : "muted",
      icon: BotIcon,
    },
    {
      id: "audio",
      shortcut: "3",
      labelVi: "Audio Studio",
      labelEn: "Audio Studio",
      shortVi: "Audio",
      shortEn: "Audio",
      meta: soundOn ? `ON · ${Math.round(tradingSound.volume * 100)}%` : "MUTED",
      activeDot: soundOn ? "bull" : "muted",
      icon: AudioLinesIcon,
    },
    {
      id: "mt5",
      shortcut: "4",
      labelVi: "MT5 Bridge",
      labelEn: "MT5 Bridge",
      shortVi: "MT5",
      shortEn: "MT5",
      meta: "Native MCP",
      icon: CableIcon,
    },
    {
      id: "telegram",
      shortcut: "5",
      labelVi: "Telegram Bot",
      labelEn: "Telegram Bot",
      shortVi: "Bot",
      shortEn: "Bot",
      meta: "Alerts & Charts",
      icon: SendIcon,
    },
  ];
}

type NavProps = {
  items: DeckNavItem[];
  activeDeck: SettingsDeckId;
  onSelect: (deck: SettingsDeckId) => void;
};

/** Desktop (>= 1024px) Left Console Rail */
export function SettingsDesktopRail({ items, activeDeck, onSelect }: NavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  return (
    <nav
      aria-label={isVi ? "Danh mục cài đặt" : "Settings categories"}
      className={cn(
        "hidden lg:flex w-[224px] shrink-0 flex-col justify-between border-r border-border/80 p-2.5",
        FROSTED_PANEL_CHROME,
      )}
    >
      <div className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeDeck === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative w-full flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer outline-none",
                "focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary/25 bg-primary/[0.09] text-foreground"
                  : "border-transparent text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground",
              )}
            >
              {/* Active state rail indicator (meaningful active state signal) */}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary"
                />
              )}
              <div
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
                  active
                    ? "border-primary/35 bg-primary/12 text-primary"
                    : cn(FROSTED_PANEL_SUBCARD, "text-muted-foreground group-hover:text-foreground"),
                )}
              >
                <Icon className="size-4" aria-hidden={true} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold truncate">
                    {isVi ? item.labelVi : item.labelEn}
                  </span>
                  <kbd className="font-mono text-[10px] text-muted-foreground/60">
                    {item.shortcut}
                  </kbd>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground truncate">
                  {item.activeDot && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full shrink-0",
                        item.activeDot === "bull" ? "bg-bull" : "bg-muted-foreground/40",
                      )}
                    />
                  )}
                  <span className="truncate">{item.meta}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Keyboard cheat footer */}
      <div className={cn("mt-3 rounded-xl px-3 py-2 text-[10px] text-muted-foreground space-y-1", FROSTED_PANEL_CARD)}>
        <div className="flex items-center justify-between">
          <span>{isVi ? "Mở nhanh" : "Toggle"}</span>
          <kbd className="font-mono text-foreground/80">Ctrl + ,</kbd>
        </div>
        <div className="flex items-center justify-between">
          <span>{isVi ? "Tìm kiếm" : "Search"}</span>
          <kbd className="font-mono text-foreground/80">/</kbd>
        </div>
        <div className="flex items-center justify-between">
          <span>{isVi ? "Chuyển mục" : "Switch section"}</span>
          <kbd className="font-mono text-foreground/80">1 - 5</kbd>
        </div>
      </div>
    </nav>
  );
}

/** Tablet (640px - 1023px) Compact Horizontal Deck Bar */
export function SettingsTabletBar({ items, activeDeck, onSelect }: NavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  return (
    <nav
      aria-label={isVi ? "Danh mục cài đặt" : "Settings categories"}
      className={cn(
        "hidden sm:flex lg:hidden shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/80 px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        FROSTED_PANEL_CHROME,
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = activeDeck === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer min-h-[38px] touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "border-primary/40 bg-primary/12 text-foreground"
                : cn(FROSTED_PANEL_CHIP, "border-transparent"),
            )}
          >
            <Icon
              className={cn("size-3.5 shrink-0", active && "text-primary")}
              aria-hidden={true}
            />
            <span>{isVi ? item.labelVi : item.labelEn}</span>
            {item.activeDot === "bull" && (
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bull shrink-0" />
            )}
          </button>
        );
      })}
    </nav>
  );
}

/** Mobile (< 640px) Sticky Thumb-First Bottom Dock */
export function SettingsMobileDock({ items, activeDeck, onSelect }: NavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  return (
    <nav
      aria-label={isVi ? "Danh mục cài đặt" : "Settings categories"}
      className={cn(
        "sm:hidden shrink-0 border-t border-border/80 px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]",
        FROSTED_PANEL_CHROME,
      )}
    >
      <div className="grid grid-cols-5 gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeDeck === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium transition-colors touch-manipulation cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-primary/12 text-primary"
                  : "text-muted-foreground active:bg-muted/60",
              )}
            >
              <div className="relative">
                <Icon className="size-4" aria-hidden={true} />
                {item.activeDot === "bull" && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-1 size-1.5 rounded-full bg-bull"
                  />
                )}
              </div>
              <span className="truncate max-w-full leading-none">
                {isVi ? item.shortVi : item.shortEn}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
