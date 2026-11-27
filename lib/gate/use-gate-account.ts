"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DisplayCurrency,
  GateAccountSnapshot,
  GateConfigStatus,
  GateEquityPoint,
  GateEquityRange,
  GateFxRates,
} from "./types";

const CURRENCY_STORAGE_KEY = "charterm:gate-display-currency";
const REFRESH_STORAGE_KEY = "charterm:gate-auto-refresh-sec";

export type GateRefreshInterval = 0 | 30 | 60;

export type GateAccountApiPayload = {
  ok: boolean;
  configured: boolean;
  config: GateConfigStatus;
  snapshot: GateAccountSnapshot | null;
  history: GateEquityPoint[];
  fx: GateFxRates | null;
  stale: boolean;
  error?: string;
};

export function useGateAccount() {
  const [configured, setConfigured] = useState<boolean>(true);
  const [configStatus, setConfigStatus] = useState<GateConfigStatus | null>(null);
  const [snapshot, setSnapshot] = useState<GateAccountSnapshot | null>(null);
  const [history, setHistory] = useState<GateEquityPoint[]>([]);
  const [fx, setFx] = useState<GateFxRates | null>(null);
  const [stale, setStale] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<GateEquityRange>("30d");
  const [currency, setCurrencyState] = useState<DisplayCurrency>("USDT");
  const [refreshSec, setRefreshSecState] = useState<GateRefreshInterval>(60);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    try {
      const savedCurr = localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (savedCurr === "USDT" || savedCurr === "BTC" || savedCurr === "VND") {
        setCurrencyState(savedCurr);
      }
      const savedRefresh = Number(localStorage.getItem(REFRESH_STORAGE_KEY));
      if (savedRefresh === 0 || savedRefresh === 30 || savedRefresh === 60) {
        setRefreshSecState(savedRefresh);
      }
    } catch {
      // ignore storage errors
    }
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setCurrency = useCallback((next: DisplayCurrency) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const setRefreshSec = useCallback((next: GateRefreshInterval) => {
    setRefreshSecState(next);
    try {
      localStorage.setItem(REFRESH_STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  }, []);

  const fetchAccount = useCallback(
    async (opts?: { forceRefresh?: boolean; targetRange?: GateEquityRange }) => {
      const activeRange = opts?.targetRange ?? range;
      const force = opts?.forceRefresh ? "1" : "0";
      setRefreshing(true);
      try {
        const res = await fetch(
          `/api/gate/account?refresh=${force}&range=${encodeURIComponent(activeRange)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as GateAccountApiPayload;
        if (!mountedRef.current) return;
        if (!res.ok || !data.ok) {
          setError(data.error || `HTTP ${res.status}`);
          return;
        }
        setConfigured(data.configured);
        setConfigStatus(data.config);
        setSnapshot(data.snapshot);
        setHistory(Array.isArray(data.history) ? data.history : []);
        setFx(data.fx);
        setStale(Boolean(data.stale));
        setError(null);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load Gate account");
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [range],
  );

  useEffect(() => {
    void fetchAccount({ forceRefresh: false, targetRange: range });
  }, [fetchAccount, range]);

  useEffect(() => {
    if (refreshSec === 0) return;
    const id = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchAccount({ forceRefresh: true, targetRange: range });
    }, refreshSec * 1000);
    return () => window.clearInterval(id);
  }, [fetchAccount, range, refreshSec]);

  const saveConfig = useCallback(
    async (input: { apiKey: string; apiSecret: string; testConnection?: boolean }) => {
      const res = await fetch("/api/gate/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = (await res.json()) as GateConfigStatus & { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setConfigStatus(json);
      setConfigured(true);
      await fetchAccount({ forceRefresh: true, targetRange: range });
      return json;
    },
    [fetchAccount, range],
  );

  const sendTelegramReport = useCallback(async () => {
    let telegramConfig: unknown = undefined;
    try {
      const saved = localStorage.getItem("charterm:telegram-config");
      if (saved) telegramConfig = JSON.parse(saved);
    } catch {
      // server fallback handles runtime config
    }
    const res = await fetch("/api/gate/telegram-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(telegramConfig ? { config: telegramConfig } : {}),
    });
    const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !json.ok) {
      throw new Error(json.error || `HTTP ${res.status}`);
    }
    return json.message || "Sent";
  }, []);

  return {
    configured,
    configStatus,
    snapshot,
    history,
    fx,
    stale,
    loading,
    refreshing,
    error,
    range,
    setRange,
    currency,
    setCurrency,
    refreshSec,
    setRefreshSec,
    refresh: () => fetchAccount({ forceRefresh: true, targetRange: range }),
    saveConfig,
    sendTelegramReport,
  };
}
