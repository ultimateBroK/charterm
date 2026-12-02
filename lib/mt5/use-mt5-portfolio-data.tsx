"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { publishMt5ConnectionSnapshot } from "@/lib/mt5/use-mt5-connection";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { calculateRiskGuard, type RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { useRiskGuardConfig } from "@/hooks/use-risk-guard-config";
import { getJournalEntries, type TradeJournalEntry } from "@/lib/desk/trade-journal-storage";
import {
  analyzeBehavioralBiases,
  SAMPLE_BEHAVIORAL_JOURNAL,
  SAMPLE_BEHAVIORAL_TRADES,
  type BehavioralAuditReport,
} from "@/lib/desk/behavioral-bias-engine";
import type { MarketCounterfactualOutcome } from "@/lib/desk/market-counterfactual";
import { useI18n } from "@/lib/i18n";

const MCP_STORAGE_KEY = "charterm:mt5-mcp-config";
const LEGACY_MCP_STORAGE_KEY = "chat-lab:mt5-mcp-config";
const TG_STORAGE_KEY = "charterm:telegram-config";
const LEGACY_TG_STORAGE_KEY = "chat-lab:telegram-config";

function isSameAccount(a: Mt5AccountSummary, b: Mt5AccountSummary): boolean {
  return (
    a.login === b.login &&
    a.server === b.server &&
    a.currency === b.currency &&
    a.leverage === b.leverage &&
    a.balance === b.balance &&
    a.equity === b.equity &&
    a.floatingProfit === b.floatingProfit &&
    a.margin === b.margin &&
    a.freeMargin === b.freeMargin &&
    a.marginLevel === b.marginLevel &&
    a.initialBalance === b.initialBalance &&
    a.totalRealizedProfit === b.totalRealizedProfit &&
    a.dailyStartingEquity === b.dailyStartingEquity &&
    a.isLive === b.isLive &&
    a.broker === b.broker &&
    a.name === b.name
  );
}

function isSamePositions(a: Mt5Position[], b: Mt5Position[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const p1 = a[i];
    const p2 = b[i];
    if (
      p1.ticket !== p2.ticket ||
      p1.symbol !== p2.symbol ||
      p1.type !== p2.type ||
      p1.volume !== p2.volume ||
      p1.profit !== p2.profit ||
      p1.swap !== p2.swap ||
      p1.commission !== p2.commission ||
      p1.openPrice !== p2.openPrice ||
      p1.currentPrice !== p2.currentPrice ||
      p1.sl !== p2.sl ||
      p1.tp !== p2.tp
    ) {
      return false;
    }
  }
  return true;
}

function isSameHistory(a: Mt5HistoryTrade[], b: Mt5HistoryTrade[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const h1 = a[i];
    const h2 = b[i];
    if (
      h1.ticket !== h2.ticket ||
      h1.profit !== h2.profit ||
      h1.closeTime !== h2.closeTime ||
      h1.commission !== h2.commission ||
      h1.swap !== h2.swap
    ) {
      return false;
    }
  }
  return true;
}

export type PortfolioMt5ContextValue = {
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  source: string;
  serverOffsetHours?: number;
  connected: boolean;
  isLiveConnected: boolean;
  loading: boolean;
  autoRefreshSec: number;
  setAutoRefreshSec: (sec: number) => void;
  refresh: (silent?: boolean) => Promise<void>;
  journalEntries: Record<number, TradeJournalEntry>;
  reloadJournal: () => void;
  setJournalEntryLocal: (ticket: number, entry: TradeJournalEntry) => void;
  counterfactualMap: Record<number, MarketCounterfactualOutcome>;
  mergeCounterfactuals: (updates: Record<number, MarketCounterfactualOutcome>) => void;
  verifyingCounterfactuals: boolean;
  unverifiableTickets: number[];
  verifyCounterfactuals: (forceRefresh?: boolean) => Promise<void>;
  risk: RiskGuardCalculation;
  biasReport: BehavioralAuditReport;
};

const PortfolioMt5Context = createContext<PortfolioMt5ContextValue | null>(null);

