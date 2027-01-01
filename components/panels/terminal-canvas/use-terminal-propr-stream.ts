"use client";

import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import {
  adaptExnessAccount,
  adaptExnessPendingOrders,
  adaptExnessPositions,
} from "@/components/exness/exness-dock-adapters";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import type {
  Mt5Position,
  Mt5PendingOrder,
  Mt5AccountSummary,
  Mt5HistoryTrade,
} from "@/lib/mt5/types";
import type { Candle } from "@/lib/charts/types";
import { isMatchingSymbol } from "@/lib/desk/trade-overlays";
import type { TrackingAccountPreference } from "@/lib/lab-settings";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { proprAccountUrl as getProprAccountUrl } from "@/lib/propr/account-query";
import { adaptProprSnapshotToMt5 } from "@/lib/propr/mt5-adapter";
import { subscribeProprStream } from "@/lib/propr/stream-client";
import {
  applyProprMutationToSnapshot,
  PROPR_ORDERS_CHANGED_EVENT,
  type ProprOrdersMutationDetail,
} from "@/lib/propr/optimistic-sync";
import type { ProprPortfolioSnapshot, ProprWsEvent } from "@/lib/propr/types";
import type { BottomDockTab } from "./terminal-bottom-dock";

const EMPTY_PENDING_ORDERS: Mt5PendingOrder[] = [];

export type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  pendingOrders?: Mt5PendingOrder[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
  source?: string;
  serverOffsetHours?: number;
};

export type UseTerminalProprStreamParams = {
  symbol: string;
  dataSource: ForexDataSource;
  trackingAccount: TrackingAccountPreference;
  activeBottomTab: BottomDockTab;
  onActiveBottomTabChange: (tab: BottomDockTab) => void;
  candles: Candle[];
  liveCandle: Candle | null | undefined;
};

