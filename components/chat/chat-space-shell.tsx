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
    <div className="relative h-dvh w-full overflow-hidden p-2 sm:p-2.5 gap-2 sm:gap-2.5 flex flex-col bg-background dark:bg-black text-foreground antialiased selection:bg-sky-500/30 font-sans transition-colors duration-300">
      {/* Ambient Background Glow Orbs */}
      <div className="fixed top-[-10%] left-[-5%] size-[550px] bg-sky-500/10 dark:bg-sky-600/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-5%] size-[500px] bg-indigo-500/10 dark:bg-indigo-600/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Main Chat Space UI Shell */}
      <div className="flex flex-col w-full h-full flex-1 gap-2 sm:gap-2.5 overflow-hidden">
        {/* Top Floating Space Header */}
        <header className="glass-surface relative flex h-12 shrink-0 items-center justify-between gap-3 rounded-3xl border border-border/40 px-3 sm:px-4 shadow-2xs backdrop-blur-2xl z-20 overflow-hidden">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Compact icon-only return to Chart Lab */}
            <ReturnToChartLabButton compact />

            <div className="h-4 w-px bg-border/40 shrink-0" />

            {/* Space Brand Badge */}
            <SpaceBrandBadge space="chat" />

            {headerTrailing ? (
              <>
                <div className="h-4 w-px bg-border/40 shrink-0" />
                <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                  {headerTrailing}
                </div>
              </>
            ) : (
              <div id="chat-space-header-target" className="contents" />
            )}
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:inline-flex items-center rounded-full border border-border/50 bg-card/60 px-3 py-1 shadow-2xs backdrop-blur-md">
              <DualClock variant="topbar" live />
            </div>

            {headerActions}

            <ThemeToggle />
          </div>
        </header>

        {/* Space Body Content Container */}
        <main className="relative flex-1 min-h-0 overflow-hidden rounded-3xl sm:rounded-[2.25rem] border border-border/40 bg-card/30 p-2 sm:p-3 shadow-xs backdrop-blur-xl flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}
