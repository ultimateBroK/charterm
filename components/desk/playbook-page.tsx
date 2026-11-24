"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  BanIcon,
  BarChart3Icon,
  BookOpenCheckIcon,
  ChevronDownIcon,
  ClockIcon,
  RadioIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  loadLabSettings,
  sanitizePlaybookSoundSettings,
  saveLabSettings,
  type LabSettings,
  type PlaybookSoundSettings,
} from "@/lib/lab-settings";
import {
  detectPlaybookSoundEvents,
  isPlaybookSoundEventEnabled,
  playPlaybookSound,
  preloadCustomPlaybookClips,
  snapshotFromPlaybookReport,
  unlockPlaybookAudio,
  type PlaybookSignalSnapshot,
} from "@/lib/audio/playbook-sound";
import {
  advanceSignalLifecycle,
  decorateTrackedSignal,
  isTerminalSignalStatus,
  normalizeTimestampMs,
  type SignalStatsSummary,
  type TrackedSignalView,
} from "@/lib/signals/signal-lifecycle";
import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS, normalizeTimeframe } from "@/lib/forex/candle-aggregator";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PlaybookFunnelView } from "./playbook/playbook-funnel-view";
import { PlaybookScorecardView } from "./playbook/playbook-scorecard-view";
import { PlaybookSizingView } from "./playbook/playbook-sizing-view";
import { PlaybookAuditView } from "./playbook/playbook-audit-view";
import { PlaybookScoreRing } from "./playbook/playbook-stage-visuals";
import { PlaybookSymbolPicker } from "./playbook/playbook-symbol-picker";
import {
  applyLivePlaybookState,
  formatPlaybookPrice,
  mergePlaybookLiveCandles,
} from "./playbook/format";
import {
  formatSignalClock,
  formatSignalTimestamp,
  formatSignedR,
  signalStatusBadgeVariant,
} from "./playbook/signal-status";
import { EmptyState } from "./empty-state";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const FIXED_HTF = "h1";
const FIXED_TIMEFRAME = "m5";
const FIXED_TIMEFRAME_LABEL = "H1 → M5";
const DEFAULT_ACCOUNT_BALANCE = 10_000;
const DEFAULT_RISK_PERCENT = 0.5;
const MODELS: Array<{ id: ExecutionModel; vi: string; en: string }> = [
  { id: "limit_ce", vi: "Limit CE 50%", en: "Limit CE 50%" },
  { id: "confirmation", vi: "Xác nhận", en: "Confirmation" },
  { id: "retest", vi: "Retest", en: "Retest" },
];

type PlaybookTab = "funnel" | "scorecard" | "sizing" | "audit";

const SUB_PAGES: Array<{
  id: PlaybookTab;
  vi: string;
  en: string;
}> = [
  { id: "funnel", vi: "8 Bước Thực Chiến", en: "8-Step Funnel" },
  { id: "scorecard", vi: "Scorecard A+", en: "A+ Scorecard" },
  { id: "sizing", vi: "Lot & Anti-DCA", en: "Sizing & Anti-DCA" },
  { id: "audit", vi: "Audit 100 Lệnh", en: "100-Trade Audit" },
];

