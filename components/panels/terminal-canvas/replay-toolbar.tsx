"use client";

import React, { memo } from "react";
import {
  PlayIcon,
  PauseIcon,
  SkipBackIcon,
  SkipForwardIcon,
  XIcon,
  HistoryIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Slider } from "@/components/panelui/slider";
import { useI18n } from "@/lib/i18n";
import type { UseBarReplayReturn } from "./use-bar-replay";
import { toUnixMillis } from "@/lib/forex/candle";
import { formatFullDateTimeParts } from "@/lib/time/display";

export interface ReplayToolbarProps {
  replay: UseBarReplayReturn;
  className?: string;
}

const REPLAY_SPEEDS = [
  { label: "0.5x", ms: 2000 },
  { label: "1x", ms: 1000 },
  { label: "2x", ms: 500 },
  { label: "5x", ms: 200 },
] as const;

export const ReplayToolbar = memo(function ReplayToolbar({
  replay,
  className,
}: ReplayToolbarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const {
    isReplayActive,
    isPlaying,
    cursorIndex,
    totalBars,
    speedMs,
    currentReplayCandle,
    stopReplay,
    stepForward,
    stepBackward,
    togglePlay,
    setSpeedMs,
    jumpToIndex,
  } = replay;

  if (!isReplayActive) return null;

  const timeParts = currentReplayCandle
    ? formatFullDateTimeParts(toUnixMillis(currentReplayCandle.time))
    : null;
  const shortDate = timeParts ? timeParts.date.replace(/^\d{4}-/, "") : null;

  const exitLabel = isVi ? "Thoát chế độ Replay" : "Exit Replay mode";
  const exitButton = (btnClassName: string) => (
    <Button
      variant="ghost"
      size="icon-xs"
      onClick={stopReplay}
      title={exitLabel}
      aria-label={exitLabel}
      className={cn(
        "rounded-lg text-muted-foreground hover:not-disabled:bg-destructive/15 hover:not-disabled:text-destructive touch-manipulation",
        btnClassName,
      )}
    >
      <XIcon className="size-3.5" />
    </Button>
  );

  return (
    <div
      data-testid="replay-toolbar"
      className={cn(
        "flex flex-col sm:flex-row sm:flex-nowrap sm:items-center w-full sm:w-max max-w-full rounded-xl text-xs animate-in fade-in-0 slide-in-from-top-1 duration-150 overflow-hidden",
        FROSTED_COCKPIT_ISLAND,
        className,
      )}
    >
      {/* Controls row (top row on mobile, left group on desktop) */}
      <div className="flex items-center gap-1.5 px-2 py-1.5 sm:py-1 sm:pl-2 sm:pr-1.5 sm:gap-1.5 shrink-0">
        {/* Quiet mode marker — no heavy nested pill */}
        <div
          className="flex items-center gap-1.5 pr-1.5 border-r border-foreground/12 select-none shrink-0"
          title={isVi ? "Chế độ phát lại nến" : "Bar Replay mode"}
        >
          <HistoryIcon
            className={cn(
              "size-3.5 shrink-0 transition-colors",
              isPlaying ? "text-primary" : "text-muted-foreground",
            )}
          />
          <span className="hidden 2xl:inline font-mono text-[11px] font-semibold tracking-wider uppercase text-foreground/85">
            Replay
          </span>
        </div>

        {/* Flat playback transport */}
        <div
          role="group"
          aria-label={isVi ? "Điều khiển phát lại" : "Playback transport"}
          className="flex items-center gap-0.5 shrink-0"
        >
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={stepBackward}
            disabled={cursorIndex <= 1}
            aria-label={isVi ? "Tua lùi 1 nến" : "Step Back"}
            title={isVi ? "Tua lùi 1 nến" : "Step back 1 bar"}
            className="size-8 sm:size-7 rounded-lg text-foreground/80 hover:not-disabled:text-foreground hover:not-disabled:bg-foreground/[0.07] disabled:opacity-35 touch-manipulation"
          >
            <SkipBackIcon className="size-3.5" />
          </Button>
          <Button
            variant="default"
            size="icon-xs"
            onClick={togglePlay}
            aria-label={
              isPlaying
                ? isVi
                  ? "Tạm dừng"
                  : "Pause replay"
                : isVi
                  ? "Chạy"
                  : "Start replay"
            }
            title={
              isPlaying
                ? isVi
                  ? "Tạm dừng"
                  : "Pause"
                : isVi
                  ? "Chạy"
                  : "Play"
            }
            className="size-8 sm:size-7 rounded-lg border-transparent bg-primary text-primary-foreground backdrop-blur-none shadow-none hover:not-disabled:bg-primary/90 hover:not-disabled:border-transparent touch-manipulation"
          >
            {isPlaying ? (
              <PauseIcon className="size-3.5 fill-current" />
            ) : (
              <PlayIcon className="size-3.5 fill-current ml-px" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={stepForward}
            disabled={cursorIndex >= totalBars - 1}
            aria-label={isVi ? "Tua tới 1 nến" : "Step Forward"}
            title={isVi ? "Tua tới 1 nến" : "Step forward 1 bar"}
            className="size-8 sm:size-7 rounded-lg text-foreground/80 hover:not-disabled:text-foreground hover:not-disabled:bg-foreground/[0.07] disabled:opacity-35 touch-manipulation"
          >
            <SkipForwardIcon className="size-3.5" />
          </Button>
        </div>

        <span aria-hidden="true" className="h-4 w-px bg-foreground/12 shrink-0" />

        {/* Recessed flat speed switcher */}
        <div
          role="radiogroup"
          aria-label={isVi ? "Tốc độ phát lại" : "Replay speed"}
          className="flex items-center rounded-lg bg-foreground/[0.06] dark:bg-foreground/[0.07] p-0.5 gap-0.5 shrink-0"
        >
          {REPLAY_SPEEDS.map((speed) => {
            const active = speedMs === speed.ms;
            return (
              <button
                key={speed.ms}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSpeedMs(speed.ms)}
                className={cn(
                  "h-7 sm:h-6 px-1.5 sm:px-2 rounded-[6px] font-mono text-[11px] tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation whitespace-nowrap cursor-pointer",
                  active
                    ? "bg-card dark:bg-foreground/[0.15] text-foreground font-semibold shadow-xs ring-1 ring-foreground/10 dark:ring-foreground/[0.18]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {speed.label}
              </button>
            );
          })}
        </div>

        {/* Mobile close sits at end of row 1 */}
        <div className="flex sm:hidden items-center ml-auto pl-1.5 border-l border-foreground/12 shrink-0">
          {exitButton("size-8")}
        </div>
      </div>

      {/* Scrubber & bar readout (bottom row on mobile, inline right group on desktop) */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 border-t border-foreground/10 sm:border-t-0 sm:border-l sm:border-foreground/12 sm:py-1 sm:pl-2.5 sm:pr-1.5 min-w-0">
        <div className="flex-1 min-w-20 sm:flex-none sm:w-24 lg:w-28 2xl:w-36">
          <Slider
            variant="line"
            size="sm"
            color="primary"
            label={isVi ? "Vị trí phát lại" : "Replay position"}
            showValue={false}
            min={1}
            max={Math.max(1, totalBars - 1)}
            value={cursorIndex}
            className="[&_[data-slot=slider-handle]]:size-3.5 [&_[data-slot=slider-handle]]:bg-card"
            onValueChange={(next) =>
              jumpToIndex(Number(Array.isArray(next) ? next[0] : next))
            }
          />
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] leading-none tabular-nums whitespace-nowrap shrink-0">
          {timeParts && (
            <span
              className="inline-flex items-center gap-1 text-foreground"
              title={`${timeParts.date} ${timeParts.time}`}
            >
              <span className="text-muted-foreground hidden 2xl:inline">
                {timeParts.date}
              </span>
              <span className="text-muted-foreground 2xl:hidden">
                {shortDate}
              </span>
              <span className="font-semibold">{timeParts.time}</span>
            </span>
          )}
          <span aria-hidden="true" className="text-muted-foreground/50">
            ·
          </span>
          <span
            className="inline-flex items-baseline text-muted-foreground"
            title={isVi ? `${cursorIndex + 1} / ${totalBars} nến` : `${cursorIndex + 1} / ${totalBars} bars`}
          >
            <RollingNumber
              value={cursorIndex + 1}
              format={{ useGrouping: false, maximumFractionDigits: 0 }}
              duration={180}
            />
            <span className="opacity-70">/{totalBars}</span>
          </span>
        </div>

        {/* Desktop close stays inline at far right */}
        <div className="hidden sm:flex items-center pl-1.5 border-l border-foreground/12 shrink-0">
          {exitButton("size-7")}
        </div>
      </div>
    </div>
  );
});
