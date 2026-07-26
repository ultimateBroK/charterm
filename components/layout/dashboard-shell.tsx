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
import { FloatingChatDrawer } from "@/components/chat/floating-chat-drawer";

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
  const { resolvedTheme } = useTheme();
  const { t } = useI18n();
  const isDark = resolvedTheme !== "light";
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(NAV_COLLAPSED_KEY) === "1");
      const savedWidth = localStorage.getItem(SIDEBAR_WIDTH_KEY);
      if (savedWidth) {
        const num = parseInt(savedWidth, 10);
        if (!isNaN(num) && num >= MIN_SIDEBAR_WIDTH && num <= MAX_SIDEBAR_WIDTH) {
          setSidebarWidth(num);
        }
      }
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

  const showAurora = isDark && AURORA_ENABLED && !reduceMotion;

  return (
    <div
      className={cn(
        "relative flex h-full w-full overflow-hidden",
        isDark ? "bg-black" : "bg-background",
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
          "relative z-10 hidden h-full shrink-0 flex-col border-r glass-nav glass-hairline md:flex",
          collapsed ? "w-14" : undefined,
          !isResizing && "transition-[width] duration-200",
          isResizing && "select-none",
        )}
      >
        <div
          className={cn(
            "flex h-12 shrink-0 items-center border-b glass-hairline",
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

        {/* Resizable Drag Handle */}
        {!collapsed && (
          <div
            onMouseDown={handleMouseDown}
            className="absolute top-0 right-0 h-full w-2 cursor-col-resize hover:bg-primary/40 active:bg-primary z-20 group transition-colors"
            title="Kéo để điều chỉnh kích thước sidebar"
          >
            <div className="h-full w-0.5 ml-auto opacity-0 group-hover:opacity-100 group-active:opacity-100 bg-primary/60" />
          </div>
        )}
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
            <div className="mx-auto flex w-full max-w-7xl flex-col px-2.5 py-2 sm:px-4 md:px-5 md:pt-3 md:pb-2 lg:px-6">
              {children}
            </div>
          ) : (
            <div className="h-full w-full desk-safe-pb-nav md:pb-0">{children}</div>
          )}
        </div>
      </div>

      <MobileBottomNav />
      {contentMode === "desk" && <FloatingChatDrawer />}
    </div>
  );
}
