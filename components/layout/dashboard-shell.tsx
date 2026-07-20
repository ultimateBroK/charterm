"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTheme } from "next-themes";

import { ProductLogo } from "@/components/brand/product-logo";
import { DeskBackground } from "@/components/effects/desk-background";
import { EmeraldAurora } from "@/components/effects/emerald-aurora";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

import { AppNav } from "./app-nav";
import { DeskTopbar } from "./desk-topbar";
import { MobileBottomNav } from "./mobile-bottom-nav";

const NAV_COLLAPSED_KEY = "chat-lab:sidebar-collapsed";

/** Opt-in WebGL aurora — default off for calmer, faster desk */
const AURORA_ENABLED =
  process.env.NEXT_PUBLIC_DESK_AURORA === "1" ||
  process.env.NEXT_PUBLIC_DESK_AURORA === "true";

type DashboardShellProps = {
  children: ReactNode;
  contentMode?: "desk" | "chat";
  topbarTrailing?: ReactNode;
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
};

export function DashboardShell({
  children,
  contentMode = "desk",
  topbarTrailing,
  settings,
  onSettingsChange,
}: DashboardShellProps) {
  const { resolvedTheme } = useTheme();
  const { t } = useI18n();
  const isDark = resolvedTheme !== "light";
  const [collapsed, setCollapsed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(NAV_COLLAPSED_KEY) === "1");
    } catch {
      /* ignore */
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggleNav = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(NAV_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const showAurora = isDark && AURORA_ENABLED && !reduceMotion;

  return (
    <div
      className={cn(
        "relative flex h-full w-full overflow-hidden",
        isDark ? "bg-black" : "bg-muted/30",
      )}
    >
      {isDark ? (
        showAurora ? (
          <EmeraldAurora
            className="z-0"
            colorStops={["#022c22", "#10b981", "#34d399"]}
            amplitude={contentMode === "chat" ? 1.05 : 0.55}
            blend={contentMode === "chat" ? 0.55 : 0.35}
            speed={0.55}
          />
        ) : (
          <DeskBackground variant={contentMode === "chat" ? "chat" : "desk"} />
        )
      ) : null}

      <aside
        className={cn(
          "relative z-10 hidden h-full shrink-0 flex-col border-r border-border/30 transition-[width] duration-200 md:flex",
          isDark ? "bg-black/40 backdrop-blur-sm" : "bg-background/70",
          collapsed ? "w-14" : "w-52 lg:w-56",
        )}
      >
        <div
          className={cn(
            "flex h-12 shrink-0 items-center border-b border-border/30",
            collapsed ? "justify-center px-2" : "px-4",
          )}
        >
          <ProductLogo
            iconOnly={collapsed}
            showName={!collapsed}
            nameClassName="truncate"
          />
        </div>
        <div className={cn("flex-1 overflow-y-auto p-2", collapsed && "px-1.5")}>
          <AppNav collapsed={collapsed} />
        </div>
        <p
          className={cn(
            "desk-safe-pb shrink-0 px-3 text-[10px] leading-snug text-muted-foreground/70",
            collapsed && "hidden",
          )}
        >
          {t.common.educational}
        </p>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        <DeskTopbar
          navCollapsed={collapsed}
          onToggleNav={toggleNav}
          settings={settings}
          onSettingsChange={onSettingsChange}
          trailing={topbarTrailing}
        />
        <div
          className={cn(
            "min-h-0 flex-1 overflow-hidden",
            contentMode === "desk" && "overflow-y-auto desk-safe-pb-nav md:pb-0",
          )}
        >
          {contentMode === "desk" ? (
            <div className="mx-auto w-full max-w-7xl px-3 py-3 sm:px-4 md:p-5 lg:px-6">
              {children}
            </div>
          ) : (
            <div className="h-full desk-safe-pb-nav md:pb-0">{children}</div>
          )}
        </div>
      </div>

      <MobileBottomNav />
    </div>
  );
}
