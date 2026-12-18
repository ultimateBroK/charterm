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
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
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

  const speeds = [
    { label: "0.5x", ms: 2000 },
    { label: "1x", ms: 1000 },
    { label: "2x", ms: 500 },
    { label: "5x", ms: 200 },
  ];

  const timeParts = currentReplayCandle
    ? formatFullDateTimeParts(toUnixMillis(currentReplayCandle.time))
    : null;

  return (
    <div
      data-testid="replay-toolbar"
      className={cn(
        "flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-[calc(100%-1rem)] rounded-xl px-2.5 sm:px-3 py-1.5 text-xs animate-in slide-in-from-top-2 duration-150",
        FROSTED_COCKPIT_ISLAND,
        "border-warning/40 dark:border-warning/40",
        className,
      )}
    >
      {/* Badge Mode */}
      <div className="pr-1.5 border-r border-border/50">
        <Badge variant="warning" size="sm" className="gap-1 font-mono font-bold">
          <HistoryIcon className="size-3" />
          <span>BAR REPLAY</span>
        </Badge>
      </div>

      <ButtonGroup aria-label="Bar replay controls">
        {/* Play Controls */}
        <ButtonGroup aria-label="Playback transport">
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={stepBackward}
            disabled={cursorIndex <= 1}
            title={isVi ? "Tua lùi 1 nến (Step Back)" : "Step back 1 bar"}
            aria-label={isVi ? "Tua lùi 1 nến" : "Step Back"}
            className="size-9 pointer-fine:size-7 touch-manipulation"
          >
            <SkipBackIcon className="size-3.5" />
          </Button>

          <Button
            variant="default"
            size="xs"
            onClick={togglePlay}
            title={isPlaying ? (isVi ? "Tạm dừng (Pause)" : "Pause replay") : (isVi ? "Bắt đầu chạy nến (Play)" : "Start replay")}
            className={cn(
              "h-9 pointer-fine:h-7 gap-1.5 touch-manipulation",
              isPlaying &&
                "bg-warn text-warning-foreground hover:not-disabled:bg-warn/90 font-semibold",
            )}
          >
            {isPlaying ? (
              <>
                <PauseIcon className="size-3.5 fill-current" />
                <span>{isVi ? "Dừng" : "Pause"}</span>
              </>
            ) : (
              <>
                <PlayIcon className="size-3.5 fill-current" />
                <span>{isVi ? "Chạy" : "Play"}</span>
              </>
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon-xs"
            onClick={stepForward}
            disabled={cursorIndex >= totalBars - 1}
            title={isVi ? "Tua tới 1 nến (Step Forward)" : "Step forward 1 bar"}
            aria-label={isVi ? "Tua tới 1 nến" : "Step Forward"}
            className="size-9 pointer-fine:size-7 touch-manipulation"
          >
            <SkipForwardIcon className="size-3.5" />
          </Button>
        </ButtonGroup>

        {/* Speed Selector */}
        <ButtonGroup aria-label="Replay speed">
          {speeds.map((s) => (
            <Button
              key={s.ms}
              variant="ghost"
              size="xs"
              aria-pressed={speedMs === s.ms}
              onClick={() => setSpeedMs(s.ms)}
              className="h-8 pointer-fine:h-6 px-2 pointer-fine:px-1.5 font-mono text-[10px] tabular-nums touch-manipulation"
            >
              {s.label}
            </Button>
          ))}
        </ButtonGroup>
      </ButtonGroup>

      {/* Progress slider & Current Time info */}
      <div className="flex items-center gap-2.5 pl-1.5 border-l border-border/50">
        <div className="w-24 sm:w-32">
          <Slider
            variant="line"
            size="sm"
            color="warning"
            label="Replay position"
            showValue={false}
            min={1}
            max={Math.max(1, totalBars - 1)}
            value={cursorIndex}
            onValueChange={(next) =>
              jumpToIndex(Number(Array.isArray(next) ? next[0] : next))
            }
          />
        </div>
        <div className="flex flex-col font-mono text-[10px] leading-tight tabular-nums">
          {timeParts && (
            <span className="inline-flex items-center gap-1 text-foreground font-semibold tabular-nums">
              <span className="text-muted-foreground font-normal">{timeParts.date}</span>
              <span className="text-muted-foreground/45">·</span>
              <span>{timeParts.time}</span>
            </span>
          )}
          <span className="text-muted-foreground text-[9px] inline-flex items-baseline tabular-nums">
            <RollingNumber
              value={cursorIndex + 1}
              format={{ useGrouping: false, maximumFractionDigits: 0 }}
              duration={220}
            />
            /{totalBars} {isVi ? "nến" : "bars"}
          </span>
        </div>
      </div>

      {/* Close Replay */}
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={stopReplay}
        title={isVi ? "Thoát chế độ Replay" : "Exit Replay mode"}
        aria-label={isVi ? "Thoát chế độ Replay" : "Exit Replay mode"}
        className="ml-auto size-9 pointer-fine:size-6 hover:not-disabled:bg-destructive/20 hover:not-disabled:text-destructive text-muted-foreground touch-manipulation"
      >
        <XIcon className="size-3.5" />
      </Button>
    </div>
  );
});
