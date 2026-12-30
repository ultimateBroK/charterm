"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  SearchIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
  CornerDownLeftIcon,
} from "lucide-react";

import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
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
import { cn } from "@/lib/utils";
import {
  FROSTED_PANEL_CHIP,
  FROSTED_POPOVER_SURFACE,
} from "@/components/panelui/frosted-surface";
import { SETTINGS_CHROME, SETTINGS_WELL } from "./settings-styles";
import {
  searchSettingsIndex,
  type SettingsDeckId,
  type SettingsSearchEntry,
} from "./settings-types";

const DECK_LABEL: Record<SettingsDeckId, { vi: string; en: string }> = {
  desk: { vi: "Desk", en: "Desk" },
  ai: { vi: "Trợ lý", en: "Assistant" },
  audio: { vi: "Audio Studio", en: "Audio Studio" },
  mt5: { vi: "MT5 Bridge", en: "MT5 Bridge" },
  telegram: { vi: "Telegram", en: "Telegram" },
};

export type SettingsHeaderProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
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
  const resultsId = useId();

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

  useEffect(() => {
    if (showDropdown) {
      document.getElementById(`${resultsId}-${activeResultIdx}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeResultIdx, resultsId, showDropdown]);

  return (
    <header
      className={cn(
        "relative z-20 shrink-0 border-b border-border-subtle px-4 py-2.5 sm:px-5 lg:px-0 lg:py-2.5",
        SETTINGS_CHROME,
      )}
    >
      <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-3 lg:gap-0">
        <div className="flex items-center lg:w-[13.5rem] lg:shrink-0 lg:px-5">
          <h2 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
            {isVi ? "Cài đặt" : "Settings"}
          </h2>
        </div>
        {/* Center: Instant Search Bar aligned flush with the content column on desktop */}
        <div className="relative order-3 md:order-2 w-full md:flex-1 lg:px-6 min-w-0">
          <div className="max-w-[460px] lg:mx-auto lg:max-w-[940px]">
          <Input.Group
            size={isMobile ? "md" : "sm"}
            className={cn("rounded-xl max-w-[420px]", SETTINGS_WELL)}
          >
            <Input.Addon align="start">
              <SearchIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </Input.Addon>
            <Input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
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
                  e.preventDefault();
                  e.stopPropagation();
                  onSearchQueryChange("");
                }
              }}
              placeholder={isVi ? "Tìm cài đặt" : "Search settings"}
              role="combobox"
              aria-expanded={showDropdown}
              aria-controls={showDropdown ? resultsId : undefined}
              aria-activedescendant={showDropdown && results[activeResultIdx] ? `${resultsId}-${activeResultIdx}` : undefined}
              aria-autocomplete="list"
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
                <kbd className="hidden sm:inline-flex h-5 min-w-5 items-center justify-center rounded border border-border-subtle bg-foreground/[0.04] px-1 font-mono text-micro text-muted-foreground">
                  /
                </kbd>
              )}
            </Input.Addon>
          </Input.Group>

          {/* Instant Search Results Popover */}
          {showDropdown && (
            <div
              id={resultsId}
              role="listbox"
              aria-label={isVi ? "Kết quả tìm kiếm cài đặt" : "Settings search results"}
              className={cn(
                "absolute left-0 top-full mt-1.5 z-40 w-full max-w-[420px] max-h-[min(18rem,55dvh)] overflow-y-auto rounded-xl p-1.5 origin-top animate-[charterm-panel-enter_150ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                FROSTED_POPOVER_SURFACE,
              )}
            >
              {results.length === 0 ? (
                <p className="px-3 py-4 [overflow-wrap:anywhere] text-center text-xs text-muted-foreground">
                  {isVi
                    ? `Không tìm thấy cài đặt cho “${searchQuery.trim()}”.`
                    : `No settings found for “${searchQuery.trim()}”.`}
                </p>
              ) : (
                results.map((entry, idx) => {
                  const selected = idx === activeResultIdx;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      id={`${resultsId}-${idx}`}
                      tabIndex={-1}
                      role="option"
                      aria-selected={selected}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectEntry(entry)}
                      onMouseMove={() => setActiveResultIdx(idx)}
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
                        <p className="text-micro text-muted-foreground leading-snug mt-0.5">
                          {isVi ? entry.hintVi : entry.hintEn}
                        </p>
                      </div>
                      <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                        <span className={cn("rounded-md px-1.5 py-0.5 font-mono text-micro text-muted-foreground", FROSTED_PANEL_CHIP)}>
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
        </div>

        <div className="order-2 md:order-3 flex items-center justify-end gap-1.5 shrink-0 lg:pe-4">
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
            className="size-10 sm:h-8 sm:w-auto sm:px-2 gap-2 rounded-lg text-muted-foreground"
          >
            <IconMorph
              active={soundOn}
              iconOn={<Volume2Icon className="size-3.5 shrink-0" aria-hidden="true" />}
              iconOff={<VolumeXIcon className="size-3.5 shrink-0" aria-hidden="true" />}
            />
            <span className="hidden sm:inline tabular-nums text-micro">
              {soundOn ? `${Math.round(tradingSound.volume * 100)}%` : isVi ? "Tắt" : "Muted"}
            </span>
          </Button>

          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label={isVi ? "Đóng cài đặt" : "Close settings"}
              className="size-10 sm:size-8 rounded-lg text-muted-foreground"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
