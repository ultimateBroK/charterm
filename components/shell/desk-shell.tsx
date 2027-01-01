"use client";

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useDemo } from "@/lib/gate/use-demo";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronLeftIcon, ShieldCheckIcon } from "lucide-react";
import { SHELL_HUBS } from "@/lib/shell/nav";
import { CommandBar } from "./command-bar";
import {
  MobileBottomNav,
  NAV_DOCK_PINNED_EVENT,
  RailNav,
} from "./rail-nav";
import {
  COCKPIT_SPACE_STORAGE_KEY,
  ContextRail,
  type CockpitSpace,
} from "./context-rail";
import { PageTransitionStage, RouteProgressBar } from "./page-transition-stage";
import { StatusBar } from "./status-bar";
import { CommandPalette } from "@/components/terminal/command-palette";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
import { Sheet } from "@/components/panelui/sheet";
import { useDeskRisk } from "@/hooks/use-desk-risk";
import { useDeskSessionQuery } from "@/hooks/use-desk-fetch";
import { DEFAULT_LAB_SETTINGS, type LabSettings } from "@/lib/lab-settings";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import {
  notifyChartLayoutGlide,
  notifyChartLayoutGlideEnd,
} from "@/lib/terminal/layout-glide";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TERMINAL_SIDEBAR_COLLAPSED_KEY = "charterm:terminal-sidebar-collapsed";
const LEGACY_TERMINAL_SIDEBAR_COLLAPSED_KEY = "chat-lab:terminal-sidebar-collapsed";

type DeskFullscreenContextValue = {
  setChartFullscreenActive: (active: boolean) => void;
  setChartFullscreenAnimating: (animating: boolean) => void;
};

const DeskFullscreenContext = createContext<DeskFullscreenContextValue | null>(null);

export function useDeskChartFullscreen(): DeskFullscreenContextValue | null {
  return useContext(DeskFullscreenContext);
}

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

const OVERLAP_SESSION_ABBR: Record<string, string> = {
  london: "LDN",
  "new york": "NY",
  tokyo: "TYO",
  sydney: "SYD",
};

function formatStatusSessionLabel(
  sessions: Array<{ label: string }> | undefined,
  isClosed: boolean,
  isVi: boolean,
): string {
  if (isClosed) return isVi ? "Đã Đóng Cửa" : "Market Closed";
  if (!sessions?.length) return "London";
  if (sessions.length === 1) return sessions[0].label;
  return sessions
    .slice(0, 2)
    .map((s) => OVERLAP_SESSION_ABBR[s.label.trim().toLowerCase()] ?? s.label)
    .join(" / ");
}

const COCKPIT_COLLAPSED_WIDTH = 42;
const COCKPIT_NORMAL_REM_XL = 21.5;
const COCKPIT_NORMAL_REM_2XL = 23;
const COCKPIT_CHAT_REM_XL = 27;
const COCKPIT_CHAT_REM_2XL = 29;
const COCKPIT_TRANSITION_MS = 300;
const COCKPIT_SETTLE_FALLBACK_MS = 420;

type CockpitPhase = "open" | "opening" | "closing" | "closed";

type TerminalCockpitAsideProps = {
  isVi: boolean;
  risk: ReturnType<typeof useDeskRisk>["risk"];
  account: ReturnType<typeof useDeskRisk>["account"];
  provider: ReturnType<typeof useDeskRisk>["provider"];
  proprSnapshot: ReturnType<typeof useDeskRisk>["proprSnapshot"];
  onRefreshPropr: ReturnType<typeof useDeskRisk>["refreshPropr"];
  currentSymbol: string;
  currentTimeframe: string;
  dataSource?: string;
  middleRowRef: React.RefObject<HTMLDivElement | null>;
};

/**
 * Isolated desktop Trading Cockpit rail so opening/closing it never re-renders
 * CommandBar, StatusBar, PageTransitionStage, or the center chart viewport.
 */
