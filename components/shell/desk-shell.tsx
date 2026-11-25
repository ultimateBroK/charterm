"use client";

import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronLeftIcon, ShieldCheckIcon } from "lucide-react";
import { CommandBar } from "./command-bar";
import { RailNav, MobileBottomNav } from "./rail-nav";
import { ContextRail } from "./context-rail";
import { StatusBar } from "./status-bar";
import { NavRail } from "@/components/panelui/nav-rail";
import { Sheet } from "@/components/panelui/sheet";
import { useDeskRisk } from "@/hooks/use-desk-risk";
import { useDeskSessionQuery } from "@/hooks/use-desk-fetch";
import { DEFAULT_LAB_SETTINGS, type LabSettings } from "@/lib/lab-settings";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const LazyCommandPalette = lazy(() =>
  import("@/components/terminal/command-palette").then((m) => ({
    default: m.CommandPalette,
  })),
);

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
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    try {
      const stored = getMigratedLocalStorageItem(
        TERMINAL_SIDEBAR_COLLAPSED_KEY,
        LEGACY_TERMINAL_SIDEBAR_COLLAPSED_KEY,
      );
      if (stored !== null) {
        setIsSidebarCollapsed(stored === "1" || stored === "true");
      }
    } catch {
      /* ignore */
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(TERMINAL_SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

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

  // Responsive 2xl breakpoint tracker for smooth sidebar expansion without width desync
  const [is2xl, setIs2xl] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 1536px)");
    setIs2xl(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setIs2xl(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  // Risk Guard calculation — quản trị rủi ro quỹ (không gamification).
  const { risk } = useDeskRisk();
  const { data: sessionData } = useDeskSessionQuery();
  const isClosed = sessionData?.isClosed ?? false;
  const activeSessionName = isClosed
    ? (isVi ? "Đã Đóng Cửa" : "Market Closed")
    : (sessionData?.sessions?.[0]?.label ?? "London");
  const currentSymbol = (searchParams?.get("symbol") || "XAUUSD").toUpperCase();
  const currentTimeframe = (searchParams?.get("tf") || "h1").toLowerCase();


  // Global Command Palette (Ctrl/Cmd+K) & Settings Command Deck (Ctrl/Cmd+,)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key === ",") {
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
      <CommandBar
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenMobileCockpit={() => setMobileCockpitOpen(true)}
        showMobileCockpitTrigger={isTerminal}
        settings={settings}
        onSettingsChange={onSettingsChange}
        settingsOpen={settingsOpen}
        onSettingsOpenChange={setSettingsOpen}
      />

      {/* 2. Middle Row: Rail Nav + Canvas Viewport + Terminal Sidebar */}
      <NavRail.Provider
        defaultCollapsed={true}
        storageKey="charterm:nav-rail-collapsed"
        shortcutKey={false}
        mobileBreakpoint="0px"
        className="flex flex-1 min-h-0 w-full gap-0 overflow-hidden"
      >
        {/* Left Rail (44px collapsed / 216px expanded) - Desktop only */}
        <RailNav className="hidden md:flex" />

        {/* Center Canvas Viewport */}
        <NavRail.Inset
          className={cn(
            "flex-1 min-w-0 h-full flex flex-col rounded-none ring-0 bg-background",
            isTerminal
              ? "overflow-hidden p-1.5"
              : isChat
                ? "overflow-hidden p-1.5"
                : isMacro
                  ? "overflow-y-auto md:overflow-hidden p-1.5 scrollbar-thin"
                  : isPortfolio || isPlaybook
                    ? "overflow-y-auto lg:overflow-hidden p-1.5 scrollbar-thin"
                    : "overflow-y-auto p-1.5 scrollbar-thin"
          )}
        >
          {children}
        </NavRail.Inset>

        {/* Right Terminal Sidebar — exclusively on Terminal page with smooth width transition */}
        {isTerminal && (
          <motion.aside
            key="terminal-sidebar-container"
            initial={false}
            animate={{ width: isSidebarCollapsed ? 40 : (is2xl ? 368 : 344) }}
            transition={mounted ? { duration: 0.22, ease: [0.16, 1, 0.3, 1] } : { duration: 0 }}
            className="hidden xl:flex h-full max-h-full min-h-0 shrink-0 overflow-hidden relative py-1.5 pr-1.5"
            data-expanded={!isSidebarCollapsed}
          >
            {isSidebarCollapsed ? (
              /* Collapsed Vertical Rail Strip running full height of chart & dock */
              <motion.button
                key="collapsed-strip-btn"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                type="button"
                onClick={toggleSidebar}
                title={isVi ? "Mở rộng thanh ngữ cảnh giao dịch (Ctrl+B)" : "Expand Trading Cockpit (Ctrl+B)"}
                aria-label={isVi ? "Mở rộng thanh ngữ cảnh" : "Expand Trading Cockpit"}
                className="group relative flex flex-col items-center justify-between w-[34px] h-full rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-muted transition-colors cursor-pointer select-none py-2.5 shrink-0"
              >
                {/* Top Toggle Arrow */}
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <div className="size-5.5 rounded-md flex items-center justify-center text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-colors">
                    <ChevronLeftIcon className="size-3.5 group-hover:-translate-x-0.5 transition-transform" />
                  </div>
                  <span className="size-1.5 rounded-full bg-bull" />
                </div>

                {/* Middle Vertical Text Label */}
                <div className="flex flex-col items-center gap-2 my-auto">
                  <span className="[writing-mode:vertical-rl] rotate-180 tracking-widest text-[10px] font-mono font-bold uppercase text-muted-foreground group-hover:text-foreground transition-colors whitespace-nowrap">
                    {isVi ? "THÁCH THỨC QUỸ · COCKPIT" : "TRADING COCKPIT"}
                  </span>
                  {risk?.config?.phase ? (
                    <span
                      className={cn(
                        "[writing-mode:vertical-rl] rotate-180 text-[10px] font-mono font-bold px-1 py-0.5 rounded border leading-none tracking-tight whitespace-nowrap",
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
                  {risk?.accountAgeDays ? (
                    <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] font-mono font-bold text-primary whitespace-nowrap">
                      {isVi ? `${risk.accountAgeDays}N` : `${risk.accountAgeDays}D`}
                    </span>
                  ) : null}
                </div>

                {/* Bottom Status / Icon */}
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <ShieldCheckIcon className="size-3.5 text-bull" />
                  <ChevronLeftIcon className="size-3 text-muted-foreground/60 group-hover:text-foreground transition-colors" />
                </div>
              </motion.button>
            ) : (
              /* Expanded Full Context Rail */
              <motion.div
                key="expanded-rail-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="w-full h-full max-h-full min-h-0 flex flex-col shrink-0"
              >
                <ContextRail
                  risk={risk}
                  symbol={currentSymbol}
                  timeframe={currentTimeframe}
                  onCollapse={toggleSidebar}
                />
              </motion.div>
            )}
          </motion.aside>
        )}
      </NavRail.Provider>

      {/* 3. Status Bar (24px — hidden on extra-small phones where MobileBottomNav shows connection status) */}
      <StatusBar sessionName={activeSessionName} className="hidden sm:flex" />

      {/* 4. Mobile Bottom Navigation (< md) */}
      <MobileBottomNav onOpenSettings={() => setSettingsOpen(true)} />

      {/* Cockpit drawer until the plot can spare a 338px rail (xl) */}
      {isTerminal && (
        <Sheet side="right" open={mobileCockpitOpen} onOpenChange={setMobileCockpitOpen}>
          <Sheet.Content
            detached={false}
            showClose={false}
            className="p-0 w-[min(92vw,360px)] bg-transparent shadow-none ring-0"
          >
            <Sheet.Title className="sr-only">
              {isVi ? "Thanh Ngữ Cảnh Giao Dịch" : "Trading Cockpit"}
            </Sheet.Title>
            <ContextRail
              risk={risk}
              symbol={currentSymbol}
              timeframe={currentTimeframe}
              onCollapse={() => setMobileCockpitOpen(false)}
            />
          </Sheet.Content>
        </Sheet>
      )}

      {/* Command Palette Modal (lazy-loaded on first open) */}
      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <LazyCommandPalette
            isOpen={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            onOpen={() => setCommandPaletteOpen(true)}
            onSelectSymbol={handleSelectSymbol}
            onSelectTimeframe={handleSelectTimeframe}
          />
        </Suspense>
      )}
    </div>
  );
}
