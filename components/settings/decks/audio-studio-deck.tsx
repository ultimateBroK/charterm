"use client";

import { BellRingIcon, RadioIcon } from "lucide-react";

import { TradingSoundSection } from "@/components/layout/trading-sound-section";
import { useI18n } from "@/lib/i18n";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizePlaybookSoundSettings,
  sanitizeTradingSoundSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { cn } from "@/lib/utils";
import { PlaybookSoundPanel } from "./playbook-sound-panel";

export type AudioStudioDeckProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  channel: "mt5" | "playbook";
  onChannelChange: (next: "mt5" | "playbook") => void;
  highlightedSection: string | null;
};

export function AudioStudioDeck({
  settings,
  onChange,
  channel,
  onChannelChange,
  highlightedSection,
}: AudioStudioDeckProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const mt5Sound = sanitizeTradingSoundSettings(
    settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
  );
  const playbookSound = sanitizePlaybookSoundSettings(
    settings.playbookSounds ?? DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  );

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          {isVi ? "Audio Studio & Giọng đọc AI" : "Audio Studio & AI Voice"}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {isVi
            ? "Điều phối 2 kênh âm thanh độc lập cho lệnh MT5 thực tế và tín hiệu Playbook."
            : "Manage two independent alert channels for live MT5 executions and Playbook setups."}
        </p>
      </div>

      {/* Dual-Channel Rack Selector */}
      <div
        role="tablist"
        aria-label={isVi ? "Kênh âm thanh" : "Audio channels"}
        className="grid grid-cols-2 gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={channel === "mt5"}
          onClick={() => onChannelChange("mt5")}
          className={cn(
            "flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
            channel === "mt5"
              ? "border-primary bg-primary/10 text-foreground"
              : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
          )}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <RadioIcon
                className={cn("size-3.5 shrink-0", channel === "mt5" && "text-primary")}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold truncate">MT5 Live</span>
            </div>
            <p className="mt-0.5 font-mono text-[10px] text-muted-foreground truncate">
              {mt5Sound.enabled
                ? `ON · ${Math.round(mt5Sound.volume * 100)}% · 8 events`
                : "MUTED"}
            </p>
          </div>
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full shrink-0",
              mt5Sound.enabled ? "bg-bull" : "bg-muted-foreground/35",
            )}
          />
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={channel === "playbook"}
          onClick={() => onChannelChange("playbook")}
          className={cn(
            "flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
            channel === "playbook"
              ? "border-primary bg-primary/10 text-foreground"
              : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
          )}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <BellRingIcon
                className={cn("size-3.5 shrink-0", channel === "playbook" && "text-primary")}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold truncate">Playbook</span>
            </div>
            <p className="mt-0.5 font-mono text-[10px] text-muted-foreground truncate">
              {playbookSound.enabled
                ? `ON · ${Math.round(playbookSound.volume * 100)}% · 5 events`
                : "MUTED"}
            </p>
          </div>
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full shrink-0",
              playbookSound.enabled ? "bg-bull" : "bg-muted-foreground/35",
            )}
          />
        </button>
      </div>

      {/* Active Channel Console */}
      {channel === "mt5" ? (
        <div
          data-setting-section="audio-mt5"
          className={cn(
            "rounded-2xl transition-shadow",
            highlightedSection === "audio-mt5" && "ring-2 ring-primary/60",
          )}
        >
          <TradingSoundSection settings={settings} onChange={onChange} />
        </div>
      ) : (
        <div
          data-setting-section="audio-playbook"
          className={cn(
            "rounded-2xl transition-shadow",
            highlightedSection === "audio-playbook" && "ring-2 ring-primary/60",
          )}
        >
          <PlaybookSoundPanel settings={settings} onChange={onChange} />
        </div>
      )}
    </div>
  );
}
