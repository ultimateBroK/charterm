"use client";

import { isMt5Enabled, mt5PreferenceLoaded, syncMt5ForTrackingMode, useMt5Enabled, useMt5PreferenceLoaded } from "@/lib/mt5/enabled";
import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import type { ExnessDeal } from "@/lib/exness/types";
import {
  adaptExnessAccount,
  adaptExnessDeals,
  adaptExnessPositions,
} from "@/components/exness/exness-dock-adapters";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { QueryClientContext } from "@tanstack/react-query";
import { PROPR_CONFIG_CHANGED, proprAccountUrl, readProprAccount } from "@/lib/propr/account-query";
import { publishMt5ConnectionSnapshot } from "@/lib/mt5/use-mt5-connection";
import { fetchMt5Account } from "@/lib/mt5/account-client";
import { calculateRiskGuard, type RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { useRiskGuardConfig } from "@/hooks/use-risk-guard-config";
import { getJournalEntries, type TradeJournalEntry } from "@/lib/desk/trade-journal-storage";
import {
  analyzeBehavioralBiases,
  type BehavioralAuditReport,
} from "@/lib/desk/behavioral-bias-engine";
import type { MarketCounterfactualOutcome } from "@/lib/desk/market-counterfactual";
import { useI18n } from "@/lib/i18n";
import {
  DEFAULT_TRACKING_ACCOUNT,
  loadLabSettings,
  sanitizeTrackingAccountPreference,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { adaptProprSnapshotToMt5 } from "@/lib/propr/mt5-adapter";
import { getProprStreamHealth, subscribeProprStream } from "@/lib/propr/stream-client";
import {
  applyProprMutationToSnapshot,
  PROPR_ORDERS_CHANGED_EVENT,
  type ProprOrdersMutationDetail,
} from "@/lib/propr/optimistic-sync";
import type {
  ProprAccountSummary,
  ProprConfigStatus,
  ProprEnvironment,
  ProprPortfolioSnapshot,
  ProprWsEvent,
} from "@/lib/propr/types";

const PROPR_MUTATION_EVENTS = new Set([
  "account.updated",
  "order.created",
  "order.updated",
  "order.cancelled",
  "order.triggered",
  "order.filled",
  "order.partially_filled",
  "position.opened",
  "position.updated",
  "position.closed",
  "position.liquidated",
  "position.take_profit.hit",
  "position.stop_loss.hit",
  "trade.created",
]);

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

export type PortfolioProviderKind = "mt5" | "propr" | "demo" | "exness";

const EMPTY_MT5_ACCOUNT: Mt5AccountSummary = {
  login: 0,
  broker: "",
  server: "",
  currency: "USD",
  name: "",
  balance: 0,
  equity: 0,
  margin: 0,
  freeMargin: 0,
  marginLevel: 0,
  floatingProfit: 0,
  leverage: 0,
  isLive: false,
  initialBalance: 0,
  totalRealizedProfit: 0,
  lastUpdated: "",
};

const EMPTY_EXNESS_ACCOUNT: Mt5AccountSummary = {
  login: 0,
  broker: "Exness",
  server: "exness-api",
  currency: "USD",
  name: "Exness Trading",
  balance: 0,
  equity: 0,
  margin: 0,
  freeMargin: 0,
  marginLevel: 0,
  floatingProfit: 0,
  leverage: 0,
  isLive: false,
  initialBalance: 0,
  totalRealizedProfit: 0,
  lastUpdated: "",
};

const EMPTY_GATE_DEMO_ACCOUNT: Mt5AccountSummary = {
  login: 0,
  broker: "Gate TradFi",
  server: "gate-demo",
  currency: "USD",
  name: "Demo Trading",
  balance: 0,
  equity: 0,
  margin: 0,
  freeMargin: 0,
  marginLevel: 0,
  floatingProfit: 0,
  leverage: 0,
  isLive: false,
  initialBalance: 0,
  totalRealizedProfit: 0,
  lastUpdated: "",
};

type CachedMt5Snapshot = {
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  serverOffsetHours?: number;
  connected: boolean;
  source: string;
};

let cachedMt5Snapshot: CachedMt5Snapshot | null = null;

function clearCachedMt5Snapshot(): void {
  cachedMt5Snapshot = null;
}

function readInitialTracking() {
  if (typeof window === "undefined") {
    return DEFAULT_TRACKING_ACCOUNT;
  }
  return sanitizeTrackingAccountPreference(
    loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
  );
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
  initialLoading: boolean;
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
  // Multi-provider display switcher (MT5 prioritized, read-only Propr Live fallback with user confirmation)
  activeProvider: PortfolioProviderKind;
  mt5LiveConnected: boolean;
  mt5Checked: boolean;
  mt5Account: Mt5AccountSummary;
  proprConfigured: boolean;
  proprConfigStatus: ProprConfigStatus | null;
  proprAccounts: ProprAccountSummary[];
  proprSnapshot: ProprPortfolioSnapshot | null;
  selectedProprAccountId: string | null;
  proprWsConnected: boolean;
  proprConfirmPending: boolean;
  switchToMt5: () => void;
  switchToPropr: (accountId?: string) => Promise<void>;
  refreshPropr: () => Promise<void>;
  dismissProprPrompt: () => void;
  saveProprConfig: (input: {
    apiKey: string;
    builderCode?: string;
    env?: ProprEnvironment;
    testConnection?: boolean;
  }) => Promise<unknown>;
};

const PortfolioMt5Context = createContext<PortfolioMt5ContextValue | null>(null);

/**
 * Provides shared live account, positions, history, risk guard, and journal state
 * across all /portfolio surfaces (AccountSpine, Overview, Journal, Shadow Audit).
 * Prioritizes MT5 whenever detected; when MT5 is offline and a Propr Live account
 * is available, exposes a user-confirmed fallback prompt and an account display switcher.
 */
export function PortfolioMt5Provider({
  children, enabled = true,
}: { children: React.ReactNode; enabled?: boolean }) {
  const client = useContext(QueryClientContext);
  const demo = useDemo();
  const exness = useExness();
  const isUsingDemo = Boolean(demo);
  const isUsingExness = Boolean(exness);
  const isUsingDemoRef = useRef(isUsingDemo);
  isUsingDemoRef.current = isUsingDemo;
  const isUsingExnessRef = useRef(isUsingExness);
  isUsingExnessRef.current = isUsingExness;
  const exnessRef = useRef(exness);
  exnessRef.current = exness;
  const [exnessDeals, setExnessDeals] = useState<ExnessDeal[]>([]);
  useEffect(() => {
    if (!isUsingExness || !exness?.configured) {
      setExnessDeals([]);
      return;
    }
    let cancelled = false;
    fetch("/api/exness/history?kind=deals&limit=200", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.items)) {
          setExnessDeals(data.items as ExnessDeal[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isUsingExness, exness?.configured, exness?.snapshot?.positions?.length]);
  const mt5Enabled = useMt5Enabled();
  const mt5PrefLoaded = useMt5PreferenceLoaded();
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [initialTracking] = useState(readInitialTracking);
  const [trackingMode, setTrackingMode] = useState(initialTracking.mode);
  const initialProprSnapshot = useMemo(() => {
    if (!client || isUsingDemo) return null;
    return (
      client.getQueryData<ProprPortfolioSnapshot>([
        proprAccountUrl(initialTracking.proprAccountId),
      ]) ?? null
    );
  }, []);
  const initialMt5Cache = !isUsingDemo && isMt5Enabled() ? cachedMt5Snapshot : null;

  // MT5 state (never initialized with mock sample data)
  const [mt5Account, setMt5Account] = useState<Mt5AccountSummary>(
    () => initialMt5Cache?.account ?? EMPTY_MT5_ACCOUNT,
  );
  const [mt5Positions, setMt5Positions] = useState<Mt5Position[]>(
    () => initialMt5Cache?.positions ?? [],
  );
  const [mt5History, setMt5History] = useState<Mt5HistoryTrade[]>(
    () => initialMt5Cache?.history ?? [],
  );
  const [mt5Source, setMt5Source] = useState<string>(
    () => initialMt5Cache?.source ?? "disconnected",
  );
  const [serverOffsetHours, setServerOffsetHours] = useState<number | undefined>(
    () => initialMt5Cache?.serverOffsetHours,
  );
  const [mt5Connected, setMt5Connected] = useState<boolean>(
    () => initialMt5Cache?.connected ?? false,
  );
  const [mt5Checked, setMt5Checked] = useState<boolean>(
    () => Boolean(initialMt5Cache) || initialTracking.mode === "propr",
  );
  const [loading, setLoading] = useState<boolean>(false);
  const consecutiveErrors = useRef(0);

  // Propr live read-only state (hydrated synchronously from React Query cache when available)
  const [activeProvider, setActiveProvider] = useState<PortfolioProviderKind>(() =>
    initialTracking.mode === "propr" ? "propr" : "mt5",
  );
  const [proprConfigStatus, setProprConfigStatus] = useState<ProprConfigStatus | null>(null);
  const [proprSnapshot, setProprSnapshot] = useState<ProprPortfolioSnapshot | null>(
    () => initialProprSnapshot,
  );
  const [proprChecked, setProprChecked] = useState<boolean>(
    () => Boolean(initialProprSnapshot),
  );
  const [selectedProprAccountId, setSelectedProprAccountId] = useState<string | null>(
    () => initialProprSnapshot?.selectedAccountId ?? initialTracking.proprAccountId ?? null,
  );
  const [proprLiveMarks, setProprLiveMarks] = useState<Record<string, number>>(
    () => (initialProprSnapshot?.marks ? { ...initialProprSnapshot.marks } : {}),
  );
  const [proprWsConnected, setProprWsConnected] = useState<boolean>(false);
  const [proprPromptDismissed, setProprPromptDismissed] = useState<boolean>(false);

  const userPinnedProprRef = useRef(initialTracking.mode === "propr");
  const activeProviderRef = useRef<PortfolioProviderKind>(
    initialTracking.mode === "propr" ? "propr" : "mt5",
  );
  activeProviderRef.current = activeProvider;
  const selectedProprAccountIdRef = useRef<string | null>(selectedProprAccountId);
  selectedProprAccountIdRef.current = selectedProprAccountId;
  const proprLiveMarksRef = useRef<Record<string, number>>({});
  proprLiveMarksRef.current = proprLiveMarks;
  const mt5Busy = useRef(false);
  const nextMt5Probe = useRef(0);
  const proprAvailable = useRef<boolean | undefined>(undefined);
  const lastProprPoll = useRef(0);
  const proprFetchInFlightRef = useRef<Promise<ProprPortfolioSnapshot | null> | null>(null);
  const pendingMarksRef = useRef<Record<string, number>>({});
  const markFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const proprRefreshDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Journal and counterfactuals state
  const [journalEntries, setJournalEntries] = useState<Record<number, TradeJournalEntry>>({});
  const [counterfactualMap, setCounterfactualMap] = useState<Record<number, MarketCounterfactualOutcome>>({});
  const [verifyingCounterfactuals, setVerifyingCounterfactuals] = useState<boolean>(false);
  const [unverifiableTickets, setUnverifiableTickets] = useState<number[]>([]);

  const counterfactualMapRef = useRef(counterfactualMap);
  counterfactualMapRef.current = counterfactualMap;
  const unverifiableTicketsRef = useRef(unverifiableTickets);
  unverifiableTicketsRef.current = unverifiableTickets;
  const serverOffsetHoursRef = useRef(serverOffsetHours);
  serverOffsetHoursRef.current = serverOffsetHours;
  const verifyingCounterfactualsRef = useRef(false);
  const lastHydratedSignatureRef = useRef<string>("");

  const { autoRefreshSec, setAutoRefreshSec: setStoredRefreshSec, refreshIntervalMs } = useMt5AutoRefresh();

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

  // Propr fetchers (read-only)
  const fetchProprConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/propr/config");
      const json = await res.json();
      if (res.ok && json?.ok) {
        proprAvailable.current = json.configured;
        setProprConfigStatus(json as ProprConfigStatus);
        if (!json.configured) {
          setProprChecked(true);
        }
        return json as ProprConfigStatus;
      }
    } catch {
      // non-fatal
    }
    return null;
  }, []);

  const fetchProprData = useCallback(
    async (opts?: { accountId?: string | null; force?: boolean }) => {
      if (proprFetchInFlightRef.current && !opts?.accountId) {
        return proprFetchInFlightRef.current;
      }
      let promise: Promise<ProprPortfolioSnapshot | null> | null = null;
      promise = (async () => {
        try {
          const targetId =
            opts?.accountId !== undefined ? opts.accountId : selectedProprAccountIdRef.current;
          const snap = await readProprAccount(client, targetId, {
            force: opts?.force,
            staleTime: 350,
          });
          if (proprFetchInFlightRef.current !== promise) return null;
          proprAvailable.current = snap.configured;
          lastProprPoll.current = Date.now();
          setProprSnapshot(snap);
          if (snap.selectedAccountId && snap.selectedAccountId !== selectedProprAccountIdRef.current) {
            setSelectedProprAccountId(snap.selectedAccountId);
          }
          if (snap.marks && Object.keys(snap.marks).length > 0) {
            setProprLiveMarks((prev) => ({ ...snap.marks, ...prev }));
          }
          return snap;
        } catch {
          return null;
        } finally {
          if (proprFetchInFlightRef.current === promise) {
            proprFetchInFlightRef.current = null;
            setProprChecked(true);
          }
        }
      })();
      proprFetchInFlightRef.current = promise;
      return promise;
    },
    [client],
  );

  const refreshPropr = useCallback(async () => {
    await fetchProprData({ force: true });
  }, [fetchProprData]);

  // MT5 fetcher
  const fetchMt5Data = useCallback(async () => {
    const mode = sanitizeTrackingAccountPreference(
      loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
    ).mode;
    if (mode === "propr") {
      setMt5Checked(true);
      return;
    }
    if (!mt5PreferenceLoaded()) {
      return;
    }
    if (!isMt5Enabled()) {
      clearCachedMt5Snapshot();
      setMt5Checked(true);
      return;
    }
    if (mt5Busy.current) return;
    mt5Busy.current = true;
    try {
      const { data, elapsed } = await fetchMt5Account();
      if (!isMt5Enabled()) return;

      nextMt5Probe.current = 0;
      if (data.success && data.account) {
        const isActuallyConnected = data.connected !== false;
        const trackingMode = sanitizeTrackingAccountPreference(
          loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
        ).mode;
        if (
          activeProviderRef.current !== "propr" &&
          trackingMode !== "propr" &&
          (isActuallyConnected || trackingMode === "mt5")
        ) {
          publishMt5ConnectionSnapshot({
            isConnected: isActuallyConnected,
            pingMs: elapsed,
            account: data.account,
            provider: "mt5",
          });
        }
        const nextPositions = Array.isArray(data.positions) ? data.positions : [];
        const nextHistory = Array.isArray(data.history) ? data.history : [];
        const nextAccount = data.account;
        const nextOffset =
          typeof data.serverOffsetHours === "number" && Number.isFinite(data.serverOffsetHours)
            ? data.serverOffsetHours
            : undefined;
        const nextSource = data.connected === false ? "disconnected" : data.source || "cached";
        if (isActuallyConnected) {
          cachedMt5Snapshot = {
            account: nextAccount,
            positions: nextPositions,
            history: nextHistory,
            serverOffsetHours: nextOffset,
            connected: true,
            source: nextSource,
          };
        } else {
          clearCachedMt5Snapshot();
        }
        setMt5Account((prev) => (isSameAccount(prev, nextAccount) ? prev : nextAccount));
        setMt5Positions((prev) => (isSamePositions(prev, nextPositions) ? prev : nextPositions));
        setMt5History((prev) => (isSameHistory(prev, nextHistory) ? prev : nextHistory));
        if (nextOffset !== undefined) {
          setServerOffsetHours(nextOffset);
        }
        setMt5Connected((prev) => (prev === Boolean(data.connected) ? prev : Boolean(data.connected)));
        setMt5Source((prev) => (prev === nextSource ? prev : nextSource));
        consecutiveErrors.current = 0;
        if (!isActuallyConnected) nextMt5Probe.current = Date.now() + 30_000;

        // Priority rule: whenever live MT5 is detected, prioritize MT5 unless user explicitly pinned Propr
        const detectedLive = nextSource === "mt5-mcp" || nextSource === "live";
        if (detectedLive && !userPinnedProprRef.current && activeProviderRef.current !== "mt5") {
          setActiveProvider("mt5");
        }
      } else if (data.connected === false) {
        const trackingMode = sanitizeTrackingAccountPreference(
          loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
        ).mode;
        if (activeProviderRef.current !== "propr" && trackingMode === "mt5") {
          publishMt5ConnectionSnapshot({
            isConnected: false,
            pingMs: undefined,
            account: null,
            provider: "mt5",
          });
        }
        nextMt5Probe.current = Date.now() + 30_000;
        clearCachedMt5Snapshot();
        setMt5Connected(false);
        setMt5Source("disconnected");
      }
    } catch {
      const trackingMode = sanitizeTrackingAccountPreference(
        loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
      ).mode;
      if (activeProviderRef.current !== "propr" && trackingMode === "mt5") {
        publishMt5ConnectionSnapshot({
          isConnected: false,
          pingMs: undefined,
          account: null,
          provider: "mt5",
        });
      }
      if (++consecutiveErrors.current >= 2) {
        nextMt5Probe.current = Date.now() + 30_000;
        clearCachedMt5Snapshot();
        setMt5Connected(false);
        setMt5Source("disconnected");
      }
    } finally {
      mt5Busy.current = false;
      setMt5Checked(true);
    }
  }, []);

  const refresh = useCallback(
    async (silent = false, initial = false) => {
      if (isUsingExnessRef.current) {
        if (!silent) setLoading(true);
        try {
          exnessRef.current?.refresh();
        } finally {
          if (!silent) setLoading(false);
        }
        return;
      }
      if (isUsingDemoRef.current) {
        if (!silent) setLoading(true);
        try {
          await demo?.refresh();
        } finally {
          if (!silent) setLoading(false);
        }
        return;
      }
      if (!silent) setLoading(true);
      const manual = !silent && !initial;
      const stream = getProprStreamHealth();
      const now = Date.now();
      const hasLiveMarks = stream.connected && now - stream.lastEventAt < 15_000;
      // Keep the user's cadence for the visible account without fresh streaming data.
      const proprInterval = activeProviderRef.current !== "propr" || hasLiveMarks ? 15_000 : 0;
      const pollPropr = proprAvailable.current !== false &&
        (!silent || now - lastProprPoll.current >= proprInterval);
      const trackingMode = sanitizeTrackingAccountPreference(
        loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
      ).mode;
      const pollMt5 = trackingMode !== "propr" && (!silent || now >= nextMt5Probe.current);
      try {
        await Promise.all([
          pollMt5 && fetchMt5Data(),
          (manual || pollPropr) && fetchProprData({ force: manual }),
        ]);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [demo, fetchMt5Data, fetchProprData],
  );

  const setAutoRefreshSec = useCallback(
    (sec: number) => {
      setStoredRefreshSec(sec);
      if (sec > 0) {
        void refresh(true);
      }
    },
    [setStoredRefreshSec, refresh],
  );

  // Initial load: apply saved trackingAccount preference & check MT5 + Propr in parallel
  useEffect(() => {
    if (!enabled || isUsingDemo || isUsingExness) return;
    const pref = sanitizeTrackingAccountPreference(
      loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
    );
    userPinnedProprRef.current = pref.mode === "propr";
    if (pref.mode !== "propr") setActiveProvider("mt5");
    if (pref.mode === "propr") {
      setActiveProvider("propr");
      if (pref.proprAccountId) {
        setSelectedProprAccountId(pref.proprAccountId);
      }
    }

    let tracking = pref;
    const onSettingsChanged = (e: Event) => {
      const detail = (e as CustomEvent<LabSettings>).detail;
      if (!detail?.trackingAccount) return;
      const next = sanitizeTrackingAccountPreference(detail.trackingAccount);
      if (tracking.mode === next.mode && tracking.proprAccountId === next.proprAccountId) return;
      tracking = next;
      setTrackingMode(next.mode);
      if (next.mode === "propr") {
        userPinnedProprRef.current = true;
        setProprPromptDismissed(true);
        if (next.proprAccountId) setSelectedProprAccountId(next.proprAccountId);
        setActiveProvider("propr");
        void fetchProprData({ accountId: next.proprAccountId ?? selectedProprAccountIdRef.current });
      } else if (next.mode === "mt5") {
        userPinnedProprRef.current = false;
        setProprPromptDismissed(true);
        setActiveProvider("mt5");
      } else {
        userPinnedProprRef.current = false;
        setProprPromptDismissed(false);
        setActiveProvider("mt5");
      }
    };
    const onConfigChanged = () => {
      proprAvailable.current = true;
      lastProprPoll.current = 0;
    };
    window.addEventListener(PROPR_CONFIG_CHANGED, onConfigChanged);
    window.addEventListener("charterm:settings-changed", onSettingsChanged);

    // Fetch Propr config and active account(s) in parallel (no startup waterfall)
    void Promise.all([
      fetchProprConfig(),
      refresh(false, true),
    ]);

    return () => {
      window.removeEventListener(PROPR_CONFIG_CHANGED, onConfigChanged);
      window.removeEventListener("charterm:settings-changed", onSettingsChanged);
    };
  }, [enabled, isUsingDemo, isUsingExness, fetchProprConfig, fetchProprData, refresh]);

  useEffect(() => {
    if (isUsingDemo || isUsingExness || !mt5PrefLoaded) return;
    if (mt5Enabled) {
      nextMt5Probe.current = 0;
      if (enabled && !mt5Connected) void fetchMt5Data();
    } else {
      clearCachedMt5Snapshot();
      setMt5Connected(false);
      setMt5Source("disconnected");
      setMt5Account(EMPTY_MT5_ACCOUNT);
      setMt5History([]);
      setMt5Positions([]);
      setMt5Checked(true);
    }
  }, [enabled, mt5Enabled, mt5PrefLoaded, isUsingDemo, isUsingExness]);

  // Periodic polling
  useEffect(() => {
    if (!enabled || isUsingDemo || isUsingExness || autoRefreshSec === 0) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void refresh(true);
    }, refreshIntervalMs);
    const onVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        nextMt5Probe.current = 0;
        lastProprPoll.current = 0;
        void refresh(true);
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
  }, [enabled, isUsingDemo, isUsingExness, autoRefreshSec, refreshIntervalMs, refresh]);

  // Instant optimistic UI sync + background reconciliation when any Propr order/TP-SL changes
  useEffect(() => {
    if (!enabled || isUsingDemo || isUsingExness) return;
    const onOrdersChanged = (e: Event) => {
      const detail = (e as CustomEvent<ProprOrdersMutationDetail | undefined>).detail;
      if (detail) {
        setProprSnapshot((prev) =>
          prev ? applyProprMutationToSnapshot(prev, detail, proprLiveMarksRef.current) : prev,
        );
      }
      if (proprRefreshDebounceRef.current) {
        clearTimeout(proprRefreshDebounceRef.current);
        proprRefreshDebounceRef.current = null;
      }
      void fetchProprData({ force: true });
    };
    window.addEventListener(PROPR_ORDERS_CHANGED_EVENT, onOrdersChanged);
    return () => window.removeEventListener(PROPR_ORDERS_CHANGED_EVENT, onOrdersChanged);
  }, [enabled, isUsingDemo, fetchProprData]);

  // Connect read-only Propr shared SSE stream only while Propr is the active displayed provider
  useEffect(() => {
    if (!enabled || isUsingDemo || activeProvider !== "propr" || !proprSnapshot?.configured) {
      setProprWsConnected(false);
      return;
    }

    setProprWsConnected(getProprStreamHealth().connected);
    const unsubscribeStream = subscribeProprStream(
      (parsed: ProprWsEvent) => {
        if (!parsed?.type) return;

        if (parsed.type === "connected") {
          setProprWsConnected(true);
          return;
        }
        if (parsed.type === "disconnected") {
          setProprWsConnected(false);
          return;
        }
        if (parsed.type === "status") {
          setProprWsConnected(Boolean(parsed.data?.connected));
          return;
        }

        if (parsed.type === "mark.updated" && parsed.data) {
          setProprWsConnected(true);
          const hl = (parsed.data as { marks?: { hyperliquid?: Record<string, string | number> } })
            .marks?.hyperliquid;
          if (hl && typeof hl === "object") {
            let changed = false;
            for (const [asset, raw] of Object.entries(hl)) {
              const n = Number(raw);
              if (Number.isFinite(n) && n > 0) {
                pendingMarksRef.current[asset] = n;
                changed = true;
              }
            }
            if (changed && !markFlushTimerRef.current) {
              markFlushTimerRef.current = setTimeout(() => {
                markFlushTimerRef.current = null;
                const batch = pendingMarksRef.current;
                pendingMarksRef.current = {};
                if (Object.keys(batch).length > 0) {
                  setProprLiveMarks((prev) => ({ ...prev, ...batch }));
                }
              }, 250);
            }
          }
          return;
        }

        if (PROPR_MUTATION_EVENTS.has(parsed.type)) {
          if (proprRefreshDebounceRef.current) clearTimeout(proprRefreshDebounceRef.current);
          proprRefreshDebounceRef.current = setTimeout(() => {
            proprRefreshDebounceRef.current = null;
            void fetchProprData({ force: true });
          }, 120);
        }
      },
      {
        onError: () => {
          setProprWsConnected(false);
        },
      },
    );

    return () => {
      unsubscribeStream();
      if (markFlushTimerRef.current) {
        clearTimeout(markFlushTimerRef.current);
        markFlushTimerRef.current = null;
      }
      if (proprRefreshDebounceRef.current) {
        clearTimeout(proprRefreshDebounceRef.current);
        proprRefreshDebounceRef.current = null;
      }
    };
  }, [enabled, isUsingDemo, activeProvider, proprSnapshot?.configured, fetchProprData]);

  // Provider switching actions
  const switchToMt5 = useCallback(() => {
    userPinnedProprRef.current = false;
    setTrackingMode("mt5");
    setActiveProvider("mt5");
    const current = loadLabSettings();
    saveLabSettings({
      ...current,
      trackingAccount: {
        mode: "mt5",
        proprAccountId: selectedProprAccountIdRef.current,
      },
    });
    void syncMt5ForTrackingMode("mt5");
  }, []);

  const switchToPropr = useCallback(
    async (accountId?: string) => {
      userPinnedProprRef.current = true;
      setProprPromptDismissed(true);
      setTrackingMode("propr");
      const targetId = accountId ?? selectedProprAccountIdRef.current ?? proprSnapshot?.accounts[0]?.accountId ?? null;
      if (targetId) {
        setSelectedProprAccountId(targetId);
      }
      setActiveProvider("propr");
      const current = loadLabSettings();
      saveLabSettings({
        ...current,
        trackingAccount: {
          mode: "propr",
          proprAccountId: targetId,
        },
      });
      void syncMt5ForTrackingMode("propr");
      await fetchProprData({ accountId: targetId, force: true });
    },
    [proprSnapshot?.accounts, fetchProprData],
  );

  const dismissProprPrompt = useCallback(() => {
    setProprPromptDismissed(true);
  }, []);

  const saveProprConfig = useCallback(
    async (input: {
      apiKey: string;
      builderCode?: string;
      env?: ProprEnvironment;
      testConnection?: boolean;
    }) => {
      const res = await fetch("/api/propr/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Failed to save Propr config");
      }
      window.dispatchEvent(new Event(PROPR_CONFIG_CHANGED));
      setProprConfigStatus(json as ProprConfigStatus);
      setProprPromptDismissed(false);
      await fetchProprData({ force: true });
      return json;
    },
    [fetchProprData],
  );

  // Active adapted portfolio state
  const adaptedPropr = useMemo(() => {
    if (!proprSnapshot?.configured || !proprSnapshot.selectedAccount) return null;
    return adaptProprSnapshotToMt5(proprSnapshot, proprLiveMarks);
  }, [proprSnapshot, proprLiveMarks]);

  const mt5LiveConnected = mt5Source === "mt5-mcp" || mt5Source === "live";
  const isUsingPropr = !isUsingDemo && !isUsingExness && activeProvider === "propr" && adaptedPropr !== null;

  const adaptedExnessAccount = useMemo(
    () => (isUsingExness ? adaptExnessAccount(exness?.snapshot) : undefined),
    [isUsingExness, exness?.snapshot],
  );
  const adaptedExnessPositions = useMemo(
    () => (isUsingExness ? adaptExnessPositions(exness?.snapshot, exness?.liveTick, exness?.liveTicks) : []),
    [isUsingExness, exness?.snapshot, exness?.liveTick, exness?.liveTicks],
  );
  const adaptedExnessHistory = useMemo(
    () => (isUsingExness ? adaptExnessDeals(exnessDeals) : []),
    [isUsingExness, exnessDeals],
  );

  const account = isUsingExness
    ? (adaptedExnessAccount ?? EMPTY_EXNESS_ACCOUNT)
    : isUsingDemo
      ? (demo?.view.account ?? EMPTY_GATE_DEMO_ACCOUNT)
      : isUsingPropr
        ? adaptedPropr.account
        : mt5Account;
  const positions = isUsingExness
    ? adaptedExnessPositions
    : isUsingDemo
      ? (demo?.view.positions ?? [])
      : isUsingPropr
        ? adaptedPropr.positions
        : mt5Positions;
  const history = isUsingExness
    ? adaptedExnessHistory
    : isUsingDemo
      ? (demo?.view.history ?? [])
      : isUsingPropr
        ? adaptedPropr.history
        : mt5History;
  const source = isUsingExness
    ? "exness-api"
    : isUsingDemo
      ? "gate-demo"
      : isUsingPropr
        ? "propr-live"
        : mt5Source;
  const connected = isUsingExness
    ? Boolean(exness?.configured && !exness.offline)
    : isUsingDemo
      ? Boolean(demo?.view.account && !demo.offline)
      : isUsingPropr
        ? true
        : mt5Connected;
  const isLiveConnected = isUsingExness
    ? Boolean(exness?.configured && !exness.offline)
    : isUsingDemo
      ? Boolean(demo?.view.account && !demo.offline)
      : isUsingPropr
        ? true
        : mt5LiveConnected;
  const initialLoading = isUsingExness
    ? Boolean(exness?.configLoading && !exness?.snapshot)
    : isUsingDemo
      ? false
      : activeProvider === "propr"
        ? !adaptedPropr && !proprChecked
        : mt5Account.login === 0 &&
          (!mt5Checked ||
            !mt5PrefLoaded ||
            (trackingMode === "auto" && !proprChecked && proprAvailable.current !== false));
  const effectiveLoading = isUsingExness
    ? loading || Boolean(exness?.snapshotLoading && !exness?.snapshot)
    : isUsingDemo
      ? loading || (!demo?.snapshot && !demo?.offline)
      : loading || initialLoading;

  const historyRef = useRef(history);
  historyRef.current = history;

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
            (t) => !counterfactualMapRef.current[t.ticket] && !unverifiableSet.has(t.ticket),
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
    [mergeCounterfactuals],
  );

  const { config: mt5RiskConfig } = useRiskGuardConfig(
    enabled && !isUsingDemo && !isUsingExness && !isUsingPropr && mt5Account.login > 0 ? mt5Account : null,
  );
  const effectiveRiskConfig = isUsingPropr ? adaptedPropr.riskConfig : mt5RiskConfig;

  const risk = useMemo(
    () => calculateRiskGuard(account, history, positions, effectiveRiskConfig, isVi ? "vi" : "en"),
    [account, history, positions, effectiveRiskConfig, isVi],
  );

  const biasReport = useMemo(
    () => analyzeBehavioralBiases(history, journalEntries, counterfactualMap, serverOffsetHours),
    [history, journalEntries, counterfactualMap, serverOffsetHours],
  );

  useEffect(() => {
    if (!enabled || !isLiveConnected || history.length === 0) return;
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
  }, [enabled, isLiveConnected, history, counterfactualMap, unverifiableTickets, verifyCounterfactuals]);

  const proprAccounts = proprSnapshot?.accounts ?? [];
  const proprConfigured = Boolean(proprSnapshot?.configured ?? proprConfigStatus?.configured);
  // Show user confirmation prompt only when MT5 was checked & NOT detected, while Propr account(s) exist
  const proprConfirmPending =
    !isUsingDemo &&
    !isUsingExness &&
    mt5Checked &&
    !mt5LiveConnected &&
    activeProvider === "mt5" &&
    proprAccounts.length > 0 &&
    !proprPromptDismissed;

  const value = useMemo<PortfolioMt5ContextValue>(
    () => ({
      account,
      positions,
      history,
      source,
      serverOffsetHours: isUsingDemo || isUsingExness || isUsingPropr ? 0 : serverOffsetHours,
      connected,
      isLiveConnected,
      loading: effectiveLoading,
      initialLoading,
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
      activeProvider: isUsingExness ? "exness" : isUsingDemo ? "demo" : isUsingPropr ? "propr" : "mt5",
      mt5LiveConnected,
      mt5Checked,
      mt5Account,
      proprConfigured,
      proprConfigStatus,
      proprAccounts,
      proprSnapshot,
      selectedProprAccountId,
      proprWsConnected,
      proprConfirmPending,
      switchToMt5,
      switchToPropr,
      refreshPropr,
      dismissProprPrompt,
      saveProprConfig,
    }),
    [
      account,
      positions,
      history,
      source,
      isUsingDemo,
      isUsingExness,
      isUsingPropr,
      serverOffsetHours,
      connected,
      isLiveConnected,
      effectiveLoading,
      initialLoading,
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
      mt5LiveConnected,
      mt5Checked,
      mt5Account,
      proprConfigured,
      proprConfigStatus,
      proprAccounts,
      proprSnapshot,
      selectedProprAccountId,
      proprWsConnected,
      proprConfirmPending,
      switchToMt5,
      switchToPropr,
      refreshPropr,
      dismissProprPrompt,
      saveProprConfig,
    ],
  );

  return <PortfolioMt5Context.Provider value={value}>{children}</PortfolioMt5Context.Provider>;
}

/**
 * Returns shared portfolio account state if inside PortfolioMt5Provider, or null when mounted standalone.
 */
export function useOptionalPortfolioMt5Data(): PortfolioMt5ContextValue | null {
  return useContext(PortfolioMt5Context);
}
