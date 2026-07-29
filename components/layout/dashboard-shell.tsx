"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { usePathname } from "next/navigation";

import { ProductLogo } from "@/components/brand/product-logo";
import { DeskBackground } from "@/components/effects/desk-background";
import { EmeraldAurora } from "@/components/effects/emerald-aurora";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

import { AppNav } from "./app-nav";
import { DeskTopbar } from "./desk-topbar";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { FloatingChatDrawer } from "@/components/chat/floating-chat-drawer";
import { AnimatedContent } from "@/components/reactbits/animated-content";
import { ChartLabNetflixTransition } from "./chart-lab-netflix-transition";

const NAV_COLLAPSED_KEY = "chat-lab:sidebar-collapsed";
const SIDEBAR_WIDTH_KEY = "chat-lab:sidebar-width";
const DEFAULT_SIDEBAR_WIDTH = 224;
const MIN_SIDEBAR_WIDTH = 180;
const MAX_SIDEBAR_WIDTH = 360;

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
  // ALL Hooks must be declared unconditionally at top level (Rules of Hooks)
  const pathname = usePathname() || "/";
  const isZenSpace = pathname.startsWith("/zen");
  const { resolvedTheme } = useTheme();
  const { t, locale } = useI18n();

  const [mounted, setMounted] = useState(false);
  const [enableTransition, setEnableTransition] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // --- Intro state initialised synchronously on the client -----------------
  // useState lazy initialisers run immediately on the first client render
  // (before the first paint), so we can read sessionStorage without waiting
  // for a useEffect. On the server the function still runs but typeof window
  // is "undefined", so we fall back to safe defaults (no intro, content
  // visible). This prevents the black-flash when navigating to /chat after
  // the intro has already been played in this session.
  const [showChartLabTransition, setShowChartLabTransition] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      const triggered = sessionStorage.getItem("chart-lab:trigger-intro") === "1";
      const played = sessionStorage.getItem("chart-lab:intro-played") === "1";
      // isZenSpace not available yet here, but Zen bypasses the whole shell anyway
      return !played || triggered;
    } catch {
      return false;
    }
  });
  const [contentVisible, setContentVisible] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const triggered = sessionStorage.getItem("chart-lab:trigger-intro") === "1";
      const played = sessionStorage.getItem("chart-lab:intro-played") === "1";
      // Content is visible immediately if intro has already been played
      return played && !triggered;
    } catch {
      // Storage unavailable — show content immediately
      return true;
    }
  });
  // -------------------------------------------------------------------------

  useEffect(() => {
    setMounted(true);
    try {
      if (localStorage.getItem(NAV_COLLAPSED_KEY) === "1") {
        setCollapsed(true);
      }
      const savedWidth = localStorage.getItem(SIDEBAR_WIDTH_KEY);
      if (savedWidth) {
        const num = parseInt(savedWidth, 10);
        if (!isNaN(num) && num >= MIN_SIDEBAR_WIDTH && num <= MAX_SIDEBAR_WIDTH) {
          setSidebarWidth(num);
        }
      }

      // Check if Netflix intro should play (fresh session entry OR triggered from Zen space)
      const triggered = sessionStorage.getItem("chart-lab:trigger-intro") === "1";
      const played = sessionStorage.getItem("chart-lab:intro-played") === "1";

      if ((!played || triggered) && !isZenSpace) {
        if (triggered) {
          sessionStorage.removeItem("chart-lab:trigger-intro");
        }
        sessionStorage.setItem("chart-lab:intro-played", "1");
        setShowChartLabTransition(true);
        setContentVisible(false);
      } else {
        setShowChartLabTransition(false);
        setContentVisible(true);
      }
    } catch {
      // Storage unavailable — make sure content is visible.
      setShowChartLabTransition(false);
      setContentVisible(true);
    }

    const timer = setTimeout(() => setEnableTransition(true), 150);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);

    return () => {
      clearTimeout(timer);
      mq.removeEventListener("change", onChange);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- intentionally runs once on mount

  // Watch for pathname/isZenSpace changes (e.g. returning from Zen space)
  useEffect(() => {
    if (!mounted || isZenSpace) return;
    try {
      if (sessionStorage.getItem("chart-lab:trigger-intro") === "1") {
        sessionStorage.removeItem("chart-lab:trigger-intro");
        sessionStorage.setItem("chart-lab:intro-played", "1");
        setShowChartLabTransition(true);
        setContentVisible(false);
      }
    } catch {
      /* ignore */
    }
  }, [pathname, isZenSpace, mounted]);

  const toggleNav = () => {
    setEnableTransition(true);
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

  const handleMouseDown = (e: React.MouseEvent) => {
    if (collapsed) return;
    e.preventDefault();
    setIsResizing(true);
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const nextWidth = Math.min(
        Math.max(startWidth + delta, MIN_SIDEBAR_WIDTH),
        MAX_SIDEBAR_WIDTH,
      );
      setSidebarWidth(nextWidth);
    };

    const onMouseUp = () => {
      setIsResizing(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      setSidebarWidth((latestWidth) => {
        try {
          localStorage.setItem(SIDEBAR_WIDTH_KEY, String(latestWidth));
        } catch {
          /* ignore */
        }
        return latestWidth;
      });
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  // Standalone Zen Space bypass (after all hooks are declared)
  if (isZenSpace) {
    return (
      <div className="relative h-full w-full overflow-hidden dark:bg-black bg-background">
        {children}
      </div>
    );
  }

  const isDark = mounted && resolvedTheme !== "light";
  const showAurora = isDark && AURORA_ENABLED && !reduceMotion;

  return (
    <div
      className={cn(
        "relative flex h-full w-full overflow-hidden p-2 gap-2 dark:bg-black bg-background",
      )}
    >
      {/* Chart Lab Netflix-style Intro — only on fresh session entry */}
      {mounted && showChartLabTransition && (
        <ChartLabNetflixTransition
          onComplete={() => {
            setShowChartLabTransition(false);
            setContentVisible(true);
          }}
        />
      )}

      {/*
       * Content wrapper starts invisible so the page never leaks through
       * before the intro overlay renders. Once we know whether the intro is
       * needed (after hydration), we either:
       *   a) keep it hidden while the overlay plays, then reveal on onComplete
       *   b) reveal it immediately if no intro is needed
       * Using visibility (not display:none) preserves layout so there's no
       * jarring reflow when we switch to visible.
       */}
      <div
        suppressHydrationWarning
        className={cn(
          "relative flex h-full w-full overflow-hidden gap-2",
          contentVisible
            ? "visible opacity-100 transition-opacity duration-300"
            : "invisible opacity-0"
        )}
      >
        {isDark && showAurora ? (
          <EmeraldAurora
            className="z-0"
            colorStops={["#022c22", "#10b981", "#5eead4"]}
            amplitude={contentMode === "chat" ? 1.05 : 0.55}
            blend={contentMode === "chat" ? 0.55 : 0.35}
            speed={0.55}
          />
        ) : (
          <DeskBackground variant={contentMode === "chat" ? "chat" : "desk"} />
        )}

        <aside
          style={collapsed ? undefined : { width: `${sidebarWidth}px` }}
          className={cn(
            "glass-surface relative z-10 hidden h-full shrink-0 flex-col rounded-xl border border-border/40 shadow-xs overflow-hidden md:flex",
            collapsed ? "w-14" : undefined,
            isResizing || !enableTransition
              ? "transition-none select-none"
              : "transition-[width,opacity] duration-200 ease-out",
          )}
        >
          <div
            className={cn(
              "flex h-11 shrink-0 items-center border-b border-border/15",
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
          {/* Resizable Drag Handle */}
          {!collapsed && (
            <div
              onMouseDown={handleMouseDown}
              className="absolute top-0 right-0 h-full w-2 cursor-col-resize hover:bg-primary/40 active:bg-primary z-20 group transition-colors"
              title={
                locale === "vi"
                  ? "Kéo để điều chỉnh kích thước sidebar"
                  : "Drag to resize sidebar"
              }
            >
              <div className="h-full w-0.5 ml-auto opacity-0 group-hover:opacity-100 group-active:opacity-100 bg-primary/60" />
            </div>
          )}
        </aside>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden gap-2">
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
              contentMode === "desk" && "overflow-y-auto desk-safe-pb",
            )}
          >
            {contentMode === "desk" ? (
              <div className="mx-auto flex w-full max-w-7xl flex-col px-2.5 py-2 sm:px-4 md:px-5 md:pt-3 md:pb-2 lg:px-6">
                <AnimatedContent>{children}</AnimatedContent>
              </div>
            ) : (
              <div className="h-full w-full desk-safe-pb">
                <AnimatedContent className="h-full w-full" distance={6} scale={1} duration={0.16}>
                  {children}
                </AnimatedContent>
              </div>
            )}
          </div>
        </div>

        <MobileBottomNav />
        {contentMode === "desk" && <FloatingChatDrawer />}
      </div>
    </div>
  );
}
