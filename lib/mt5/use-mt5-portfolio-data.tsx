"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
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
import { useI18n } from "@/lib/i18n";

const MCP_STORAGE_KEY = "charterm:mt5-mcp-config";
const LEGACY_MCP_STORAGE_KEY = "chat-lab:mt5-mcp-config";
const TG_STORAGE_KEY = "charterm:telegram-config";
const LEGACY_TG_STORAGE_KEY = "chat-lab:telegram-config";

export type PortfolioMt5ContextValue = {
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  source: string;
  connected: boolean;
  isLiveConnected: boolean;
  loading: boolean;
  autoRefreshSec: number;
  setAutoRefreshSec: (sec: number) => void;
  refresh: (silent?: boolean) => Promise<void>;
  journalEntries: Record<number, TradeJournalEntry>;
  reloadJournal: () => void;
  setJournalEntryLocal: (ticket: number, entry: TradeJournalEntry) => void;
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
  const [connected, setConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [consecutiveErrors, setConsecutiveErrors] = useState<number>(0);

  const [journalEntries, setJournalEntries] = useState<Record<number, TradeJournalEntry>>({});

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
      }

      const headers: Record<string, string> = {};
      if (apiKey) headers["x-mcp-api-key"] = apiKey;
      if (tgStr) headers["x-telegram-config"] = tgStr;

      const res = await fetch(url.toString(), { headers });
      const data = await res.json();

      if (data.success && data.account) {
        setAccount(data.account);
        setPositions(Array.isArray(data.positions) ? data.positions : []);
        setHistory(Array.isArray(data.history) ? data.history : []);
        setConnected(Boolean(data.connected));
        setSource(data.connected === false ? "disconnected" : data.source || "cached");
        setConsecutiveErrors(0);
      } else if (data.connected === false) {
        setConnected(false);
        setConsecutiveErrors((prev) => {
          const next = prev + 1;
          if (next >= 2) setSource("disconnected");
          return next;
        });
      }
    } catch {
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
      refresh(true);
    }, refreshIntervalMs);
    return () => clearInterval(timer);
  }, [autoRefreshSec, refreshIntervalMs, refresh]);

  const { config: riskConfig } = useRiskGuardConfig(account);

  const risk = useMemo(
    () => calculateRiskGuard(account, history, positions, riskConfig, isVi ? "vi" : "en"),
    [account, history, positions, riskConfig, isVi]
  );

  const biasReport = useMemo(() => {
    const activeTrades = history.length > 0 ? history : SAMPLE_BEHAVIORAL_TRADES;
    const activeEntries = history.length > 0 ? journalEntries : SAMPLE_BEHAVIORAL_JOURNAL;
    return analyzeBehavioralBiases(activeTrades, activeEntries);
  }, [history, journalEntries]);

  const isLiveConnected = source === "mt5-mcp" || source === "live";

  const value = useMemo<PortfolioMt5ContextValue>(
    () => ({
      account,
      positions,
      history,
      source,
      connected,
      isLiveConnected,
      loading,
      autoRefreshSec,
      setAutoRefreshSec,
      refresh,
      journalEntries,
      reloadJournal,
      setJournalEntryLocal,
      risk,
      biasReport,
    }),
    [
      account,
      positions,
      history,
      source,
      connected,
      isLiveConnected,
      loading,
      autoRefreshSec,
      setAutoRefreshSec,
      refresh,
      journalEntries,
      reloadJournal,
      setJournalEntryLocal,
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
