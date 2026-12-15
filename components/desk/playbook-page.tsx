"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  BookOpenCheckIcon,
} from "lucide-react";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  DEFAULT_PLAYBOOK_SYMBOLS,
  isPlaybookSoundAudible,
  loadLabSettings,
  sanitizePlaybookSoundSettings,
  sanitizePlaybookSymbols,
  saveLabSettings,
  togglePlaybookSoundMute,
  type LabSettings,
  type PlaybookSoundSettings,
} from "@/lib/lab-settings";
import {
  detectPlaybookSoundEvents,
  isPlaybookSoundEventEnabled,
  playPlaybookSound,
  preloadCustomPlaybookClips,
  snapshotFromPlaybookReport,
  stopAllPlaybookSounds,
  unlockPlaybookAudio,
  type PlaybookSignalSnapshot,
} from "@/lib/audio/playbook-sound";
import {
  advanceSignalLifecycle,
  decorateTrackedSignal,
  isPlausibleLiveBarForSignal,
  isTerminalSignalStatus,
  normalizeTimestampMs,
  type SignalStatsSummary,
  type TrackedSignalView,
} from "@/lib/signals/signal-lifecycle";
import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS, normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import { isCryptoSymbol } from "@/lib/forex/instruments";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import {
  createPlaybookBacktestFetcher,
  selectMatchingBacktestReport,
} from "@/lib/playbook/backtest-fetcher";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { useI18n } from "@/lib/i18n";
import { PlaybookFunnelView } from "./playbook/playbook-funnel-view";
import { PlaybookPreTradeView } from "./playbook/playbook-pretrade-view";
import { PlaybookLiveView } from "./playbook/playbook-live-view";
import { PlaybookBacktestView } from "./playbook/playbook-backtest-view";
import { PlaybookCommandDeck } from "./playbook/playbook-command-deck";
import {
  applyLivePlaybookState,
  mergePlaybookLiveCandles,
} from "./playbook/format";
import { EmptyState } from "./empty-state";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import { SubtabTransitionStage } from "@/components/shell/page-transition-stage";

const FIXED_HTF = "h4";
const FIXED_TIMEFRAME = "m5";
const FIXED_TIMEFRAME_LABEL = "H4 → M5";
const DEFAULT_ACCOUNT_BALANCE = 10_000;
const DEFAULT_RISK_PERCENT = 0.5;
const MODELS: Array<{ id: ExecutionModel; vi: string; en: string }> = [
  { id: "limit_ce", vi: "Limit CE 50%", en: "Limit CE 50%" },
  { id: "confirmation", vi: "Xác nhận", en: "Confirmation" },
  { id: "retest", vi: "Retest", en: "Retest" },
];

const PLAYBOOK_TAB_ORDER = ["funnel", "pretrade", "live", "backtest"] as const;
type PlaybookTab = (typeof PLAYBOOK_TAB_ORDER)[number];

const SUB_PAGES: Array<{
  id: PlaybookTab;
  vi: string;
  en: string;
}> = [
  { id: "funnel", vi: "Đọc Thị Trường", en: "Market Read" },
  { id: "pretrade", vi: "Cổng Vào Lệnh", en: "Pre-Trade Gate" },
  { id: "live", vi: "Tín Hiệu Live", en: "Live Signals" },
  { id: "backtest", vi: "Kiểm Chứng 100T", en: "100T Backtest" },
];

