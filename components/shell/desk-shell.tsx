"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CommandBar } from "./command-bar";
import { RailNav, MobileBottomNav } from "./rail-nav";
import { ContextRail } from "./context-rail";
import { StatusBar } from "./status-bar";
import { CommandPalette } from "@/components/terminal/command-palette";
import { SettingsSheet } from "@/components/layout/settings-sheet";
import { useProgression } from "@/hooks/use-progression";
import { DEFAULT_LAB_SETTINGS, type LabSettings } from "@/lib/lab-settings";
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
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [railVisible, setRailVisible] = useState(true);

  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const router = useRouter();

  // P4: progression derive một lần ở shell, các widget chỉ nhận props.
  const { progression, risk } = useProgression();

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
        router.push(HUBS_BY_INDEX[idx]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  const handleSelectSymbol = (sym: string) => {
    const nextSym = sym.toUpperCase();
    const query = new URLSearchParams(searchParams ? searchParams.toString() : "");
    query.set("symbol", nextSym);
    if (!query.has("tf")) query.set("tf", currentTimeframe);
    router.push(`${pathname}?${query.toString()}`);
  };

  const handleSelectTimeframe = (tf: string) => {
    const nextTf = tf.toLowerCase();
    const query = new URLSearchParams(searchParams ? searchParams.toString() : "");
    query.set("tf", nextTf);
    if (!query.has("symbol")) query.set("symbol", currentSymbol);
    router.push(`${pathname}?${query.toString()}`);
  };

  return (
    <div
      className={cn(
        "relative flex flex-col h-screen w-screen overflow-hidden p-2 gap-2 bg-background text-foreground select-none",
        className
      )}
    >
      {/* 1. Command Bar (44px) */}
      <CommandBar
        symbol={currentSymbol}
        timeframe={currentTimeframe.toUpperCase()}
        progression={progression}
        showContextRail={shouldShowContextRail}
        onToggleContextRail={() => setRailVisible((prev) => !prev)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
      />

      {/* 2. Middle Row: Rail Nav + Canvas Viewport + Context Rail */}
      <div className="flex flex-1 min-h-0 w-full gap-2 overflow-hidden">
        {/* Left Rail (56px) - Desktop only */}
        <RailNav className="hidden md:flex" onOpenSettings={() => setSettingsOpen(true)} />

        {/* Center Canvas Viewport */}
        <main
          className={cn(
            "flex-1 min-w-0 h-full flex flex-col",
            isTerminal ? "overflow-hidden" : "overflow-y-auto p-1 scrollbar-thin"
          )}
        >
          {children}
        </main>

        {/* Right Context Rail (310px) — P4: thêm khối Hành trình */}
        {shouldShowContextRail && (
          <div className="hidden xl:flex h-full shrink-0">
            <ContextRail progression={progression} risk={risk} />
          </div>
        )}
      </div>

      {/* 3. Status Bar (28px) */}
      <StatusBar progression={progression} />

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

      {/* Settings Sheet */}
      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onChange={onSettingsChange}
        modelId={process.env.NEXT_PUBLIC_DEEPSEEK_MODEL || "deepseek-flash"}
        trigger={null}
      />
    </div>
  );
}
