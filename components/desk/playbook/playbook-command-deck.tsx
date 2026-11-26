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
import { ButtonGroup } from "@/components/panelui/button-group";
import { RadioGroup } from "@/components/panelui/radio-group";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
 * Avionics Telemetry Command Deck replacing the legacy single-row ribbon.
 * Uses `@container/deck` container queries so layout reflows smoothly across
 * mobile, tablet/split-pane, desktop, and ultrawide viewports with one DOM tree.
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
      ? "bg-bear"
      : tracked?.status === "TP1_HIT" || tracked?.status === "TP2_HIT" || tracked?.status === "BE_HIT"
        ? "bg-bull"
        : directionalTone === "buy"
          ? "bg-bull"
          : directionalTone === "sell"
            ? "bg-bear"
            : directionalTone === "wait"
              ? "bg-warn"
              : "bg-border/60";

  const rrTone =
    tracked && tracked.floatingRr > 0
      ? "text-bull"
      : tracked && tracked.floatingRr < 0
        ? "text-bear"
        : "text-muted-foreground";

  return (
    <div className="@container/deck shrink-0 min-w-0">
      <header
        aria-label={`${isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"} · ${activeSubPageLabel}`}
        className="relative min-w-0 overflow-hidden rounded-2xl border border-border/80 bg-card"
      >
          <div className={cn("h-0.5 w-full transition-colors duration-200", topRailClass)} aria-hidden="true" />

          <h1 className="sr-only">
            {isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"}
          </h1>

          <div className="grid min-w-0 items-center gap-x-2 gap-y-0 grid-cols-[minmax(0,1fr)_auto] @[1180px]/deck:grid-cols-[auto_minmax(0,1fr)_auto] @[1180px]/deck:px-2 @[1180px]/deck:py-1.5">
            {/* Bay 1: Instrument & Execution Model Identity */}
            <div className="order-1 flex items-center gap-1.5 min-w-0 px-2 py-1.5 @[1180px]/deck:px-0 @[1180px]/deck:py-0">
              <PlaybookSymbolPicker
                symbol={symbol}
                isVi={isVi}
                stanceTone={directionalTone}
                onSelect={onSelectSymbol}
                selectedSymbols={selectedSymbols}
                onToggleSymbol={onToggleSymbol}
                onResetSymbols={onResetSymbols}
                className="shrink-0"
              />

              <Popover open={configOpen} onOpenChange={setConfigOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="xs"
                    className="h-9 @[1180px]/deck:h-8 min-w-0 gap-1.5 px-2 rounded-lg font-mono text-[10.5px] border-border bg-card hover:not-disabled:border-primary/50 touch-manipulation"
                    aria-label={isVi ? "Cấu hình mô hình vào lệnh" : "Configure entry model"}
                  >
                    <SlidersHorizontalIcon className="size-3 text-primary shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-foreground shrink-0">{timeframeLabel}</span>
                    <span className="text-muted-foreground/50 shrink-0" aria-hidden="true">·</span>
                    <span className="truncate text-muted-foreground @[620px]/deck:hidden">{shortModel}</span>
                    <span className="hidden @[620px]/deck:inline truncate text-muted-foreground">
                      {isVi ? activeModel.vi : activeModel.en}
                    </span>
                    <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[min(22rem,calc(100dvw-1rem))] p-3 space-y-3 text-xs bg-popover border-border">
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

          {/* Bay 2: Live Signal Telemetry & 5-Level Price Ladder */}
          {verdict && displayReport ? (
            <div
              data-testid="playbook-verdict"
              className="col-span-2 order-3 @[1180px]/deck:col-span-1 @[1180px]/deck:order-2 min-w-0 border-t border-border/55 bg-background/40 px-2 py-2 @[1180px]/deck:border-t-0 @[1180px]/deck:bg-transparent @[1180px]/deck:px-0 @[1180px]/deck:py-0"
            >
              <div className="flex flex-col gap-2 @[620px]/deck:grid @[620px]/deck:grid-cols-[minmax(0,1fr)_auto] @[620px]/deck:items-center @[620px]/deck:gap-x-3 @[620px]/deck:gap-y-1.5 @[1180px]/deck:flex @[1180px]/deck:flex-row @[1180px]/deck:items-center @[1180px]/deck:justify-center @[1180px]/deck:gap-2 @[1380px]/deck:gap-2.5 min-w-0">
                {/* Item 1: Stance + Lifecycle Pill */}
                <div className="order-1 flex flex-wrap items-center justify-between gap-1.5 @[620px]/deck:justify-start min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    {stanceBadge ? (
                      <Badge
                        variant={stanceBadge.variant}
                        size="sm"
                        dot={verdict.executable || tracked?.isValid}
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

                  {/* Mobile-only compact Win Rate link when Bay 3 hides it below 480px */}
                  {quickStats ? (
                    <button
                      type="button"
                      onClick={onOpenAudit}
                      className="@[480px]/deck:hidden inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:text-foreground shrink-0"
                    >
                      <BarChart3Icon className="size-3 text-primary" aria-hidden="true" />
                      <span className="font-semibold text-foreground tabular-nums">
                        {quickStats.wr.toFixed(0)}%
                      </span>
                    </button>
                  ) : null}
                </div>

                {/* Item 2: Recessed 5-Level Tabular Price Ladder (always visible across devices) */}
                <div className="order-3 @[620px]/deck:col-span-2 @[1180px]/deck:col-span-1 @[1180px]/deck:order-2 grid grid-cols-3 @[430px]/deck:grid-cols-5 items-stretch rounded-xl border border-border/60 bg-background/65 divide-x divide-y @[430px]/deck:divide-y-0 divide-border/45 overflow-hidden shrink-0">
                  <StackedLevelCell
                    label="E"
                    value={shownEntry}
                    decimals={displayReport.decimals}
                  />
                  <StackedLevelCell
                    label={shownSlLabel}
                    value={shownSl}
                    decimals={displayReport.decimals}
                    toneClass={tracked?.status === "TP1_HIT" ? "text-warn" : "text-bear"}
                  />
                  <StackedLevelCell
                    label="TP1"
                    value={shownTp1}
                    decimals={displayReport.decimals}
                    toneClass="text-bull"
                  />
                  <StackedLevelCell
                    label="TP2"
                    value={shownTp2}
                    decimals={displayReport.decimals}
                    toneClass="text-bull"
                  />
                  <StackedLevelCell
                    label="LOT"
                    value={shownLot}
                    decimals={2}
                    className="col-span-2 @[430px]/deck:col-span-1"
                  />
                </div>

                {/* Item 3: Flight Vector Track + Single Hero Live R */}
                {tracked ? (
                  <div className="order-2 @[1180px]/deck:order-3 flex items-center justify-between gap-2.5 rounded-xl border border-border/60 bg-background/60 px-2.5 py-1.5 @[620px]/deck:justify-end @[1180px]/deck:border-0 @[1180px]/deck:bg-transparent @[1180px]/deck:px-0 @[1180px]/deck:py-0 shrink-0">
                    <FlightVectorTrack
                      signal={tracked}
                      isVi={isVi}
                      className="flex-1 min-w-[7rem] @[620px]/deck:flex-none @[620px]/deck:w-28 @[860px]/deck:w-36 @[1180px]/deck:w-24 @[1380px]/deck:w-32"
                    />
                    {tracked.isFilled ? (
                      <span
                        data-testid="playbook-live-r"
                        className={cn(
                          "font-mono text-xs @[1180px]/deck:text-[11.5px] font-bold tabular-nums whitespace-nowrap shrink-0",
                          rrTone,
                        )}
                      >
                        {formatSignedR(tracked.floatingRr)}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

            {/* Bay 3: Score Pod + Sound + Reload */}
            <div className="order-2 @[1180px]/deck:order-3 flex items-center gap-1.5 shrink-0 px-2 py-1.5 @[1180px]/deck:px-0 @[1180px]/deck:py-0">
              {verdict || quickStats ? (
                <ButtonGroup aria-label={isVi ? "Điểm A+ và Thống kê" : "A+ Score and Audit stats"}>
                  {verdict ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={onOpenScorecard}
                      title={
                        isVi
                          ? `Điểm A+ ${verdict.totalScore}/9 (Hạng ${verdict.grade}) — bấm để xem Scorecard`
                          : `A+ Score ${verdict.totalScore}/9 (Grade ${verdict.grade}) — open Scorecard`
                      }
                      className="h-8 @[1180px]/deck:h-7 gap-1 px-1.5"
                    >
                      <PlaybookScoreRing
                        score={verdict.totalScore}
                        maxScore={9}
                        grade={verdict.grade}
                        className="size-5.5"
                      />
                      <span className="font-mono text-[10.5px] font-bold text-foreground hidden @[400px]/deck:inline">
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
                      className="hidden @[480px]/deck:inline-flex h-8 @[1180px]/deck:h-7 gap-1 px-2 font-mono text-[10.5px] text-muted-foreground hover:not-disabled:text-foreground"
                    >
                      <BarChart3Icon className="size-3 text-primary shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-foreground tabular-nums">
                        {quickStats.wr.toFixed(0)}%
                      </span>
                    </Button>
                  ) : null}
                </ButtonGroup>
              ) : null}

              <ButtonGroup aria-label={isVi ? "Âm thanh và tải lại" : "Sound and reload"}>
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
                    "size-8 @[1180px]/deck:size-7 touch-manipulation",
                    soundEnabled && "text-primary",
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
                  className="size-8 @[1180px]/deck:size-7 touch-manipulation"
                >
                  <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} aria-hidden="true" />
                </Button>
              </ButtonGroup>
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

  const entryTimeStr = signal.entryFilledAt
    ? formatSignalTimestamp(signal.entryFilledAt)
    : formatSignalTimestamp(signal.confirmedBarTime);
  const tp1ClockStr = signal.tp1HitAt ? formatSignalClock(signal.tp1HitAt) : "";
  const closedClockStr = signal.isTerminal && signal.hitTime ? formatSignalClock(signal.hitTime) : "";

  return (
    <div
      data-testid="playbook-lifecycle-strip"
      className="flex flex-wrap items-center gap-1.5 min-w-0 text-[10.5px]"
    >
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 rounded-md active:scale-[0.98] transition-transform touch-manipulation"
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
          <div className="text-[10.5px] font-mono font-semibold text-foreground/90">
            {isVi ? signal.statusLabelVi : signal.statusLabelEn}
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
        className="inline-flex @[1180px]/deck:hidden @[1420px]/deck:inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground shrink-0"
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
      <div className="relative h-2 w-full rounded-full bg-muted/90 overflow-visible">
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
              "absolute inset-y-0 transition-all duration-200",
              movingTowardProfit ? "bg-bull/80" : "bg-bear/80",
            )}
            style={{ left: `${beamLeft}%`, width: `${beamWidth}%` }}
          />
        ) : null}

        <span
          className={cn(
            "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-[2px] rounded-full",
            signal.progress.beActive ? "bg-warn" : "bg-foreground/75",
          )}
          style={{ left: `${entryPct}%` }}
        />
        <span
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-[2px] rounded-full bg-bull"
          style={{ left: `${tp1Pct}%` }}
        />
        <span
          className={cn(
            "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-2.5 rotate-45 rounded-[2px] border border-background transition-all duration-200",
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

function StackedLevelCell({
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
        "flex flex-col items-center justify-center px-2 py-1 min-w-0 text-center",
        className,
      )}
    >
      <span className="font-mono text-[9px] uppercase tracking-wider leading-none text-muted-foreground">
        {label}
      </span>
      <span
        className={cn(
          "font-mono text-[11px] font-semibold tabular-nums leading-tight mt-0.5 whitespace-nowrap",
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
