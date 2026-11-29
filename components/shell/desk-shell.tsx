"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronLeftIcon, ShieldCheckIcon } from "lucide-react";
import { CommandBar } from "./command-bar";
import {
  MobileBottomNav,
  NAV_DOCK_PINNED_EVENT,
  NAV_DOCK_PINNED_KEY,
  RailNav,
} from "./rail-nav";
import { ContextRail } from "./context-rail";
import { PageTransitionStage, RouteProgressBar } from "./page-transition-stage";
import { StatusBar } from "./status-bar";
import { CommandPalette } from "@/components/terminal/command-palette";
import { Sheet } from "@/components/panelui/sheet";
import { useDeskRisk } from "@/hooks/use-desk-risk";
import { useDeskSessionQuery } from "@/hooks/use-desk-fetch";
import { DEFAULT_LAB_SETTINGS, type LabSettings } from "@/lib/lab-settings";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import {
  notifyChartLayoutGlide,
  notifyChartLayoutGlideEnd,
  notifyChartLayoutGlidePlay,
} from "@/lib/terminal/layout-glide";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TERMINAL_SIDEBAR_COLLAPSED_KEY = "charterm:terminal-sidebar-collapsed";
const LEGACY_TERMINAL_SIDEBAR_COLLAPSED_KEY = "chat-lab:terminal-sidebar-collapsed";

const INTERACTIVE_SELECTOR = [
  "button",
  "a",
  "input",
  "textarea",
  "select",
  "label",
  "summary",
  "[contenteditable='true']",
  "[role='button']",
  "[role='tab']",
  "[role='link']",
  "[role='menuitem']",
  "[role='option']",
  "[role='switch']",
  "[role='checkbox']",
  "[role='radio']",
  "[role='slider']",
  "[role='combobox']",
  "[role='textbox']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function isPointerFocusChrome(node: Element | null): node is HTMLElement {
  if (!(node instanceof HTMLElement)) return false;
  const tag = node.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return false;
  if (node.isContentEditable) return false;
  return node.matches("button, a, [role='button'], [role='tab'], [role='link']");
}

type DeskShellProps = {
  children: ReactNode;
  settings?: LabSettings;
  onSettingsChange?: (next: LabSettings) => void;
  className?: string;
};

