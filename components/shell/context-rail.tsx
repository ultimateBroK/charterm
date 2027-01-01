"use client";

import { DemoOrderSpace, DemoMeters } from "@/components/gate/demo-desk";
import { useDemo } from "@/lib/gate/use-demo";
import { Badge } from "@/components/panelui/badge";
import {
  ExnessAccountHeaderAction,
  ExnessMeters,
  ExnessOrderSpace,
} from "@/components/exness/exness-order-space";
import { useExness } from "@/lib/exness/use-exness";
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  ChevronRightIcon,
  ShieldCheckIcon,
  MessageSquareIcon,
  ZapIcon,
} from "lucide-react";
import ChatLoading from "@/components/chat/chat-loading";
import { useDeskFetch, useDeskSessionQuery } from "@/hooks/use-desk-fetch";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import type { ProprPortfolioSnapshot } from "@/lib/propr/types";
import { useI18n } from "@/lib/i18n";
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import {
  DEFAULT_CALENDAR_FILTER_STATE,
  loadCalendarFilterState,
  CALENDAR_FILTER_CHANGED_EVENT,
  type CalendarFilterState,
  eventImpactLevel,
} from "@/components/desk/calendar-timeline";
import { ChallengeMeters } from "./challenge-meters";
import {
  PREPARE_SIGNAL_ORDER_EVENT,
  type PrepareSignalOrderDetail,
} from "@/lib/desk/signals-client";
import {
  AccountCockpitCard,
  SessionCockpitCard,
  NewsRadarCard,
  ProprOrderSpace,
} from "./context-rail/index";

const LazyCockpitChat = lazy(() =>
  import("@/components/layout/chat-workspace").then((m) => ({
    default: m.ChatWorkspace,
  })),
);

export const COCKPIT_SPACE_STORAGE_KEY = "charterm:cockpit-space";

export type CockpitSpace = "cockpit" | "propr" | "chat";

export type ContextRailProps = {
  className?: string;
  risk?: RiskGuardCalculation | null;
  account?: Mt5AccountSummary | null;
  provider?: "mt5" | "propr";
  proprSnapshot?: ProprPortfolioSnapshot | null;
  onRefreshPropr?: () => void;
  symbol?: string;
  timeframe?: string;
  dataSource?: string;
  onCollapse?: () => void;
  onSpaceChange?: (space: CockpitSpace) => void;
  active?: boolean;
  defaultSpace?: CockpitSpace;
};

