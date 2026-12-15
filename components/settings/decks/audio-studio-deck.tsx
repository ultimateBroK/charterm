"use client";

import { TradingSoundSection } from "@/components/layout/trading-sound-section";
import { type LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

export type AudioStudioDeckProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  highlightedSection: string | null;
};

export function AudioStudioDeck({
  settings,
  onChange,
  highlightedSection,
}: AudioStudioDeckProps) {
  return (
    <div
      data-setting-section="audio-mt5"
      className={cn(
        "rounded-2xl transition-shadow",
        highlightedSection === "audio-mt5" && "ring-2 ring-primary/60",
      )}
    >
      <TradingSoundSection settings={settings} onChange={onChange} />
    </div>
  );
}
