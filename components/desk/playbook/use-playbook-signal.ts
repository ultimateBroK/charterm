"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  isPlaybookSoundAudible,
  loadLabSettings,
  sanitizePlaybookSoundSettings,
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
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import {
  applyLivePlaybookState,
  mergePlaybookLiveCandles,
} from "@/components/desk/playbook/format";

const COCKPIT_PLAYBOOK_MODEL_KEY = "charterm:cockpit-playbook-model";
const FIXED_HTF = "h4";
const FIXED_TIMEFRAME = "m5";

export interface UsePlaybookSignalOptions {
  symbol: string;
  enabled: boolean;
  accountBalance?: number;
  riskPercent?: number;
}

export interface PlaybookSignalState {
  report: PlaybookTelemetryReport | null;
  rawReport: PlaybookTelemetryReport | null;
  loading: boolean;
  error: string | null;
  cancelling: boolean;
  executionModel: ExecutionModel;
  setExecutionModel: (next: ExecutionModel) => void;
  isStreamConnected: boolean;
  soundEnabled: boolean;
  toggleSound: () => void;
  reload: (opts?: { bypassCache?: boolean }) => void;
  cancelPending: (signalId: string) => Promise<void>;
  accountBalance: number;
  riskPercent: number;
}

function isExecutionModel(value: unknown): value is ExecutionModel {
  return value === "limit_ce" || value === "confirmation" || value === "retest";
}

/**
 * Compact H1 -> M5 Playbook controller for chart overlay projection.
 * Shares the same live SSE candle merge, SQLite lifecycle persistence, and sound
 * notifications as `/playbook` while requesting `mode=compact` (no 2500-bar backtest).
 */
