"use client";

import type { LabSettings } from "@/lib/lab-settings";
import {
  SettingsShell,
  type SettingsShellMode,
} from "@/components/settings/settings-shell";
import type {
  SettingsDeckId,
  SettingsTab,
} from "@/components/settings/settings-types";

export type { LabSettings, SettingsTab, SettingsDeckId };

export type SettingsSheetBodyProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  modelId: string;
  defaultTab?: SettingsTab;
  defaultDeck?: SettingsDeckId;
  mode?: SettingsShellMode;
  bare?: boolean;
  isDesktop?: boolean;
  isMobile?: boolean;
  onClose?: () => void;
};

export function SettingsSheetBody({
  settings,
  onChange,
  modelId,
  defaultTab = "general",
  defaultDeck,
  mode = "drawer",
  bare = false,
  isDesktop = true,
  isMobile,
  onClose,
}: SettingsSheetBodyProps) {
  return (
    <SettingsShell
      settings={settings}
      onChange={onChange}
      modelId={modelId}
      defaultTab={defaultTab}
      defaultDeck={defaultDeck}
      mode={mode}
      bare={bare}
      isDesktop={isDesktop}
      isMobile={isMobile}
      onClose={onClose}
    />
  );
}