const TerminalCockpitAside = memo(function TerminalCockpitAside({
  isVi,
  risk,
  account,
  provider,
  proprSnapshot,
  onRefreshPropr,
  currentSymbol,
  currentTimeframe,
  dataSource,
  middleRowRef,
}: TerminalCockpitAsideProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const isSidebarCollapsedRef = useRef(isSidebarCollapsed);
  isSidebarCollapsedRef.current = isSidebarCollapsed;
  const [cockpitSpace, setCockpitSpace] = useState<CockpitSpace>("cockpit");
  const cockpitSpaceRef = useRef<CockpitSpace>("cockpit");
  const [cockpitPhase, setCockpitPhase] = useState<CockpitPhase>("open");
  const cockpitPhaseRef = useRef<CockpitPhase>("open");
  const isWidthGlidingRef = useRef(false);
  const [hasToggledSidebar, setHasToggledSidebar] = useState(false);
  const cockpitAsideRef = useRef<HTMLElement>(null);
  const cockpitDoorRef = useRef<HTMLDivElement>(null);
  const cockpitSettleTimerRef = useRef<number | null>(null);
  const isChatExpanded = cockpitSpace === "chat";

  const getCockpitExpandedWidth = useCallback((space: CockpitSpace = cockpitSpaceRef.current) => {
    const isWide = typeof window !== "undefined" && window.innerWidth >= 1536;
    const remPx =
      typeof document !== "undefined"
        ? parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 17
        : 17;
    const remWidth =
      space === "chat"
        ? isWide
          ? COCKPIT_CHAT_REM_2XL
          : COCKPIT_CHAT_REM_XL
        : isWide
          ? COCKPIT_NORMAL_REM_2XL
          : COCKPIT_NORMAL_REM_XL;
    return Math.round(remWidth * remPx);
  }, []);

  const setMiddleRowAnimating = useCallback(
    (animating: boolean) => {
      const row = middleRowRef.current;
      if (!row) return;
      if (animating) {
        row.setAttribute("data-cockpit-animating", "true");
      } else {
        row.removeAttribute("data-cockpit-animating");
      }
    },
    [middleRowRef],
  );

  const clearPendingToggleTimers = useCallback(() => {
    if (cockpitSettleTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(cockpitSettleTimerRef.current);
      cockpitSettleTimerRef.current = null;
    }
  }, []);

  const settleCockpitTransition = useCallback(() => {
    clearPendingToggleTimers();
    setMiddleRowAnimating(false);

    const phase = cockpitPhaseRef.current;
    if (phase === "opening") {
      cockpitPhaseRef.current = "open";
      setCockpitPhase("open");
      isWidthGlidingRef.current = false;
      notifyChartLayoutGlideEnd();
    } else if (phase === "closing") {
      cockpitPhaseRef.current = "closed";
      setCockpitPhase("closed");
      isWidthGlidingRef.current = false;
      notifyChartLayoutGlideEnd();
    } else if (isWidthGlidingRef.current) {
      isWidthGlidingRef.current = false;
      notifyChartLayoutGlideEnd();
    }
  }, [clearPendingToggleTimers, setMiddleRowAnimating]);

  useEffect(() => {
    try {
      const storedSpace = localStorage.getItem(COCKPIT_SPACE_STORAGE_KEY);
      if (storedSpace === "cockpit" || storedSpace === "propr" || storedSpace === "chat") {
        cockpitSpaceRef.current = storedSpace;
        setCockpitSpace(storedSpace);
      }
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
        }
      }
    } catch {
      /* ignore */
    }
    let readyRaf1: number | null = null;
    let readyRaf2: number | null = null;
    if (typeof requestAnimationFrame !== "undefined") {
      readyRaf1 = requestAnimationFrame(() => {
        readyRaf1 = null;
        readyRaf2 = requestAnimationFrame(() => {
          readyRaf2 = null;
          setHasToggledSidebar(true);
        });
      });
    }
    return () => {
      if (readyRaf1 !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(readyRaf1);
      }
      if (readyRaf2 !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(readyRaf2);
      }
      clearPendingToggleTimers();
      setMiddleRowAnimating(false);
    };
  }, [clearPendingToggleTimers, setMiddleRowAnimating]);

  const handleCockpitSpaceChange = useCallback(
    (next: CockpitSpace) => {
      const prev = cockpitSpaceRef.current;
      if (prev === next) return;
      const prevIsChat = prev === "chat";
      const nextIsChat = next === "chat";
      cockpitSpaceRef.current = next;

      if (prevIsChat === nextIsChat || isSidebarCollapsedRef.current) {
        setCockpitSpace(next);
        return;
      }

      clearPendingToggleTimers();

      const targetAsideW = getCockpitExpandedWidth(next);
      const asideEl = cockpitAsideRef.current;
      const asideRectW = asideEl?.getBoundingClientRect().width ?? 0;
      const isAsideVisible =
        asideRectW > 0 &&
        (typeof window === "undefined" ||
          window.getComputedStyle(asideEl!).display !== "none");
      const currentAsideW =
        asideRectW > 0 ? asideRectW : getCockpitExpandedWidth(prev);
      const deltaPx = Math.round(currentAsideW - targetAsideW);

      const reducedMotion =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      if (reducedMotion || !isAsideVisible || deltaPx === 0) {
        isWidthGlidingRef.current = false;
        setMiddleRowAnimating(false);
        setHasToggledSidebar(true);
        setCockpitSpace(next);
        notifyChartLayoutGlideEnd();
        return;
      }

      isWidthGlidingRef.current = true;
      setHasToggledSidebar(true);
      setMiddleRowAnimating(true);

      if (isAsideVisible && Math.abs(deltaPx) > 0) {
        notifyChartLayoutGlide({
          axis: "x",
          deltaPx,
          durationMs: COCKPIT_TRANSITION_MS,
          mode: "resize-track",
        });
      }

      setCockpitSpace(next);

      if (typeof window !== "undefined") {
        cockpitSettleTimerRef.current = window.setTimeout(
          settleCockpitTransition,
          COCKPIT_SETTLE_FALLBACK_MS,
        );
      }
    },
    [
      clearPendingToggleTimers,
      getCockpitExpandedWidth,
      setMiddleRowAnimating,
      settleCockpitTransition,
    ],
  );

  const toggleSidebar = useCallback(() => {
    clearPendingToggleTimers();
    isWidthGlidingRef.current = false;

    const prevCollapsed = isSidebarCollapsedRef.current;
    const nextCollapsed = !prevCollapsed;
    isSidebarCollapsedRef.current = nextCollapsed;
    const expandedW = getCockpitExpandedWidth();
    const targetAsideW = nextCollapsed ? COCKPIT_COLLAPSED_WIDTH : expandedW;
    const asideEl = cockpitAsideRef.current;
    const asideRectW = asideEl?.getBoundingClientRect().width ?? 0;
    const isAsideVisible =
      asideRectW > 0 &&
      (typeof window === "undefined" ||
        window.getComputedStyle(asideEl!).display !== "none");
    const currentAsideW =
      asideRectW > 0
        ? asideRectW
        : prevCollapsed
          ? COCKPIT_COLLAPSED_WIDTH
          : expandedW;
    const deltaPx = Math.round(currentAsideW - targetAsideW);

    try {
      localStorage.setItem(TERMINAL_SIDEBAR_COLLAPSED_KEY, nextCollapsed ? "1" : "0");
    } catch {
      /* ignore */
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (reducedMotion || !isAsideVisible || deltaPx === 0) {
      const settledPhase: CockpitPhase = nextCollapsed ? "closed" : "open";
      cockpitPhaseRef.current = settledPhase;
      setMiddleRowAnimating(false);
      setHasToggledSidebar(true);
      setIsSidebarCollapsed(nextCollapsed);
      setCockpitPhase(settledPhase);
      notifyChartLayoutGlideEnd();
      return;
    }

    const nextPhase: CockpitPhase = nextCollapsed ? "closing" : "opening";
    cockpitPhaseRef.current = nextPhase;
    setHasToggledSidebar(true);
    setMiddleRowAnimating(true);

    // Commit width transition & chart layout-glide in the exact same frame so chart & cockpit never desync by 1 frame.
    if (isAsideVisible && Math.abs(deltaPx) > 0) {
      notifyChartLayoutGlide({
        axis: "x",
        deltaPx,
        durationMs: COCKPIT_TRANSITION_MS,
        mode: "resize-track",
      });
    }

    setIsSidebarCollapsed(nextCollapsed);
    setCockpitPhase(nextPhase);

    if (typeof window !== "undefined") {
      cockpitSettleTimerRef.current = window.setTimeout(
        settleCockpitTransition,
        COCKPIT_SETTLE_FALLBACK_MS,
      );
    }
  }, [clearPendingToggleTimers, getCockpitExpandedWidth, setMiddleRowAnimating, settleCockpitTransition]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "b" || e.key === "B")) {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSidebar]);

  return (
    <aside
      ref={cockpitAsideRef}
      data-expanded={!isSidebarCollapsed}
      data-space={cockpitSpace}
      data-chat-expanded={isChatExpanded}
      data-cockpit-door="right"
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === "width") {
          settleCockpitTransition();
        }
      }}
      className={cn(
        "hidden xl:flex relative h-full max-h-full min-h-0 shrink-0 overflow-hidden py-0.5 pr-1 [contain:layout_style]",
        hasToggledSidebar &&
          "transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        isSidebarCollapsed
          ? "w-[42px]"
          : isChatExpanded
            ? "w-[27rem] 2xl:w-[29rem]"
            : "w-[21.5rem] 2xl:w-[23rem]",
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
          "group absolute inset-y-0.5 right-1 z-10 flex flex-col items-center justify-between w-[34px] rounded-2xl hover:border-primary/45 hover:bg-card/90 dark:hover:bg-white/[0.08] cursor-pointer select-none py-2.5 shrink-0 transition-[opacity,background-color,border-color] motion-reduce:transition-none",
          FROSTED_COCKPIT_ISLAND,
          isSidebarCollapsed
            ? "opacity-100 delay-100 duration-180"
            : "opacity-0 duration-120 pointer-events-none",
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
                ? "bg-bear"
                : risk?.overallStatus === "warning"
                  ? "bg-warn"
                  : "bg-bull",
            )}
          />
        </div>

        {/* Middle Vertical Text Label */}
        <div className="flex flex-col items-center gap-2 my-auto">
          <span className="[writing-mode:vertical-rl] rotate-180 text-micro font-bold text-muted-foreground group-hover:text-foreground transition-colors whitespace-nowrap">
            {account?.server === "gate-demo" ? "Gate Demo Cockpit" : isVi ? "Quản trị quỹ" : "Trading Cockpit"}
          </span>
          {risk?.config?.phase ? (
            <span
              className={cn(
                "[writing-mode:vertical-rl] rotate-180 text-micro font-bold px-1 py-0.5 rounded border leading-none tracking-tight whitespace-nowrap",
                risk.config.phase === "phase1"
                  ? "text-foreground/85 bg-muted/60 border-border-subtle"
                  : risk.config.phase === "phase2"
                  ? "text-foreground/85 bg-muted/60 border-border-subtle"
                  : risk.config.phase === "phase3"
                  ? "text-foreground/85 bg-muted/60 border-border-subtle"
                  : "text-foreground bg-muted/70 border-border-strong"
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
                "[writing-mode:vertical-rl] rotate-180 text-micro font-mono font-bold px-1 py-0.5 rounded border leading-none tabular-nums whitespace-nowrap",
                risk.daily.bufferPercent >= 60
                  ? "text-foreground/85 bg-muted/50 border-border-subtle"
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
            <span className="[writing-mode:vertical-rl] rotate-180 text-micro font-mono font-bold text-muted-foreground whitespace-nowrap">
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
                  : "text-muted-foreground",
            )}
          />
          <ChevronLeftIcon className="size-3 text-muted-foreground/60 group-hover:text-foreground transition-colors" />
        </div>
      </button>

      <div
        ref={cockpitDoorRef}
        key="terminal-cockpit-door"
        data-cockpit-panel="right"
        data-phase={cockpitPhase}
        aria-hidden={cockpitPhase === "closed" || undefined}
        inert={cockpitPhase === "closed" ? true : undefined}
        className={cn(
          "absolute inset-y-0.5 left-0.5 z-20",
          cockpitPhase === "open"
            ? "right-1"
            : isChatExpanded
              ? "w-[26.625rem] 2xl:w-[28.625rem]"
              : "w-[21.125rem] 2xl:w-[22.625rem]",
          cockpitPhase !== "open" && "transform-gpu [contain:layout_style_paint]",
          (cockpitPhase === "opening" || cockpitPhase === "closing") &&
            "will-change-[opacity] pointer-events-none",
          cockpitPhase === "opening" &&
            "opacity-100 transition-opacity duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          cockpitPhase === "closing" &&
            "opacity-0 transition-opacity duration-[180ms] delay-[60ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          cockpitPhase === "closed" && "invisible pointer-events-none opacity-0",
        )}
      >
        <ContextRail
          active={cockpitPhase === "open"}
          risk={risk}
          account={account}
          provider={provider}
          proprSnapshot={proprSnapshot}
          onRefreshPropr={onRefreshPropr}
          symbol={currentSymbol}
          timeframe={currentTimeframe}
          dataSource={dataSource}
          onCollapse={toggleSidebar}
          onSpaceChange={handleCockpitSpaceChange}
        />
      </div>
    </aside>
  );
});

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
  const [mobileCockpitSpace, setMobileCockpitSpace] = useState<CockpitSpace>("cockpit");

  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname || "/";
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const isDemoRoute = pathname === "/demo";
  const isExnessRoute = pathname === "/exness";
  const isPortfolioRoute = pathname === "/portfolio" || pathname.startsWith("/portfolio/");
  const urlMode = searchParams?.get("mode");
  const isDemo = isDemoRoute || (isPortfolioRoute && urlMode === "demo");
  const isExness = isExnessRoute || (isPortfolioRoute && urlMode === "exness");
  const isTerminal = pathname === "/" || isDemoRoute || isExnessRoute;
  const prevModeRef = useRef<string>(isExness ? "exness" : isDemo ? "demo" : "prop");
  const [modeSweepTick, setModeSweepTick] = useState(0);
  useEffect(() => {
    const nextMode = isExness ? "exness" : isDemo ? "demo" : "prop";
    if (prevModeRef.current !== nextMode) {
      prevModeRef.current = nextMode;
      const reduced =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      if (!reduced) {
        setModeSweepTick((n) => n + 1);
      }
    }
  }, [isDemo, isExness]);
  const isMacro = pathname === "/macro";
  const isPortfolio = pathname === "/portfolio";
  const isChat = pathname === "/chat" || pathname.startsWith("/chat/");
  const isBlog = pathname === "/blog" || pathname.startsWith("/blog/");
  const shellRootRef = useRef<HTMLDivElement>(null);
  const middleRowRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  const setChartFullscreenActive = useCallback((active: boolean) => {
    const mainEl = mainRef.current;
    const rootEl = shellRootRef.current;
    const rowEl = middleRowRef.current;
    if (active) {
      mainEl?.setAttribute("data-chart-fullscreen", "true");
      rootEl?.setAttribute("data-chart-fullscreen", "true");
      rowEl?.setAttribute("data-chart-fullscreen", "true");
    } else {
      mainEl?.removeAttribute("data-chart-fullscreen");
      rootEl?.removeAttribute("data-chart-fullscreen");
      rowEl?.removeAttribute("data-chart-fullscreen");
    }
  }, []);

  const setChartFullscreenAnimating = useCallback((animating: boolean) => {
    const rootEl = shellRootRef.current;
    const rowEl = middleRowRef.current;
    if (animating) {
      rootEl?.setAttribute("data-fullscreen-animating", "true");
      rowEl?.setAttribute("data-fullscreen-animating", "true");
    } else {
      rootEl?.removeAttribute("data-fullscreen-animating");
      rowEl?.removeAttribute("data-fullscreen-animating");
    }
  }, []);

  const fullscreenCtx = useMemo<DeskFullscreenContextValue>(
    () => ({ setChartFullscreenActive, setChartFullscreenAnimating }),
    [setChartFullscreenActive, setChartFullscreenAnimating],
  );

  const handleOpenCommandPalette = useCallback(() => setCommandPaletteOpen(true), []);
  const handleCloseCommandPalette = useCallback(() => setCommandPaletteOpen(false), []);
  const handleOpenMobileCockpit = useCallback(() => setMobileCockpitOpen(true), []);
  const handleOpenPortfolio = useCallback(() => {
    if (isDemo) {
      navigate({ to: "/portfolio", search: { mode: "demo" } });
    } else {
      navigate({ to: "/portfolio" });
    }
  }, [navigate, isDemo]);
  const handleOpenMacro = useCallback(() => navigate({ to: "/macro" }), [navigate]);
  const embeddedRailNav = useMemo(() => <RailNav embedded />, []);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    if (!isTerminal) {
      setChartFullscreenActive(false);
    }
  }, [pathname, isTerminal, setChartFullscreenActive]);

  useEffect(() => {
    const onNavPinned = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      if (typeof detail === "boolean") {
        notifyChartLayoutGlide({
          axis: "y",
          deltaPx: detail ? -12 : 12,
          durationMs: 300,
          mode: "live-resize",
        });
      }
    };
    window.addEventListener(NAV_DOCK_PINNED_EVENT, onNavPinned);
    return () => {
      window.removeEventListener(NAV_DOCK_PINNED_EVENT, onNavPinned);
    };
  }, []);

  // Risk Guard calculation — quản trị rủi ro quỹ (không gamification).
  const currentSymbol = (searchParams?.get("symbol") || "XAUUSD").toUpperCase();
  const currentTimeframe = (searchParams?.get("tf") || "h1").toLowerCase();
  const {
    risk,
    account: deskAccount,
    provider: deskProvider,
    proprSnapshot,
    refreshPropr,
  } = useDeskRisk();
  const { data: sessionData } = useDeskSessionQuery(
    isTerminal ? { symbol: currentSymbol, source: isDemoRoute ? "gate" : settings.dataSource } : undefined,
  );
  const demoSnapshot = useDemo()?.snapshot;
  const quote = demoSnapshot?.quote;
  const isClosed = quote ? !quote.open : sessionData?.isClosed ?? false;
  const activeSessionName = formatStatusSessionLabel(
    sessionData?.sessions,
    isClosed,
    isVi,
  );
  const activeKillzone = isClosed ? null : (sessionData?.killzones?.[0]?.label ?? null);
  const activeSilverBullet = isClosed
    ? null
    : (sessionData?.silverBullets?.find((s) => s.active)?.label ?? null);
  const remaining = quote?.reopens && demoSnapshot
    ? Math.max(0, Math.ceil((quote.reopens - demoSnapshot.now) / 60000))
    : 0;
  const reopenCountdown = quote ? (isClosed && remaining
    ? (() => {
        const d = Math.floor(remaining / 1440);
        const h = Math.floor((remaining % 1440) / 60);
        const m = remaining % 60;
        return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m`;
      })()
    : null) : isClosed
    ? ((isVi ? sessionData?.reopenCountdownVi : sessionData?.reopenCountdownEn) ?? null)
    : null;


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

  // Keep Ctrl/Cmd shortcuts in the same order as the dock hints.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const idx = Number(e.key) - 1;
      const hub = SHELL_HUBS[idx];
      if (hub) {
        e.preventDefault();
        if (isExness && hub.href === "/") {
          navigate({ to: "/exness" });
        } else if (isExness && hub.href === "/portfolio") {
          navigate({ to: "/portfolio", search: { mode: "exness" } });
        } else if (isDemo && hub.href === "/") {
          navigate({ to: "/demo" });
        } else if (isDemo && hub.href === "/portfolio") {
          navigate({ to: "/portfolio", search: { mode: "demo" } });
        } else {
          navigate({ to: hub.href });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, isDemo, isExness]);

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
      to: ".",
      search: (prev) => {
        const next: Record<string, unknown> = { ...prev, symbol: nextSym, tf: currentTimeframe };
        delete next.timeframe;
        return next;
      },
    });
  };

  const handleSelectTimeframe = (tf: string) => {
    const nextTf = tf.toLowerCase();
    navigate({
      to: ".",
      search: (prev) => {
        const next: Record<string, unknown> = { ...prev, symbol: currentSymbol, tf: nextTf };
        delete next.timeframe;
        return next;
      },
    });
  };

  return (
    <DeskFullscreenContext.Provider value={fullscreenCtx}>
      <div
        ref={shellRootRef}
        data-demo-mode={isDemo ? "true" : undefined}
        className={cn(
          "relative flex flex-col h-dvh w-full overflow-hidden p-0 gap-0 bg-background text-foreground pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]",
          className
        )}
      >
      <RouteProgressBar />
      {modeSweepTick > 0 && (
        <div
          key={`mode-sweep-${modeSweepTick}`}
          aria-hidden="true"
          data-slot="mode-transition-sweep"
          onAnimationEnd={() => setModeSweepTick(0)}
          className={cn(
            "pointer-events-none fixed inset-x-0 top-0 z-[72] h-[2px] origin-left animate-[charterm-mode-sweep_380ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:hidden",
            isDemo ? "bg-warn" : "bg-primary",
          )}
        />
      )}
      <CommandBar
        commandPaletteOpen={commandPaletteOpen}
        onOpenCommandPalette={handleOpenCommandPalette}
        onOpenMobileCockpit={handleOpenMobileCockpit}
        showMobileCockpitTrigger={isTerminal}
        settings={settings}
        onSettingsChange={onSettingsChange}
        settingsOpen={settingsOpen}
        onSettingsOpenChange={setSettingsOpen}
      />

      {/* 2. Middle Row: Full-Width Canvas Viewport + Right Trading Cockpit */}
      <div
        ref={middleRowRef}
        data-shell-middle-row=""
        className="relative flex flex-1 min-h-0 w-full gap-0 overflow-hidden [contain:layout_style]"
      >
        {/* Center Canvas Viewport */}
        <main
          ref={mainRef}
          className={cn(
            "flex-1 min-w-0 h-full flex flex-col bg-background",
            isTerminal
              ? "overflow-hidden px-1 py-0.5 [contain:layout_style]"
              : isChat
                ? "overflow-hidden p-1.5"
                : isMacro
                  ? "overflow-hidden p-1.5"
                  : isPortfolio
                    ? "overflow-y-auto lg:overflow-hidden p-1.5 scrollbar-thin"
                    : isBlog
                      ? "overflow-y-auto p-0 scrollbar-thin"
                      : "overflow-y-auto p-1.5 scrollbar-thin"
          )}
        >
          <PageTransitionStage
            pathname={pathname}
            className={isBlog ? "flex-none min-h-full" : undefined}
          >
            {children}
          </PageTransitionStage>
        </main>

        {/* Right Terminal Sidebar — Synchronized Flex-Width Resize + Smooth Cockpit Door */}
        {isTerminal && (
          <TerminalCockpitAside
            isVi={isVi}
            risk={risk}
            account={deskAccount}
            provider={deskProvider}
            proprSnapshot={proprSnapshot}
            onRefreshPropr={refreshPropr}
            currentSymbol={currentSymbol}
            currentTimeframe={currentTimeframe}
            dataSource={isDemoRoute ? "gate" : settings.dataSource}
            middleRowRef={middleRowRef}
          />
        )}
      </div>

      {/* 3. Unified 3-Zone Bottom Telemetry Tape with Embedded Workspace Compass / Pinned Dock */}
      <StatusBar
        risk={risk}
        sessionName={activeSessionName}
        isMarketClosed={isClosed}
        activeKillzone={activeKillzone}
        activeSilverBullet={activeSilverBullet}
        reopenCountdown={reopenCountdown}
        onOpenPortfolio={handleOpenPortfolio}
        onOpenMacro={handleOpenMacro}
        centerSlot={embeddedRailNav}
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
            className={cn(
              "p-0 max-w-none h-full max-h-dvh rounded-l-[22px] rounded-r-none overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              mobileCockpitSpace === "chat"
                ? "w-[min(94vw,29rem)]"
                : "w-[min(92vw,23rem)]",
            )}
          >
            <Sheet.Title className="sr-only">
              {isVi ? "Thanh Ngữ Cảnh Giao Dịch" : "Trading Cockpit"}
            </Sheet.Title>
            <div data-drawer-content="" className="flex h-full min-h-0 flex-col">
              <ContextRail
                risk={risk}
                account={deskAccount}
                provider={deskProvider}
                proprSnapshot={proprSnapshot}
                onRefreshPropr={refreshPropr}
                symbol={currentSymbol}
                timeframe={currentTimeframe}
                dataSource={isDemoRoute ? "gate" : settings.dataSource}
                onCollapse={() => setMobileCockpitOpen(false)}
                onSpaceChange={setMobileCockpitSpace}
                className="rounded-none border-0 bg-transparent"
              />
            </div>
          </Sheet.Content>
        </Sheet>
      )}

      {/* Command Palette Modal (kept mounted so PanelUI Command.Dialog starting/ending animations play smoothly) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onOpen={handleOpenCommandPalette}
        onClose={handleCloseCommandPalette}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
      />
      </div>
    </DeskFullscreenContext.Provider>
  );
}
