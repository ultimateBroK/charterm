"use client";

import { useEffect, useState, lazy, Suspense, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { useTheme } from "@/components/theme-provider";

import { DeskBackground } from "@/components/effects/desk-background";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

// WebGL aurora pulls in the heavy `ogl` package. It is opt-in (default off) and
// dark-mode only, so lazy-load it to keep `ogl` out of the shared shell bundle.
const LazyEmeraldAurora = lazy(() =>
  import("@/components/effects/emerald-aurora").then((m) => ({
    default: m.EmeraldAurora,
  })),
);

function EmeraldAurora(props: React.ComponentProps<typeof LazyEmeraldAurora>) {
  return (
    <Suspense fallback={null}>
      <LazyEmeraldAurora {...props} />
    </Suspense>
  );
}

import { DeskTopbar } from "./desk-topbar";
import { FloatingConnectionHub } from "@/components/connection/floating-connection-hub";
import { AnimatedContent } from "@/components/reactbits/animated-content";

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
  const location = useLocation();
  const pathname = location.pathname || "/";
  const isStandaloneSpace = false;
  const { resolvedTheme } = useTheme();
  const { t, locale } = useI18n();

  const [mounted, setMounted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    setMounted(true);

    const mq = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);

    return () => {
      mq.removeEventListener("change", onChange);
    };
  }, []);

  // Standalone Space bypass (Zen Space gets its own dedicated shell)
  if (isStandaloneSpace) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-background">
        {children}
      </div>
    );
  }

  const isDark = mounted && resolvedTheme !== "light";
  const showAurora = isDark && AURORA_ENABLED && !reduceMotion;

  return (
    <div
      className={cn(
        "relative flex h-full w-full overflow-hidden p-1 sm:p-1.5 gap-1 sm:gap-1.5 bg-background flex-col",
      )}
    >
      <div
        suppressHydrationWarning
        className="relative flex h-full w-full overflow-hidden gap-1 sm:gap-1.5 visible opacity-100 flex-col"
      >
        {isDark && showAurora ? (
          <EmeraldAurora
            className="z-0"
            colorStops={["#032221", "#03624c", "#00df81"]}
            amplitude={contentMode === "chat" ? 1.05 : 0.55}
            blend={contentMode === "chat" ? 0.55 : 0.35}
            speed={0.55}
          />
        ) : (
          <DeskBackground variant={contentMode === "chat" ? "chat" : "desk"} />
        )}

        {/* Unified Institutional Topbar */}
        <DeskTopbar
          settings={settings}
          onSettingsChange={onSettingsChange}
          trailing={topbarTrailing}
        />

        {/* Full-width Workspace Canvas */}
        <div
          className={cn(
            "relative z-10 min-h-0 flex-1 overflow-hidden",
            contentMode === "desk" && "overflow-y-auto desk-safe-pb",
          )}
        >
          {contentMode === "desk" ? (
            <div className="mx-auto flex w-full max-w-[2560px] flex-col px-1.5 py-1 sm:px-3 md:px-4 md:pt-1.5 md:pb-2 lg:px-4">
              <AnimatedContent>{children}</AnimatedContent>
            </div>
          ) : (
            <div className="h-full w-full desk-safe-pb">
              {/* Stable key: /chat ↔ /chat/[id] URL sync must not remount the chat runtime */}
              <AnimatedContent transitionKey="chat" className="h-full w-full" distance={6} scale={1} duration={0.16}>
                {children}
              </AnimatedContent>
            </div>
          )}
        </div>

        {contentMode === "desk" && <FloatingConnectionHub />}
      </div>
    </div>
  );
}