/**
 * Provides shared MT5 account, positions, history, risk guard, and journal state
 * across all /portfolio surfaces so AccountSpine and active views stay in sync.
 */
export function PortfolioMt5Provider({ children }: { children: React.ReactNode }) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [account, setAccount] = useState<Mt5AccountSummary>(MOCK_DEMO_ACCOUNT);
  const [positions, setPositions] = useState<Mt5Position[]>(MOCK_DEMO_POSITIONS);
  const [history, setHistory] = useState<Mt5HistoryTrade[]>(MOCK_DEMO_HISTORY);
  const [source, setSource] = useState<string>("demo");
  const [serverOffsetHours, setServerOffsetHours] = useState<number | undefined>(undefined);
  const [connected, setConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [consecutiveErrors, setConsecutiveErrors] = useState<number>(0);

  const [journalEntries, setJournalEntries] = useState<Record<number, TradeJournalEntry>>({});
  const [counterfactualMap, setCounterfactualMap] = useState<Record<number, MarketCounterfactualOutcome>>({});
  const [verifyingCounterfactuals, setVerifyingCounterfactuals] = useState<boolean>(false);
  const [unverifiableTickets, setUnverifiableTickets] = useState<number[]>([]);

  const counterfactualMapRef = useRef(counterfactualMap);
  counterfactualMapRef.current = counterfactualMap;
  const unverifiableTicketsRef = useRef(unverifiableTickets);
  unverifiableTicketsRef.current = unverifiableTickets;
  const historyRef = useRef(history);
  historyRef.current = history;
  const serverOffsetHoursRef = useRef(serverOffsetHours);
  serverOffsetHoursRef.current = serverOffsetHours;
  const verifyingCounterfactualsRef = useRef(false);
  const lastHydratedSignatureRef = useRef<string>("");

  const mergeCounterfactuals = useCallback((updates: Record<number, MarketCounterfactualOutcome>) => {
    setCounterfactualMap((prev) => {
      let changed = false;
      for (const [k, cf] of Object.entries(updates)) {
        const ticket = Number(k);
        const existing = prev[ticket];
        if (
          !existing ||
          existing.outcome !== cf.outcome ||
          existing.verdict !== cf.verdict ||
          existing.shadowPnl !== cf.shadowPnl ||
          existing.shadowExitPrice !== cf.shadowExitPrice
        ) {
          changed = true;
          break;
        }
      }
      return changed ? { ...prev, ...updates } : prev;
    });
  }, []);

  const verifyCounterfactuals = useCallback(
    async (forceRefresh = false, signal?: AbortSignal) => {
      if (verifyingCounterfactualsRef.current) return;
      const currentHistory = historyRef.current;
      if (currentHistory.length === 0) return;

      const unverifiableSet = new Set(unverifiableTicketsRef.current);
      const targets = forceRefresh
        ? currentHistory
        : currentHistory.filter(
            (t) => !counterfactualMapRef.current[t.ticket] && !unverifiableSet.has(t.ticket)
          );

      if (targets.length === 0) return;

      if (forceRefresh) {
        setUnverifiableTickets([]);
      }

      verifyingCounterfactualsRef.current = true;
      setVerifyingCounterfactuals(true);
      try {
        const res = await fetch("/api/mt5/shadow-counterfactuals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trades: targets,
            serverOffsetHours: serverOffsetHoursRef.current,
            forceRefresh,
          }),
          signal,
        });
        if (!res.ok || signal?.aborted) return;
        const data = await res.json();
        if (signal?.aborted || !data?.success) return;

        if (data.counterfactuals && typeof data.counterfactuals === "object") {
          mergeCounterfactuals(data.counterfactuals as Record<number, MarketCounterfactualOutcome>);
        }
        if (Array.isArray(data.unverifiableTickets)) {
          setUnverifiableTickets((prev) => {
            const next = forceRefresh ? new Set<number>() : new Set(prev);
            for (const ticket of data.unverifiableTickets) {
              const num = Number(ticket);
              if (Number.isFinite(num)) next.add(num);
            }
            return Array.from(next);
          });
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      } finally {
        verifyingCounterfactualsRef.current = false;
        setVerifyingCounterfactuals(false);
      }
    },
    [mergeCounterfactuals]
  );

  const { autoRefreshSec, setAutoRefreshSec: setStoredRefreshSec, refreshIntervalMs } = useMt5AutoRefresh();
  const autoRefreshSecRef = useRef(autoRefreshSec);
  autoRefreshSecRef.current = autoRefreshSec;

  const reloadJournal = useCallback(() => {
    setJournalEntries(getJournalEntries());
  }, []);

  const setJournalEntryLocal = useCallback((ticket: number, entry: TradeJournalEntry) => {
    setJournalEntries((prev) => ({ ...prev, [ticket]: entry }));
  }, []);

  useEffect(() => {
    reloadJournal();
    const handleUpdate = () => reloadJournal();
    window.addEventListener("trade-journal-updated", handleUpdate);
    return () => window.removeEventListener("trade-journal-updated", handleUpdate);
  }, [reloadJournal]);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      let endpoint = "http://127.0.0.1:22346/mcp";
      let apiKey = "";
      try {
        const savedMcp = getMigratedLocalStorageItem(MCP_STORAGE_KEY, LEGACY_MCP_STORAGE_KEY);
        if (savedMcp) {
          const parsed = JSON.parse(savedMcp);
          if (parsed.endpoint) endpoint = parsed.endpoint;
          if (parsed.apiKey) apiKey = parsed.apiKey;
        }
      } catch {
        // ignore storage parse error
      }

      let tgStr = "";
      try {
        const savedTg = getMigratedLocalStorageItem(TG_STORAGE_KEY, LEGACY_TG_STORAGE_KEY);
        if (savedTg) tgStr = savedTg;
      } catch {
        // ignore storage error
      }

      const url = new URL("/api/mt5/account", window.location.href);
      url.searchParams.set("mcpEndpoint", endpoint);
      if (!silent) {
        url.searchParams.set("autoRefreshSec", String(autoRefreshSecRef.current));
        url.searchParams.set("forceDetect", "1");
      }

      const headers: Record<string, string> = {};
      if (apiKey) headers["x-mcp-api-key"] = apiKey;
      if (tgStr) headers["x-telegram-config"] = tgStr;

      const reqStart = typeof performance !== "undefined" ? performance.now() : 0;
      const res = await fetch(url.toString(), { headers });
      const elapsed =
        typeof performance !== "undefined"
          ? Math.max(0, Math.round(performance.now() - reqStart))
          : undefined;
      const data = await res.json();

      if (data.success && data.account) {
        publishMt5ConnectionSnapshot({
          isConnected: data.connected !== false,
          pingMs: elapsed,
          account: data.account,
        });
        const nextPositions = Array.isArray(data.positions) ? data.positions : [];
        const nextHistory = Array.isArray(data.history) ? data.history : [];
        setAccount((prev) => (isSameAccount(prev, data.account) ? prev : data.account));
        setPositions((prev) => (isSamePositions(prev, nextPositions) ? prev : nextPositions));
        setHistory((prev) => (isSameHistory(prev, nextHistory) ? prev : nextHistory));
        if (typeof data.serverOffsetHours === "number" && Number.isFinite(data.serverOffsetHours)) {
          setServerOffsetHours((prev) => (prev === data.serverOffsetHours ? prev : data.serverOffsetHours));
        }
        setConnected((prev) => (prev === Boolean(data.connected) ? prev : Boolean(data.connected)));
        const nextSource = data.connected === false ? "disconnected" : data.source || "cached";
        setSource((prev) => (prev === nextSource ? prev : nextSource));
        setConsecutiveErrors((prev) => (prev === 0 ? prev : 0));
      } else if (data.connected === false) {
        publishMt5ConnectionSnapshot({
          isConnected: false,
          pingMs: undefined,
          account: null,
        });
        setConnected(false);
        setConsecutiveErrors((prev) => {
          const next = prev + 1;
          if (next >= 2) setSource("disconnected");
          return next;
        });
      }
    } catch {
      publishMt5ConnectionSnapshot({
        isConnected: false,
        pingMs: undefined,
        account: null,
      });
      setConsecutiveErrors((prev) => {
        const next = prev + 1;
        if (next >= 2) setSource("disconnected");
        return next;
      });
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const setAutoRefreshSec = useCallback(
    (sec: number) => {
      autoRefreshSecRef.current = sec;
      setStoredRefreshSec(sec);
      if (sec > 0) {
        refresh(true);
      }
    },
    [setStoredRefreshSec, refresh]
  );

  useEffect(() => {
    refresh(false);
  }, [refresh]);

  useEffect(() => {
    if (autoRefreshSec === 0) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      refresh(true);
    }, refreshIntervalMs);
    const onVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        refresh(true);
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
  }, [autoRefreshSec, refreshIntervalMs, refresh]);

  const { config: riskConfig } = useRiskGuardConfig(account);

  const risk = useMemo(
    () => calculateRiskGuard(account, history, positions, riskConfig, isVi ? "vi" : "en"),
    [account, history, positions, riskConfig, isVi]
  );

  const biasReport = useMemo(() => {
    const activeTrades = history.length > 0 ? history : SAMPLE_BEHAVIORAL_TRADES;
    const activeEntries = history.length > 0 ? journalEntries : SAMPLE_BEHAVIORAL_JOURNAL;
    return analyzeBehavioralBiases(activeTrades, activeEntries, counterfactualMap, serverOffsetHours);
  }, [history, journalEntries, counterfactualMap, serverOffsetHours]);

  const isLiveConnected = source === "mt5-mcp" || source === "live";

  useEffect(() => {
    if (!isLiveConnected || history.length === 0) return;
    const unverifiableSet = new Set(unverifiableTickets);
    const pendingTickets = history
      .filter((t) => !counterfactualMap[t.ticket] && !unverifiableSet.has(t.ticket))
      .map((t) => t.ticket)
      .sort((a, b) => a - b);

    if (pendingTickets.length === 0) return;

    const sig = pendingTickets.join(",");
    if (sig === lastHydratedSignatureRef.current) return;
    lastHydratedSignatureRef.current = sig;

    const controller = new AbortController();
    let completed = false;
    void verifyCounterfactuals(false, controller.signal).finally(() => {
      completed = true;
    });
    return () => {
      controller.abort();
      if (!completed && lastHydratedSignatureRef.current === sig) {
        lastHydratedSignatureRef.current = "";
      }
    };
  }, [isLiveConnected, history, counterfactualMap, unverifiableTickets, verifyCounterfactuals]);

  const value = useMemo<PortfolioMt5ContextValue>(
    () => ({
      account,
      positions,
      history,
      source,
      serverOffsetHours,
      connected,
      isLiveConnected,
      loading,
      autoRefreshSec,
      setAutoRefreshSec,
      refresh,
      journalEntries,
      reloadJournal,
      setJournalEntryLocal,
      counterfactualMap,
      mergeCounterfactuals,
      verifyingCounterfactuals,
      unverifiableTickets,
      verifyCounterfactuals,
      risk,
      biasReport,
    }),
    [
      account,
      positions,
      history,
      source,
      serverOffsetHours,
      connected,
      isLiveConnected,
      loading,
      autoRefreshSec,
      setAutoRefreshSec,
      refresh,
      journalEntries,
      reloadJournal,
      setJournalEntryLocal,
      counterfactualMap,
      mergeCounterfactuals,
      verifyingCounterfactuals,
      unverifiableTickets,
      verifyCounterfactuals,
      risk,
      biasReport,
    ]
  );

  return <PortfolioMt5Context.Provider value={value}>{children}</PortfolioMt5Context.Provider>;
}

/**
 * Returns shared portfolio MT5 state if inside PortfolioMt5Provider, or null when mounted standalone.
 */
export function useOptionalPortfolioMt5Data(): PortfolioMt5ContextValue | null {
  return useContext(PortfolioMt5Context);
}
