"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIcon,
  SearchIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
  CornerDownLeftIcon,
  CpuIcon,
} from "lucide-react";

import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { NavAnchor } from "@/components/shell/nav-anchor";
import { DualClock } from "@/components/desk/dual-clock";
import { IconMorph } from "@/components/ui/icon-morph";
import { useI18n } from "@/lib/i18n";
import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  isTradingSoundAudible,
  sanitizeTradingSoundSettings,
  toggleTradingSoundMute,
  type LabSettings,
} from "@/lib/lab-settings";
import { stopAllTradingSounds, unlockTradingAudio } from "@/lib/audio/trading-sound";
import { PROVIDERS } from "@/lib/ai/providers";
import { cn } from "@/lib/utils";
import {
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
  FROSTED_POPOVER_SURFACE,
} from "@/components/panelui/frosted-surface";
import {
  searchSettingsIndex,
  type SettingsDeckId,
  type SettingsSearchEntry,
} from "./settings-types";

const DECK_LABEL: Record<SettingsDeckId, { vi: string; en: string }> = {
  desk: { vi: "Desk", en: "Desk" },
  ai: { vi: "AI Copilot", en: "AI Copilot" },
  audio: { vi: "Audio Studio", en: "Audio Studio" },
  mt5: { vi: "MT5 Bridge", en: "MT5 Bridge" },
  telegram: { vi: "Telegram", en: "Telegram" },
};

export type SettingsHeaderProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  activeDeck: SettingsDeckId;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onJumpToResult: (entry: SettingsSearchEntry) => void;
  onClose?: () => void;
  isMobile: boolean;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
};