export function PlaybookPage({ initialReport }: { initialReport?: PlaybookTelemetryReport }) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const tab = (searchParams.get("tab") || "funnel") as PlaybookTab;
  const symbol = (searchParams.get("symbol") || initialReport?.symbol || "XAUUSD").toUpperCase();
  const timeframe = FIXED_TIMEFRAME;
  const htf = FIXED_HTF;
  const executionModel = (searchParams.get("model") || initialReport?.executionModel || "limit_ce") as ExecutionModel;
  const accountBalance = DEFAULT_ACCOUNT_BALANCE;
  const riskPercent = DEFAULT_RISK_PERCENT;

  const [report, setReport] = useState<PlaybookTelemetryReport | null>(initialReport ?? null);
  const [loading, setLoading] = useState(!initialReport);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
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

  useEffect(() => {
    if (initialReport) return;
    void load();
  }, [initialReport, load]);

  // Sync Playbook audio notification settings from Settings sheet & localStorage
  useEffect(() => {
    setSoundSettings(
      sanitizePlaybookSoundSettings(loadLabSettings().playbookSounds),
    );
    void preloadCustomPlaybookClips();
    const handleSettingsChanged = (event: Event) => {
      const detail = (event as CustomEvent<LabSettings>).detail;
      setSoundSettings(
        sanitizePlaybookSoundSettings(detail?.playbookSounds ?? loadLabSettings().playbookSounds),
      );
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
    let nextTracked = report.trackedSignal ?? null;
    if (
      nextTracked &&
      nextTracked.symbol.toUpperCase() === symbol.toUpperCase() &&
      nextTracked.timeframe.toLowerCase() === timeframe.toLowerCase()
    ) {
      const advanced = advanceSignalLifecycle(
        nextTracked,
        [],
        {
          timestamp: liveTsMs,
          open: liveCandle.open,
          high: liveCandle.high,
          low: liveCandle.low,
          close: liveCandle.close,
        },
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
    unlockPlaybookAudio();
    const current = loadLabSettings();
    const currentSound = sanitizePlaybookSoundSettings(current.playbookSounds);
    const nextSound: PlaybookSoundSettings = {
      ...currentSound,
      enabled: !currentSound.enabled,
    };
    saveLabSettings({ ...current, playbookSounds: nextSound });
    setSoundSettings(nextSound);
    if (nextSound.enabled) {
      playPlaybookSound("signal", Math.max(0.25, nextSound.volume), nextSound.pack ?? "meme");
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

  const [configOpen, setConfigOpen] = useState(false);
  const activeTab: PlaybookTab =
    tab === "scorecard" || tab === "sizing" || tab === "audit" ? tab : "funnel";
  const activeSubPage = SUB_PAGES.find((item) => item.id === activeTab) ?? SUB_PAGES[0];
  const activeModel = MODELS.find((model) => model.id === executionModel) ?? MODELS[0];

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
      className="flex flex-col min-w-0 w-full lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden p-1.5 sm:p-2 gap-1.5"
    >
      {/* Unified single-row command ribbon (replaces 3 stacked bars to maximize center canvas) */}
      <header
        aria-label={`${isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"} · ${isVi ? activeSubPage.vi : activeSubPage.en}`}
        className="shrink-0 flex flex-wrap lg:flex-nowrap items-center justify-between gap-1.5 rounded-xl border border-border/80 bg-card/90 px-2 py-1 min-w-0"
      >
        <h1 className="sr-only">
          {isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"}
        </h1>

        {/* Left: Asset-grouped Symbol Picker + H1->M5 Model Popover */}
        <div className="flex items-center gap-1 shrink-0">
          <PlaybookSymbolPicker
            symbol={symbol}
            isVi={isVi}
            onSelect={(nextSymbol) => pushSearch({ symbol: nextSymbol })}
          />

          <Popover open={configOpen} onOpenChange={setConfigOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="xs"
                className="h-7 gap-1 px-2 font-mono text-[10.5px] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75"
                aria-label={isVi ? "Cấu hình mô hình vào lệnh" : "Configure entry model"}
              >
                <SlidersHorizontalIcon className="size-3 text-primary shrink-0" aria-hidden="true" />
                <span>{FIXED_TIMEFRAME_LABEL}</span>
                <span className="hidden sm:inline text-muted-foreground/60">·</span>
                <span className="hidden sm:inline text-muted-foreground">{isVi ? activeModel.vi : activeModel.en}</span>
                <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[min(22rem,calc(100dvw-1rem))] p-3 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-border/50 pb-2">
                <span className="font-semibold text-foreground">
                  {isVi ? "Thiết lập Playbook" : "Playbook Setup"}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {symbol} · {FIXED_TIMEFRAME_LABEL}
                </span>
              </div>

              <SetupRow label={isVi ? "Mô hình vào lệnh" : "Entry model"}>
                {MODELS.map((model) => (
                  <Choice key={model.id} active={executionModel === model.id} onClick={() => pushSearch({ model: model.id })}>
                    {isVi ? model.vi : model.en}
                  </Choice>
                ))}
              </SetupRow>
            </PopoverContent>
          </Popover>
        </div>

        {/* Center: Compact Live Signal + Inline Tabular Levels + SL->TP2 Progress */}
        {verdict && displayReport ? (
          <div
            data-testid="playbook-verdict"
            className="flex items-center justify-center gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-hidden"
          >
            {stanceBadge ? (
              <Badge
                variant={stanceBadge.variant}
                size="sm"
                dot={verdict.executable || tracked?.isValid}
                className="shrink-0 font-mono font-bold px-1.5"
                title={
                  tracked
                    ? isVi
                      ? tracked.setupNameVi
                      : tracked.setupNameEn
                    : isVi
                      ? verdict.verdictTitleVi
                      : verdict.verdictTitleEn
                }
              >
                {stanceBadge.label}
              </Badge>
            ) : null}

            <div className="hidden md:flex items-center gap-1.5 border-x border-border/60 px-2 min-w-0">
              <InlineLevelChip label="E" value={shownEntry} decimals={displayReport.decimals} />
              <InlineLevelChip
                label={shownSlLabel}
                value={shownSl}
                decimals={displayReport.decimals}
                toneClass={tracked?.status === "TP1_HIT" ? "text-warn" : "text-bear"}
              />
              <InlineLevelChip label="TP1" value={shownTp1} decimals={displayReport.decimals} toneClass="text-bull" />
              <InlineLevelChip label="TP2" value={shownTp2} decimals={displayReport.decimals} toneClass="text-bull" className="hidden 2xl:inline-flex" />
              <InlineLevelChip label="LOT" value={shownLot} decimals={2} className="hidden xl:inline-flex" />
            </div>

            {tracked ? (
              <SignalLifecycleStrip
                signal={tracked}
                currentPrice={displayReport.currentPrice}
                decimals={displayReport.decimals}
                isVi={isVi}
                isLive={isStreamConnected}
                cancelling={cancelling}
                onCancel={() => void handleCancelPending(tracked.id)}
              />
            ) : null}
          </div>
        ) : null}

        {/* Right: A+ Circular Ring + Live WR + Sound + Reload */}
        <div className="flex items-center gap-1 shrink-0">
          {verdict ? (
            <button
              type="button"
              onClick={() => handleTabChange("scorecard")}
              title={
                isVi
                  ? `Điểm A+ ${verdict.totalScore}/9 (Hạng ${verdict.grade}) — bấm để xem Scorecard`
                  : `A+ Score ${verdict.totalScore}/9 (Grade ${verdict.grade}) — open Scorecard`
              }
              className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/25 px-1.5 py-0.5 hover:border-primary/50 transition-colors"
            >
              <PlaybookScoreRing score={verdict.totalScore} maxScore={9} grade={verdict.grade} className="size-6" />
              <span className="font-mono text-[10px] font-bold text-foreground hidden sm:inline">
                {verdict.grade}
              </span>
            </button>
          ) : null}

          {quickStats ? (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => handleTabChange("audit")}
              title={
                isVi
                  ? `${quickStats.label}: WR ${quickStats.wr.toFixed(0)}% · TP1 ${quickStats.tp1.toFixed(0)}% · SL ${quickStats.sl.toFixed(0)}% (${quickStats.n} lệnh)`
                  : `${quickStats.label}: WR ${quickStats.wr.toFixed(0)}% · TP1 ${quickStats.tp1.toFixed(0)}% · SL ${quickStats.sl.toFixed(0)}% (${quickStats.n} trades)`
              }
              className="hidden sm:inline-flex h-7 gap-1 px-1.5 font-mono text-[10px] border border-border/60 bg-muted/25 text-muted-foreground hover:text-foreground"
            >
              <BarChart3Icon className="size-3 text-primary shrink-0" aria-hidden="true" />
              <span className="text-foreground font-semibold">{quickStats.wr.toFixed(0)}%</span>
            </Button>
          ) : null}

          <Button
            variant="outline"
            size="icon-xs"
            onClick={handleToggleSoundQuick}
            aria-label={
              soundSettings.enabled
                ? isVi
                  ? "Tắt âm thanh thông báo Playbook"
                  : "Mute Playbook alert sounds"
                : isVi
                  ? "Bật âm thanh thông báo Playbook"
                  : "Unmute Playbook alert sounds"
            }
            aria-pressed={soundSettings.enabled}
            title={
              soundSettings.enabled
                ? isVi
                  ? "Âm thanh Playbook: Đang bật"
                  : "Playbook alerts: ON"
                : isVi
                  ? "Âm thanh Playbook: Đang tắt"
                  : "Playbook alerts: MUTED"
            }
            className={cn(
              "size-7 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75",
              soundSettings.enabled
                ? "text-primary hover:not-disabled:text-primary"
                : "text-muted-foreground hover:not-disabled:text-foreground",
            )}
          >
            {soundSettings.enabled ? (
              <Volume2Icon className="size-3.5" aria-hidden="true" />
            ) : (
              <VolumeXIcon className="size-3.5" aria-hidden="true" />
            )}
          </Button>

          <Button
            variant="outline"
            size="icon-xs"
            onClick={() => void load({ bypassCache: true })}
            disabled={loading}
            aria-label={isVi ? "Tải lại nến" : "Reload bars"}
            title={isVi ? "Tải lại nến" : "Reload bars"}
            className="size-7 text-muted-foreground hover:not-disabled:text-foreground touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75"
          >
            <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} aria-hidden="true" />
          </Button>
        </div>
      </header>

      {loading && !displayReport ? (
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

      {error ? (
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

      {!loading && !error && !displayReport ? (
        <EmptyState
          icon={BookOpenCheckIcon}
          title={isVi ? "Chưa có báo cáo Playbook" : "No Playbook report yet"}
          description={
            isVi
              ? "Tải lại nến để đánh giá 8 tầng cấu trúc, vùng giá và điểm A+."
              : "Reload closed bars to evaluate the 8-stage structure, POI, and A+ score."
          }
          action={
            <Button variant="default" size="sm" onClick={() => void load()}>
              {isVi ? "Tải lại nến" : "Reload bars"}
            </Button>
          }
          chatQuery={`Phân tích ${symbol} ${timeframe.toUpperCase()} theo Playbook 2026`}
        />
      ) : null}

      {displayReport ? (
        <div
          data-testid="playbook-tab"
          data-tab={tab}
          className="min-w-0 w-full flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden"
        >
          {tab === "scorecard" ? <PlaybookScorecardView report={displayReport} isVi={isVi} /> : null}
          {tab === "sizing" ? <PlaybookSizingView report={displayReport} isVi={isVi} /> : null}
          {tab === "audit" ? (
            <PlaybookAuditView
              report={displayReport}
              isVi={isVi}
              onLiveSignalsMutated={handleLiveSignalsMutated}
            />
          ) : null}
          {tab !== "scorecard" && tab !== "sizing" && tab !== "audit" ? (
            <PlaybookFunnelView report={displayReport} isVi={isVi} isLive={isStreamConnected} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SignalLifecycleStrip({
  signal,
  currentPrice,
  decimals,
  isVi,
  isLive,
  cancelling,
  onCancel,
}: {
  signal: TrackedSignalView;
  currentPrice: number;
  decimals: number;
  isVi: boolean;
  isLive: boolean;
  cancelling: boolean;
  onCancel: () => void;
}) {
  const variant = signalStatusBadgeVariant(signal.status);
  const isRunning = signal.status === "ACTIVE" || signal.status === "TP1_HIT";
  const rrTone =
    signal.floatingRr > 0 ? "text-bull" : signal.floatingRr < 0 ? "text-bear" : "text-muted-foreground";

  const entryTimeStr = signal.entryFilledAt
    ? formatSignalTimestamp(signal.entryFilledAt)
    : formatSignalTimestamp(signal.confirmedBarTime);
  const tp1ClockStr = signal.tp1HitAt ? formatSignalClock(signal.tp1HitAt) : "";
  const closedClockStr = signal.isTerminal && signal.hitTime ? formatSignalClock(signal.hitTime) : "";

  return (
    <div
      data-testid="playbook-lifecycle-strip"
      className="flex items-center gap-1.5 min-w-0 text-[10.5px]"
    >
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 rounded-md"
            title={isVi ? signal.validitySummaryVi : signal.validitySummaryEn}
          >
            <Badge variant={variant} size="sm" dot={isRunning ? "pulse" : false} className="font-mono cursor-pointer">
              {isVi ? signal.statusLabelVi : signal.statusLabelEn}
            </Badge>
          </button>
        </PopoverTrigger>
        <PopoverContent align="center" className="w-72 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              {isVi ? signal.setupNameVi : signal.setupNameEn}
            </span>
            {isLive && !signal.isTerminal ? (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-bull">
                <RadioIcon className="size-3" aria-hidden="true" />
                {formatPlaybookPrice(currentPrice, decimals)}
              </span>
            ) : null}
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {isVi ? signal.validitySummaryVi : signal.validitySummaryEn}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-muted-foreground pt-1 border-t border-border/50">
            <span>{entryTimeStr}</span>
            {tp1ClockStr ? <span className="text-bull">· TP1 {tp1ClockStr}</span> : null}
            {closedClockStr ? <span>· {isVi ? "Đóng" : "Closed"} {closedClockStr}</span> : null}
          </div>
          {signal.status === "PENDING" ? (
            <Button
              variant="outline"
              size="xs"
              disabled={cancelling}
              onClick={onCancel}
              className="w-full h-7 gap-1 text-[11px] text-muted-foreground hover:text-bear hover:border-bear/40"
            >
              <BanIcon className="size-3" aria-hidden="true" />
              {isVi ? "Hủy lệnh chờ" : "Cancel pending order"}
            </Button>
          ) : null}
        </PopoverContent>
      </Popover>

      <span
        data-testid="playbook-entry-timestamp"
        className="hidden 2xl:inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground shrink-0"
      >
        <ClockIcon className="size-2.5 shrink-0" aria-hidden="true" />
        <span>
          {signal.entryFilledAt
            ? isVi
              ? `Vào lệnh ${entryTimeStr}`
              : `In ${entryTimeStr}`
            : isVi
              ? `Phát kèo ${entryTimeStr}`
              : `Sig ${entryTimeStr}`}
        </span>
      </span>

      {signal.awaitingNewSetup ? (
        <Badge variant="outline" size="sm" className="shrink-0 text-[10px] hidden xl:inline-flex">
          {isVi ? "Đang chờ setup mới" : "Awaiting new setup"}
        </Badge>
      ) : null}

      {/* Compact SL -> E -> TP1 -> TP2 visual needle */}
      <div
        className="hidden sm:flex items-center w-20 xl:w-24 shrink-0"
        title={`SL → E → TP1 → TP2 (${formatSignedR(signal.floatingRr)})`}
      >
        <div className="relative h-1.5 w-full rounded-full bg-muted overflow-visible">
          <div
            className="absolute inset-y-0 left-0 rounded-l-full bg-bear/40"
            style={{ width: `${signal.progress.entryPct}%` }}
          />
          <div
            className="absolute inset-y-0 right-0 rounded-r-full bg-bull/30"
            style={{ left: `${signal.progress.entryPct}%` }}
          />
          <span
            className={cn(
              "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-0.5 rounded-full",
              signal.progress.beActive ? "bg-warn" : "bg-primary",
            )}
            style={{ left: `${signal.progress.entryPct}%` }}
          />
          <span
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2 w-0.5 rounded-full bg-bull"
            style={{ left: `${signal.progress.tp1Pct}%` }}
          />
          <span
            className={cn(
              "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-2.5 rounded-full border border-background",
              signal.status === "SL_HIT" || signal.status === "INVALIDATED"
                ? "bg-bear"
                : signal.status === "TP1_HIT" || signal.status === "TP2_HIT" || signal.status === "BE_HIT"
                  ? "bg-bull"
                  : "bg-foreground",
            )}
            style={{ left: `${signal.progress.currentPct}%` }}
          />
        </div>
      </div>

      {signal.isFilled ? (
        <span className={cn("font-mono text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0", rrTone)}>
          {formatSignedR(signal.floatingRr)}
        </span>
      ) : null}
    </div>
  );
}

function InlineLevelChip({
  label,
  value,
  decimals,
  toneClass,
  className,
}: {
  label: string;
  value: number;
  decimals: number;
  toneClass?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-baseline gap-1 font-mono text-[11px] tabular-nums whitespace-nowrap", className)}>
      <span className="text-[9.5px] uppercase text-muted-foreground">{label}</span>
      <span className={cn("font-semibold", toneClass ?? "text-foreground")}>
        <RollingNumber
          value={value}
          format={{
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
            useGrouping: false,
          }}
          duration={240}
        />
      </span>
    </span>
  );
}

function SetupRow({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="text-[11px] font-medium text-muted-foreground">{label}</div>
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
        {children}
      </div>
    </div>
  );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant="ghost"
      size="xs"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-8 pointer-fine:min-h-0 pointer-fine:h-6 px-2 text-[11px] font-mono rounded-md border transition-colors touch-manipulation",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75",
        active
          ? "border-primary/40 bg-primary/15 text-primary font-semibold hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
          : "border-transparent text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-background/70"
      )}
    >
      {children}
    </Button>
  );
}
