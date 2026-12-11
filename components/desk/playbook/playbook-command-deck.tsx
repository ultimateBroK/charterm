"use client";

import { useState } from "react";
import {
  BanIcon,
  BarChart3Icon,
  ChevronDownIcon,
  ClockIcon,
  RadioIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { TrackedSignalView } from "@/lib/signals/signal-lifecycle";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { RadioGroup } from "@/components/panelui/radio-group";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import { PlaybookScoreRing } from "./playbook-stage-visuals";
import { PlaybookSymbolPicker } from "./playbook-symbol-picker";
import { formatPlaybookPrice } from "./format";
import {
  formatSignalClock,
  formatSignalTimestamp,
  formatSignedR,
  signalStatusBadgeVariant,
} from "./signal-status";

export interface PlaybookCommandDeckModelOption {
  id: ExecutionModel;
  vi: string;
  en: string;
}

export interface PlaybookCommandDeckQuickStats {
  label: string;
  wr: number;
  tp1: number;
  sl: number;
  n: number;
}

export interface PlaybookCommandDeckStanceBadge {
  variant: "success" | "destructive" | "warning";
  label: string;
}

export interface PlaybookCommandDeckProps {
  symbol: string;
  onSelectSymbol: (nextSymbol: string) => void;
  selectedSymbols?: string[];
  onToggleSymbol?: (targetSymbol: string) => void;
  onResetSymbols?: () => void;
  timeframeLabel: string;
  executionModel: ExecutionModel;
  models: PlaybookCommandDeckModelOption[];
  onSelectModel: (model: ExecutionModel) => void;
  activeSubPageLabel: string;
  isVi: boolean;
  verdict: PlaybookTelemetryReport["topVerdict"] | null | undefined;
  displayReport: PlaybookTelemetryReport | null | undefined;
  tracked: TrackedSignalView | null;
  stanceBadge: PlaybookCommandDeckStanceBadge | null;
  shownEntry: number;
  shownSl: number;
  shownSlLabel: string;
  shownTp1: number;
  shownTp2: number;
  shownLot: number;
  quickStats: PlaybookCommandDeckQuickStats | null;
  isStreamConnected: boolean;
  cancelling: boolean;
  onCancelPending: (signalId: string) => void;
  onOpenScorecard: () => void;
  onOpenAudit: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  loading: boolean;
  onReload: () => void;
}

function getShortModelLabel(model: ExecutionModel, isVi: boolean): string {
  switch (model) {
    case "limit_ce":
      return "CE 50%";
    case "confirmation":
      return isVi ? "Xác nhận" : "Conf";
    case "retest":
      return "Retest";
  }
}

function getCompactLifecycleLabel(signal: TrackedSignalView, isVi: boolean): string {
  switch (signal.status) {
    case "PENDING":
      return isVi
        ? `CHỜ (${signal.barsElapsed}/${signal.maxPendingBars})`
        : `PEND (${signal.barsElapsed}/${signal.maxPendingBars})`;
    case "ACTIVE":
      return isVi ? "ĐÃ KHỚP" : "FILLED";
    case "TP1_HIT":
      return isVi ? "TP1 · SL=BE" : "TP1 · BE";
    case "TP2_HIT":
      return isVi ? "CẮN TP2 · ĐÓNG" : "TP2 HIT · CLOSED";
    case "BE_HIT":
      return isVi ? "TP1 + BE · ĐÓNG" : "TP1 + BE · CLOSED";
    case "SL_HIT":
      return isVi ? "DÍNH SL · HẾT HIỆU LỰC" : "SL HIT · INVALIDATED";
    case "INVALIDATED":
      return isVi ? "VÔ HIỆU TRƯỚC KHỚP" : "INVALIDATED PRE-FILL";
    case "CHASED":
      return isVi ? "ĐUỔI GIÁ (>65%)" : "CHASED (>65%)";
    case "EXPIRED":
      return isVi ? "HẾT HẠN" : "EXPIRED";
    case "CANCELLED":
      return isVi ? "ĐÃ HỦY" : "CANCELLED";
  }
}

/**
 * Sleek flat avionics telemetry strip for Playbook live execution tabs.
 * Uses `@container/deck` so mobile/split-pane stacks cleanly while desktop stays
 * a unified single-baseline hairline strip without nested pill clutter.
 */
export function PlaybookCommandDeck({
  symbol,
  onSelectSymbol,
  selectedSymbols,
  onToggleSymbol,
  onResetSymbols,
  timeframeLabel,
  executionModel,
  models,
  onSelectModel,
  activeSubPageLabel,
  isVi,
  verdict,
  displayReport,
  tracked,
  stanceBadge,
  shownEntry,
  shownSl,
  shownSlLabel,
  shownTp1,
  shownTp2,
  shownLot,
  quickStats,
  isStreamConnected,
  cancelling,
  onCancelPending,
  onOpenScorecard,
  onOpenAudit,
  soundEnabled,
  onToggleSound,
  loading,
  onReload,
}: PlaybookCommandDeckProps) {
  const [configOpen, setConfigOpen] = useState(false);

  const activeModel = models.find((m) => m.id === executionModel) ?? models[0];
  const shortModel = getShortModelLabel(executionModel, isVi);

  const directionalTone: "buy" | "sell" | "wait" | null =
    tracked && tracked.isValid
      ? tracked.stance === "buy"
        ? "buy"
        : "sell"
      : verdict
        ? verdict.stance
        : null;

  const topRailClass =
    tracked?.status === "SL_HIT" || tracked?.status === "INVALIDATED"
      ? "bg-bear/85"
      : tracked?.status === "TP1_HIT" || tracked?.status === "TP2_HIT" || tracked?.status === "BE_HIT"
        ? "bg-bull/85"
        : directionalTone === "buy"
          ? "bg-bull/85"
          : directionalTone === "sell"
            ? "bg-bear/85"
            : directionalTone === "wait"
              ? "bg-warn/85"
              : "bg-border/60";

  const rrTone =
    tracked && tracked.floatingRr > 0
      ? "text-bull"
      : tracked && tracked.floatingRr < 0
        ? "text-bear"
        : "text-muted-foreground";

  const isTerminalSignal = Boolean(tracked?.isTerminal);
  const isRunningSignal = Boolean(tracked && tracked.isFilled && !tracked.isTerminal);
  const showInlineLevels =
    Boolean(tracked && !tracked.isTerminal) || Boolean(!tracked && verdict?.executable);
  const hasAnyLevels =
    Number.isFinite(shownEntry) &&
    shownEntry > 0 &&
    Number.isFinite(shownSl) &&
    shownSl > 0;

  return (
    <div className="@container/deck shrink-0 min-w-0">
      <header
        aria-label={`${isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"} · ${activeSubPageLabel}`}
        className={cn("relative min-w-0 overflow-hidden rounded-xl", FROSTED_CARD_SURFACE)}
      >
        <div className={cn("h-[1.5px] w-full transition-colors duration-200", topRailClass)} aria-hidden="true" />

        <div className="flex flex-wrap min-w-0 items-center justify-between gap-x-2 gap-y-0 @[1180px]/deck:grid @[1180px]/deck:grid-cols-[auto_minmax(0,1fr)_auto] @[1180px]/deck:px-2 @[1180px]/deck:py-1">
          {/* Bay 1: Instrument & Execution Model (reflows cleanly on mobile without overlapping Bay 3) */}
          <div className="order-1 flex flex-wrap @[480px]/deck:flex-nowrap items-center gap-1 min-w-0 flex-1 @[1180px]/deck:flex-none px-2 py-1 @[1180px]/deck:px-0 @[1180px]/deck:py-0">
            <PlaybookSymbolPicker
              symbol={symbol}
              isVi={isVi}
              stanceTone={directionalTone}
              onSelect={onSelectSymbol}
              selectedSymbols={selectedSymbols}
              onToggleSymbol={onToggleSymbol}
              onResetSymbols={onResetSymbols}
              className="shrink-0 h-9 @[640px]/deck:h-8 @[1180px]/deck:h-7 border-transparent bg-transparent hover:not-disabled:bg-muted/45 hover:not-disabled:border-border/60 shadow-none backdrop-blur-none"
            />

            <span aria-hidden="true" className="h-3.5 w-px bg-border/60 shrink-0" />

            <Popover open={configOpen} onOpenChange={setConfigOpen}>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="xs"
                    className="h-9 @[640px]/deck:h-8 @[1180px]/deck:h-7 min-w-0 max-w-full gap-1 px-1.5 @[480px]/deck:px-2 rounded-lg font-mono text-[11px] hover:not-disabled:bg-muted/45 touch-manipulation"
                    aria-label={isVi ? "Cấu hình mô hình vào lệnh" : "Configure entry model"}
                    title={`${timeframeLabel} · ${isVi ? activeModel.vi : activeModel.en}`}
                  >
                    <SlidersHorizontalIcon className="size-3 text-primary shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-foreground shrink-0 hidden @[430px]/deck:inline">
                      {timeframeLabel}
                    </span>
                    <span className="font-semibold text-foreground shrink-0 @[430px]/deck:hidden">
                      M5
                    </span>
                    <span className="text-muted-foreground/50 shrink-0" aria-hidden="true">·</span>
                    <span className="truncate text-muted-foreground">{shortModel}</span>
                    <ChevronDownIcon className="size-3 text-muted-foreground/70 shrink-0" aria-hidden="true" />
                  </Button>
                }
              />
              <PopoverContent align="start" className="w-[min(22rem,calc(100dvw-1rem))] p-3 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                  <span className="font-semibold text-foreground">
                    {isVi ? "Thiết lập Playbook" : "Playbook Setup"}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {symbol} · {timeframeLabel}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    {isVi ? "Mô hình vào lệnh" : "Entry model"}
                  </div>
                  <RadioGroup
                    value={executionModel}
                    onValueChange={(next) => {
                      onSelectModel(String(next) as ExecutionModel);
                      setConfigOpen(false);
                    }}
                    aria-label={isVi ? "Mô hình vào lệnh" : "Entry model"}
                    className="gap-1.5"
                  >
                    {models.map((model) => (
                      <RadioGroup.Card
                        key={model.id}
                        value={model.id}
                        appearance="filled"
                        color="primary"
                        className="p-2 rounded-lg items-center"
                      >
                        <RadioGroup.CardBody>
                          <RadioGroup.CardTitle className="font-mono text-xs font-medium">
                            {isVi ? model.vi : model.en}
                          </RadioGroup.CardTitle>
                        </RadioGroup.CardBody>
                      </RadioGroup.Card>
                    ))}
                  </RadioGroup>
                </div>
              </PopoverContent>
            </Popover>
          </div>

          {/* Bay 2: Live Signal Telemetry & State-Driven Price Strip */}
          {verdict && displayReport ? (
            <div
              data-testid="playbook-verdict"
              className="w-full order-3 @[1180px]/deck:w-auto @[1180px]/deck:order-2 min-w-0 border-t border-border/55 bg-background/40 px-2 py-1.5 @[1180px]/deck:border-t-0 @[1180px]/deck:bg-transparent @[1180px]/deck:px-0 @[1180px]/deck:py-0"
            >
              <div className="flex flex-col gap-1.5 @[620px]/deck:grid @[620px]/deck:grid-cols-[minmax(0,1fr)_auto] @[620px]/deck:items-center @[620px]/deck:gap-x-3 @[620px]/deck:gap-y-1.5 @[1180px]/deck:flex @[1180px]/deck:flex-row @[1180px]/deck:items-center @[1180px]/deck:justify-center @[1180px]/deck:gap-2 @[1380px]/deck:gap-3 min-w-0">
                {/* Stance + Lifecycle Pill */}
                <div className="order-1 flex flex-wrap items-center justify-between gap-1.5 @[620px]/deck:justify-start min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    {stanceBadge ? (
                      <Badge
                        variant={stanceBadge.variant}
                        size="sm"
                        dot={verdict.executable || Boolean(tracked?.isValid)}
                        className="shrink-0 font-mono font-bold px-2 h-6"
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

                    {tracked ? (
                      <SignalLifecycleControl
                        signal={tracked}
                        currentPrice={displayReport.currentPrice}
                        decimals={displayReport.decimals}
                        isVi={isVi}
                        isLive={isStreamConnected}
                        cancelling={cancelling}
                        onCancel={() => onCancelPending(tracked.id)}
                      />
                    ) : (
                      <span className="truncate text-[11px] font-medium text-muted-foreground max-w-[18rem]">
                        {isVi ? verdict.verdictTitleVi : verdict.verdictTitleEn}
                      </span>
                    )}
                  </div>

                  {/* Mobile-only compact Win Rate link */}
                  {quickStats ? (
                    <button
                      type="button"
                      onClick={onOpenAudit}
                      className="@[480px]/deck:hidden inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/70 px-2 min-h-7 font-mono text-[10px] text-muted-foreground hover:text-foreground shrink-0 touch-manipulation"
                    >
                      <BarChart3Icon className="size-3 text-primary" aria-hidden="true" />
                      <span>WR</span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {quickStats.wr.toFixed(0)}%
                      </span>
                    </button>
                  ) : null}
                </div>

                {/* 5-Level Price Strip: inline when PENDING / ACTIVE / Executable; collapsed into Popover when WAIT or Terminal */}
                {showInlineLevels ? (
                  <div className="order-3 @[620px]/deck:col-span-2 @[1180px]/deck:col-span-1 @[1180px]/deck:order-2 grid grid-cols-3 @[430px]/deck:grid-cols-5 @[1180px]/deck:flex @[1180px]/deck:items-center items-stretch rounded-lg border border-border/55 bg-background/55 @[1180px]/deck:h-7 @[1180px]/deck:bg-muted/25 divide-x divide-y @[430px]/deck:divide-y-0 divide-border/45 overflow-hidden shrink-0">
                    <LevelCell
                      label="E"
                      value={shownEntry}
                      decimals={displayReport.decimals}
                    />
                    <LevelCell
                      label={shownSlLabel}
                      value={shownSl}
                      decimals={displayReport.decimals}
                      toneClass={tracked?.status === "TP1_HIT" ? "text-warn" : "text-bear"}
                    />
                    <LevelCell
                      label="TP1"
                      value={shownTp1}
                      decimals={displayReport.decimals}
                      toneClass="text-bull"
                    />
                    <LevelCell
                      label="TP2"
                      value={shownTp2}
                      decimals={displayReport.decimals}
                      toneClass="text-bull"
                    />
                    <LevelCell
                      label="LOT"
                      value={shownLot}
                      decimals={2}
                      className="col-span-2 @[430px]/deck:col-span-1"
                    />
                  </div>
                ) : hasAnyLevels ? (
                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="order-2 @[1180px]/deck:order-2 h-8 @[640px]/deck:h-7 gap-1.5 px-2.5 rounded-lg font-mono text-[11px] border-border/65 bg-background/60 hover:not-disabled:bg-muted/45 shrink-0 self-start @[620px]/deck:self-auto touch-manipulation"
                        >
                          <span className="text-muted-foreground">
                            {isTerminalSignal
                              ? isVi
                                ? "Lệnh trước"
                                : "Last"
                              : isVi
                                ? "Mức dự kiến"
                                : "Plan"}
                          </span>
                          {tracked ? (
                            <span className={cn("font-bold tabular-nums", rrTone)}>
                              {formatSignedR(tracked.realizedRr ?? tracked.floatingRr)}
                            </span>
                          ) : (
                            <span className="font-semibold text-foreground tabular-nums">
                              {formatPlaybookPrice(shownEntry, displayReport.decimals)}
                            </span>
                          )}
                          <ChevronDownIcon className="size-3 text-muted-foreground/70" aria-hidden="true" />
                        </Button>
                      }
                    />
                    <PopoverContent align="center" className="w-[min(22rem,calc(100vw-1.5rem))] p-3 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-1.5">
                        <span className="font-semibold text-foreground">
                          {isTerminalSignal
                            ? isVi
                              ? "Chi tiết lệnh vừa đóng"
                              : "Last closed trade levels"
                            : isVi
                              ? "Mức giá tham chiếu (chưa đủ chuẩn)"
                              : "Reference levels (not executable)"}
                        </span>
                        {tracked ? (
                          <span className={cn("font-mono font-bold tabular-nums", rrTone)}>
                            {formatSignedR(tracked.realizedRr ?? tracked.floatingRr)}
                          </span>
                        ) : null}
                      </div>
                      {tracked && tracked.isFilled ? (
                        <FlightVectorTrack signal={tracked} isVi={isVi} className="w-full" />
                      ) : null}
                      <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-border/55 bg-muted/25 p-1.5">
                        <LevelCell label="E" value={shownEntry} decimals={displayReport.decimals} />
                        <LevelCell
                          label={shownSlLabel}
                          value={shownSl}
                          decimals={displayReport.decimals}
                          toneClass="text-bear"
                        />
                        <LevelCell
                          label="TP1"
                          value={shownTp1}
                          decimals={displayReport.decimals}
                          toneClass="text-bull"
                        />
                        <LevelCell
                          label="TP2"
                          value={shownTp2}
                          decimals={displayReport.decimals}
                          toneClass="text-bull"
                        />
                        <LevelCell label="LOT" value={shownLot} decimals={2} />
                      </div>
                    </PopoverContent>
                  </Popover>
                ) : null}

                {/* Flight Vector Track + Live R: shown ONLY when position is actively running */}
                {isRunningSignal && tracked ? (
                  <div className="order-2 @[1180px]/deck:order-3 flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-2 py-1 @[620px]/deck:justify-end @[1180px]/deck:border-0 @[1180px]/deck:bg-transparent @[1180px]/deck:px-0 @[1180px]/deck:py-0 shrink-0">
                    <FlightVectorTrack
                      signal={tracked}
                      isVi={isVi}
                      className="flex-1 min-w-[6.5rem] @[620px]/deck:flex-none @[620px]/deck:w-24 @[1180px]/deck:w-20 @[1380px]/deck:w-28"
                    />
                    <span
                      data-testid="playbook-live-r"
                      className={cn(
                        "font-mono text-xs @[1180px]/deck:text-[11.5px] font-bold tabular-nums whitespace-nowrap shrink-0",
                        rrTone,
                      )}
                    >
                      {formatSignedR(tracked.floatingRr)}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Bay 3: Unified Flat Utility Cluster (Score · Quick WR · Sound · Reload) */}
          <div className="order-2 @[1180px]/deck:order-3 flex items-center gap-0.5 shrink-0 px-2 py-1 @[1180px]/deck:px-0 @[1180px]/deck:py-0">
            {verdict ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onOpenScorecard}
                title={
                  isVi
                    ? `Điểm A+ ${verdict.totalScore}/9 (Hạng ${verdict.grade}): bấm để mở Cổng Vào Lệnh`
                    : `A+ Score ${verdict.totalScore}/9 (Grade ${verdict.grade}): open Pre-Trade Gate`
                }
                className="h-9 @[640px]/deck:h-8 @[1180px]/deck:h-7 gap-1 px-1.5 rounded-lg touch-manipulation"
              >
                <PlaybookScoreRing
                  score={verdict.totalScore}
                  maxScore={9}
                  grade={verdict.grade}
                  className="size-5"
                />
                <span className="font-mono text-[11px] font-bold text-foreground hidden @[400px]/deck:inline">
                  <span className="hidden @[640px]/deck:inline text-muted-foreground font-medium mr-1">
                    {isVi ? "Điểm" : "Score"}
                  </span>
                  {verdict.grade}
                </span>
              </Button>
            ) : null}

            {quickStats ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onOpenAudit}
                title={
                  isVi
                    ? `${quickStats.label}: WR ${quickStats.wr.toFixed(0)}% · TP1 ${quickStats.tp1.toFixed(0)}% · SL ${quickStats.sl.toFixed(0)}% (${quickStats.n} lệnh)`
                    : `${quickStats.label}: WR ${quickStats.wr.toFixed(0)}% · TP1 ${quickStats.tp1.toFixed(0)}% · SL ${quickStats.sl.toFixed(0)}% (${quickStats.n} trades)`
                }
                className="hidden @[480px]/deck:inline-flex h-9 @[640px]/deck:h-8 @[1180px]/deck:h-7 gap-1 px-1.5 rounded-lg font-mono text-[11px] text-muted-foreground hover:not-disabled:text-foreground touch-manipulation"
              >
                <BarChart3Icon className="size-3 text-primary shrink-0" aria-hidden="true" />
                <span className="text-[10px]">WR</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {quickStats.wr.toFixed(0)}%
                </span>
              </Button>
            ) : null}

            {verdict || quickStats ? (
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-border/60 shrink-0" />
            ) : null}

            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onToggleSound}
              aria-label={
                soundEnabled
                  ? isVi
                    ? "Tắt âm thanh thông báo Playbook"
                    : "Mute Playbook alert sounds"
                  : isVi
                    ? "Bật âm thanh thông báo Playbook"
                    : "Unmute Playbook alert sounds"
              }
              aria-pressed={soundEnabled}
              title={
                soundEnabled
                  ? isVi
                    ? "Âm thanh Playbook: Đang bật"
                    : "Playbook alerts: ON"
                  : isVi
                    ? "Âm thanh Playbook: Đang tắt"
                    : "Playbook alerts: MUTED"
              }
              className={cn(
                "size-9 @[640px]/deck:size-8 @[1180px]/deck:size-7 rounded-lg touch-manipulation",
                soundEnabled ? "text-primary" : "text-muted-foreground",
              )}
            >
              {soundEnabled ? (
                <Volume2Icon className="size-3.5" aria-hidden="true" />
              ) : (
                <VolumeXIcon className="size-3.5" aria-hidden="true" />
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onReload}
              disabled={loading}
              aria-label={isVi ? "Tải lại nến" : "Reload bars"}
              title={isVi ? "Tải lại nến" : "Reload bars"}
              className="size-9 @[640px]/deck:size-8 @[1180px]/deck:size-7 rounded-lg text-muted-foreground hover:not-disabled:text-foreground touch-manipulation"
            >
              <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>
    </div>
  );
}

