"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronRightIcon, ShieldCheckIcon } from "lucide-react";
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

const COCKPIT_SPACE_STORAGE_KEY = "charterm:cockpit-space";

export type CockpitSpace = "cockpit" | "propr";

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
  const conn = useMt5Connection();
  const account = propAccount !== undefined ? propAccount : conn.account;
  const activeProvider = propProvider ?? conn.provider;
  const isProprAccount =
    activeProvider === "propr" ||
    Boolean(account?.broker?.toLowerCase().includes("propr"));

  const [activeSpace, setActiveSpace] = useState<CockpitSpace>(defaultSpace);

  useEffect(() => {
    if (!isProprAccount) {
      setActiveSpace("cockpit");
      return;
    }
    try {
      const saved = localStorage.getItem(COCKPIT_SPACE_STORAGE_KEY);
      if (saved === "cockpit" || saved === "propr") {
        setActiveSpace(saved);
      }
    } catch {
      /* ignore */
    }
  }, [isProprAccount]);

  const effectiveSpace: CockpitSpace = isProprAccount ? activeSpace : "cockpit";
  const isProprSpace = effectiveSpace === "propr" && isProprAccount;
  const [hasOpenedPropr, setHasOpenedPropr] = useState<boolean>(isProprSpace);
  const [proprLayerReady, setProprLayerReady] = useState<boolean>(isProprSpace);
  const [isSpaceTransitioning, setIsSpaceTransitioning] = useState<boolean>(false);
  const [attachedSignal, setAttachedSignal] = useState<{ id: string; symbol: string; direction: PrepareSignalOrderDetail["direction"] } | null>(null);
  const spaceSettleTimerRef = useRef<number | null>(null);
  const cockpitTabRef = useRef<HTMLButtonElement>(null);
  const proprTabRef = useRef<HTMLButtonElement>(null);

  const settleSpaceTransition = useCallback(() => {
    if (spaceSettleTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(spaceSettleTimerRef.current);
      spaceSettleTimerRef.current = null;
    }
    setIsSpaceTransitioning(false);
  }, []);

  const handleSpaceChange = useCallback(
    (next: string) => {
      if (next !== "cockpit" && next !== "propr") return;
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
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(COCKPIT_SPACE_STORAGE_KEY, next);
        } catch {
          /* ignore */
        }
      }
    },
    [effectiveSpace, settleSpaceTransition],
  );

  const handleSpaceTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "ArrowRight" || e.key === "End") {
        e.preventDefault();
        handleSpaceChange("propr");
        proprTabRef.current?.focus();
      } else if (e.key === "ArrowLeft" || e.key === "Home") {
        e.preventDefault();
        handleSpaceChange("cockpit");
        cockpitTabRef.current?.focus();
      }
    },
    [handleSpaceChange],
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

  const statusLedClass =
    risk?.overallStatus === "danger"
      ? "bg-bear"
      : risk?.overallStatus === "warning"
        ? "bg-warn"
        : risk?.overallStatus === "safe"
          ? "bg-bull"
          : "bg-primary";

  const proprTitle = isVi ? "Vào Lệnh Propr" : "Propr Order";
  const cockpitTitle = isVi ? "Thanh Ngữ Cảnh" : "Trading Cockpit";
  const toCockpitLabel = isVi ? "Tổng quan" : "Cockpit";
  const toOrderLabel = isVi ? "Vào lệnh" : "Order";

  return (
    <div
      className={cn(
        "relative flex flex-col w-full h-full max-h-full rounded-xl overflow-hidden select-none z-20",
        FROSTED_COCKPIT_ISLAND,
        className,
      )}
      aria-label="Tactical Trading Cockpit Sidebar"
    >
      {/* 1. Master Flight Deck Header Bezel */}
      <div className={cn("flex items-center justify-between gap-1.5 h-9 px-2.5 border-b border-border/70 dark:border-white/[0.08] shrink-0", FROSTED_PANEL_CHROME)}>
        <div className="flex flex-1 items-center gap-1.5 min-w-0 text-foreground font-sans font-semibold text-micro uppercase">
          <span
            className={cn("size-1.5 rounded-full shrink-0", statusLedClass)}
            aria-hidden="true"
          />
          <ShieldCheckIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <div className="relative flex-1 overflow-hidden min-w-0 h-4 flex items-center">
            <span
              aria-hidden={isProprSpace}
              style={{
                transform: isProprSpace
                  ? "translate3d(-10px, 0, 0)"
                  : "translate3d(0px, 0, 0)",
              }}
              className={cn(
                "block truncate transition-[opacity,transform] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                isProprSpace
                  ? "opacity-0 pointer-events-none"
                  : "opacity-100",
              )}
            >
              {cockpitTitle}
            </span>
            <span
              aria-hidden={!isProprSpace}
              style={{
                transform: isProprSpace
                  ? "translate3d(0px, 0, 0)"
                  : "translate3d(10px, 0, 0)",
              }}
              className={cn(
                "absolute inset-0 flex items-center truncate transition-[opacity,transform] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                isProprSpace
                  ? "opacity-100"
                  : "opacity-0 pointer-events-none",
              )}
            >
              {proprTitle}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isProprAccount && (
            <div
              role="tablist"
              aria-label={isVi ? "Chuyển không gian Cockpit" : "Switch Cockpit space"}
              data-slot="cockpit-space-toggle"
              onKeyDown={handleSpaceTabKeyDown}
              className={cn(
                "relative grid grid-cols-2 items-center h-[1.625rem] min-w-[6.75rem] w-auto p-[2px] rounded-lg select-none overflow-hidden shrink-0",
                FROSTED_PANEL_SUBCARD,
              )}
            >
              {/* GPU-composited sliding selector pill */}
              <span
                aria-hidden="true"
                style={{
                  transform: isProprSpace
                    ? "translate3d(100%, 0, 0)"
                    : "translate3d(0%, 0, 0)",
                }}
                className={cn(
                  "pointer-events-none absolute inset-y-[2px] left-[2px] w-[calc(50%-2px)] rounded-[6px] overflow-hidden",
                  "transition-[transform,border-color,box-shadow] duration-[280ms] ease-[cubic-bezier(0.22,1.14,0.36,1)] motion-reduce:transition-none",
                  "bg-card/95 dark:bg-white/[0.11] border border-border-strong/80 dark:border-white/[0.16] shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]",
                )}
              >
                <span className="absolute inset-0 bg-foreground/[0.04]" />
              </span>
              <button
                ref={cockpitTabRef}
                type="button"
                role="tab"
                aria-selected={!isProprSpace}
                tabIndex={!isProprSpace ? 0 : -1}
                onClick={() => handleSpaceChange("cockpit")}
                title={isVi ? "Tổng quan Telemetry Cockpit" : "Telemetry Cockpit Overview"}
                className={cn(
                  "relative z-10 flex items-center justify-center h-full px-1.5 rounded-[5px] text-micro leading-none tracking-tight whitespace-nowrap cursor-pointer outline-none",
                  "transition-colors duration-200 focus-visible:ring-1 focus-visible:ring-ring",
                  !isProprSpace
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                {toCockpitLabel}
              </button>
              <button
                ref={proprTabRef}
                type="button"
                role="tab"
                aria-selected={isProprSpace}
                tabIndex={isProprSpace ? 0 : -1}
                onClick={() => handleSpaceChange("propr")}
                title={isVi ? "Không gian Vào lệnh Propr" : "Propr Order Execution Space"}
                className={cn(
                  "relative z-10 flex items-center justify-center h-full px-1.5 rounded-[5px] text-micro leading-none tracking-tight whitespace-nowrap cursor-pointer outline-none",
                  "transition-colors duration-200 focus-visible:ring-1 focus-visible:ring-ring",
                  isProprSpace
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                {toOrderLabel}
              </button>
            </div>
          )}
          {onCollapse && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onCollapse}
              className="group size-6 text-muted-foreground backdrop-blur-none transition-[color,background-color] duration-150"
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
      </div>

      {/* 2. Persistent GPU-layered Spaces (cockpit <-> propr) with synchronized directional deck glide */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <div
          ref={scrollContainerRef}
          onScroll={checkScrollOverflow}
          aria-hidden={isProprSpace || undefined}
          inert={isProprSpace ? true : undefined}
          style={
            isProprAccount
              ? {
                  transform: isProprSpace
                    ? "translate3d(-100%, 0, 0) scale(0.985)"
                    : "translate3d(0%, 0, 0) scale(1)",
                }
              : undefined
          }
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === "transform") {
              settleSpaceTransition();
            }
          }}
          className={cn(
            "absolute inset-0 overflow-y-auto overflow-x-hidden pb-2 overscroll-contain touch-pan-y scrollbar-thin [scrollbar-color:color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-muted-foreground/35 hover:[&::-webkit-scrollbar-thumb]:bg-primary/80 active:[&::-webkit-scrollbar-thumb]:bg-primary [&::-webkit-scrollbar-thumb]:rounded-full flex flex-col divide-y divide-border-subtle dark:divide-white/[0.08] [contain:layout_style_paint]",
            "transition-[transform,opacity] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            isSpaceTransitioning && "will-change-[transform,opacity]",
            isProprSpace
              ? "opacity-0 pointer-events-none"
              : "opacity-100 pointer-events-auto",
          )}
        >
          {/* Bay 01: Account & Capital Cockpit */}
          <AccountCockpitCard account={account} risk={risk ?? null} provider={activeProvider} />

          {/* Bay 02: Challenge & Drawdown Radar (Khiên Ngày & Khiên Tổng) */}
          <ChallengeMeters risk={risk ?? null} />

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
              transform:
                isProprSpace && proprLayerReady
                  ? "translate3d(0%, 0, 0) scale(1)"
                  : "translate3d(100%, 0, 0) scale(0.985)",
            }}
            onTransitionEnd={(e) => {
              if (e.target === e.currentTarget && e.propertyName === "transform") {
                settleSpaceTransition();
              }
            }}
            className={cn(
              "absolute inset-0 flex flex-col overflow-hidden [contain:layout_style_paint]",
              "transition-[transform,opacity] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              isSpaceTransitioning && "will-change-[transform,opacity]",
              isProprSpace && proprLayerReady
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none",
            )}
          >
            <ProprOrderSpace
              symbol={symbol ?? "XAUUSD"}
              account={account}
              risk={risk ?? null}
              proprSnapshot={proprSnapshot}
              onRefreshPropr={onRefreshPropr}
              active={active && isProprSpace}
              attachedSignalId={activeAttachedSignalId}
              attachedDirection={activeAttachedSignalId ? attachedSignal?.direction : undefined}
              onSignalConsumed={handleSignalConsumed}
            />
          </div>
        )}
      </div>

      {/* 3. Subtle bottom gradient glow indicating content below (cockpit mode only) */}
      <div
        className={cn(
          "absolute bottom-0 inset-x-0 h-6 pointer-events-none bg-gradient-to-t from-card/85 dark:from-black/80 via-card/35 dark:via-black/30 to-transparent transition-opacity duration-200 z-10 flex items-end justify-center pb-1",
          hasMoreBelow && !isProprSpace
            ? "opacity-100"
            : "opacity-0",
        )}
        aria-hidden="true"
      >
        <span className="w-8 h-0.5 rounded-full bg-primary/40" />
      </div>
    </div>
  );
}

export const ContextRail = memo(ContextRailImpl);