export function usePlaybookSignal({
  symbol,
  enabled,
  accountBalance,
  riskPercent: rawRiskPercent,
}: UsePlaybookSignalOptions): PlaybookSignalState {
  const cleanSymbol = (symbol || "XAUUSD").toUpperCase();
  const stableBalance =
    accountBalance && Number.isFinite(accountBalance) && accountBalance > 0
      ? Math.max(100, Math.round(accountBalance / 10) * 10)
      : 10_000;
  const riskPercent =
    rawRiskPercent && Number.isFinite(rawRiskPercent) && rawRiskPercent > 0 && rawRiskPercent <= 5
      ? Number(rawRiskPercent.toFixed(2))
      : 0.5;

  const [executionModel, setExecutionModelState] = useState<ExecutionModel>("limit_ce");
  const [report, setReport] = useState<PlaybookTelemetryReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [soundSettings, setSoundSettings] = useState<PlaybookSoundSettings>(
    DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  );
  const [liveClockMs, setLiveClockMs] = useState<number | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(COCKPIT_PLAYBOOK_MODEL_KEY);
      if (isExecutionModel(saved)) {
        setExecutionModelState(saved);
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  const setExecutionModel = useCallback((next: ExecutionModel) => {
    setExecutionModelState(next);
    try {
      window.localStorage.setItem(COCKPIT_PLAYBOOK_MODEL_KEY, next);
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    setLiveClockMs(Date.now());
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setLiveClockMs(Date.now());
    }, 10_000);
    return () => clearInterval(timer);
  }, [enabled]);

  useEffect(() => {
    const initial = loadLabSettings();
    setSoundSettings(sanitizePlaybookSoundSettings(initial.playbookSounds));
    if (enabled) {
      void preloadCustomPlaybookClips();
    }
    const handleSettingsChanged = (event: Event) => {
      const detail = (event as CustomEvent<LabSettings>).detail;
      const latest = detail ?? loadLabSettings();
      setSoundSettings(sanitizePlaybookSoundSettings(latest.playbookSounds));
    };
    window.addEventListener("charterm:settings-changed", handleSettingsChanged);
    if (enabled) {
      window.addEventListener("pointerdown", unlockPlaybookAudio, { once: true });
      window.addEventListener("keydown", unlockPlaybookAudio, { once: true });
    }
    return () => {
      window.removeEventListener("charterm:settings-changed", handleSettingsChanged);
      window.removeEventListener("pointerdown", unlockPlaybookAudio);
      window.removeEventListener("keydown", unlockPlaybookAudio);
    };
  }, [enabled]);

  const { liveCandle, batch: liveBatch, isConnected: isStreamConnected } = useCandleStream(
    enabled ? cleanSymbol : "",
    enabled ? FIXED_TIMEFRAME : "",
  );

  const persistedTransitionRef = useRef<string | null>(null);
  const prevSoundSnapshotRef = useRef<PlaybookSignalSnapshot | null>(null);
  const playedSoundKeysRef = useRef<Set<string>>(new Set());
  const lastStreamBarTsRef = useRef<number>(0);
  const liveBarsBufferRef = useRef<Map<number, OhlcBar>>(new Map());
  const barReloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastGapReloadAtRef = useRef<number>(0);
  const reportCacheRef = useRef<Map<string, PlaybookTelemetryReport>>(new Map());
  const activeRequestKeyRef = useRef<string>("");

  const load = useCallback(
    async (opts?: { silent?: boolean; bypassCache?: boolean }) => {
      if (!enabled) return;
      const reqKey = `${cleanSymbol}:${executionModel}:${stableBalance}:${riskPercent}`;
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
          symbol: cleanSymbol,
          timeframe: FIXED_TIMEFRAME,
          htf: FIXED_HTF,
          executionModel,
          accountBalance: String(stableBalance),
          riskPercent: String(riskPercent),
          mode: "compact",
        });
        if (opts?.bypassCache) {
          params.set("bypassCache", "true");
        }
        const res = await fetch(`/api/desk/playbook?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || "Playbook request failed");
        }
        if (activeRequestKeyRef.current !== reqKey) return;
        const nextReport = json.data as PlaybookTelemetryReport;
        reportCacheRef.current.set(reqKey, nextReport);
        if (reportCacheRef.current.size > 16) {
          const oldest = reportCacheRef.current.keys().next().value;
          if (oldest) reportCacheRef.current.delete(oldest);
        }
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
    },
    [cleanSymbol, enabled, executionModel, riskPercent, stableBalance],
  );

  useEffect(() => {
    if (!enabled) return;
    void load();
  }, [enabled, load]);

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
  }, [cleanSymbol, enabled]);

  useEffect(() => {
    if (!enabled || !liveCandle) return;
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
  }, [enabled, liveCandle, load]);

  useEffect(() => {
    if (!enabled || isStreamConnected) return;
    const timer = setInterval(() => {
      void load({ silent: true });
    }, 60_000);
    return () => clearInterval(timer);
  }, [enabled, isStreamConnected, load]);

  const { effectiveReport, hasCandleGap } = useMemo<{
    effectiveReport: PlaybookTelemetryReport | null;
    hasCandleGap: boolean;
  }>(() => {
    if (!report) return { effectiveReport: null, hasCandleGap: false };
    if (
      report.symbol.toUpperCase() !== cleanSymbol ||
      report.timeframe.toLowerCase() !== FIXED_TIMEFRAME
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

    const stepMs = TIMEFRAME_MS[normalizeTimeframe(FIXED_TIMEFRAME)] ?? 5 * 60 * 1000;
    const { candles: nextCandles, hasGap } = mergePlaybookLiveCandles({
      baseCandles: report.recentCandles,
      incoming,
      buffer: liveBarsBufferRef.current,
      symbol: cleanSymbol,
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
    const maxPct = isCryptoSymbol(cleanSymbol) ? 0.15 : 0.025;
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
      nextTracked.symbol.toUpperCase() === cleanSymbol &&
      nextTracked.timeframe.toLowerCase() === FIXED_TIMEFRAME &&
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
  }, [cleanSymbol, liveBatch, liveCandle, liveClockMs, report]);

  useEffect(() => {
    if (!enabled || !hasCandleGap) return;
    const now = Date.now();
    if (now - lastGapReloadAtRef.current < 5_000) return;
    lastGapReloadAtRef.current = now;
    void load({ silent: true });
  }, [enabled, hasCandleGap, load]);

  useEffect(() => {
    if (!enabled) return;
    const baseTracked = report?.trackedSignal;
    const liveTracked = effectiveReport?.trackedSignal;
    if (!report || !baseTracked || !liveTracked || !liveCandle) return;
    if (
      report.symbol.toUpperCase() !== cleanSymbol ||
      report.timeframe.toLowerCase() !== FIXED_TIMEFRAME
    ) {
      return;
    }
    if (
      baseTracked.symbol.toUpperCase() !== cleanSymbol ||
      baseTracked.timeframe.toLowerCase() !== FIXED_TIMEFRAME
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
        symbol: cleanSymbol,
        timeframe: FIXED_TIMEFRAME,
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
  }, [cleanSymbol, effectiveReport?.trackedSignal, enabled, liveCandle, report]);

  useEffect(() => {
    if (!enabled) return;
    const nextSnapshot = snapshotFromPlaybookReport(effectiveReport);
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
    const trackedSig = effectiveReport?.trackedSignal ?? null;
    const sizing = effectiveReport?.stage7Sizing;
    const voiceLang = tradingPrefs?.voiceLang ?? "en";
    const voiceCtx = {
      symbol: effectiveReport?.symbol ?? nextSnapshot.symbol,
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
  }, [effectiveReport, enabled, soundSettings]);

  const toggleSound = useCallback(() => {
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

  const cancelPending = useCallback(
    async (signalId: string) => {
      setCancelling(true);
      try {
        const res = await fetch("/api/desk/playbook/signals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "cancel",
            id: signalId,
            symbolFilter: cleanSymbol,
            timeframeFilter: FIXED_TIMEFRAME,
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
    },
    [cleanSymbol],
  );

  const reload = useCallback(
    (opts?: { bypassCache?: boolean }) => {
      void load({ bypassCache: opts?.bypassCache ?? true });
    },
    [load],
  );

  return {
    report: effectiveReport ?? report,
    rawReport: report,
    loading,
    error,
    cancelling,
    executionModel,
    setExecutionModel,
    isStreamConnected,
    soundEnabled: isPlaybookSoundAudible(soundSettings),
    toggleSound,
    reload,
    cancelPending,
    accountBalance: stableBalance,
    riskPercent,
  };
}