export function useTerminalProprStream({
  symbol,
  dataSource,
  trackingAccount,
  activeBottomTab,
  onActiveBottomTabChange: setActiveBottomTab,
  candles,
  liveCandle,
}: UseTerminalProprStreamParams) {
  // Fetch economic calendar for timeline marks lane
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=week&limit=40",
    { refreshIntervalMs: 60_000 }
  );

  // Shared hook handles polling, abort-on-unmount, and request dedup.
  const {
    autoRefreshSec,
    setAutoRefreshSec,
    refreshIntervalMs: mt5RefreshIntervalMs,
    isAutoRefreshEnabled,
  } = useMt5AutoRefresh();

  const demo = useDemo();
  const exness = useExness();
  const mt5Conn = useMt5Connection();
  // Only poll full /api/mt5/account when MT5 is confirmed live (and not pinned to Propr/Exness/Demo).
  const shouldPollMt5 =
    !demo && !exness && trackingAccount.mode !== "propr" && mt5Conn.isConnected && mt5Conn.provider === "mt5";
  const { data: mt5Data } = useDeskFetch<Mt5AccountResponse>(
    shouldPollMt5 ? "/api/mt5/account" : null,
    {
      refreshIntervalMs: mt5RefreshIntervalMs,
      autoRefresh: isAutoRefreshEnabled && shouldPollMt5,
      staleTime: 0,
    }
  );
  const mt5IsLive = Boolean(
    shouldPollMt5 &&
    mt5Data?.connected &&
    mt5Data.account &&
    (mt5Data.source === "mt5-mcp" || mt5Data.source === "live")
  );

  // Fetch Propr Live ($5k/Funded) read-only account based on Settings trackingAccount preference:
  // - "mt5": stay locked on MT5
  // - "propr": always track selected Propr account even if MT5 is connected
  // - "auto": prioritize live MT5 when detected; fallback to Propr when MT5 is offline or Propr feed is active
  // Only poll independently when the chart needs Propr alongside a live MT5 account.
  const secondaryPropr = trackingAccount.mode === "auto" && dataSource === "propr" && shouldPollMt5;
  const shouldTrackPropr = secondaryPropr ||
    (trackingAccount.mode !== "mt5" && mt5Conn.provider === "propr" && mt5Conn.isConnected);
  const proprAccountUrl = shouldTrackPropr
    ? getProprAccountUrl(trackingAccount.proprAccountId)
    : null;
  const { data: proprData, refetch: refetchPropr } = useDeskFetch<
    ProprPortfolioSnapshot & { ok?: boolean }
  >(proprAccountUrl, {
    refreshIntervalMs: isAutoRefreshEnabled ? Math.max(mt5RefreshIntervalMs, 15_000) : 30_000,
    enabled: secondaryPropr,
    autoRefresh: secondaryPropr,
    staleTime: 5_000,
  });

  const queryClient = useQueryClient();
  const [proprLiveMarks, setProprLiveMarks] = useState<Record<string, number>>({});
  const proprLiveMarksRef = useRef<Record<string, number>>({});
  proprLiveMarksRef.current = proprLiveMarks;
  const proprAvailable = Boolean(proprData?.configured && proprData.selectedAccount);
  const isTrackingPropr = shouldTrackPropr && proprAvailable;

  // Stream live Propr mark prices & position/trade events via shared SSE hub when tracking Propr on Terminal
  useEffect(() => {
    if (!isTrackingPropr) return;
    let pending: Record<string, number> = {};
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let refetchTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribeStream = subscribeProprStream((parsed: ProprWsEvent) => {
      if (parsed?.type === "mark.updated" && parsed.data) {
        const hl = (parsed.data as { marks?: { hyperliquid?: Record<string, string | number> } })
          .marks?.hyperliquid;
        if (hl && typeof hl === "object") {
          let changed = false;
          for (const [asset, raw] of Object.entries(hl)) {
            const n = Number(raw);
            if (Number.isFinite(n) && n > 0) {
              pending[asset] = n;
              changed = true;
            }
          }
          if (changed && !flushTimer) {
            flushTimer = setTimeout(() => {
              flushTimer = null;
              const batch = pending;
              pending = {};
              if (Object.keys(batch).length > 0) {
                setProprLiveMarks((prev) => ({ ...prev, ...batch }));
              }
            }, 250);
          }
        }
      } else if (
        parsed?.type === "account.updated" ||
        parsed?.type === "order.created" ||
        parsed?.type === "order.updated" ||
        parsed?.type === "order.cancelled" ||
        parsed?.type === "order.triggered" ||
        parsed?.type === "order.filled" ||
        parsed?.type === "order.partially_filled" ||
        parsed?.type === "position.opened" ||
        parsed?.type === "position.updated" ||
        parsed?.type === "position.closed" ||
        parsed?.type === "position.liquidated" ||
        parsed?.type === "position.take_profit.hit" ||
        parsed?.type === "position.stop_loss.hit" ||
        parsed?.type === "trade.created"
      ) {
        if (refetchTimer) clearTimeout(refetchTimer);
        refetchTimer = setTimeout(() => {
          refetchTimer = null;
          void refetchPropr();
        }, 120);
      }
    });

    const onOrdersChanged = (e: Event) => {
      const detail = (e as CustomEvent<ProprOrdersMutationDetail | undefined>).detail;
      if (detail && proprAccountUrl) {
        queryClient.setQueryData<ProprPortfolioSnapshot & { ok?: boolean }>(
          [proprAccountUrl],
          (prev) => {
            if (!prev) return prev;
            return {
              ...applyProprMutationToSnapshot(prev, detail, proprLiveMarksRef.current),
              ok: prev.ok,
            };
          },
        );
      }
      if (refetchTimer) {
        clearTimeout(refetchTimer);
        refetchTimer = null;
      }
      void refetchPropr();
    };
    window.addEventListener(PROPR_ORDERS_CHANGED_EVENT, onOrdersChanged);
    return () => {
      unsubscribeStream();
      window.removeEventListener(PROPR_ORDERS_CHANGED_EVENT, onOrdersChanged);
      if (flushTimer) clearTimeout(flushTimer);
      if (refetchTimer) clearTimeout(refetchTimer);
    };
  }, [isTrackingPropr, refetchPropr, proprAccountUrl, queryClient]);

  useEffect(() => {
    if (!demo && !exness && !isTrackingPropr && activeBottomTab === "orders") {
      setActiveBottomTab("positions");
    }
  }, [demo, exness, isTrackingPropr, activeBottomTab, setActiveBottomTab]);

  const adaptedPropr = useMemo(() => {
    if (!isTrackingPropr || !proprData) return null;
    return adaptProprSnapshotToMt5(proprData, proprLiveMarks);
  }, [isTrackingPropr, proprData, proprLiveMarks]);

  const adaptedExnessAccount = useMemo(
    () => (exness ? adaptExnessAccount(exness.snapshot) : undefined),
    [exness?.snapshot],
  );
  const adaptedExnessPositions = useMemo(
    () => (exness ? adaptExnessPositions(exness.snapshot, exness.liveTick, exness.liveTicks) : []),
    [exness?.snapshot, exness?.liveTick, exness?.liveTicks],
  );
  const adaptedExnessPendingOrders = useMemo(
    () => (exness ? adaptExnessPendingOrders(exness.snapshot?.orders) : EMPTY_PENDING_ORDERS),
    [exness?.snapshot?.orders],
  );

  const proprMergedMarks = useMemo(
    () => (isTrackingPropr ? { ...(proprData?.marks ?? {}), ...proprLiveMarks } : undefined),
    [isTrackingPropr, proprData?.marks, proprLiveMarks],
  );

  const positions = exness
    ? adaptedExnessPositions
    : demo
      ? demo.view.positions
      : adaptedPropr
        ? adaptedPropr.positions
        : (mt5Data?.positions ?? []);
  const pendingOrders = exness
    ? adaptedExnessPendingOrders
    : demo
      ? demo.view.pendingOrders
      : adaptedPropr
        ? adaptedPropr.pendingOrders
        : (mt5Data?.pendingOrders ?? EMPTY_PENDING_ORDERS);
  const history = demo ? demo.view.history : adaptedPropr ? adaptedPropr.history : (mt5Data?.history ?? []);
  const account = exness
    ? adaptedExnessAccount
    : demo
      ? demo.view.account ?? undefined
      : adaptedPropr
        ? adaptedPropr.account
        : mt5Data?.account;

  // Lọc vị thế khớp với mã symbol hiện tại trên biểu đồ (hỗ trợ các đuôi broker .x, .m, .raw, v.v.)
  const currentSymbolPositions = useMemo(() => {
    return positions.filter((p) => isMatchingSymbol(p.symbol, symbol));
  }, [positions, symbol]);
  const currentSymbolHistory = useMemo(() => {
    return history.filter((h) => isMatchingSymbol(h.symbol, symbol));
  }, [history, symbol]);
  const mt5Connected = Boolean(mt5Data?.connected);
  const needsMt5PricePoll =
    mt5Connected && dataSource === "gate" && currentSymbolPositions.length === 0;
  const { data: mt5PriceData } = useDeskFetch<{ connected: boolean; price: number | null }>(
    needsMt5PricePoll ? `/api/mt5/price?symbol=${encodeURIComponent(symbol)}` : null,
    {
      refreshIntervalMs: mt5RefreshIntervalMs,
      autoRefresh: isAutoRefreshEnabled && needsMt5PricePoll,
    }
  );

  // Broker Basis Delta computation (Gate TradFi vs MT5 Broker Quotes)
  const mt5LivePrice = demo || exness ? null : currentSymbolPositions[0]?.currentPrice ?? mt5PriceData?.price ?? null;
  const chartLastPrice = liveCandle?.close ?? (candles.length ? candles[candles.length - 1]!.close : null);

  const brokerDelta = useMemo(() => {
    if (dataSource !== "gate" || !mt5Connected || mt5LivePrice == null || chartLastPrice == null) {
      return null;
    }
    return mt5LivePrice - chartLastPrice;
  }, [dataSource, mt5Connected, mt5LivePrice, chartLastPrice]);

  const brokerDeltaStr = useMemo(() => {
    if (brokerDelta == null) return null;
    const sign = brokerDelta >= 0 ? "+" : "-";
    const abs = Math.abs(brokerDelta);
    if (abs > 100 || (chartLastPrice && chartLastPrice > 100)) {
      return `${sign}$${abs.toFixed(2)}`;
    }
    return `${sign}${abs.toFixed(4)}`;
  }, [brokerDelta, chartLastPrice]);
  const serverOffsetHours = demo || adaptedPropr ? 0 : mt5Data?.serverOffsetHours;

  return {
    calendarData,
    autoRefreshSec,
    setAutoRefreshSec,
    mt5IsLive,
    mt5Connected,
    proprData,
    refetchPropr,
    isTrackingPropr,
    proprMergedMarks,
    positions,
    pendingOrders,
    history,
    account,
    currentSymbolPositions,
    currentSymbolHistory,
    mt5LivePrice,
    chartLastPrice,
    brokerDelta,
    brokerDeltaStr,
    serverOffsetHours,
  };
}