export function PlaybookPage({ initialReport }: { initialReport?: PlaybookTelemetryReport }) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const rawTab = (searchParams.get("tab") || "funnel").toLowerCase();
  const tab: PlaybookTab =
    rawTab === "pretrade" || rawTab === "scorecard" || rawTab === "sizing"
      ? "pretrade"
      : rawTab === "live"
        ? "live"
        : rawTab === "backtest" || rawTab === "audit"
          ? "backtest"
          : "funnel";
  const symbol = (searchParams.get("symbol") || initialReport?.symbol || "XAUUSD").toUpperCase();
  const timeframe = FIXED_TIMEFRAME;
  const htf = FIXED_HTF;
  const executionModel = (searchParams.get("model") || initialReport?.executionModel || "limit_ce") as ExecutionModel;
  const accountBalance = DEFAULT_ACCOUNT_BALANCE;
  const riskPercent = DEFAULT_RISK_PERCENT;

  const [report, setReport] = useState<PlaybookTelemetryReport | null>(initialReport ?? null);
  const [loading, setLoading] = useState(!initialReport);
  const [error, setError] = useState<string | null>(null);
  const initialHasBacktest = Boolean(initialReport && initialReport.stage8Audit.totalTrades > 0);
  const [backtestReport, setBacktestReport] = useState<PlaybookTelemetryReport | null>(
    initialHasBacktest ? initialReport! : null,
  );
  const [backtestLoading, setBacktestLoading] = useState(false);
  const [backtestError, setBacktestError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [playbookSymbols, setPlaybookSymbols] = useState<string[]>(() => [...DEFAULT_PLAYBOOK_SYMBOLS]);
  const [soundSettings, setSoundSettings] = useState<PlaybookSoundSettings>(DEFAULT_PLAYBOOK_SOUND_SETTINGS);
  const [liveClockMs, setLiveClockMs] = useState<number | null>(() => initialReport?.stage4Timing.timestamp ?? null);

  useEffect(() => {
    setLiveClockMs(Date.now());
    const timer = setInterval(() => {
      setLiveClockMs(Date.now());
    }, 10_000);
    return () => clearInterval(timer);
  }, []);

  const { liveCandle, batch: liveBatch, isConnected: isStreamConnected } = useCandleStream(symbol, timeframe);
  const persistedTransitionRef = useRef<string | null>(null);
  const prevSoundSnapshotRef = useRef<PlaybookSignalSnapshot | null>(null);
  const playedSoundKeysRef = useRef<Set<string>>(new Set());
  const lastStreamBarTsRef = useRef<number>(0);
  const liveBarsBufferRef = useRef<Map<number, OhlcBar>>(new Map());
  const barReloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastGapReloadAtRef = useRef<number>(0);
  const reportCacheRef = useRef<Map<string, PlaybookTelemetryReport>>(new Map());
  const activeRequestKeyRef = useRef<string>("");
  const activeBacktestSeqRef = useRef<number>(0);
  const backtestFetcherRef = useRef<ReturnType<typeof createPlaybookBacktestFetcher> | null>(null);
  if (!backtestFetcherRef.current) {
    backtestFetcherRef.current = createPlaybookBacktestFetcher();
  }

  const load = useCallback(async (opts?: { silent?: boolean; bypassCache?: boolean }) => {
    const reqKey = `${symbol}:${executionModel}`;
    activeRequestKeyRef.current = reqKey;
    const cached = reportCacheRef.current.get(reqKey);
    const silent = Boolean(opts?.silent) || Boolean(cached && !opts?.bypassCache);
    if (cached && !opts?.silent) {
      setReport(cached);
      setLoading(false);
      setError(null);
    }
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const params = new URLSearchParams({
        symbol,
        timeframe,
        htf,
        executionModel,
        accountBalance: String(accountBalance),
        riskPercent: String(riskPercent),
        includeBacktest: "false",
      });
      if (opts?.bypassCache) {
        params.set("bypassCache", "true");
      }
      const res = await fetch(`/api/desk/playbook?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error || "Playbook request failed");
      if (activeRequestKeyRef.current !== reqKey) return;
      const nextReport = json.data as PlaybookTelemetryReport;
      reportCacheRef.current.set(reqKey, nextReport);
      persistedTransitionRef.current = null;
      setReport(nextReport);
    } catch (err: unknown) {
      if (activeRequestKeyRef.current !== reqKey) return;
      if (!silent) {
        setError(err instanceof Error ? err.message : "Playbook request failed");
      }
    } finally {
      if (!silent && activeRequestKeyRef.current === reqKey) {
        setLoading(false);
      }
    }
  }, [accountBalance, executionModel, htf, riskPercent, symbol, timeframe]);

  const loadBacktest = useCallback(
    async (opts?: { bypassCache?: boolean }) => {
      const seq = ++activeBacktestSeqRef.current;
      const cached = !opts?.bypassCache
        ? backtestFetcherRef.current!.getCached(symbol, executionModel)
        : undefined;
      if (cached) {
        setBacktestReport(cached);
        setBacktestLoading(false);
        setBacktestError(null);
        return;
      }
      setBacktestReport((prev) =>
        selectMatchingBacktestReport(prev, symbol, executionModel),
      );
      setBacktestLoading(true);
      setBacktestError(null);
      try {
        const next = await backtestFetcherRef.current!.load({
          symbol,
          executionModel,
          accountBalance,
          riskPercent,
          bypassCache: opts?.bypassCache,
        });
        if (!next || activeBacktestSeqRef.current !== seq) return;
        setBacktestReport(next);
      } catch (err: unknown) {
        if (activeBacktestSeqRef.current !== seq) return;
        setBacktestError(err instanceof Error ? err.message : "Playbook backtest failed");
      } finally {
        if (activeBacktestSeqRef.current === seq) {
          setBacktestLoading(false);
        }
      }
    },
    [accountBalance, executionModel, riskPercent, symbol],
  );

  useEffect(() => {
    if (initialReport) return;
    void load();
  }, [initialReport, load]);

  useEffect(() => {
    if (tab !== "backtest") {
      activeBacktestSeqRef.current += 1;
      backtestFetcherRef.current?.abort();
      setBacktestLoading(false);
      return;
    }
    const matchedInitial = selectMatchingBacktestReport(
      initialReport,
      symbol,
      executionModel,
    );
    if (matchedInitial) {
      activeBacktestSeqRef.current += 1;
      backtestFetcherRef.current?.abort();
      setBacktestReport(matchedInitial);
      setBacktestLoading(false);
      setBacktestError(null);
      return;
    }
    void loadBacktest();
    return () => {
      backtestFetcherRef.current?.abort();
    };
  }, [executionModel, initialReport, loadBacktest, symbol, tab]);

  // Sync Playbook audio & pair selection settings from Settings / localStorage
  useEffect(() => {
    const initial = loadLabSettings();
    setSoundSettings(sanitizePlaybookSoundSettings(initial.playbookSounds));
    setPlaybookSymbols(sanitizePlaybookSymbols(initial.playbookSymbols));
    void preloadCustomPlaybookClips();
    const handleSettingsChanged = (event: Event) => {
      const detail = (event as CustomEvent<LabSettings>).detail;
      const latest = detail ?? loadLabSettings();
      setSoundSettings(sanitizePlaybookSoundSettings(latest.playbookSounds));
      if (latest.playbookSymbols) {
        setPlaybookSymbols(sanitizePlaybookSymbols(latest.playbookSymbols));
      }
    };
    window.addEventListener("charterm:settings-changed", handleSettingsChanged);
    window.addEventListener("pointerdown", unlockPlaybookAudio, { once: true });
    window.addEventListener("keydown", unlockPlaybookAudio, { once: true });
    return () => {
      window.removeEventListener("charterm:settings-changed", handleSettingsChanged);
      window.removeEventListener("pointerdown", unlockPlaybookAudio);
      window.removeEventListener("keydown", unlockPlaybookAudio);
    };
  }, []);

  // Reset stream bar tracker & live candle buffer when switching symbol or timeframe
  useEffect(() => {
    lastStreamBarTsRef.current = 0;
    persistedTransitionRef.current = null;
    liveBarsBufferRef.current.clear();
    lastGapReloadAtRef.current = 0;
    if (barReloadTimerRef.current) {
      clearTimeout(barReloadTimerRef.current);
      barReloadTimerRef.current = null;
    }
    return () => {
      if (barReloadTimerRef.current) {
        clearTimeout(barReloadTimerRef.current);
        barReloadTimerRef.current = null;
      }
    };
  }, [symbol, timeframe]);

  // Auto-refresh silently when a new M5 bar opens (timer stored in ref so subsequent
  // intra-bar SSE ticks never cancel the pending reload).
  useEffect(() => {
    if (!liveCandle) return;
    const barTs = normalizeTimestampMs(liveCandle.time);
    if (barTs <= 0) return;
    if (lastStreamBarTsRef.current === 0) {
      lastStreamBarTsRef.current = barTs;
      return;
    }
    if (barTs > lastStreamBarTsRef.current) {
      lastStreamBarTsRef.current = barTs;
      if (barReloadTimerRef.current) {
        clearTimeout(barReloadTimerRef.current);
      }
      barReloadTimerRef.current = setTimeout(() => {
        barReloadTimerRef.current = null;
        void load({ silent: true, bypassCache: true });
      }, 1400);
    }
  }, [liveCandle, load]);

  // Catch up missing bars when returning to the tab after >15s in background
  useEffect(() => {
    let hiddenAt = 0;
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (document.visibilityState === "visible") {
        if (hiddenAt > 0 && Date.now() - hiddenAt > 15_000) {
          void load({ silent: true });
        }
        hiddenAt = 0;
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [load]);

  useEffect(() => {
    if (isStreamConnected) return;
    const timer = setInterval(() => {
      void load({ silent: true });
    }, 60_000);
    return () => clearInterval(timer);
  }, [isStreamConnected, load]);

  // Apply real-time SSE candle ticks to both trackedSignal and chart candles.
  // Strict symbol + timeframe match prevents cross-pair ticks during pair switches.
  const { effectiveReport, hasCandleGap } = useMemo<{
    effectiveReport: PlaybookTelemetryReport | null;
    hasCandleGap: boolean;
  }>(() => {
    if (!report) return { effectiveReport: null, hasCandleGap: false };
    if (
      report.symbol.toUpperCase() !== symbol.toUpperCase() ||
      report.timeframe.toLowerCase() !== timeframe.toLowerCase()
    ) {
      return { effectiveReport: report, hasCandleGap: false };
    }

    const incoming =
      liveBatch && liveBatch.length > 0
        ? liveBatch
        : liveCandle
          ? [liveCandle]
          : [];
    if (incoming.length === 0 && liveBarsBufferRef.current.size === 0) {
      return {
        effectiveReport:
          liveClockMs != null
            ? applyLivePlaybookState({ report, nowMs: liveClockMs })
            : report,
        hasCandleGap: false,
      };
    }

    const stepMs = TIMEFRAME_MS[normalizeTimeframe(timeframe)] ?? 5 * 60 * 1000;
    const { candles: nextCandles, hasGap } = mergePlaybookLiveCandles({
      baseCandles: report.recentCandles,
      incoming,
      buffer: liveBarsBufferRef.current,
      symbol,
      stepMs,
      maxBars: 180,
    });

    if (!liveCandle) {
      return {
        effectiveReport: applyLivePlaybookState({
          report,
          recentCandles: nextCandles,
          nowMs: liveClockMs ?? undefined,
        }),
        hasCandleGap: hasGap,
      };
    }

    const liveTsMs = normalizeTimestampMs(liveCandle.time);
    const liveBarPayload = {
      timestamp: liveTsMs,
      open: liveCandle.open,
      high: liveCandle.high,
      low: liveCandle.low,
      close: liveCandle.close,
    };
    const lastServerBar = report.recentCandles?.[report.recentCandles.length - 1];
    const maxPct = isCryptoSymbol(symbol) ? 0.15 : 0.025;
    const matchesRecentServerBar =
      !lastServerBar ||
      !(lastServerBar.close > 0) ||
      Math.abs(liveTsMs - normalizeTimestampMs(lastServerBar.timestamp)) > stepMs * 3 ||
      [liveBarPayload.open, liveBarPayload.high, liveBarPayload.low, liveBarPayload.close].every(
        (px) => Math.abs(px - lastServerBar.close) / lastServerBar.close <= maxPct,
      );

    let nextTracked = report.trackedSignal ?? null;
    if (
      nextTracked &&
      nextTracked.symbol.toUpperCase() === symbol.toUpperCase() &&
      nextTracked.timeframe.toLowerCase() === timeframe.toLowerCase() &&
      matchesRecentServerBar &&
      isPlausibleLiveBarForSignal(liveBarPayload, nextTracked)
    ) {
      const advanced = advanceSignalLifecycle(
        nextTracked,
        [],
        liveBarPayload,
        liveClockMs ?? Date.now(),
      );
      nextTracked = decorateTrackedSignal(advanced, {
        awaitingNewSetup: isTerminalSignalStatus(advanced.status),
      });
    }

    return {
      effectiveReport: {
        ...applyLivePlaybookState({
          report,
          liveCandle,
          recentCandles: nextCandles,
          nowMs: liveClockMs ?? undefined,
        }),
        trackedSignal: nextTracked,
      },
      hasCandleGap: hasGap,
    };
  }, [liveBatch, liveCandle, liveClockMs, report, symbol, timeframe]);

  // Immediately backfill if live stream detects a missing-bar gap against server history
  useEffect(() => {
    if (!hasCandleGap) return;
    const now = Date.now();
    if (now - lastGapReloadAtRef.current < 5_000) return;
    lastGapReloadAtRef.current = now;
    void load({ silent: true });
  }, [hasCandleGap, load]);

  // Persist live SSE status transitions (e.g., PENDING -> ACTIVE, ACTIVE -> TP1_HIT/SL_HIT, TP1_HIT -> TP2_HIT/BE_HIT)
  useEffect(() => {
    const baseTracked = report?.trackedSignal;
    const liveTracked = effectiveReport?.trackedSignal;
    if (!report || !baseTracked || !liveTracked || !liveCandle) return;
    if (
      report.symbol.toUpperCase() !== symbol.toUpperCase() ||
      report.timeframe.toLowerCase() !== timeframe.toLowerCase()
    ) {
      return;
    }
    if (
      baseTracked.symbol.toUpperCase() !== symbol.toUpperCase() ||
      baseTracked.timeframe.toLowerCase() !== timeframe.toLowerCase()
    ) {
      return;
    }
    if (baseTracked.status === liveTracked.status) return;

    const transitionKey = `${baseTracked.id}:${baseTracked.status}->${liveTracked.status}`;
    if (persistedTransitionRef.current === transitionKey) return;
    persistedTransitionRef.current = transitionKey;

    void fetch("/api/desk/playbook/signals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "evaluate_live",
        id: baseTracked.id,
        symbol,
        timeframe,
        eventTimeMs: Date.now(),
        liveBar: {
          timestamp: normalizeTimestampMs(liveCandle.time),
          open: liveCandle.open,
          high: liveCandle.high,
          low: liveCandle.low,
          close: liveCandle.close,
        },
      }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && json.data) {
          setReport((prev) =>
            prev
              ? {
                  ...prev,
                  trackedSignal: (json.data.signal as TrackedSignalView | null) ?? prev.trackedSignal,
                  liveStats: (json.data.stats as SignalStatsSummary | undefined) ?? prev.liveStats,
                }
              : prev,
          );
        }
      })
      .catch(() => {
        /* non-fatal: next sync reconciles from candles */
      });
  }, [effectiveReport?.trackedSignal, liveCandle, report?.trackedSignal, symbol, timeframe]);

  const handleCancelPending = useCallback(async (signalId: string) => {
    setCancelling(true);
    try {
      const res = await fetch("/api/desk/playbook/signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          id: signalId,
          symbolFilter: symbol,
          timeframeFilter: timeframe,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setReport((prev) =>
          prev
            ? {
                ...prev,
                trackedSignal: json.data.signal as TrackedSignalView,
                liveStats: (json.data.stats as SignalStatsSummary | undefined) ?? prev.liveStats,
              }
            : prev,
        );
      }
    } finally {
      setCancelling(false);
    }
  }, [symbol, timeframe]);

  const handleLiveSignalsMutated = useCallback(
    (patch: { trackedSignal?: TrackedSignalView | null; liveStats?: SignalStatsSummary }) => {
      setReport((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          trackedSignal:
            patch.trackedSignal !== undefined ? patch.trackedSignal : prev.trackedSignal,
          liveStats: patch.liveStats ?? prev.liveStats,
        };
      });
    },
    [],
  );

  const pushSearch = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(location.searchStr);
      for (const [key, value] of Object.entries(patch)) {
        if (value == null || value === "") next.delete(key);
        else next.set(key, value);
      }
      navigate({
        to: "/playbook",
        search: Object.fromEntries(next.entries()),
      });
    },
    [location.searchStr, navigate],
  );

  const handleTabChange = useCallback(
    (nextTab: PlaybookTab) => {
      pushSearch({ tab: nextTab === "funnel" ? null : nextTab });
    },
    [pushSearch],
  );

  const persistPlaybookSymbols = useCallback((nextSymbols: string[]) => {
    const sanitized = sanitizePlaybookSymbols(nextSymbols);
    setPlaybookSymbols(sanitized);
    const current = loadLabSettings();
    saveLabSettings({ ...current, playbookSymbols: sanitized });
  }, []);

  const handleSelectSymbol = useCallback(
    (nextSymbol: string) => {
      const clean = nextSymbol.trim().toUpperCase();
      if (!clean) return;
      if (playbookSymbols.length <= 1) {
        persistPlaybookSymbols([clean]);
      } else if (!playbookSymbols.includes(clean)) {
        persistPlaybookSymbols([...playbookSymbols, clean]);
      }
      pushSearch({ symbol: clean === "XAUUSD" ? null : clean });
    },
    [persistPlaybookSymbols, playbookSymbols, pushSearch],
  );

  const handleTogglePlaybookSymbol = useCallback(
    (targetSymbol: string) => {
      const clean = targetSymbol.trim().toUpperCase();
      if (!clean) return;
      const exists = playbookSymbols.includes(clean);
      if (exists) {
        if (playbookSymbols.length <= 1) return;
        const remaining = playbookSymbols.filter((s) => s !== clean);
        persistPlaybookSymbols(remaining);
        if (symbol.toUpperCase() === clean && remaining[0]) {
          pushSearch({ symbol: remaining[0] === "XAUUSD" ? null : remaining[0] });
        }
      } else {
        persistPlaybookSymbols([...playbookSymbols, clean]);
      }
    },
    [persistPlaybookSymbols, playbookSymbols, pushSearch, symbol],
  );

  const handleResetPlaybookSymbols = useCallback(() => {
    persistPlaybookSymbols([...DEFAULT_PLAYBOOK_SYMBOLS]);
    if (symbol.toUpperCase() !== "XAUUSD") {
      pushSearch({ symbol: null });
    }
  }, [persistPlaybookSymbols, pushSearch, symbol]);

  const displayReport = effectiveReport ?? report;

  // Trigger Playbook chimes + optional Local AI voice sequentially when setup forms or hits Fill/TP1/TP2/SL
  useEffect(() => {
    const nextSnapshot = snapshotFromPlaybookReport(displayReport);
    const prevSnapshot = prevSoundSnapshotRef.current;
    prevSoundSnapshotRef.current = nextSnapshot;
    if (!nextSnapshot) return;

    const events = detectPlaybookSoundEvents(prevSnapshot, nextSnapshot);
    if (events.length === 0) return;

    const queued: Array<{ kind: (typeof events)[number]["kind"] }> = [];
    for (const evt of events) {
      if (playedSoundKeysRef.current.has(evt.dedupKey)) continue;
      if (!isPlaybookSoundEventEnabled(evt.kind, soundSettings)) continue;
      playedSoundKeysRef.current.add(evt.dedupKey);
      if (playedSoundKeysRef.current.size > 64) {
        const oldest = playedSoundKeysRef.current.values().next().value;
        if (oldest) playedSoundKeysRef.current.delete(oldest);
      }
      queued.push({ kind: evt.kind });
    }
    if (queued.length === 0) return;

    let cancelled = false;
    const tradingPrefs = loadLabSettings().tradingSounds;
    const trackedSig = displayReport?.trackedSignal ?? null;
    const sizing = displayReport?.stage7Sizing;
    const voiceLang = tradingPrefs?.voiceLang ?? "en";
    const voiceCtx = {
      symbol: displayReport?.symbol ?? nextSnapshot.symbol,
      stance: trackedSig?.stance ?? nextSnapshot.verdictStance,
      executionModel: nextSnapshot.executionModel,
      voiceAnnounceOrderType: tradingPrefs?.voiceAnnounceOrderType,
      entry: trackedSig?.entryFilledPrice ?? trackedSig?.entryPrice ?? sizing?.entryPrice,
      sl: trackedSig?.activeStopLoss ?? trackedSig?.stopLoss ?? sizing?.stopLoss,
      tp1: trackedSig?.takeProfit1 ?? sizing?.takeProfit1,
      tp2: trackedSig?.takeProfit2 ?? sizing?.takeProfit2,
      scoreGrade: trackedSig?.scoreGrade ?? null,
      voiceAfterSound: soundSettings.voiceAfterSound,
      ttsEngine: tradingPrefs?.ttsEngine ?? "kokoro",
      voiceLang,
      ttsVoice:
        voiceLang === "vi"
          ? tradingPrefs?.ttsVoiceVi ?? "vi_VN-vais1000-medium"
          : tradingPrefs?.ttsVoiceEn ?? "af_heart",
      ttsSpeed: tradingPrefs?.ttsSpeed ?? 1.05,
      voiceIncludePrice: tradingPrefs?.voiceIncludePrice !== false,
    };

    const vol = soundSettings.volume;
    const pack = soundSettings.pack ?? "meme";

    void (async () => {
      for (const item of queued) {
        if (cancelled) break;
        await playPlaybookSound(item.kind, vol, pack, voiceCtx);
        if (cancelled) break;
        if (queued.length > 1) {
          await new Promise<void>((r) => setTimeout(r, 140));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [displayReport, soundSettings]);

  const handleToggleSoundQuick = useCallback(() => {
    const current = loadLabSettings();
    const currentSound = sanitizePlaybookSoundSettings(current.playbookSounds);
    const nextSound = togglePlaybookSoundMute(currentSound);
    saveLabSettings({ ...current, playbookSounds: nextSound });
    setSoundSettings(nextSound);
    if (isPlaybookSoundAudible(nextSound)) {
      unlockPlaybookAudio();
      playPlaybookSound("signal", Math.max(0.25, nextSound.volume), nextSound.pack ?? "meme");
    } else {
      stopAllPlaybookSounds();
    }
  }, []);
  const verdict = displayReport?.topVerdict;
  const tracked = displayReport?.trackedSignal ?? null;

  const stanceBadge = useMemo(() => {
    if (tracked && tracked.isValid) {
      return tracked.stance === "buy"
        ? { variant: "success" as const, label: isVi ? "MUA" : "BUY" }
        : { variant: "destructive" as const, label: isVi ? "BÁN" : "SELL" };
    }
    if (!verdict) return null;
    return verdict.stance === "buy"
      ? { variant: "success" as const, label: isVi ? "MUA" : "BUY" }
      : verdict.stance === "sell"
        ? { variant: "destructive" as const, label: isVi ? "BÁN" : "SELL" }
        : { variant: "warning" as const, label: isVi ? "CHỜ" : "WAIT" };
  }, [isVi, tracked, verdict]);

  const activeTab: PlaybookTab = tab;
  const activeSubPage = SUB_PAGES.find((item) => item.id === activeTab) ?? SUB_PAGES[0];

  const shownEntry = tracked ? tracked.entryPrice : (displayReport?.stage7Sizing.entryPrice ?? 0);
  const shownSl = tracked
    ? tracked.status === "TP1_HIT"
      ? tracked.activeStopLoss
      : tracked.stopLoss
    : (displayReport?.stage7Sizing.stopLoss ?? 0);
  const shownSlLabel = tracked?.status === "TP1_HIT" ? "SL (BE)" : "SL";
  const shownTp1 = tracked ? tracked.takeProfit1 : (displayReport?.stage7Sizing.takeProfit1 ?? 0);
  const shownTp2 = tracked ? tracked.takeProfit2 : (displayReport?.stage7Sizing.takeProfit2 ?? 0);
  const shownLot = tracked ? tracked.lotSize : (displayReport?.stage7Sizing.recommendedLotSize ?? 0);

  const quickStats = useMemo(() => {
    const live = displayReport?.liveStats;
    if (live && live.closedTradesCount > 0) {
      return {
        label: isVi ? "Thực tế" : "Live",
        wr: live.winRatePct,
        tp1: live.tp1HitRatePct,
        sl: live.slHitRatePct,
        n: live.closedTradesCount,
      };
    }
    const audit = displayReport?.stage8Audit;
    if (audit && audit.totalTrades > 0) {
      return {
        label: "BT",
        wr: audit.winRatePct,
        tp1: audit.outcomeBreakdown?.tp1HitRatePct ?? 0,
        sl: audit.outcomeBreakdown?.slHitRatePct ?? 0,
        n: audit.totalTrades,
      };
    }
    return null;
  }, [displayReport?.liveStats, displayReport?.stage8Audit, isVi]);

  return (
    <div
      data-testid="playbook-page"
      data-amoled-cards="true"
      className="flex flex-col min-w-0 w-full lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden p-1.5 sm:p-2 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-2 gap-1.5"
    >
      <h1 className="sr-only">
        {isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"}
      </h1>
      {/* Avionics Telemetry Command Deck: shown strictly on single-pair Live Execution tabs (Market Read & Pre-Trade Gate) */}
      {(tab === "funnel" || tab === "pretrade") || (!displayReport && tab !== "backtest") ? (
        <PlaybookCommandDeck
          symbol={symbol}
          onSelectSymbol={handleSelectSymbol}
          timeframeLabel={FIXED_TIMEFRAME_LABEL}
          executionModel={executionModel}
          models={MODELS}
          onSelectModel={(model) => pushSearch({ model })}
          activeSubPageLabel={isVi ? activeSubPage.vi : activeSubPage.en}
          isVi={isVi}
          verdict={verdict}
          displayReport={displayReport}
          tracked={tracked}
          stanceBadge={stanceBadge}
          shownEntry={shownEntry}
          shownSl={shownSl}
          shownSlLabel={shownSlLabel}
          shownTp1={shownTp1}
          shownTp2={shownTp2}
          shownLot={shownLot}
          quickStats={quickStats}
          isStreamConnected={isStreamConnected}
          cancelling={cancelling}
          onCancelPending={(signalId) => void handleCancelPending(signalId)}
          onOpenScorecard={() => handleTabChange("pretrade")}
          onOpenAudit={() => handleTabChange(quickStats?.label === "BT" ? "backtest" : "live")}
          soundEnabled={isPlaybookSoundAudible(soundSettings)}
          onToggleSound={handleToggleSoundQuick}
          loading={loading}
          onReload={() => void load({ bypassCache: true })}
        />
      ) : null}

      {tab !== "backtest" && loading && !displayReport ? (
        <Frame variant="band" className="shrink-0">
          <Frame.Header>
            <Frame.Title>{isVi ? "Đang đọc nến và chấm điểm..." : "Reading bars and scoring the setup..."}</Frame.Title>
            <Frame.Description>
              {isVi
                ? `Đang tổng hợp dữ liệu ${symbol} (${htf.toUpperCase()} → ${timeframe.toUpperCase()}) trên nến đã đóng.`
                : `Evaluating ${symbol} (${htf.toUpperCase()} → ${timeframe.toUpperCase()}) on closed bars.`}
            </Frame.Description>
          </Frame.Header>
          <Frame.Panel className="p-4">
            <Progress
              indeterminate
              size="sm"
              color="primary"
              aria-label={isVi ? "Đang tải báo cáo Playbook" : "Loading Playbook report"}
            />
          </Frame.Panel>
        </Frame>
      ) : null}

      {tab !== "backtest" && error ? (
        <Frame role="alert" className="shrink-0 border-bear/40">
          <Frame.Panel>
            <Frame.Row>
              <Frame.Media className="text-bear">
                <AlertTriangleIcon className="size-4" aria-hidden="true" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title>{isVi ? "Không thể tải dữ liệu Playbook" : "Unable to load Playbook report"}</Frame.Title>
                <Frame.Description className="whitespace-normal text-bear">{error}</Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Button variant="outline" size="sm" onClick={() => void load()}>
                  {isVi ? "Thử lại" : "Retry"}
                </Button>
              </Frame.Actions>
            </Frame.Row>
          </Frame.Panel>
        </Frame>
      ) : null}

      {tab !== "backtest" && !loading && !error && !displayReport ? (
        <EmptyState
          icon={BookOpenCheckIcon}
          title={isVi ? "Chưa có báo cáo Playbook" : "No Playbook report yet"}
          description={
            isVi
              ? "Tải lại nến để đánh giá 5 tầng đọc thị trường, vùng giá và điểm A+."
              : "Reload closed bars to evaluate the 5 market-read gates, POI, and A+ score."
          }
          action={
            <Button variant="default" size="sm" onClick={() => void load()}>
              {isVi ? "Tải lại nến" : "Reload bars"}
            </Button>
          }
          chatQuery={`Phân tích ${symbol} ${timeframe.toUpperCase()} theo Playbook 2026`}
        />
      ) : null}

      {tab === "backtest" || displayReport ? (
        <div
          data-testid="playbook-tab"
          data-tab={tab}
          className="min-w-0 w-full flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden"
        >
          <SubtabTransitionStage
            tabKey={tab}
            order={PLAYBOOK_TAB_ORDER}
            className="flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden"
          >
            {tab === "pretrade" && displayReport ? (
              <PlaybookPreTradeView
                report={displayReport}
                isVi={isVi}
                onOpenFunnel={() => handleTabChange("funnel")}
                onOpenBacktest={() => handleTabChange("backtest")}
              />
            ) : null}
            {tab === "live" && displayReport ? (
              <PlaybookLiveView
                report={displayReport}
                isVi={isVi}
                symbol={symbol}
                selectedSymbols={playbookSymbols}
                onSelectSymbol={handleSelectSymbol}
                onToggleSymbol={handleTogglePlaybookSymbol}
                onResetSymbols={handleResetPlaybookSymbols}
                timeframeLabel={FIXED_TIMEFRAME_LABEL}
                executionModel={executionModel}
                models={MODELS}
                onSelectModel={(model) => pushSearch({ model })}
                soundEnabled={isPlaybookSoundAudible(soundSettings)}
                onToggleSound={handleToggleSoundQuick}
                reloading={loading}
                onReload={() => void load({ bypassCache: true })}
                onLiveSignalsMutated={handleLiveSignalsMutated}
              />
            ) : null}
            {tab === "backtest" ? (
              <PlaybookBacktestView
                report={
                  selectMatchingBacktestReport(backtestReport, symbol, executionModel) ??
                  selectMatchingBacktestReport(displayReport, symbol, executionModel)
                }
                isVi={isVi}
                symbol={symbol}
                selectedSymbols={playbookSymbols}
                onSelectSymbol={handleSelectSymbol}
                onToggleSymbol={handleTogglePlaybookSymbol}
                onResetSymbols={handleResetPlaybookSymbols}
                timeframeLabel={FIXED_TIMEFRAME_LABEL}
                executionModel={executionModel}
                models={MODELS}
                onSelectModel={(model) => pushSearch({ model })}
                loading={backtestLoading}
                error={backtestError}
                onReload={() => void loadBacktest({ bypassCache: true })}
                onOpenLive={() => handleTabChange("live")}
              />
            ) : null}
            {tab === "funnel" && displayReport ? (
              <PlaybookFunnelView
                report={displayReport}
                isVi={isVi}
                isLive={isStreamConnected}
                onOpenPreTrade={() => handleTabChange("pretrade")}
              />
            ) : null}
          </SubtabTransitionStage>
        </div>
      ) : null}
    </div>
  );
}