export function SettingsHeader({
  settings,
  onChange,
  activeDeck,
  searchQuery,
  onSearchQueryChange,
  onJumpToResult,
  onClose,
  isMobile,
  searchInputRef,
}: SettingsHeaderProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const localRef = useRef<HTMLInputElement | null>(null);
  const inputRef = searchInputRef ?? localRef;
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeResultIdx, setActiveResultIdx] = useState(0);

  const results = useMemo(() => searchSettingsIndex(searchQuery), [searchQuery]);

  useEffect(() => {
    setActiveResultIdx(0);
  }, [searchQuery]);

  const tradingSound = sanitizeTradingSoundSettings(
    settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
  );
  const lastVolumeRef = useRef<number>(
    tradingSound.volume > 0 ? tradingSound.volume : DEFAULT_TRADING_SOUND_SETTINGS.volume,
  );
  if (tradingSound.volume > 0) {
    lastVolumeRef.current = tradingSound.volume;
  }
  const soundOn = isTradingSoundAudible(tradingSound);
  const providerMeta = PROVIDERS[settings.provider];

  const handleToggleQuickMute = () => {
    const nextTradingSound = toggleTradingSoundMute(tradingSound, lastVolumeRef.current);
    if (isTradingSoundAudible(nextTradingSound)) {
      unlockTradingAudio();
    } else {
      stopAllTradingSounds();
    }
    onChange({
      ...settings,
      tradingSounds: nextTradingSound,
    });
  };

  const handleSelectEntry = (entry: SettingsSearchEntry) => {
    onJumpToResult(entry);
    onSearchQueryChange("");
    setSearchFocused(false);
    inputRef.current?.blur();
  };

  const showDropdown = searchFocused && searchQuery.trim().length > 0;

  return (
    <header
      className={cn(
        "relative z-20 shrink-0 border-b border-border/80 px-3.5 py-2 sm:px-4 sm:py-2.5",
        FROSTED_PANEL_CHROME,
      )}
    >
      {/* Unified Single-Row Telemetry + Search Header on md+, wraps cleanly on mobile */}
      <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-3">
        {/* Left: Title + Live Clock */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-[15px] font-semibold tracking-tight text-foreground">
                {isVi ? "Cài đặt" : "Settings"}
              </h2>
              <span className={cn("hidden sm:inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground shrink-0", FROSTED_PANEL_CHIP)}>
                <span className="size-1.5 rounded-full bg-bull" aria-hidden="true" />
                <span>{DECK_LABEL[activeDeck][isVi ? "vi" : "en"]}</span>
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
              <DualClock variant="inline" live className="text-[10px]" />
            </div>
          </div>
        </div>

        {/* Center: Instant Search Bar (inline on md+, full-width row 2 on < md) */}
        <div className="relative order-3 md:order-2 w-full md:flex-1 md:max-w-[380px] min-w-0">
          <Input.Group
            size={isMobile ? "md" : "sm"}
            className={cn("rounded-xl", FROSTED_PANEL_SUBCARD)}
          >
            <Input.Addon align="start">
              <SearchIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </Input.Addon>
            <Input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => {
                window.setTimeout(() => setSearchFocused(false), 140);
              }}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (!showDropdown) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveResultIdx((i) => Math.min(i + 1, Math.max(0, results.length - 1)));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveResultIdx((i) => Math.max(0, i - 1));
                } else if (e.key === "Enter" && results[activeResultIdx]) {
                  e.preventDefault();
                  handleSelectEntry(results[activeResultIdx]);
                } else if (e.key === "Escape") {
                  e.stopPropagation();
                  onSearchQueryChange("");
                  setSearchFocused(false);
                }
              }}
              placeholder={
                isVi
                  ? "Tìm cài đặt: giao diện, kokoro, telegram..."
                  : "Search settings: theme, kokoro, telegram..."
              }
              aria-label={isVi ? "Tìm kiếm cài đặt" : "Search settings"}
              autoComplete="off"
              spellCheck={false}
              className="text-xs [&::-webkit-search-cancel-button]:hidden"
            />
            <Input.Addon align="end">
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    onSearchQueryChange("");
                    inputRef.current?.focus();
                  }}
                  aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
                  className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center font-mono text-[10px] text-muted-foreground">
                  /
                </kbd>
              )}
            </Input.Addon>
          </Input.Group>

          {/* Instant Search Results Popover */}
          {showDropdown && (
            <div
              role="listbox"
              aria-label={isVi ? "Kết quả tìm kiếm cài đặt" : "Settings search results"}
              className={cn(
                "absolute inset-x-0 top-full mt-1.5 z-40 max-h-72 overflow-y-auto rounded-xl p-1.5",
                FROSTED_POPOVER_SURFACE,
                "shadow-none",
              )}
            >
              {results.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                  {isVi
                    ? `Không tìm thấy mục nào khớp "${searchQuery.trim()}". Thử: audio, mt5, model, ngôn ngữ.`
                    : `No settings matched "${searchQuery.trim()}". Try: audio, mt5, model, language.`}
                </p>
              ) : (
                results.map((entry, idx) => {
                  const selected = idx === activeResultIdx;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectEntry(entry);
                      }}
                      onMouseEnter={() => setActiveResultIdx(idx)}
                      className={cn(
                        "w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer min-h-[44px] sm:min-h-0",
                        selected
                          ? "bg-primary/12 text-foreground"
                          : "text-foreground/90 hover:bg-muted/60",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium leading-snug">
                          {isVi ? entry.titleVi : entry.titleEn}
                        </p>
                        <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                          {isVi ? entry.hintVi : entry.hintEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={cn("rounded-md px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground", FROSTED_PANEL_CHIP)}>
                          {DECK_LABEL[entry.deck][isVi ? "vi" : "en"]}
                        </span>
                        {selected && (
                          <CornerDownLeftIcon
                            className="hidden sm:block size-3 text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right: Telemetry pills & Close */}
        <div className="order-2 md:order-3 flex items-center gap-1.5 shrink-0">
          <span
            className={cn(
              "hidden lg:inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-mono text-muted-foreground max-w-[180px]",
              FROSTED_PANEL_SUBCARD,
            )}
            title={`${providerMeta?.label ?? settings.provider}: ${settings.modelId}`}
          >
            <CpuIcon className="size-3 text-primary shrink-0" aria-hidden="true" />
            <span className="truncate text-foreground">{settings.modelId || providerMeta?.label}</span>
          </span>

          <Button
            render={<NavAnchor to="/system" />}
            variant="ghost"
            size="sm"
            onClick={() => onClose?.()}
            aria-label={isVi ? "Sức khoẻ máy" : "System Health"}
            title={isVi ? "Mở trang Thiết bị & Hệ thống" : "Open System Health"}
            className={cn(
              "h-9 sm:h-8 px-2.5 gap-1.5 rounded-lg border text-xs font-mono touch-manipulation transition-[color,background-color,border-color] duration-150 no-underline text-muted-foreground hover:text-foreground",
              FROSTED_PANEL_CHIP,
            )}
          >
            <ActivityIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline text-[11px]">
              {isVi ? "Sức khoẻ máy" : "System Health"}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleToggleQuickMute}
            aria-pressed={soundOn}
            aria-label={
              soundOn
                ? isVi
                  ? "Tắt nhanh âm thanh Trading"
                  : "Quick mute trading audio"
                : isVi
                  ? "Bật nhanh âm thanh Trading"
                  : "Quick unmute trading audio"
            }
            className={cn(
              "h-9 sm:h-8 px-2.5 gap-1.5 rounded-lg border text-xs font-mono touch-manipulation transition-[color,background-color,border-color] duration-150",
              soundOn
                ? "border-primary/35 bg-primary/10 text-primary hover:not-disabled:bg-primary/15"
                : FROSTED_PANEL_CHIP,
            )}
          >
            <IconMorph
              active={soundOn}
              iconOn={<Volume2Icon className="size-3.5 shrink-0" aria-hidden="true" />}
              iconOff={<VolumeXIcon className="size-3.5 shrink-0" aria-hidden="true" />}
            />
            <span className="hidden sm:inline tabular-nums text-[11px]">
              {soundOn ? `${Math.round(tradingSound.volume * 100)}%` : "MUTE"}
            </span>
          </Button>

          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label={isVi ? "Đóng cài đặt" : "Close settings"}
              className={cn(
                "size-10 sm:size-8 rounded-lg touch-manipulation",
                FROSTED_PANEL_CHIP,
              )}
            >
              <XIcon className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
