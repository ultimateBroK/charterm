"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { AlertTriangleIcon, TargetIcon } from "lucide-react";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { useI18n } from "@/lib/i18n";
import {
  formatVnClock,
  getNyCalendarParts,
  normalizeOrbSymbol,
  ORB_SYMBOL_CONFIG,
  type OrbSymbol,
} from "@/lib/orb/orb-engine";
import type { OrbTelemetryPayload } from "@/lib/orb/orb-service";
import { EmptyState } from "@/components/desk/empty-state";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import { SubtabTransitionStage } from "@/components/shell/page-transition-stage";
import { OrbCommandDeck, type OrbRiskPreset } from "./orb/orb-command-deck";
import { OrbHistoryView } from "./orb/orb-history-view";
import { OrbLiveView } from "./orb/orb-live-view";

const ORB_TAB_ORDER = ["live", "history"] as const;
type OrbTab = (typeof ORB_TAB_ORDER)[number];

export function OrbStrategyPage({
  initialTelemetry,
}: {
  initialTelemetry?: OrbTelemetryPayload;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);

  const rawTab = (searchParams.get("tab") || "live").toLowerCase();
  const tab: OrbTab = rawTab === "history" || rawTab === "ledger" ? "history" : "live";
  const symbol: OrbSymbol = normalizeOrbSymbol(
    searchParams.get("symbol") || initialTelemetry?.symbol || "XAUUSD",
  );
  const rawRisk = Number(searchParams.get("risk"));
  const riskPercent: OrbRiskPreset = rawRisk === 1 ? 1 : 0.5;
  const timeframe = ORB_SYMBOL_CONFIG[symbol].timeframe;

  const [telemetry, setTelemetry] = useState<OrbTelemetryPayload | null>(
    initialTelemetry ?? null,
  );
  const [loading, setLoading] = useState(!initialTelemetry);
  const [scanningAll, setScanningAll] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveClockMs, setLiveClockMs] = useState<number | null>(null);
  const lastStreamBarRef = useRef<number>(0);

  const { liveCandle, isConnected: isStreamConnected } = useCandleStream(symbol, timeframe);

  // Keep NY/VN clock updated every 10s on client without hydration mismatch
  useEffect(() => {
    setLiveClockMs(Date.now());
    const id = window.setInterval(() => {
      setLiveClockMs(Date.now());
    }, 10_000);
    return () => window.clearInterval(id);
  }, []);

  const liveClock = useMemo(() => {
    if (liveClockMs === null) return null;
    const ny = getNyCalendarParts(liveClockMs);
    return {
      nyTime: `${ny.hhmm} ${ny.isEdt ? "EDT" : "EST"}`,
      vnTime: formatVnClock(liveClockMs),
    };
  }, [liveClockMs]);

  const pushSearch = useCallback(
    (patch: { tab?: OrbTab | null; symbol?: OrbSymbol | null; risk?: OrbRiskPreset | null }) => {
      const next = new URLSearchParams(location.searchStr);
      if (patch.tab === null || patch.tab === "live") next.delete("tab");
      else if (patch.tab) next.set("tab", patch.tab);

      if (patch.symbol === null || patch.symbol === "XAUUSD") next.delete("symbol");
      else if (patch.symbol) next.set("symbol", patch.symbol);

      if (patch.risk === null || patch.risk === 0.5) next.delete("risk");
      else if (patch.risk) next.set("risk", String(patch.risk));

      const q = next.toString();
      void navigate({ to: (q ? `/orb?${q}` : "/orb") as any, replace: false });
    },
    [location.searchStr, navigate],
  );

  const load = useCallback(
    async (opts?: { silent?: boolean; bypassCache?: boolean; scanAll?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      if (opts?.scanAll) setScanningAll(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          symbol,
          risk: String(riskPercent),
        });
        if (opts?.bypassCache) params.set("bypassCache", "true");
        if (opts?.scanAll) params.set("scanAll", "true");
        const res = await fetch(`/api/desk/orb?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || `HTTP ${res.status}`);
        }
        setTelemetry(json as OrbTelemetryPayload);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load NY ORB+FVG telemetry");
      } finally {
        setLoading(false);
        setScanningAll(false);
      }
    },
    [riskPercent, symbol],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Refresh quietly when a new closed bar arrives on stream
  useEffect(() => {
    if (!liveCandle) return;
    if (liveCandle.timestamp > lastStreamBarRef.current) {
      const prev = lastStreamBarRef.current;
      lastStreamBarRef.current = liveCandle.timestamp;
      if (prev > 0) {
        void load({ silent: true, bypassCache: true });
      }
    }
  }, [liveCandle, load]);

  const handleCancelPending = useCallback(
    async (id: string) => {
      setCancelling(true);
      try {
        const res = await fetch("/api/desk/orb/signals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "cancel", id }),
        });
        if (res.ok) {
          await load({ silent: true, bypassCache: true });
        }
      } finally {
        setCancelling(false);
      }
    },
    [load],
  );

  const displayCandles = useMemo(() => {
    if (!telemetry) return [];
    if (!liveCandle || liveCandle.timestamp <= 0) return telemetry.candles;
    const map = new Map(telemetry.candles.map((c) => [c.timestamp, c]));
    map.set(liveCandle.timestamp, {
      timestamp: liveCandle.timestamp,
      open: liveCandle.open,
      high: liveCandle.high,
      low: liveCandle.low,
      close: liveCandle.close,
      volume: liveCandle.volume ?? 0,
    });
    return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp);
  }, [liveCandle, telemetry]);

  return (
    <div
      data-testid="orb-strategy-page"
      className="flex flex-col min-w-0 w-full lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden p-1.5 sm:p-2 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-2 gap-1.5"
    >
      <h1 className="sr-only">
        {isVi ? "Chiến thuật Orderflow NY ORB(30m) + FVG" : "NY ORB(30m) + FVG Orderflow Tracker"}
      </h1>

      <OrbCommandDeck
        symbol={symbol}
        onSelectSymbol={(next) => pushSearch({ symbol: next })}
        riskPercent={riskPercent}
        onSelectRisk={(next) => pushSearch({ risk: next })}
        liveState={telemetry?.liveState ?? null}
        liveClock={liveClock}
        latestSignal={telemetry?.latestSignal ?? null}
        stats={telemetry?.stats ?? null}
        isStreamConnected={isStreamConnected}
        loading={loading}
        cancelling={cancelling}
        isVi={isVi}
        onReload={() => void load({ bypassCache: true })}
        onCancelPending={(id) => void handleCancelPending(id)}
      />

      {loading && !telemetry ? (
        <Frame variant="band" className="shrink-0">
          <Frame.Header>
            <Frame.Title>
              {isVi ? "Đang tải nến Gate & đồng bộ tín hiệu ORB + FVG..." : "Loading Gate candles & syncing ORB + FVG signals..."}
            </Frame.Title>
            <Frame.Description>
              {isVi
                ? "Đang quét 4 mã XAUUSD, NAS100, US500, US30 trên tài khoản mô phỏng $10.000."
                : "Scanning XAUUSD, NAS100, US500, US30 across $10,000 simulated equity."}
            </Frame.Description>
          </Frame.Header>
          <Frame.Panel className="p-4">
            <Progress indeterminate size="sm" color="primary" aria-label="Loading NY ORB+FVG" />
          </Frame.Panel>
        </Frame>
      ) : null}

      {error ? (
        <Frame role="alert" className="shrink-0 border-bear/40">
          <Frame.Panel>
            <Frame.Row>
              <Frame.Media className="text-bear">
                <AlertTriangleIcon className="size-4" aria-hidden="true" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title>{isVi ? "Lỗi tải dữ liệu ORB + FVG" : "Failed to load ORB + FVG"}</Frame.Title>
                <Frame.Description className="text-bear">{error}</Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Button variant="outline" size="sm" onClick={() => void load({ bypassCache: true })}>
                  {isVi ? "Thử lại" : "Retry"}
                </Button>
              </Frame.Actions>
            </Frame.Row>
          </Frame.Panel>
        </Frame>
      ) : null}

      {!loading && !error && !telemetry ? (
        <EmptyState
          icon={TargetIcon}
          title={isVi ? "Chưa có dữ liệu NY ORB + FVG" : "No NY ORB + FVG data yet"}
          description={
            isVi
              ? "Nhấn quét lại để đồng bộ lịch sử 65 ngày và theo dõi tín hiệu trực tiếp."
              : "Reload to backfill 65-day Gate history and live session tracking."
          }
          action={
            <Button size="sm" onClick={() => void load({ bypassCache: true, scanAll: true })}>
              {isVi ? "Quét 4 mã ngay" : "Scan All 4 Symbols"}
            </Button>
          }
        />
      ) : null}

      {telemetry ? (
        <div
          data-testid="orb-tab"
          data-tab={tab}
          className="min-w-0 w-full flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden"
        >
          <SubtabTransitionStage
            tabKey={tab}
            order={ORB_TAB_ORDER}
            className="flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden"
          >
            {tab === "live" ? (
              <OrbLiveView
                symbol={symbol}
                timeframe={timeframe}
                candles={displayCandles}
                liveState={telemetry.liveState}
                liveClock={liveClock}
                latestSignal={telemetry.latestSignal}
                stats={telemetry.stats}
                riskPercent={riskPercent}
                isLive={isStreamConnected}
                isVi={isVi}
                onSelectSymbol={(next) => pushSearch({ symbol: next })}
                onOpenHistory={() => pushSearch({ tab: "history" })}
              />
            ) : (
              <OrbHistoryView
                signals={telemetry.signals}
                stats={telemetry.stats}
                riskPercent={riskPercent}
                scanningAll={scanningAll}
                isVi={isVi}
                onScanAll={() => void load({ silent: true, bypassCache: true, scanAll: true })}
                onSelectSymbolForChart={(sym) => pushSearch({ symbol: sym, tab: "live" })}
              />
            )}
          </SubtabTransitionStage>
        </div>
      ) : null}
    </div>
  );
}