export function DeskShell({
  children,
  settings = DEFAULT_LAB_SETTINGS,
  onSettingsChange = () => {},
  className,
}: DeskShellProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileCockpitOpen, setMobileCockpitOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname || "/";
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const isTerminal = pathname === "/";
  const isMacro = pathname === "/macro";
  const isPortfolio = pathname === "/portfolio";
  const isPlaybook = pathname === "/playbook";
  const isChat = pathname === "/chat" || pathname.startsWith("/chat/");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const isSidebarCollapsedRef = useRef(isSidebarCollapsed);
  isSidebarCollapsedRef.current = isSidebarCollapsed;
  type CockpitPhase = "open" | "opening" | "closing" | "closed";
  const [cockpitPhase, setCockpitPhase] = useState<CockpitPhase>("open");
  const cockpitPhaseRef = useRef<CockpitPhase>("open");
  const cockpitAsideRef = useRef<HTMLElement>(null);
  const cockpitDoorRef = useRef<HTMLDivElement>(null);
  const cockpitPlayRafRef = useRef<number | null>(null);
  const cockpitSettleTimerRef = useRef<number | null>(null);
  const [isNavDockPinned, setIsNavDockPinned] = useState(false);

  const getCockpitExpandedWidth = () =>
    typeof window !== "undefined" && window.innerWidth >= 1536 ? 368 : 344;

  const settleCockpitTransition = useCallback(() => {
    if (cockpitPlayRafRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(cockpitPlayRafRef.current);
      cockpitPlayRafRef.current = null;
    }
    if (cockpitSettleTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(cockpitSettleTimerRef.current);
      cockpitSettleTimerRef.current = null;
    }

    const phase = cockpitPhaseRef.current;
    if (phase === "opening") {
      cockpitPhaseRef.current = "open";
      setCockpitPhase("open");
      const door = cockpitDoorRef.current;
      if (door) {
        door.style.willChange = "";
        door.style.transition = "";
        door.style.transform = "translate3d(0px, 0, 0)";
        door.style.opacity = "1";
      }
      // Let AuroraChart settle synchronously in the ResizeObserver frame when <aside> expands,
      // with a delayed fallback only if no layout width change occurs (e.g. mobile viewport).
      cockpitSettleTimerRef.current = window.setTimeout(notifyChartLayoutGlideEnd, 80);
    } else if (phase === "closing") {
      cockpitPhaseRef.current = "closed";
      setCockpitPhase("closed");
      const door = cockpitDoorRef.current;
      if (door) {
        door.style.willChange = "";
        door.style.transition = "";
      }
      notifyChartLayoutGlideEnd();
    }
  }, []);

  useEffect(() => {
    try {
      const stored = getMigratedLocalStorageItem(
        TERMINAL_SIDEBAR_COLLAPSED_KEY,
        LEGACY_TERMINAL_SIDEBAR_COLLAPSED_KEY,
      );
      if (stored !== null) {
        const nextCollapsed = stored === "1" || stored === "true";
        isSidebarCollapsedRef.current = nextCollapsed;
        setIsSidebarCollapsed(nextCollapsed);
        if (nextCollapsed) {
          cockpitPhaseRef.current = "closed";
          setCockpitPhase("closed");
          const door = cockpitDoorRef.current;
          if (door) {
            const travelPx = getCockpitExpandedWidth() - 40;
            door.style.transition = "none";
            door.style.transform = `translate3d(${travelPx}px, 0, 0)`;
            door.style.opacity = "0";
          }
        }
      }
      const savedNavPinned = window.localStorage.getItem(NAV_DOCK_PINNED_KEY);
      if (savedNavPinned === "1" || savedNavPinned === "true") {
        setIsNavDockPinned(true);
      }
    } catch {
      /* ignore */
    }

    const onNavPinned = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      if (typeof detail === "boolean") {
        notifyChartLayoutGlide({
          axis: "y",
          deltaPx: detail ? -64 : 64,
          durationMs: 300,
        });
        setIsNavDockPinned(detail);
      }
    };
    window.addEventListener(NAV_DOCK_PINNED_EVENT, onNavPinned);
    return () => {
      window.removeEventListener(NAV_DOCK_PINNED_EVENT, onNavPinned);
      if (cockpitPlayRafRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(cockpitPlayRafRef.current);
        cockpitPlayRafRef.current = null;
      }
      if (cockpitSettleTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(cockpitSettleTimerRef.current);
        cockpitSettleTimerRef.current = null;
      }
    };
  }, []);

  const toggleSidebar = useCallback(() => {
    if (cockpitPlayRafRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(cockpitPlayRafRef.current);
      cockpitPlayRafRef.current = null;
    }
    if (cockpitSettleTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(cockpitSettleTimerRef.current);
      cockpitSettleTimerRef.current = null;
    }

    const prevCollapsed = isSidebarCollapsedRef.current;
    const nextCollapsed = !prevCollapsed;
    isSidebarCollapsedRef.current = nextCollapsed;
    const expandedW = getCockpitExpandedWidth();
    const travelPx = expandedW - 40;

    try {
      localStorage.setItem(TERMINAL_SIDEBAR_COLLAPSED_KEY, nextCollapsed ? "1" : "0");
    } catch {
      /* ignore */
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (reducedMotion) {
      const settledPhase: CockpitPhase = nextCollapsed ? "closed" : "open";
      cockpitPhaseRef.current = settledPhase;
      setIsSidebarCollapsed(nextCollapsed);
      setCockpitPhase(settledPhase);
      const door = cockpitDoorRef.current;
      if (door) {
        door.style.transition = "none";
        door.style.willChange = "";
        door.style.transform = nextCollapsed
          ? `translate3d(${travelPx}px, 0, 0)`
          : "translate3d(0px, 0, 0)";
        door.style.opacity = nextCollapsed ? "0" : "1";
      }
      return;
    }

    const isReversing =
      cockpitPhaseRef.current === "opening" || cockpitPhaseRef.current === "closing";
    const nextPhase: CockpitPhase = nextCollapsed ? "closing" : "opening";
    cockpitPhaseRef.current = nextPhase;
    setIsSidebarCollapsed(nextCollapsed);
    setCockpitPhase(nextPhase);

    notifyChartLayoutGlide({
      axis: "x",
      deltaPx: nextCollapsed ? travelPx : -travelPx,
      durationMs: 300,
      mode: "compositor",
    });

    const door = cockpitDoorRef.current;
    if (door) {
      door.style.willChange = "transform, opacity";
      if (!isReversing) {
        door.style.transition = "none";
        if (nextCollapsed) {
          door.style.transform = "translate3d(0px, 0, 0)";
          door.style.opacity = "1";
        } else {
          door.style.transform = `translate3d(${travelPx}px, 0, 0)`;
          door.style.opacity = "0";
        }
      }
    }

    if (typeof requestAnimationFrame !== "undefined") {
      cockpitPlayRafRef.current = requestAnimationFrame(() => {
        cockpitPlayRafRef.current = null;
        const activeDoor = cockpitDoorRef.current;
        if (activeDoor) {
          void activeDoor.offsetWidth;
          activeDoor.style.transition =
            "transform 300ms cubic-bezier(0.32, 0.72, 0, 1), opacity 300ms cubic-bezier(0.32, 0.72, 0, 1)";
          activeDoor.style.transform = nextCollapsed
            ? `translate3d(${travelPx}px, 0, 0)`
            : "translate3d(0px, 0, 0)";
          activeDoor.style.opacity = nextCollapsed ? "0" : "1";
        }
        notifyChartLayoutGlidePlay();
      });
    } else {
      notifyChartLayoutGlidePlay();
    }

    if (typeof window !== "undefined") {
      cockpitSettleTimerRef.current = window.setTimeout(settleCockpitTransition, 360);
    }
  }, [settleCockpitTransition]);

  useEffect(() => {
    if (!isTerminal) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "b" || e.key === "B")) {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isTerminal, toggleSidebar]);

  // Risk Guard calculation — quản trị rủi ro quỹ (không gamification).
  const { risk } = useDeskRisk();
  const { data: sessionData } = useDeskSessionQuery();
  const isClosed = sessionData?.isClosed ?? false;
  const activeSessionName = isClosed
    ? (isVi ? "Đã Đóng Cửa" : "Market Closed")
    : (sessionData?.sessions?.[0]?.label ?? "London");
  const currentSymbol = (searchParams?.get("symbol") || "XAUUSD").toUpperCase();
  const currentTimeframe = (searchParams?.get("tf") || "h1").toLowerCase();


  // Settings Command Deck shortcut (Ctrl/Cmd+,); ⌘K/Ctrl+K is handled natively by Command.Dialog
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        setSettingsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // P6: phím tắt chuyển hub Ctrl/Cmd+1..5 (Terminal · Macro · Portfolio · Playbook · AI).
  useEffect(() => {
    const HUBS_BY_INDEX = ["/", "/macro", "/portfolio", "/playbook", "/chat"] as const;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < HUBS_BY_INDEX.length) {
        e.preventDefault();
        const targetRoute = HUBS_BY_INDEX[idx];
        navigate({ to: targetRoute });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  // A finger tap is not a keyboard focus. Rings clear when the press lands off a control.
  useEffect(() => {
    const root = document.documentElement;
    const markPointer = () => {
      root.dataset.input = "pointer";
    };
    const markKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") root.dataset.input = "key";
    };
    const blurChrome = () => {
      const active = document.activeElement;
      if (isPointerFocusChrome(active)) active.blur();
    };
    const onPointerDown = (event: PointerEvent) => {
      markPointer();
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(INTERACTIVE_SELECTOR)) return;
      blurChrome();
    };
    const onLeaveWindow = (event: PointerEvent) => {
      if (event.relatedTarget == null) blurChrome();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", markKey, true);
    root.addEventListener("pointerout", onLeaveWindow);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", markKey, true);
      root.removeEventListener("pointerout", onLeaveWindow);
    };
  }, []);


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
        "relative flex flex-col h-dvh w-full overflow-hidden p-0 gap-0 bg-background text-foreground pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]",
        className
      )}
    >
      <RouteProgressBar />
      <CommandBar
        commandPaletteOpen={commandPaletteOpen}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenMobileCockpit={() => setMobileCockpitOpen(true)}
        showMobileCockpitTrigger={isTerminal}
        settings={settings}
        onSettingsChange={onSettingsChange}
        settingsOpen={settingsOpen}
        onSettingsOpenChange={setSettingsOpen}
      />

      {/* 2. Middle Row: Full-Width Canvas Viewport + Right Trading Cockpit */}
      <div className="relative flex flex-1 min-h-0 w-full gap-0 overflow-hidden">
        {/* Center Canvas Viewport */}
        <main
          className={cn(
            "flex-1 min-w-0 h-full flex flex-col bg-background",
            isTerminal
              ? "overflow-hidden p-1.5 [contain:layout_style]"
              : isChat
                ? "overflow-hidden p-1.5"
                : isMacro
                  ? "overflow-y-auto md:overflow-hidden p-1.5 scrollbar-thin"
                  : isPortfolio || isPlaybook
                    ? "overflow-y-auto lg:overflow-hidden p-1.5 scrollbar-thin"
                    : "overflow-y-auto p-1.5 scrollbar-thin"
          )}
        >
          <PageTransitionStage pathname={pathname}>{children}</PageTransitionStage>
        </main>

        {/* Right Terminal Sidebar — Fixed-width in-flow reserver + GPU Compositor FLIP Door */}
        {isTerminal && (
          <>
            <aside
              ref={cockpitAsideRef}
              data-expanded={!isSidebarCollapsed}
              data-cockpit-door="right"
              className={cn(
                "hidden xl:flex relative h-full max-h-full min-h-0 shrink-0 py-1.5 pr-1.5 [contain:layout_style]",
                cockpitPhase === "open" ? "w-[344px] 2xl:w-[368px]" : "w-[40px]",
              )}
            >
              {/* Collapsed Vertical Rail Strip running full height of chart & dock */}
              <button
                key="collapsed-strip-btn"
                type="button"
                onClick={toggleSidebar}
                tabIndex={isSidebarCollapsed ? 0 : -1}
                aria-hidden={!isSidebarCollapsed}
                title={isVi ? "Mở rộng thanh ngữ cảnh giao dịch (Ctrl+B)" : "Expand Trading Cockpit (Ctrl+B)"}
                aria-label={isVi ? "Mở rộng thanh ngữ cảnh" : "Expand Trading Cockpit"}
                className={cn(
                  "group absolute inset-y-1.5 right-1.5 z-10 flex flex-col items-center justify-between w-[34px] rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-muted cursor-pointer select-none py-2.5 shrink-0 transition-opacity duration-200 motion-reduce:transition-none",
                  isSidebarCollapsed
                    ? "opacity-100"
                    : "opacity-0 pointer-events-none",
                )}
              >
                {/* Top Toggle Arrow */}
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <div className="size-5.5 rounded-md flex items-center justify-center text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-colors">
                    <ChevronLeftIcon className="size-3.5 group-hover:-translate-x-0.5 transition-transform" />
                  </div>
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      risk?.overallStatus === "danger"
                        ? "bg-bear animate-pulse"
                        : risk?.overallStatus === "warning"
                          ? "bg-warn"
                          : "bg-bull",
                    )}
                  />
                </div>

                {/* Middle Vertical Text Label */}
                <div className="flex flex-col items-center gap-2 my-auto">
                  <span className="[writing-mode:vertical-rl] rotate-180 tracking-widest text-[10px] font-bold uppercase text-muted-foreground group-hover:text-foreground transition-colors whitespace-nowrap">
                    {isVi ? "THÁCH THỨC QUỸ · COCKPIT" : "TRADING COCKPIT"}
                  </span>
                  {risk?.config?.phase ? (
                    <span
                      className={cn(
                        "[writing-mode:vertical-rl] rotate-180 text-[10px] font-bold px-1 py-0.5 rounded border leading-none tracking-tight whitespace-nowrap",
                        risk.config.phase === "phase1"
                          ? "text-info bg-info/15 border-info/30"
                          : risk.config.phase === "phase2"
                          ? "text-warn bg-warn/15 border-warn/30"
                          : risk.config.phase === "phase3"
                          ? "text-primary bg-primary/15 border-primary/30"
                          : "text-bull bg-bull/15 border-bull/30"
                      )}
                      title={
                        risk.config.phase === "phase1"
                          ? "Phase 1"
                          : risk.config.phase === "phase2"
                          ? "Phase 2"
                          : risk.config.phase === "phase3"
                          ? "Phase 3"
                          : (isVi ? "Tài khoản thật (Funded)" : "Funded Live")
                      }
                    >
                      {risk.config.phase === "phase1"
                        ? "P1"
                        : risk.config.phase === "phase2"
                        ? "P2"
                        : risk.config.phase === "phase3"
                        ? "P3"
                        : "LIVE"}
                    </span>
                  ) : null}
                  {risk?.daily ? (
                    <span
                      className={cn(
                        "[writing-mode:vertical-rl] rotate-180 text-[10px] font-mono font-bold px-1 py-0.5 rounded border leading-none tabular-nums whitespace-nowrap",
                        risk.daily.bufferPercent >= 60
                          ? "text-bull bg-bull/12 border-bull/30"
                          : risk.daily.bufferPercent >= 30
                            ? "text-warn bg-warn/12 border-warn/30"
                            : "text-bear bg-bear/12 border-bear/30",
                      )}
                      title={isVi ? "Ngân sách rủi ro còn lại trong ngày" : "Daily R-budget remaining"}
                    >
                      {`${risk.daily.remainingInR.toFixed(1)}R`}
                    </span>
                  ) : null}
                  {risk?.accountAgeDays ? (
                    <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] font-mono font-bold text-primary whitespace-nowrap">
                      {isVi ? `${risk.accountAgeDays}N` : `${risk.accountAgeDays}D`}
                    </span>
                  ) : null}
                </div>

                {/* Bottom Status / Icon */}
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <ShieldCheckIcon
                    className={cn(
                      "size-3.5",
                      risk?.overallStatus === "danger"
                        ? "text-bear"
                        : risk?.overallStatus === "warning"
                          ? "text-warn"
                          : "text-bull",
                    )}
                  />
                  <ChevronLeftIcon className="size-3 text-muted-foreground/60 group-hover:text-foreground transition-colors" />
                </div>
              </button>
            </aside>

            <div
              ref={cockpitDoorRef}
              key="terminal-cockpit-door"
              data-cockpit-panel="right"
              data-phase={cockpitPhase}
              onTransitionEnd={(e) => {
                if (e.target === e.currentTarget && e.propertyName === "transform") {
                  settleCockpitTransition();
                }
              }}
              aria-hidden={cockpitPhase === "closed" || undefined}
              inert={cockpitPhase === "closed" ? true : undefined}
              className={cn(
                "hidden xl:block absolute inset-y-1.5 right-1.5 z-30 w-[338px] 2xl:w-[362px] [contain:layout_style_paint]",
                (cockpitPhase === "opening" || cockpitPhase === "closing") && "pointer-events-none",
                cockpitPhase === "closed" && "invisible pointer-events-none",
              )}
            >
              <ContextRail
                active={cockpitPhase !== "closed"}
                risk={risk}
                symbol={currentSymbol}
                timeframe={currentTimeframe}
                onCollapse={toggleSidebar}
              />
            </div>
          </>
        )}
      </div>

      {/* In-Flow Reserved Bay when Bottom Workspace Nav Dock is Pinned */}
      <div
        data-shell-chrome="pinned-nav-dock-bay"
        data-pinned={isNavDockPinned ? "true" : "false"}
        aria-hidden="true"
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === "height") {
            notifyChartLayoutGlideEnd();
          }
        }}
        className={cn(
          "hidden md:block w-full shrink-0 transition-[height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          isNavDockPinned
            ? "h-[64px] border-t border-border-subtle/75 bg-background"
            : "h-0",
        )}
      />

      {/* 3. Unified 3-Zone Bottom Telemetry Tape with Embedded 5-Dot Workspace Compass */}
      <StatusBar
        sessionName={activeSessionName}
        centerSlot={<RailNav embedded />}
        className="hidden sm:flex md:grid"
      />

      {/* 4. Mobile Bottom Navigation (< md) */}
      <MobileBottomNav onOpenSettings={() => setSettingsOpen(true)} />

      {/* Cockpit drawer until the plot can spare a 338px rail (xl) */}
      {isTerminal && (
        <Sheet side="right" open={mobileCockpitOpen} onOpenChange={setMobileCockpitOpen}>
          <Sheet.Content
            detached={false}
            showClose={false}
            blur={false}
            className="p-0 w-[min(92vw,360px)] max-w-none h-full max-h-dvh rounded-l-[22px] rounded-r-none border-l border-border-strong bg-card overflow-hidden"
          >
            <Sheet.Title className="sr-only">
              {isVi ? "Thanh Ngữ Cảnh Giao Dịch" : "Trading Cockpit"}
            </Sheet.Title>
            <div data-drawer-content="" className="flex h-full min-h-0 flex-col">
              <ContextRail
                risk={risk}
                symbol={currentSymbol}
                timeframe={currentTimeframe}
                onCollapse={() => setMobileCockpitOpen(false)}
                className="rounded-none border-0"
              />
            </div>
          </Sheet.Content>
        </Sheet>
      )}

      {/* Command Palette Modal (kept mounted so PanelUI Command.Dialog starting/ending animations play smoothly) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onOpen={() => setCommandPaletteOpen(true)}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
      />
    </div>
  );
}
