"use client";

import { useState, type ReactNode } from "react";

import { DashboardShell } from "./dashboard-shell";
import type { LabSettings } from "./settings-sheet";

/**
 * Desk route group: shell + settings state without AI chat runtime.
 */
export function DeskProviders({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<LabSettings>({ thinking: true });

  return (
    <DashboardShell
      contentMode="desk"
      settings={settings}
      onSettingsChange={setSettings}
    >
      {children}
    </DashboardShell>
  );
}
