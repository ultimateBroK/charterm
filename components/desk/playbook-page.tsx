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
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { useCandleStream } from "@/lib/forex/use-candle-stream";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PlaybookFunnelView } from "./playbook/playbook-funnel-view";
import { PlaybookScorecardView } from "./playbook/playbook-scorecard-view";
import { PlaybookSizingView } from "./playbook/playbook-sizing-view";
import { PlaybookAuditView } from "./playbook/playbook-audit-view";
import { formatPlaybookPrice } from "./playbook/format";
import {
  formatSignalClock,
  formatSignalTimestamp,
  formatSignedR,
  signalStatusBadgeVariant,
} from "./playbook/signal-status";
import { EmptyState } from "./empty-state";
import { Badge } from "@/components/panelui/badge";
import { Breadcrumb } from "@/components/panelui/breadcrumb";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { Progress, type ProgressSegment } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const SYMBOLS = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD"] as const;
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

  const { liveCandle, isConnected: isStreamConnected } = useCandleStream(symbol, timeframe);
  const persistedTransitionRef = useRef<string | null>(null);
  const prevSoundSnapshotRef = useRef<PlaybookSignalSnapshot | null>(null);
  const playedSoundKeysRef = useRef<Set<string>>(new Set());
  const lastStreamBarTsRef = useRef<number>(0);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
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
        bypassCache: "true",
      });
      const res = await fetch(`/api/desk/playbook?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error || "Playbook request failed");
      persistedTransitionRef.current = null;
      setReport(json.data as PlaybookTelemetryReport);
    } catch (err: unknown) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Playbook request failed");
      }
    } finally {
      if (!silent) {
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

  // Auto-refresh silently when a new M5 bar opens (or fallback 60s if SSE offline) so new setups fire automatically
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
      const timer = setTimeout(() => {
        void load({ silent: true });
      }, 1400);
      return () => clearTimeout(timer);
    }
  }, [liveCandle, load]);

  useEffect(() => {
    if (isStreamConnected) return;
    const timer = setInterval(() => {
      void load({ silent: true });
    }, 60_000);
    return () => clearInterval(timer);
  }, [isStreamConnected, load]);

  // Apply real-time SSE candle ticks to both trackedSignal and chart candles
  const effectiveReport = useMemo<PlaybookTelemetryReport | null>(() => {
    if (!report) return null;
    if (!liveCandle) return report;

    const liveTsMs = normalizeTimestampMs(liveCandle.time);
    let nextCandles = report.recentCandles;
    if (nextCandles && nextCandles.length > 0 && liveTsMs > 0) {
      const last = nextCandles[nextCandles.length - 1]!;
      const lastTsMs = normalizeTimestampMs(last.timestamp);
      if (liveTsMs === lastTsMs) {
        nextCandles = [
          ...nextCandles.slice(0, -1),
          {
            timestamp: liveTsMs,
            open: last.open,
            high: Math.max(last.high, liveCandle.high),
            low: Math.min(last.low, liveCandle.low),
            close: liveCandle.close,
          },
        ];
      } else if (liveTsMs > lastTsMs) {
        nextCandles = [
          ...nextCandles.slice(-179),
          {
            timestamp: liveTsMs,
            open: liveCandle.open,
            high: liveCandle.high,
            low: liveCandle.low,
            close: liveCandle.close,
          },
        ];
      }
    }

    let nextTracked = report.trackedSignal ?? null;
    if (nextTracked) {
      const advanced = advanceSignalLifecycle(nextTracked, [], {
        timestamp: liveTsMs,
        open: liveCandle.open,
        high: liveCandle.high,
        low: liveCandle.low,
        close: liveCandle.close,
      });
      nextTracked = decorateTrackedSignal(advanced, {
        awaitingNewSetup: isTerminalSignalStatus(advanced.status),
      });
    }

    return {
      ...report,
      currentPrice: liveCandle.close,
      recentCandles: nextCandles,
      trackedSignal: nextTracked,
    };
  }, [liveCandle, report]);

  // Persist live SSE status transitions (e.g., PENDING -> ACTIVE, ACTIVE -> TP1_HIT/SL_HIT, TP1_HIT -> TP2_HIT/BE_HIT)
  useEffect(() => {
    const baseTracked = report?.trackedSignal;
    const liveTracked = effectiveReport?.trackedSignal;
    if (!baseTracked || !liveTracked || !liveCandle) return;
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

  // Trigger configured Web Audio chimes when a new setup forms or lifecycle hits Fill / TP1 / TP2 / SL
  useEffect(() => {
    const nextSnapshot = snapshotFromPlaybookReport(displayReport);
    const prevSnapshot = prevSoundSnapshotRef.current;
    prevSoundSnapshotRef.current = nextSnapshot;
    if (!nextSnapshot) return;

    const events = detectPlaybookSoundEvents(prevSnapshot, nextSnapshot);
    if (events.length === 0) return;

    const timers: Array<ReturnType<typeof setTimeout>> = [];
    let delayMs = 0;
    for (const evt of events) {
      if (playedSoundKeysRef.current.has(evt.dedupKey)) continue;
      if (!isPlaybookSoundEventEnabled(evt.kind, soundSettings)) continue;
      playedSoundKeysRef.current.add(evt.dedupKey);
      if (playedSoundKeysRef.current.size > 64) {
        const oldest = playedSoundKeysRef.current.values().next().value;
        if (oldest) playedSoundKeysRef.current.delete(oldest);
      }
      const vol = soundSettings.volume;
      const pack = soundSettings.pack ?? "studio";
      if (delayMs === 0) {
        playPlaybookSound(evt.kind, vol, pack);
      } else {
        const d = delayMs;
        timers.push(setTimeout(() => playPlaybookSound(evt.kind, vol, pack), d));
      }
      delayMs += 280;
    }
    return () => {
      for (const t of timers) clearTimeout(t);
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
      playPlaybookSound("signal", Math.max(0.25, nextSound.volume), nextSound.pack ?? "studio");
    }
  }, []);
  const verdict = displayReport?.topVerdict;
  const tracked = displayReport?.trackedSignal ?? null;

  const scoreSegments = useMemo<ProgressSegment[]>(() => {
    const items = displayReport?.stage6Scorecard.scorecard.items ?? [];
    if (!items.length) return [];
    const totalMax = items.reduce((sum, item) => sum + item.maxScore, 0) || 9;
    return items.map((item) => ({
      value: (item.score / totalMax) * 100,
      color: item.score >= item.maxScore ? "success" : item.score > 0 ? "warning" : "muted",
      label: isVi ? item.nameVi : item.name,
    }));
  }, [isVi, displayReport]);

  const stanceBadge = useMemo(() => {
    if (tracked && tracked.isValid) {
      return tracked.stance === "buy"
        ? { variant: "success" as const, label: isVi ? "LỆNH MUA" : "BUY ORDER" }
        : { variant: "destructive" as const, label: isVi ? "LỆNH BÁN" : "SELL ORDER" };
    }
    if (!verdict) return null;
    return verdict.stance === "buy"
      ? { variant: "success" as const, label: isVi ? "CANH MUA" : "BUY BIAS" }
      : verdict.stance === "sell"
        ? { variant: "destructive" as const, label: isVi ? "CANH BÁN" : "SELL BIAS" }
        : { variant: "warning" as const, label: isVi ? "ĐỨNG NGOÀI" : "WAIT" };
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
      {/* Single-row adaptive control bar (subtab navigation stays in top CommandBar) */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5 min-w-0">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="hidden xl:flex size-6 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/12 text-primary">
            <BookOpenCheckIcon className="size-3.5" aria-hidden="true" />
          </div>
          <Breadcrumb size="sm" aria-label={isVi ? "Đường dẫn Playbook" : "Playbook breadcrumb"} className="min-w-0 flex-1">
            <Breadcrumb.List className="flex-nowrap min-w-0 [&>[data-slot=breadcrumb-separator]]:hidden sm:[&>[data-slot=breadcrumb-separator]]:flex">
              <Breadcrumb.Item className="min-w-0">
                <Breadcrumb.Link
                  href="/playbook"
                  onClick={(event) => {
                    event.preventDefault();
                    handleTabChange("funnel");
                  }}
                  title={
                    isVi
                      ? "Phễu tám tầng trên nến đã đóng: cấu trúc, vùng giá, điểm A+ và lot."
                      : "Eight-stage funnel on closed bars: structure, location, A+ score, and size."
                  }
                  className="truncate"
                >
                  <h1 className="inline text-xs font-semibold tracking-tight text-foreground">
                    {isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"}
                  </h1>
                </Breadcrumb.Link>
              </Breadcrumb.Item>
              <Breadcrumb.Item className="hidden sm:inline-flex shrink-0">
                <Breadcrumb.Page className="text-xs font-medium">
                  {isVi ? activeSubPage.vi : activeSubPage.en}
                </Breadcrumb.Page>
              </Breadcrumb.Item>
            </Breadcrumb.List>
          </Breadcrumb>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick Symbol pills on wide desktop */}
          <div
            role="group"
            aria-label={isVi ? "Cặp" : "Symbol"}
            className="hidden xl:flex items-center gap-0.5 rounded-lg border border-border/60 bg-muted/50 dark:bg-white/[0.03] p-0.5"
          >
            {SYMBOLS.map((item) => (
              <Choice key={item} active={symbol === item} onClick={() => pushSearch({ symbol: item })}>
                {item}
              </Choice>
            ))}
          </div>

          {quickStats ? (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => handleTabChange("audit")}
              title={isVi ? "Xem thống kê tỉ lệ thắng và cắn TP/SL" : "View win rate & TP/SL statistics"}
              className="hidden md:inline-flex h-7 gap-1.5 px-2 font-mono text-[10px] border border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground"
            >
              <BarChart3Icon className="size-3 text-primary shrink-0" aria-hidden="true" />
              <span className="text-foreground font-semibold">{quickStats.label}</span>
              <span>WR {quickStats.wr.toFixed(0)}%</span>
              <span className="text-bull">TP1 {quickStats.tp1.toFixed(0)}%</span>
              <span className="text-bear">SL {quickStats.sl.toFixed(0)}%</span>
            </Button>
          ) : null}

          {/* Setup Popover */}
          <Popover open={configOpen} onOpenChange={setConfigOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="xs"
                className="h-8 pointer-fine:h-7 gap-1.5 px-2.5 font-mono text-[11px] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75"
                aria-label={isVi ? "Cấu hình cặp và mô hình vào lệnh" : "Configure symbol and entry model"}
              >
                <SlidersHorizontalIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                <span className="xl:hidden font-bold text-foreground">{symbol}</span>
                <span className="xl:hidden text-muted-foreground/60">·</span>
                <span>{FIXED_TIMEFRAME_LABEL}</span>
                <span className="hidden sm:inline text-muted-foreground/60">·</span>
                <span className="hidden sm:inline text-muted-foreground">{isVi ? activeModel.vi : activeModel.en}</span>
                <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[min(22rem,calc(100dvw-1rem))] p-3 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-border/50 pb-2">
                <span className="font-semibold text-foreground">
                  {isVi ? "Thiết lập Playbook" : "Playbook Setup"}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {symbol} · {FIXED_TIMEFRAME_LABEL}
                </span>
              </div>

              <SetupRow label={isVi ? "Cặp tiền" : "Symbol"} className="xl:hidden">
                {SYMBOLS.map((item) => (
                  <Choice key={item} active={symbol === item} onClick={() => pushSearch({ symbol: item })}>
                    {item}
                  </Choice>
                ))}
              </SetupRow>

              <SetupRow label={isVi ? "Mô hình vào lệnh" : "Entry model"}>
                {MODELS.map((model) => (
                  <Choice key={model.id} active={executionModel === model.id} onClick={() => pushSearch({ model: model.id })}>
                    {isVi ? model.vi : model.en}
                  </Choice>
                ))}
              </SetupRow>
            </PopoverContent>
          </Popover>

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
                  ? "Âm thanh Playbook: Đang bật (tùy chỉnh chi tiết trong Cài đặt)"
                  : "Playbook alerts: ON (configure details in Settings)"
                : isVi
                  ? "Âm thanh Playbook: Đang tắt (bấm để bật)"
                  : "Playbook alerts: MUTED (click to unmute)"
            }
            className={cn(
              "size-8 pointer-fine:size-7 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75",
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
            onClick={() => void load()}
            disabled={loading}
            aria-label={isVi ? "Tải lại nến" : "Reload bars"}
            title={isVi ? "Tải lại nến" : "Reload bars"}
            className="size-8 pointer-fine:size-7 text-muted-foreground hover:not-disabled:text-foreground touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75"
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

      {verdict && displayReport ? (
        <Card size="sm" as="section" className="shrink-0 rounded-xl shadow-none" data-testid="playbook-verdict">
          <div className="flex flex-col gap-1.5 px-2.5 py-1.5 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_11.5rem] lg:items-center lg:gap-2">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                {stanceBadge ? (
                  <Badge variant={stanceBadge.variant} size="sm" dot={verdict.executable || tracked?.isValid} className="shrink-0">
                    {stanceBadge.label}
                  </Badge>
                ) : null}
                <h2 className="text-xs sm:text-sm font-semibold tracking-tight truncate">
                  {tracked
                    ? isVi
                      ? tracked.setupNameVi
                      : tracked.setupNameEn
                    : isVi
                      ? verdict.verdictTitleVi
                      : verdict.verdictTitleEn}
                </h2>
              </div>
              <div className="flex lg:hidden items-center gap-1.5 shrink-0">
                <span className="font-mono text-xs font-semibold tabular-nums">
                  {verdict.totalScore}<span className="text-[10px] text-muted-foreground">/9</span>
                </span>
                <Badge variant={verdict.totalScore >= 7 ? "success" : "warning"} size="sm">
                  {verdict.totalScore >= 7 ? (isVi ? "Hạng A" : "Grade A") : (isVi ? "< A" : "< Grade A")}
                </Badge>
              </div>
            </div>

            <Kpi.Group
              orientation="horizontal"
              className="grid grid-cols-3 gap-x-2 gap-y-1.5 divide-x-0 *:px-0 sm:grid-cols-5 lg:flex lg:flex-row lg:gap-0 lg:divide-x lg:*:px-2.5 lg:*:first:ps-0 lg:*:last:pe-0 lg:border-x lg:border-border/70 lg:px-3"
            >
              <TradeLevelKpi label="Entry" value={shownEntry} decimals={displayReport.decimals} />
              <TradeLevelKpi
                label={shownSlLabel}
                value={shownSl}
                decimals={displayReport.decimals}
                toneClass={tracked?.status === "TP1_HIT" ? "text-warn" : "text-bear"}
              />
              <TradeLevelKpi label="TP1" value={shownTp1} decimals={displayReport.decimals} toneClass="text-bull" />
              <TradeLevelKpi label="TP2" value={shownTp2} decimals={displayReport.decimals} toneClass="text-bull" />
              <TradeLevelKpi label="Lot" value={shownLot} decimals={3} minDecimals={2} />
            </Kpi.Group>

            <div className="flex flex-col justify-center gap-1 lg:rounded-lg lg:border lg:border-border/70 lg:bg-muted/30 lg:px-2.5 lg:py-1">
              <div className="hidden lg:flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Điểm A+" : "A+ score"}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    <RollingNumber value={verdict.totalScore} />
                    <span className="text-[10px] font-normal text-muted-foreground">/9</span>
                  </span>
                  <Badge variant={verdict.totalScore >= 7 ? "success" : "warning"} size="sm">
                    {verdict.totalScore >= 7 ? (isVi ? "Hạng A" : "Grade A") : (isVi ? "< A" : "< Grade A")}
                  </Badge>
                </div>
              </div>
              <Progress
                value={verdict.totalScore}
                maxValue={9}
                size="xs"
                segments={scoreSegments.length ? scoreSegments : undefined}
                aria-label={isVi ? "Điểm A+ theo 7 tiêu chí" : "A+ score across 7 criteria"}
              />
            </div>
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
        </Card>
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
            <PlaybookFunnelView report={displayReport} isVi={isVi} />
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

  // Keep proportional label positions visually accurate without colliding with SL(0%) or TP2(100%)
  const entryLabelPct = Math.min(82, Math.max(12, signal.progress.entryPct));
  const tp1LabelPct = Math.min(88, Math.max(entryLabelPct + 14, signal.progress.tp1Pct));
  const entryTimeStr = signal.entryFilledAt
    ? formatSignalTimestamp(signal.entryFilledAt)
    : formatSignalTimestamp(signal.confirmedBarTime);
  const tp1ClockStr = signal.tp1HitAt ? formatSignalClock(signal.tp1HitAt) : "";
  const closedClockStr = signal.isTerminal && signal.hitTime ? formatSignalClock(signal.hitTime) : "";

  return (
    <div
      data-testid="playbook-lifecycle-strip"
      className={cn(
        "border-t border-border/70 px-2.5 py-1.5 flex flex-col gap-1.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3 text-[11px]",
        signal.isTerminal ? "bg-muted/25" : "bg-background/40",
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <Badge variant={variant} size="sm" dot={isRunning ? "pulse" : false} className="font-mono shrink-0">
          {isVi ? signal.statusLabelVi : signal.statusLabelEn}
        </Badge>

        <span
          data-testid="playbook-entry-timestamp"
          className="inline-flex flex-wrap items-center gap-1 max-w-full rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-foreground/90 shrink-0"
          title={
            signal.entryFilledAt
              ? `${isVi ? "Phát kèo" : "Signal"}: ${formatSignalTimestamp(signal.confirmedBarTime)} · ${isVi ? "Khớp lệnh" : "Filled"}: ${formatSignalTimestamp(signal.entryFilledAt)}`
              : `${isVi ? "Phát kèo" : "Signal"}: ${formatSignalTimestamp(signal.confirmedBarTime)}`
          }
        >
          <ClockIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
          <span>
            {signal.entryFilledAt
              ? isVi
                ? `Vào lệnh ${entryTimeStr}`
                : `Entered ${entryTimeStr}`
              : isVi
                ? `Phát kèo ${entryTimeStr}`
                : `Signal ${entryTimeStr}`}
          </span>
          {tp1ClockStr ? <span className="text-bull">· TP1 {tp1ClockStr}</span> : null}
          {closedClockStr ? (
            <span className={signal.status === "SL_HIT" || signal.status === "INVALIDATED" ? "text-bear" : "text-muted-foreground"}>
              · {isVi ? "Đóng" : "Closed"} {closedClockStr}
            </span>
          ) : null}
        </span>

        {signal.awaitingNewSetup ? (
          <Badge variant="outline" size="sm" className="shrink-0 text-[10px]">
            {isVi ? "Đang chờ setup mới" : "Awaiting new setup"}
          </Badge>
        ) : null}

        {isLive && !signal.isTerminal ? (
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-bull shrink-0">
            <RadioIcon className="size-3" aria-hidden="true" />
            LIVE {formatPlaybookPrice(currentPrice, decimals)}
          </span>
        ) : null}

        <span className="text-muted-foreground min-w-0 basis-full sm:basis-auto whitespace-normal leading-snug lg:truncate">
          {isVi ? signal.validitySummaryVi : signal.validitySummaryEn}
        </span>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {/* Proportional SL -> Entry -> TP1 -> TP2 visual rail */}
        <div
          className="hidden sm:flex flex-col gap-1 w-48 xl:w-60"
          aria-label={isVi ? "Tiến độ giá giữa SL, Entry, TP1 và TP2" : "Price progress between SL, Entry, TP1, and TP2"}
        >
          <div className="relative h-1.5 w-full rounded-full bg-muted overflow-visible">
            {/* Risk zone SL -> Entry */}
            <div
              className="absolute inset-y-0 left-0 rounded-l-full bg-bear/35"
              style={{ width: `${signal.progress.entryPct}%` }}
            />
            {/* Profit zone Entry -> TP2 */}
            <div
              className="absolute inset-y-0 right-0 rounded-r-full bg-bull/25"
              style={{ left: `${signal.progress.entryPct}%` }}
            />
            {/* Entry / BE tick */}
            <span
              className={cn(
                "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-0.5 rounded-full",
                signal.progress.beActive ? "bg-warn" : "bg-primary",
              )}
              style={{ left: `${signal.progress.entryPct}%` }}
              title={`${signal.progress.beActive ? "BE" : "Entry"} ${formatPlaybookPrice(signal.entryPrice, decimals)}`}
            />
            {/* TP1 tick */}
            <span
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-0.5 rounded-full bg-bull"
              style={{ left: `${signal.progress.tp1Pct}%` }}
              title={`TP1 ${formatPlaybookPrice(signal.takeProfit1, decimals)}`}
            />
            {/* Current price needle */}
            <span
              className={cn(
                "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-2.5 rounded-full border border-background shadow-xs",
                signal.status === "SL_HIT" || signal.status === "INVALIDATED"
                  ? "bg-bear"
                  : signal.status === "TP1_HIT" || signal.status === "TP2_HIT" || signal.status === "BE_HIT"
                    ? "bg-bull"
                    : "bg-foreground",
              )}
              style={{ left: `${signal.progress.currentPct}%` }}
              title={`${isVi ? "Giá hiện tại" : "Current"} ${formatPlaybookPrice(currentPrice, decimals)}`}
            />
          </div>
          <div className="relative h-3 w-full font-mono text-[9px] text-muted-foreground leading-none">
            <span className="absolute left-0 top-0 text-bear">SL</span>
            <span
              className={cn(
                "absolute top-0 -translate-x-1/2",
                signal.progress.beActive ? "text-warn font-semibold" : "text-primary",
              )}
              style={{ left: `${entryLabelPct}%` }}
            >
              {signal.progress.beActive ? "BE" : "E"}
            </span>
            <span
              className="absolute top-0 -translate-x-1/2 text-bull"
              style={{ left: `${tp1LabelPct}%` }}
            >
              TP1
            </span>
            <span className="absolute right-0 top-0 text-bull">TP2</span>
          </div>
        </div>

        {signal.isFilled ? (
          <span className={cn("font-mono text-xs font-semibold tabular-nums whitespace-nowrap", rrTone)}>
            {formatSignedR(signal.floatingRr)}
            {signal.floatingPips !== 0 ? (
              <span className="text-[10px] font-normal text-muted-foreground ms-1">
                ({signal.floatingPips > 0 ? "+" : ""}{signal.floatingPips.toFixed(1)}p)
              </span>
            ) : null}
          </span>
        ) : null}

        {signal.status === "PENDING" ? (
          <Button
            variant="outline"
            size="xs"
            disabled={cancelling}
            onClick={onCancel}
            className="h-6 px-2 gap-1 text-[10px] text-muted-foreground hover:text-bear hover:border-bear/40"
          >
            <BanIcon className="size-3" aria-hidden="true" />
            {isVi ? "Hủy lệnh" : "Cancel"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function TradeLevelKpi({
  label,
  value,
  decimals,
  minDecimals,
  toneClass,
}: {
  label: string;
  value: number;
  decimals: number;
  minDecimals?: number;
  toneClass?: string;
}) {
  return (
    <Kpi className="gap-0 px-0 lg:px-2.5 lg:first:ps-0 lg:last:pe-0">
      <Kpi.Title className="text-[10px] uppercase tracking-wider">{label}</Kpi.Title>
      <Kpi.Value className={cn("font-mono text-xs sm:text-[13px] font-semibold leading-tight", toneClass)}>
        <RollingNumber
          value={value}
          format={{
            minimumFractionDigits: minDecimals ?? decimals,
            maximumFractionDigits: decimals,
            useGrouping: false,
          }}
          duration={260}
        />
      </Kpi.Value>
    </Kpi>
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
