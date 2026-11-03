"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRightIcon, ShieldCheckIcon } from "lucide-react";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse, DeskSessionResponse } from "@/lib/desk";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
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
} from "./context-rail/index";

export type ContextRailProps = {
  className?: string;
  risk?: RiskGuardCalculation | null;
  symbol?: string;
  timeframe?: string;
  onCollapse?: () => void;
};

export function ContextRail({
  className,
  risk,
  symbol,
  timeframe,
  onCollapse,
}: ContextRailProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  // Live clock state updated every 10 seconds for real-time countdown
  const [now, setNow] = useState<Date>(() => new Date());
  const [filterState, setFilterState] = useState<CalendarFilterState>(
    DEFAULT_CALENDAR_FILTER_STATE,
  );

  useEffect(() => {
    setFilterState(loadCalendarFilterState());
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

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

  // Fetch today's economic events based on persistent calendar filter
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

  // Fetch real-time Forex market session & killzones
  const { data: sessionData } = useDeskFetch<DeskSessionResponse>(
    "/api/desk/session",
    { refreshIntervalMs: 30_000 },
  );

  // Fetch MT5 live account stats
  const [account, setAccount] = useState<Mt5AccountSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadAccount() {
      try {
        const res = await fetch("/api/mt5/account");
        if (res.ok) {
          const json = await res.json();
          if (!cancelled && json.account) {
            setAccount(json.account);
          }
        }
      } catch {
        // Quiet fallback
      }
    }
    loadAccount();
    const interval = setInterval(loadAccount, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkScrollOverflow = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const hasMore = el.scrollHeight - el.scrollTop - el.clientHeight > 10;
    setHasMoreBelow(hasMore);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    checkScrollOverflow();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        checkScrollOverflow();
      });
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [checkScrollOverflow, account, risk, sessionData, events]);

  return (
    <div
      className={cn(
        "liquid-glass-panel relative flex flex-col w-full h-full max-h-full rounded-2xl overflow-hidden select-none z-20 shadow-[var(--glass-hairline-specular),var(--glass-shadow-elevated)] border border-border/60",
        className,
      )}
      aria-label="Tactical Trading Cockpit Sidebar"
    >
      {/* 1. Fixed Pinned Cockpit Header with Collapse Button */}
      <div className="flex items-center justify-between h-9 px-3 border-b border-border/40 shrink-0 bg-card/40 backdrop-blur-md">
        <div className="flex items-center gap-1.5 text-foreground font-mono font-bold text-[12px] uppercase tracking-wider">
          <ShieldCheckIcon className="size-3.5 text-primary shrink-0" />
          <span>{isVi ? "Thanh Ngữ Cảnh" : "Trading Cockpit"}</span>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            className="flex items-center justify-center size-6 rounded-md hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title={
              isVi
                ? "Thu gọn thanh bên (Ctrl+B)"
                : "Collapse sidebar (Ctrl+B)"
            }
            aria-label={isVi ? "Thu gọn thanh bên" : "Collapse sidebar"}
          >
            <ChevronRightIcon className="size-4" />
          </button>
        )}
      </div>

      {/* 2. Scrollable Body with symmetric padding and clean bottom breathing room */}
      <div
        ref={scrollContainerRef}
        onScroll={checkScrollOverflow}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2 flex flex-col gap-2 pb-3 overscroll-contain touch-pan-y scrollbar-thin [scrollbar-color:color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-muted-foreground/35 hover:[&::-webkit-scrollbar-thumb]:bg-primary/80 active:[&::-webkit-scrollbar-thumb]:bg-primary [&::-webkit-scrollbar-thumb]:rounded-full"
      >
        {/* 1. Account & Capital Cockpit */}
        <AccountCockpitCard account={account} risk={risk ?? null} />

        {/* 2. Challenge & Drawdown Radar (Khiên Ngày & Khiên Tổng) */}
        <ChallengeMeters risk={risk ?? null} />

        {/* 3. Session & ICT Killzone Cockpit (4-Pill Matrix & Countdown) */}
        <SessionCockpitCard sessionData={sessionData} now={now} />

        {/* 4. Upcoming Economic News & Prop Firm Lockout Radar */}
        <NewsRadarCard
          events={events}
          highImpactCount={highImpactCount}
          now={now}
          impacts={filterState.impacts}
        />
      </div>

      {/* 3. Subtle bottom gradient glow indicating content below */}
      <div
        className={cn(
          "absolute bottom-0 inset-x-0 h-6 pointer-events-none bg-gradient-to-t from-card/90 via-card/40 to-transparent transition-opacity duration-200 z-10 flex items-end justify-center pb-1",
          hasMoreBelow ? "opacity-100" : "opacity-0",
        )}
        aria-hidden="true"
      >
        <span className="w-8 h-0.5 rounded-full bg-primary/40" />
      </div>
    </div>
  );
}