function ContextRailImpl({
  className,
  risk,
  account: propAccount,
  provider: propProvider,
  proprSnapshot,
  onRefreshPropr,
  symbol,
  dataSource,
  onCollapse,
  onSpaceChange,
  active = true,
  defaultSpace = "cockpit",
}: ContextRailProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [now, setNow] = useState<Date>(() => new Date());
  const [filterState, setFilterState] = useState<CalendarFilterState>(
    DEFAULT_CALENDAR_FILTER_STATE,
  );

  useEffect(() => {
    setFilterState(loadCalendarFilterState());
  }, []);

  const lastNowTickRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!active) return;
    let initialSyncTimer: number | null = null;
    if (Date.now() - lastNowTickRef.current >= 10_000) {
      initialSyncTimer = window.setTimeout(() => {
        initialSyncTimer = null;
        lastNowTickRef.current = Date.now();
        setNow(new Date());
      }, 380);
    }
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      lastNowTickRef.current = Date.now();
      setNow(new Date());
    }, 10000);
    const onVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        lastNowTickRef.current = Date.now();
        setNow(new Date());
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      if (initialSyncTimer !== null) window.clearTimeout(initialSyncTimer);
      clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
  }, [active]);

  useEffect(() => {
    const handleFilterChanged = (e: Event) => {
      const customEvent = e as CustomEvent<CalendarFilterState>;
      if (customEvent.detail) {
        setFilterState(customEvent.detail);
      } else {
        setFilterState(loadCalendarFilterState());
      }
    };
    window.addEventListener(CALENDAR_FILTER_CHANGED_EVENT, handleFilterChanged);
    return () => {
      window.removeEventListener(
        CALENDAR_FILTER_CHANGED_EVENT,
        handleFilterChanged,
      );
    };
  }, []);

  const currenciesParam = useMemo(() => {
    return filterState.currencies.length > 0
      ? filterState.currencies.join(",")
      : "USD,EUR,GBP,JPY";
  }, [filterState.currencies]);

  const minImpactParam = useMemo(() => {
    if (filterState.impacts.includes("low")) return "low";
    if (filterState.impacts.includes("medium")) return "medium";
    return "high";
  }, [filterState.impacts]);

  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    `/api/desk/calendar?scope=today&currencies=${currenciesParam}&minImpact=${minImpactParam}&limit=10`,
  );

  const ccySet = useMemo(
    () => new Set(filterState.currencies.map((c: string) => c.toUpperCase())),
    [filterState.currencies],
  );
  const impactSet = useMemo(
    () => new Set(filterState.impacts),
    [filterState.impacts],
  );

  const events = useMemo(() => {
    if (!calendarData?.events) return [];
    return calendarData.events
      .filter((ev) => {
        if (!ccySet.has(ev.currency.toUpperCase())) return false;
        const lvl = eventImpactLevel(ev.impact);
        return impactSet.has(lvl);
      })
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
      .slice(0, 5);
  }, [calendarData?.events, ccySet, impactSet]);

  const highImpactCount = useMemo(() => {
    return events.filter((e) => e.impact === "high").length;
  }, [events]);

  const { data: sessionData } = useDeskSessionQuery({ symbol, source: dataSource });
  const demo = useDemo();
  const exness = useExness();
  const isDemoMode = Boolean(demo) || Boolean(exness);
  const prevDemoModeRef = useRef(isDemoMode);
  const [modeEnterTick, setModeEnterTick] = useState(0);
  useEffect(() => {
    if (prevDemoModeRef.current !== isDemoMode) {
      prevDemoModeRef.current = isDemoMode;
      const reduced =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      if (!reduced) {
        setModeEnterTick((n) => n + 1);
      }
    }
  }, [isDemoMode]);
  const exnessSnap = exness?.snapshot;
  const exnessAccount = useMemo<Mt5AccountSummary | null>(() => {
    if (!exnessSnap?.configured || !exnessSnap.accountState) return null;
    const acct = exnessSnap.account;
    const st = exnessSnap.accountState;
    const bal = Number.parseFloat(st.balance || "0") || 0;
    const eq = Number.parseFloat(st.equity || "0") || 0;
    const used = Number.parseFloat(st.usedMargin || "0") || 0;
    const lev = Number.parseFloat(st.leverage || acct?.leverage || "0") || 0;
    const acctId = acct?.accountId || exnessSnap.config.accountId;
    return {
      login: Number.parseInt(acctId, 10) || 0,
      name: acct?.accountType || "Exness",
      broker: `Exness #${acctId}`,
      server: "exness-api",
      currency: acct?.currency || "USD",
      balance: bal,
      equity: eq,
      margin: used,
      freeMargin: eq - used,
      marginLevel: used > 0 ? (eq / used) * 100 : 0,
      floatingProfit: eq - bal,
      leverage: lev,
      isLive: Boolean(acct && !acct.isDemo && !exnessSnap.offline),
      lastUpdated: st.updatedAtMs
        ? new Date(st.updatedAtMs).toISOString()
        : new Date().toISOString(),
    };
  }, [exnessSnap]);
  const exnessFirmLabel = "Exness";
  const exnessMetaLabel = exnessSnap?.account
    ? `MC ${exnessSnap.account.marginCallLevel || "—"}% · SO ${exnessSnap.account.stopoutLevel || "—"}%`
    : undefined;
  const exnessBadges = exnessSnap?.account ? (
    <>
      <Badge
        variant={exnessSnap.account.isDemo ? "outline" : "success"}
        size="sm"
        className={cn(
          exnessSnap.account.isDemo &&
            "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400",
        )}
      >
        {exnessSnap.account.isDemo ? "Demo" : "Real"}
      </Badge>
      {exnessSnap.account.accountType ? (
        <Badge variant="secondary" size="sm">
          {exnessSnap.account.accountType}
        </Badge>
      ) : null}
      <Badge variant="outline" size="sm" className="font-mono tabular-nums">
        1:{exnessSnap.accountState?.leverage || exnessSnap.account.leverage || "—"}
      </Badge>
    </>
  ) : undefined;
  const conn = useMt5Connection();
  const account = propAccount !== undefined ? propAccount : conn.account;
  const activeProvider = propProvider ?? conn.provider;
  const isProprAccount = !!demo || !!exness ||
    activeProvider === "propr" ||
    Boolean(account?.broker?.toLowerCase().includes("propr"));

  const [activeSpace, setActiveSpace] = useState<CockpitSpace>(defaultSpace);
  const onSpaceChangeRef = useRef(onSpaceChange);
  onSpaceChangeRef.current = onSpaceChange;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(COCKPIT_SPACE_STORAGE_KEY);
      if (saved === "cockpit" || saved === "chat" || (saved === "propr" && isProprAccount)) {
        setActiveSpace(saved);
        onSpaceChangeRef.current?.(saved);
      } else if (!isProprAccount && saved === "propr") {
        setActiveSpace("cockpit");
        onSpaceChangeRef.current?.("cockpit");
      }
    } catch {
      /* ignore */
    }
  }, [isProprAccount]);

  const availableSpaces = useMemo<CockpitSpace[]>(
    () => (isProprAccount ? ["cockpit", "propr", "chat"] : ["cockpit", "chat"]),
    [isProprAccount],
  );
  const effectiveSpace: CockpitSpace =
    activeSpace === "propr" && !isProprAccount ? "cockpit" : activeSpace;
  const activeSpaceIndex = Math.max(0, availableSpaces.indexOf(effectiveSpace));
  const isProprSpace = effectiveSpace === "propr" && isProprAccount;
  const isChatSpace = effectiveSpace === "chat";
  const isCockpitSpace = effectiveSpace === "cockpit";
  const [hasOpenedPropr, setHasOpenedPropr] = useState<boolean>(isProprSpace);
  const [hasOpenedChat, setHasOpenedChat] = useState<boolean>(isChatSpace);
  const [proprLayerReady, setProprLayerReady] = useState<boolean>(isProprSpace);
  const [chatLayerReady, setChatLayerReady] = useState<boolean>(isChatSpace);
  const [isSpaceTransitioning, setIsSpaceTransitioning] = useState<boolean>(false);
  const [attachedSignal, setAttachedSignal] = useState<{ id: string; symbol: string; direction: PrepareSignalOrderDetail["direction"] } | null>(null);
  const spaceSettleTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Partial<Record<CockpitSpace, HTMLButtonElement | null>>>({});

  const settleSpaceTransition = useCallback(() => {
    if (spaceSettleTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(spaceSettleTimerRef.current);
      spaceSettleTimerRef.current = null;
    }
    setIsSpaceTransitioning(false);
  }, []);

  const handleSpaceChange = useCallback(
    (next: string) => {
      if (next !== "cockpit" && next !== "propr" && next !== "chat") return;
      if (next === "propr" && !isProprAccount) return;
      if (next === "chat") setHasOpenedChat(true);
      if (next === "propr") setHasOpenedPropr(true);
      if (next === effectiveSpace) return;
      const reducedMotion =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      if (!reducedMotion && typeof window !== "undefined") {
        if (spaceSettleTimerRef.current !== null) {
          window.clearTimeout(spaceSettleTimerRef.current);
        }
        setIsSpaceTransitioning(true);
        spaceSettleTimerRef.current = window.setTimeout(settleSpaceTransition, 360);
      }
      setActiveSpace(next);
      onSpaceChangeRef.current?.(next);
      if (typeof window !== "undefined") {
        queueMicrotask(() => {
          try {
            localStorage.setItem(COCKPIT_SPACE_STORAGE_KEY, next);
          } catch {
            /* ignore */
          }
        });
      }
    },
    [effectiveSpace, isProprAccount, settleSpaceTransition],
  );

  const handleSpaceTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const curIdx = availableSpaces.indexOf(effectiveSpace);
      let targetIdx = curIdx;
      if (e.key === "ArrowRight") {
        targetIdx = (curIdx + 1) % availableSpaces.length;
      } else if (e.key === "ArrowLeft") {
        targetIdx = (curIdx - 1 + availableSpaces.length) % availableSpaces.length;
      } else if (e.key === "Home") {
        targetIdx = 0;
      } else if (e.key === "End") {
        targetIdx = availableSpaces.length - 1;
      } else {
        return;
      }
      e.preventDefault();
      const target = availableSpaces[targetIdx]!;
      handleSpaceChange(target);
      tabRefs.current[target]?.focus();
    },
    [availableSpaces, effectiveSpace, handleSpaceChange],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPrepareSignal = (e: Event) => {
      const detail = (e as CustomEvent<PrepareSignalOrderDetail>).detail;
      if (!detail?.signalId) return;
      setAttachedSignal({ id: detail.signalId, symbol: detail.symbol.toUpperCase(), direction: detail.direction });
      if (isProprAccount) {
        setHasOpenedPropr(true);
        handleSpaceChange("propr");
      }
    };
    window.addEventListener(PREPARE_SIGNAL_ORDER_EVENT, onPrepareSignal);
    return () => window.removeEventListener(PREPARE_SIGNAL_ORDER_EVENT, onPrepareSignal);
  }, [isProprAccount, handleSpaceChange]);

  const activeAttachedSignalId =
    attachedSignal && attachedSignal.symbol === symbol?.toUpperCase()
      ? attachedSignal.id
      : null;

  const handleSignalConsumed = useCallback((consumedId: string) => {
    setAttachedSignal((prev) => (prev?.id === consumedId ? null : prev));
  }, []);

  useEffect(() => {
    return () => {
      if (spaceSettleTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(spaceSettleTimerRef.current);
        spaceSettleTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isProprAccount) {
      setHasOpenedPropr(false);
      setProprLayerReady(false);
      setIsSpaceTransitioning(false);
      return;
    }
    if (isProprSpace) {
      setHasOpenedPropr(true);
    }
  }, [isProprAccount, isProprSpace]);

  // Pre-warm ProprOrderSpace offscreen after mount so even the very first switch glides at 120fps with zero mount stutter.
  useEffect(() => {
    if (!isProprAccount || !active || hasOpenedPropr || typeof window === "undefined") return;
    let timeoutId: number | null = null;
    let idleId: number | null = null;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const warm = () => setHasOpenedPropr(true);
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(warm, { timeout: 220 });
    } else {
      timeoutId = window.setTimeout(warm, 140);
    }
    return () => {
      if (idleId !== null && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [isProprAccount, active, hasOpenedPropr]);

  // Once the offscreen Propr DOM layer mounts, mark it ready after 2 RAFs so frame-0 and first-click transitions never snap.
  useEffect(() => {
    if (!hasOpenedPropr) {
      setProprLayerReady(false);
      return;
    }
    if (proprLayerReady) return;
    if (typeof requestAnimationFrame === "undefined") {
      setProprLayerReady(true);
      return;
    }
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setProprLayerReady(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [hasOpenedPropr, proprLayerReady]);

  // Pre-warm AI Chat offscreen during idle time so switching to AI Chat never stalls mid-glide.
  useEffect(() => {
    if (!active || hasOpenedChat || typeof window === "undefined") return;
    let timeoutId: number | null = null;
    let idleId: number | null = null;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const warmChat = () => setHasOpenedChat(true);
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(warmChat, { timeout: 900 });
    } else {
      timeoutId = window.setTimeout(warmChat, 450);
    }
    return () => {
      if (idleId !== null && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [active, hasOpenedChat]);

  useEffect(() => {
    if (!hasOpenedChat) {
      setChatLayerReady(false);
      return;
    }
    if (chatLayerReady) return;
    if (typeof requestAnimationFrame === "undefined") {
      setChatLayerReady(true);
      return;
    }
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setChatLayerReady(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [hasOpenedChat, chatLayerReady]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkScrollOverflow = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const hasMore = el.scrollHeight - el.scrollTop - el.clientHeight > 10;
    setHasMoreBelow((prev) => (prev === hasMore ? prev : hasMore));
  }, []);

  useEffect(() => {
    if (!active) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    const initialTimer = window.setTimeout(checkScrollOverflow, 340);
    if (typeof ResizeObserver !== "undefined") {
      let rafId = 0;
      const observer = new ResizeObserver(() => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          checkScrollOverflow();
        });
      });
      observer.observe(el);
      return () => {
        window.clearTimeout(initialTimer);
        if (rafId) cancelAnimationFrame(rafId);
        observer.disconnect();
      };
    }
    return () => {
      window.clearTimeout(initialTimer);
    };
  }, [active, checkScrollOverflow, account, risk, sessionData, events, effectiveSpace]);

  const toCockpitLabel = isVi ? "Tổng quan" : "Overview";
  const toOrderLabel = isVi ? "Lệnh" : "Order";
  const toChatLabel = "AI Chat";

  const spaceTabsMeta: Record<CockpitSpace, { label: string; title: string }> = {
    cockpit: {
      label: toCockpitLabel,
      title: isVi ? "Tổng quan Telemetry Cockpit" : "Telemetry Cockpit Overview",
    },
    propr: {
      label: toOrderLabel,
      title: exness ? "Exness Trading" : demo ? "Gate Demo" : isVi ? "Không gian Vào lệnh Propr" : "Propr Order Execution Space",
    },
    chat: {
      label: toChatLabel,
      title: isVi ? "Trợ lý AI giao dịch trực tiếp" : "Embedded AI Trading Assistant",
    },
  };

  const cockpitIdx = availableSpaces.indexOf("cockpit");
  const proprIdx = availableSpaces.indexOf("propr");
  const chatIdx = availableSpaces.indexOf("chat");

  return (
    <div
      className={cn(
        "relative flex flex-col w-full h-full max-h-full rounded-2xl overflow-hidden select-none z-20",
        FROSTED_COCKPIT_ISLAND,
        className,
      )}
      aria-label="Tactical Trading Cockpit Sidebar"
    >
      {/* 1. Smart Segmented Flight Deck Header Bezel */}
      <div className={cn("flex items-center justify-between gap-2 h-11 px-3 border-b border-border/70 dark:border-white/[0.11] shrink-0", FROSTED_PANEL_CHROME)}>
        <div
          role="tablist"
          aria-label={isVi ? "Chuyển không gian Cockpit" : "Switch Cockpit space"}
          data-slot="cockpit-space-toggle"
          onKeyDown={handleSpaceTabKeyDown}
          className={cn(
            "relative flex-1 min-w-0 grid items-center h-7 p-0.5 rounded-full select-none bg-foreground/[0.045] dark:bg-white/[0.05]",
            isProprAccount ? "grid-cols-3" : "grid-cols-2",
          )}
        >
          {/* GPU-composited sliding selector pill */}
          <span
            aria-hidden="true"
            style={{
              width: `calc((100% - 4px) / ${availableSpaces.length})`,
              transform: `translate3d(${activeSpaceIndex * 100}%, 0, 0)`,
            }}
            className={cn(
              "pointer-events-none absolute inset-y-0.5 left-0.5 rounded-full",
              "transition-[transform,border-color] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              "bg-(--tab-active-bg) ring-1 ring-inset ring-(--tab-active-ring)",
            )}
          />
          {availableSpaces.map((spaceKey) => {
            const isSelected = effectiveSpace === spaceKey;
            const meta = spaceTabsMeta[spaceKey];
            return (
              <button
                key={spaceKey}
                ref={(el) => {
                  tabRefs.current[spaceKey] = el;
                }}
                type="button"
                role="tab"
                data-testid={`cockpit-tab-${spaceKey}`}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => handleSpaceChange(spaceKey)}
                title={meta.title}
                className={cn(
                  "relative z-10 flex items-center justify-center gap-1 h-full px-1.5 rounded-full text-micro leading-none whitespace-nowrap cursor-pointer outline-none min-w-0",
                  "transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                  isSelected
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                {spaceKey === "cockpit" && (
                  <ShieldCheckIcon className="size-3.5 shrink-0" />
                )}
                {spaceKey === "propr" && (
                  <ZapIcon className="size-3 shrink-0" />
                )}
                {spaceKey === "chat" && (
                  <MessageSquareIcon className="size-3.5 shrink-0" />
                )}
                <span className="truncate">{meta.label}</span>
              </button>
            );
          })}
        </div>

        {onCollapse && (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onCollapse}
            className="group size-6 shrink-0 text-muted-foreground backdrop-blur-none transition-[color,background-color] duration-150 focus-visible:ring-2 focus-visible:ring-primary"
            title={
              isVi
                ? "Thu gọn thanh bên (Ctrl+B)"
                : "Collapse sidebar (Ctrl+B)"
            }
            aria-label={isVi ? "Thu gọn thanh bên" : "Collapse sidebar"}
          >
            <ChevronRightIcon className="size-3.5 group-hover:translate-x-0.5 transition-transform duration-150" />
          </Button>
        )}
      </div>

      {/* 2. Persistent GPU-layered Spaces (cockpit <-> propr <-> chat) with synchronized glide */}
      <div
        data-cockpit-mode={isDemoMode ? "demo" : "live"}
        data-mode-entering={modeEnterTick > 0 ? "true" : undefined}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) setModeEnterTick(0);
        }}
        className={cn(
          "relative flex-1 min-h-0 overflow-clip",
          modeEnterTick > 0 &&
            "animate-[charterm-mode-enter_240ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
        )}
      >
        <div
          ref={scrollContainerRef}
          onScroll={checkScrollOverflow}
          aria-hidden={!isCockpitSpace || undefined}
          inert={!isCockpitSpace ? true : undefined}
          style={{
            transform: `translate3d(${cockpitIdx === activeSpaceIndex ? 0 : cockpitIdx < activeSpaceIndex ? -24 : 24}px, 0, 0)`,
          }}
          onTransitionEnd={(e) => {
            if (isCockpitSpace && e.target === e.currentTarget && e.propertyName === "transform") {
              settleSpaceTransition();
            }
          }}
          className={cn(
            "absolute inset-y-0 left-0 w-full xl:w-[21.125rem] 2xl:w-[22.625rem] overflow-y-auto overflow-x-hidden pb-6 overscroll-contain touch-pan-y scrollbar-thin flex flex-col divide-y divide-border/70 [contain:layout_style_paint]",
            "transition-[transform,opacity] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            isSpaceTransitioning && "will-change-[transform,opacity]",
            isCockpitSpace
              ? "opacity-100 pointer-events-auto duration-[280ms] delay-[30ms]"
              : "opacity-0 pointer-events-none duration-[180ms] delay-0",
          )}
        >
          {/* Bay 01: Account & Capital Cockpit */}
          {exness ? (
            exnessAccount ? (
              <AccountCockpitCard
                account={exnessAccount}
                risk={null}
                firmLabel={exnessFirmLabel}
                metaLabel={exnessMetaLabel}
                headerAction={<ExnessAccountHeaderAction />}
                consoleBadges={exnessBadges}
              />
            ) : (
              <p role="status" className="p-3 text-caption text-warn">
                {exness.offline
                  ? isVi ? "Mất kết nối máy chủ Exness" : "Exness server offline"
                  : isVi ? "Đang tải…" : "Loading…"}
              </p>
            )
          ) : demo && !account ? <p role="status" className="p-3 text-caption text-warn">{demo.offline ? (isVi ? "Mất kết nối máy chủ demo" : "Demo server offline") : (isVi ? "Đang tải…" : "Loading…")}</p> :
            <AccountCockpitCard account={account} risk={risk ?? null} provider={activeProvider} />}

          {/* Bay 02: Challenge & Drawdown Radar (Khiên Ngày & Khiên Tổng) */}
          {exness ? <ExnessMeters /> : demo ? <DemoMeters /> : <ChallengeMeters risk={risk ?? null} />}

          {/* Bay 03: Session & ICT Killzone Cockpit (24H Radar + 4-Switch Matrix) */}
          <SessionCockpitCard sessionData={sessionData} now={now} />

          {/* Bay 04: Upcoming Economic News & Prop Firm Lockout Radar */}
          <NewsRadarCard
            events={events}
            highImpactCount={highImpactCount}
            now={now}
            impacts={filterState.impacts}
          />
        </div>

        {isProprAccount && (hasOpenedPropr || isProprSpace) && (
          <div
            aria-hidden={!isProprSpace || undefined}
            inert={!isProprSpace ? true : undefined}
            style={{
              transform: `translate3d(${proprIdx === activeSpaceIndex ? 0 : proprIdx < activeSpaceIndex ? -24 : 24}px, 0, 0)`,
            }}
            onTransitionEnd={(e) => {
              if (isProprSpace && e.target === e.currentTarget && e.propertyName === "transform") {
                settleSpaceTransition();
              }
            }}
            className={cn(
              "absolute inset-y-0 left-0 w-full xl:w-[21.125rem] 2xl:w-[22.625rem] flex flex-col overflow-clip [contain:layout_style_paint]",
              "transition-[transform,opacity] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              isSpaceTransitioning && "will-change-[transform,opacity]",
              isProprSpace && proprLayerReady
                ? "opacity-100 pointer-events-auto duration-[280ms] delay-[30ms]"
                : "opacity-0 pointer-events-none duration-[180ms] delay-0",
            )}
          >
            {exness ? <ExnessOrderSpace symbol={symbol ?? "XAUUSD"} /> : demo ? <DemoOrderSpace/> : <ProprOrderSpace
              symbol={symbol ?? "XAUUSD"}
              account={account}
              risk={risk ?? null}
              proprSnapshot={proprSnapshot}
              onRefreshPropr={onRefreshPropr}
              active={active && isProprSpace}
              attachedSignalId={activeAttachedSignalId}
              attachedDirection={activeAttachedSignalId ? attachedSignal?.direction : undefined}
              onSignalConsumed={handleSignalConsumed}
            />}
          </div>
        )}

        {(hasOpenedChat || isChatSpace) && (
          <div
            data-testid="cockpit-chat-panel"
            aria-hidden={!isChatSpace || undefined}
            inert={!isChatSpace ? true : undefined}
            style={{
              transform: `translate3d(${chatIdx === activeSpaceIndex ? 0 : chatIdx < activeSpaceIndex ? -24 : 24}px, 0, 0)`,
            }}
            onTransitionEnd={(e) => {
              if (isChatSpace && e.target === e.currentTarget && e.propertyName === "transform") {
                settleSpaceTransition();
              }
            }}
            className={cn(
              "absolute inset-y-0 left-0 w-full xl:w-[26.625rem] 2xl:w-[28.625rem] flex flex-col min-h-0 overflow-hidden select-text [contain:layout_style_paint]",
              "transition-[transform,opacity] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              isSpaceTransitioning && "will-change-[transform,opacity]",
              isChatSpace && chatLayerReady
                ? "opacity-100 pointer-events-auto duration-[280ms] delay-[30ms]"
                : "opacity-0 pointer-events-none duration-[180ms] delay-0",
            )}
          >
            <Suspense fallback={<ChatLoading />}>
              <LazyCockpitChat embedInDesk />
            </Suspense>
          </div>
        )}
      </div>

      {/* 3. Subtle scroll indicator hairline (cockpit mode only) */}
      <div
        className={cn(
          "absolute bottom-0 inset-x-0 h-4 pointer-events-none bg-card/85 border-t border-border/60 transition-opacity duration-200 z-10 flex items-center justify-center",
          hasMoreBelow && isCockpitSpace
            ? "opacity-100"
            : "opacity-0",
        )}
        aria-hidden="true"
      >
        <span className="w-7 h-0.5 rounded-full bg-border-strong/80" />
      </div>
    </div>
  );
}

export const ContextRail = memo(ContextRailImpl);
