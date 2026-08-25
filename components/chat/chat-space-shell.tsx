"use client";

import { type ReactNode } from "react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ReturnToChartLabButton } from "@/components/layout/return-to-chart-lab-button";
import { SpaceBrandBadge } from "@/components/layout/space-brand-badge";
import { DualClock } from "@/components/desk/dual-clock";

type ChatSpaceShellProps = {
  children: ReactNode;
  headerTrailing?: ReactNode;
  headerActions?: ReactNode;
};

export function ChatSpaceShell({ children, headerTrailing, headerActions }: ChatSpaceShellProps) {
  return (
    <div className="relative h-dvh w-full overflow-hidden p-1.5 sm:p-2 gap-1.5 sm:gap-2 flex flex-col bg-background dark:bg-black text-foreground antialiased selection:bg-sky-500/30 font-sans transition-colors duration-200">
      {/* Main Chat Space UI Shell */}
      <div className="flex flex-col w-full h-full flex-1 gap-1.5 sm:gap-2 overflow-hidden">
        {/* Top Space Header */}
        <header className="glass-surface relative flex h-11 shrink-0 items-center justify-between gap-2.5 rounded-xl border border-border/30 px-3 shadow-2xs backdrop-blur-xl z-20 overflow-hidden">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Compact icon-only return to Chart Lab */}
            <ReturnToChartLabButton compact />

            <div className="h-3.5 w-px bg-border/40 shrink-0" />

            {/* Space Brand Badge */}
            <SpaceBrandBadge space="chat" />

            {headerTrailing ? (
              <>
                <div className="h-3.5 w-px bg-border/40 shrink-0" />
                <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                  {headerTrailing}
                </div>
              </>
            ) : (
              <div id="chat-space-header-target" className="contents" />
            )}
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden lg:inline-flex items-center rounded-lg border border-border/40 bg-card/50 px-2.5 py-0.5 shadow-2xs backdrop-blur-md">
              <DualClock variant="topbar" live />
            </div>

            {headerActions}

            <ThemeToggle />
          </div>
        </header>

        {/* Space Body Content Container */}
        <main className="relative flex-1 min-h-0 overflow-hidden rounded-xl border border-border/30 bg-card/20 p-0 shadow-xs flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}