function SignalLifecycleControl({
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
  const compactLabel = getCompactLifecycleLabel(signal, isVi);

  const entryTimeMs = signal.entryFilledAt ?? signal.confirmedBarTime;
  const fullEntryTimeStr = formatSignalTimestamp(entryTimeMs);
  const shortClockStr = formatSignalClock(entryTimeMs);
  const tp1ClockStr = signal.tp1HitAt ? formatSignalClock(signal.tp1HitAt) : "";
  const closedClockStr = signal.isTerminal && signal.hitTime ? formatSignalClock(signal.hitTime) : "";

  return (
    <div
      data-testid="playbook-lifecycle-strip"
      className="flex flex-wrap items-center gap-1.5 min-w-0 text-[10.5px]"
    >
      <Popover>
        <PopoverTrigger
          render={
            <button
              type="button"
              className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 rounded-md transition-colors touch-manipulation"
              title={isVi ? signal.validitySummaryVi : signal.validitySummaryEn}
            >
              <Badge
                variant={variant}
                size="sm"
                dot={isRunning ? "pulse" : false}
                className="font-mono cursor-pointer h-6 px-1.5 gap-1"
              >
                <span aria-hidden="true">{compactLabel}</span>
                <span className="sr-only">{isVi ? signal.statusLabelVi : signal.statusLabelEn}</span>
                <ChevronDownIcon className="size-2.5 opacity-60 shrink-0" aria-hidden="true" />
              </Badge>
            </button>
          }
        />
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
          <div className="text-[10.5px] font-mono font-semibold text-foreground/90">
            {isVi ? signal.statusLabelVi : signal.statusLabelEn}
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {isVi ? signal.validitySummaryVi : signal.validitySummaryEn}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-muted-foreground pt-1 border-t border-border/50">
            <span>{fullEntryTimeStr}</span>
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
        title={fullEntryTimeStr}
        className="inline-flex @[1180px]/deck:hidden @[1380px]/deck:inline-flex items-center gap-1 font-mono text-[10.5px] text-muted-foreground shrink-0 tabular-nums"
      >
        <ClockIcon className="size-2.5 shrink-0 opacity-75" aria-hidden="true" />
        <span>
          {signal.entryFilledAt
            ? isVi
              ? `Vào lệnh ${shortClockStr}`
              : `In ${shortClockStr}`
            : shortClockStr}
        </span>
      </span>

      {signal.awaitingNewSetup ? (
        <Badge
          variant="outline"
          size="sm"
          className="shrink-0 text-[10px] inline-flex @[1180px]/deck:hidden @[1320px]/deck:inline-flex"
        >
          {isVi ? "Đang chờ setup mới" : "Awaiting new setup"}
        </Badge>
      ) : null}
    </div>
  );
}

function FlightVectorTrack({
  signal,
  isVi,
  className,
}: {
  signal: TrackedSignalView;
  isVi: boolean;
  className?: string;
}) {
  const entryPct = Math.min(100, Math.max(0, signal.progress.entryPct));
  const currentPct = Math.min(100, Math.max(0, signal.progress.currentPct));
  const tp1Pct = Math.min(100, Math.max(0, signal.progress.tp1Pct));
  const beamLeft = Math.min(entryPct, currentPct);
  const beamWidth = Math.abs(currentPct - entryPct);
  const movingTowardProfit = currentPct >= entryPct;

  const cursorColorClass =
    signal.status === "SL_HIT" || signal.status === "INVALIDATED"
      ? "bg-bear"
      : signal.status === "TP1_HIT" || signal.status === "TP2_HIT" || signal.status === "BE_HIT"
        ? "bg-bull"
        : signal.floatingRr > 0
          ? "bg-bull"
          : signal.floatingRr < 0
            ? "bg-bear"
            : "bg-foreground";

  return (
    <div
      className={cn("flex flex-col gap-1", className)}
      title={`SL → ${signal.progress.beActive ? "BE" : "E"} → TP1 → TP2 (${formatSignedR(signal.floatingRr)})`}
    >
      <div className="relative h-1.5 w-full rounded-full bg-muted/90 overflow-visible">
        <div
          className="absolute inset-y-0 left-0 rounded-l-full bg-bear/25"
          style={{ width: `${entryPct}%` }}
        />
        <div
          className="absolute inset-y-0 right-0 rounded-r-full bg-bull/20"
          style={{ left: `${entryPct}%` }}
        />

        {signal.isFilled && beamWidth > 0 ? (
          <div
            className={cn(
              "absolute inset-y-0 transition-[left,width,background-color] duration-200",
              movingTowardProfit ? "bg-bull/80" : "bg-bear/80",
            )}
            style={{ left: `${beamLeft}%`, width: `${beamWidth}%` }}
          />
        ) : null}

        <span
          className={cn(
            "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-[2px] rounded-full",
            signal.progress.beActive ? "bg-warn" : "bg-foreground/75",
          )}
          style={{ left: `${entryPct}%` }}
        />
        <span
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2 w-[2px] rounded-full bg-bull"
          style={{ left: `${tp1Pct}%` }}
        />
        <span
          className={cn(
            "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-2 rotate-45 rounded-[1px] border border-background transition-[left,background-color] duration-200",
            cursorColorClass,
          )}
          style={{ left: `${currentPct}%` }}
        />
      </div>

      <div className="flex items-center justify-between font-mono text-[8.5px] leading-none text-muted-foreground/85 uppercase @[1180px]/deck:hidden">
        <span className="text-bear/90">SL</span>
        <span className={signal.progress.beActive ? "text-warn font-semibold" : "text-foreground/80"}>
          {signal.progress.beActive ? "BE" : isVi ? "Vào" : "E"}
        </span>
        <span className="text-bull/90">TP1</span>
        <span className="text-bull/90">TP2</span>
      </div>
    </div>
  );
}

function LevelCell({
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
  const valid = Number.isFinite(value) && value > 0;
  return (
    <div
      className={cn(
        "flex flex-col @[1180px]/deck:flex-row items-center justify-center @[1180px]/deck:gap-1 px-2 py-1 @[1180px]/deck:py-0 min-w-0 text-center",
        className,
      )}
    >
      <span className="font-mono text-[9px] @[1180px]/deck:text-[10px] uppercase tracking-wider leading-none text-muted-foreground">
        {label}
      </span>
      <span
        className={cn(
          "font-mono text-[11px] font-semibold tabular-nums leading-tight mt-0.5 @[1180px]/deck:mt-0 whitespace-nowrap",
          toneClass ?? "text-foreground",
        )}
      >
        {valid ? (
          <RollingNumber
            value={value}
            format={{
              minimumFractionDigits: decimals,
              maximumFractionDigits: decimals,
              useGrouping: false,
            }}
            duration={240}
          />
        ) : (
          "—"
        )}
      </span>
    </div>
  );
}
