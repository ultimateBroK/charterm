"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { CommandBar } from "./command-bar";
import { RailNav, MobileBottomNav } from "./rail-nav";
import { ContextRail } from "./context-rail";
import { StatusBar } from "./status-bar";
import { CommandPalette } from "@/components/terminal/command-palette";
import { useDeskRisk } from "@/hooks/use-desk-risk";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSessionResponse } from "@/lib/desk";
import { DEFAULT_LAB_SETTINGS, type LabSettings } from "@/lib/lab-settings";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type DeskShellProps = {
  children: ReactNode;
  showContextRail?: boolean;
  settings?: LabSettings;
  onSettingsChange?: (next: LabSettings) => void;
  className?: string;
};

export function DeskShell({
  children,
  showContextRail,
  settings = DEFAULT_LAB_SETTINGS,
  onSettingsChange = () => {},
  className,
}: DeskShellProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [railVisible, setRailVisible] = useState(true);

  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname || "/";
  const searchParams = new URLSearchParams(location.searchStr);

  // Risk Guard calculation — quản trị rủi ro quỹ (không gamification).
  const { risk } = useDeskRisk();
  // Real-time Forex market session & killzones
  const { data: sessionData } = useDeskFetch<DeskSessionResponse>(
    "/api/desk/session",
    { refreshIntervalMs: 30_000 }
  );

  const isClosed = sessionData?.isClosed ?? false;
  const activeSessionName = isClosed
    ? (isVi ? "Đã Đóng Cửa" : "Market Closed")
    : (sessionData?.sessions?.[0]?.label ?? "London");

  const isTerminal = pathname === "/";
  const currentSymbol = (searchParams?.get("symbol") || "XAUUSD").toUpperCase();
  const currentTimeframe = (searchParams?.get("tf") || searchParams?.get("timeframe") || "h1").toLowerCase();

  // Context Rail is visible on Terminal by default on desktop screens, or if toggled
  const shouldShowContextRail = showContextRail !== undefined ? showContextRail : (isTerminal && railVisible);

  // P6: phím tắt chuyển hub Ctrl/Cmd+1..4 (Terminal · Macro · Portfolio · AI).
  useEffect(() => {
    const HUBS_BY_INDEX = ["/", "/macro", "/portfolio", "/chat"];
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < HUBS_BY_INDEX.length) {
        e.preventDefault();
        navigate({ to: HUBS_BY_INDEX[idx] as any });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
  const handleSelectSymbol = (sym: string) => {
    const nextSym = sym.toUpperCase();
    navigate({
      to: pathname as any,
      search: ((prev: any) => {
        const next = { ...prev, symbol: nextSym, tf: currentTimeframe };
        delete next.timeframe;
        return next;
      }) as any,
    });
  };

  const handleSelectTimeframe = (tf: string) => {
    const nextTf = tf.toLowerCase();
    navigate({
      to: pathname as any,
      search: ((prev: any) => {
        const next = { ...prev, symbol: currentSymbol, tf: nextTf };
        delete next.timeframe;
        return next;
      }) as any,
    });
  };

  return (
    <div
      className={cn(
        "relative flex flex-col h-screen w-screen overflow-hidden p-1 sm:p-1.5 gap-1 sm:gap-1.5 bg-background text-foreground select-none",
        className
      )}
    >
      {/* 1. Command Bar (44px) */}
      <CommandBar
        showContextRail={shouldShowContextRail}
        onToggleContextRail={() => setRailVisible((prev) => !prev)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        settings={settings}
        onSettingsChange={onSettingsChange}
        settingsOpen={settingsOpen}
        onSettingsOpenChange={setSettingsOpen}
      />

      {/* 2. Middle Row: Rail Nav + Canvas Viewport + Context Rail */}
      <div className="flex flex-1 min-h-0 w-full gap-1 sm:gap-1.5 overflow-hidden">
        {/* Left Rail (56px) - Desktop only */}
        <RailNav className="hidden md:flex" />

        {/* Center Canvas Viewport */}
        <main
          className={cn(
            "flex-1 min-w-0 h-full flex flex-col",
            isTerminal ? "overflow-hidden p-0" : "overflow-y-auto p-0.5 sm:p-1 scrollbar-thin"
          )}
        >
          {children}
        </main>

        {/* Right Context Rail (285px) — P4: thêm khối Hành trình */}
        {shouldShowContextRail && (
          <div className="hidden xl:flex h-full shrink-0">
            <ContextRail risk={risk} />
          </div>
        )}
      </div>

      {/* 3. Status Bar (28px) */}
      <StatusBar sessionName={activeSessionName} />

      {/* 4. Mobile Bottom Navigation (< md) */}
      <MobileBottomNav onOpenSettings={() => setSettingsOpen(true)} />

      {/* Command Palette Modal */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onOpen={() => setCommandPaletteOpen(true)}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
      />

    </div>
  );
}
