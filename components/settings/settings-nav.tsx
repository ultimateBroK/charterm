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
import { SETTINGS_CHROME, SETTINGS_NAV_ACTIVE } from "./settings-styles";
import type { SettingsDeckId } from "./settings-types";

export type DeckNavItem = {
  id: SettingsDeckId;
  shortcut: string;
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
  meta: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
};

export function useSettingsDeckItems(settings: LabSettings): DeckNavItem[] {
  const { resolvedTheme } = useTheme();
  const isVi = useI18n().locale === "vi";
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
      meta: `${themeTag}, ${settings.locale.toUpperCase()}`,
      icon: SlidersHorizontalIcon,
    },
    {
      id: "ai",
      shortcut: "2",
      labelVi: "Assistant",
      labelEn: "Assistant",
      shortVi: "AI",
      shortEn: "AI",
      meta: settings.modelId || providerLabel,
      icon: BotIcon,
    },
    {
      id: "audio",
      shortcut: "3",
      labelVi: "Audio Studio",
      labelEn: "Audio Studio",
      shortVi: "Audio",
      shortEn: "Audio",
      meta: soundOn ? `${Math.round(tradingSound.volume * 100)}%` : isVi ? "Đã tắt" : "Muted",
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
      meta: isVi ? "Cảnh báo và biểu đồ" : "Alerts & charts",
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
        "hidden lg:flex w-[13.5rem] overflow-y-auto shrink-0 flex-col justify-between border-r border-border-subtle p-3",
        SETTINGS_CHROME,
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
                "group relative w-full flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer outline-none",
                "focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? SETTINGS_NAV_ACTIVE
                  : "border-transparent text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground",
              )}
            >
              <Icon
                className={cn("size-4 shrink-0 transition-colors", active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold truncate">
                    {isVi ? item.labelVi : item.labelEn}
                  </span>
                  <kbd
                    className={cn(
                      "inline-flex size-4 shrink-0 items-center justify-center rounded font-mono text-micro transition-colors",
                      active
                        ? "bg-foreground/[0.12] text-foreground"
                        : "text-muted-foreground/80",
                    )}
                  >
                    {item.shortcut}
                  </kbd>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-micro text-muted-foreground truncate">
                  <span className="truncate" title={item.meta}>{item.meta}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Keyboard cheat footer */}
      <div className="mt-4 border-t border-border-subtle px-2 pt-3 text-micro text-muted-foreground space-y-2">
        <div className="flex items-center justify-between">
          <span>{isVi ? "Mở nhanh" : "Toggle"}</span>
          <kbd className="rounded border border-border-subtle bg-foreground/[0.04] px-1.5 py-0.5 font-mono text-foreground/85">Ctrl + ,</kbd>
        </div>
        <div className="flex items-center justify-between">
          <span>{isVi ? "Tìm kiếm" : "Search"}</span>
          <kbd className="rounded border border-border-subtle bg-foreground/[0.04] px-1.5 py-0.5 font-mono text-foreground/85">/</kbd>
        </div>
        <div className="flex items-center justify-between">
          <span>{isVi ? "Chuyển mục" : "Switch section"}</span>
          <kbd className="rounded border border-border-subtle bg-foreground/[0.04] px-1.5 py-0.5 font-mono text-foreground/85">1 - 5</kbd>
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
        "hidden sm:grid sm:grid-cols-5 lg:hidden shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border-subtle px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        SETTINGS_CHROME,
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
              "inline-flex items-center justify-center gap-2 rounded-lg border px-2 py-2 text-caption font-medium transition-colors cursor-pointer min-h-[38px] touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? SETTINGS_NAV_ACTIVE
                : "border-transparent text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground",
            )}
          >
            <Icon
              className={cn("size-3.5 shrink-0", active && "text-foreground")}
              aria-hidden={true}
            />
            <span className="hidden min-[820px]:inline">{isVi ? item.labelVi : item.labelEn}</span>
            <span className="min-[820px]:hidden">{isVi ? item.shortVi : item.shortEn}</span>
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
        "sm:hidden shrink-0 border-t border-border-subtle px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]",
        SETTINGS_CHROME,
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
                "relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-micro font-medium transition-colors touch-manipulation cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-border bg-card/85 text-foreground dark:bg-foreground/[0.09]"
                  : "border-transparent text-muted-foreground active:bg-foreground/[0.05]",
              )}
            >
              <Icon className="size-4" aria-hidden />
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
