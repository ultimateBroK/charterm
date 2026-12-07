"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeftRightIcon, ChevronRightIcon, ShieldCheckIcon } from "lucide-react";
import { useDeskFetch, useDeskSessionQuery } from "@/hooks/use-desk-fetch";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import type { ProprPortfolioSnapshot } from "@/lib/propr/types";
import { useI18n } from "@/lib/i18n";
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

  const handleSpaceChange = useCallback(
    (next: string) => {
      if (next !== "cockpit" && next !== "propr") return;
      setActiveSpace(next);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(COCKPIT_SPACE_STORAGE_KEY, next);
        } catch {
          /* ignore */
        }
      }
    },
    [],
  );

  const effectiveSpace: CockpitSpace = isProprAccount ? activeSpace : "cockpit";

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

  const shouldReduceMotion = useReducedMotion();
  const statusLedClass =
    risk?.overallStatus === "danger"
      ? "bg-bear animate-pulse"
      : risk?.overallStatus === "warning"
        ? "bg-warn"
        : risk?.overallStatus === "safe"
          ? "bg-bull"
          : "bg-primary";

  const isProprSpace = effectiveSpace === "propr" && isProprAccount;
  const headerTitle = isProprSpace
    ? isVi
      ? "Vào Lệnh Propr"
      : "Propr Order"
    : isVi
      ? "Thanh Ngữ Cảnh"
      : "Trading Cockpit";
  const toggleLabel =
    effectiveSpace === "propr"
      ? isVi
        ? "Tổng quan"
        : "Cockpit"
      : isVi
        ? "Vào lệnh"
        : "Order";

  return (
    <div
      className={cn(
        "relative flex flex-col w-full h-full max-h-full rounded-xl overflow-hidden select-none z-20 bg-card border border-border",
        className,
      )}
      aria-label="Tactical Trading Cockpit Sidebar"
    >
      {/* 1. Master Flight Deck Header Bezel */}
      <div className="flex items-center justify-between gap-2 h-9 px-2.5 border-b border-border-subtle shrink-0 bg-background/40">
        <div className="flex items-center gap-1.5 min-w-0 text-foreground font-sans font-semibold text-xs uppercase tracking-wider">
          <span
            className={cn("size-1.5 rounded-full shrink-0", statusLedClass)}
            aria-hidden="true"
          />
          <ShieldCheckIcon className="size-3.5 text-primary shrink-0" />
          <div className="relative overflow-hidden min-w-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isProprSpace ? "propr" : "cockpit"}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="block truncate"
              >
                {headerTitle}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isProprAccount && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              data-slot="cockpit-space-toggle"
              aria-pressed={effectiveSpace === "propr"}
              onClick={() =>
                handleSpaceChange(effectiveSpace === "propr" ? "cockpit" : "propr")
              }
              title={
                effectiveSpace === "propr"
                  ? isVi
                    ? "Quay lại Tổng quan Cockpit"
                    : "Switch to Telemetry Cockpit"
                  : isVi
                    ? "Chuyển sang không gian Vào lệnh Propr"
                    : "Switch to Propr Order space"
              }
              className={cn(
                "group relative h-6 px-2 gap-1.5 text-[10px] font-semibold tracking-tight overflow-hidden",
                "transition-[color,background-color,border-color,box-shadow,transform] duration-200 active:scale-95",
                effectiveSpace === "propr"
                  ? "border-primary/40 bg-primary/12 text-primary hover:bg-primary/20 shadow-[0_0_12px_-4px_var(--primary)]"
                  : "border-bull/40 bg-bull/12 text-bull hover:bg-bull/20 shadow-[0_0_12px_-4px_var(--bull)]",
              )}
            >
              <motion.span
                animate={{ rotate: effectiveSpace === "propr" ? 180 : 0 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 420, damping: 28 }
                }
                className="inline-flex items-center justify-center shrink-0"
              >
                <ArrowLeftRightIcon className="size-3 transition-transform duration-150 group-hover:scale-110" />
              </motion.span>
              <span className="relative inline-flex items-center overflow-hidden min-w-[38px] justify-center">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={effectiveSpace}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.16,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="inline-block whitespace-nowrap"
                  >
                    {toggleLabel}
                  </motion.span>
                </AnimatePresence>
              </span>
            </Button>
          )}
          {onCollapse && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onCollapse}
              className="group size-6 text-muted-foreground active:scale-95 transition-[color,background-color,transform] duration-150"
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

      {/* 2. Scrollable Instrument Bays (cockpit) or Flexible Docked Layout (propr) */}
      <div
        ref={scrollContainerRef}
        onScroll={checkScrollOverflow}
        className={cn(
          "flex-1 min-h-0 flex flex-col overflow-x-hidden",
          isProprSpace
            ? "overflow-hidden"
            : "overflow-y-auto pb-2 overscroll-contain touch-pan-y scrollbar-thin [scrollbar-color:color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-muted-foreground/35 hover:[&::-webkit-scrollbar-thumb]:bg-primary/80 active:[&::-webkit-scrollbar-thumb]:bg-primary [&::-webkit-scrollbar-thumb]:rounded-full divide-y divide-border-subtle",
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isProprSpace ? (
            <motion.div
              key="space-propr"
              initial={shouldReduceMotion ? false : { opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -10 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 min-h-0 flex flex-col"
            >
              <ProprOrderSpace
                symbol={symbol ?? "XAUUSD"}
                account={account}
                risk={risk ?? null}
                proprSnapshot={proprSnapshot}
                onRefreshPropr={onRefreshPropr}
              />
            </motion.div>
          ) : (
            <motion.div
              key="space-cockpit"
              initial={shouldReduceMotion ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col divide-y divide-border-subtle"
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 3. Subtle bottom gradient glow indicating content below (cockpit mode only) */}
      <div
        className={cn(
          "absolute bottom-0 inset-x-0 h-6 pointer-events-none bg-gradient-to-t from-card/90 via-card/40 to-transparent transition-opacity duration-200 z-10 flex items-end justify-center pb-1",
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
