"use client";

import React, { memo } from "react";
import {
  PlayIcon,
  PauseIcon,
  SkipBackIcon,
  SkipForwardIcon,
  XIcon,
  FastForwardIcon,
  HistoryIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import type { UseBarReplayReturn } from "./use-bar-replay";
import { toUnixMillis } from "@/lib/forex/candle";

export interface ReplayToolbarProps {
  replay: UseBarReplayReturn;
  className?: string;
}

export const ReplayToolbar = memo(function ReplayToolbar({
  replay,
  className,
}: ReplayToolbarProps) {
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

  const formattedTime = currentReplayCandle
    ? new Date(toUnixMillis(currentReplayCandle.time)).toLocaleString("vi-VN", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-[calc(100%-1rem)] rounded-lg border border-amber-500/40 bg-background/95 px-2.5 sm:px-3 py-1.5 shadow-xl backdrop-blur-md text-xs text-foreground animate-in slide-in-from-top-2 duration-150",
        className,
      )}
    >
      {/* Badge Mode */}
      <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-500 pr-1 border-r border-border/50">
        <HistoryIcon className="size-3.5 animate-pulse" />
        <span>BAR REPLAY</span>
      </div>

      {/* Play Controls */}
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon-sm"
          onClick={stepBackward}
          disabled={cursorIndex <= 1}
          title="Tua lùi 1 nến (Step Back)"
          aria-label="Step Back"
          className="size-9 pointer-fine:size-7 rounded border-border/60 bg-muted/30 touch-manipulation"
        >
          <SkipBackIcon className="size-3.5" />
        </Button>

        <Button
          variant="default"
          size="sm"
          onClick={togglePlay}
          title={isPlaying ? "Tạm dừng (Pause)" : "Bắt đầu chạy nến (Play)"}
          className={cn(
            "h-9 pointer-fine:h-7 gap-1.5 rounded px-2.5 text-xs touch-manipulation",
            isPlaying &&
              "bg-amber-500 text-black hover:not-disabled:bg-amber-400 font-semibold",
          )}
        >
          {isPlaying ? (
            <>
              <PauseIcon className="size-3.5 fill-current" />
              <span>Dừng</span>
            </>
          ) : (
            <>
              <PlayIcon className="size-3.5 fill-current" />
              <span>Chạy</span>
            </>
          )}
        </Button>

        <Button
          variant="outline"
          size="icon-sm"
          onClick={stepForward}
          disabled={cursorIndex >= totalBars - 1}
          title="Tua tới 1 nến (Step Forward)"
          aria-label="Step Forward"
          className="size-9 pointer-fine:size-7 rounded border-border/60 bg-muted/30 touch-manipulation"
        >
          <SkipForwardIcon className="size-3.5" />
        </Button>
      </div>

      {/* Speed Selector */}
      <div className="flex items-center rounded border border-border/60 bg-muted/20 p-0.5">
        {speeds.map((s) => (
          <Button
            key={s.ms}
            variant={speedMs === s.ms ? "default" : "ghost"}
            size="sm"
            onClick={() => setSpeedMs(s.ms)}
            className={cn(
              "h-auto min-h-8 pointer-fine:min-h-0 rounded px-2 pointer-fine:px-1.5 py-0.5 font-mono text-[10px] font-medium touch-manipulation",
              speedMs !== s.ms && "text-muted-foreground",
            )}
          >
            {s.label}
          </Button>
        ))}
      </div>

      {/* Progress slider & Current Time info */}
      <div className="flex items-center gap-2 pl-1 border-l border-border/50">
        <input
          type="range"
          min={1}
          max={Math.max(1, totalBars - 1)}
          value={cursorIndex}
          onChange={(e) => jumpToIndex(Number(e.target.value))}
          className="h-6 pointer-fine:h-1.5 w-20 sm:w-32 cursor-pointer accent-amber-500 touch-manipulation"
        />
        <div className="flex flex-col font-mono text-[10px] leading-tight">
          <span className="text-foreground font-semibold">{formattedTime}</span>
          <span className="text-muted-foreground text-[9px]">
            {cursorIndex + 1}/{totalBars} bars
          </span>
        </div>
      </div>

      {/* Close Replay */}
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={stopReplay}
        title="Thoát chế độ Replay"
        aria-label="Thoát chế độ Replay"
        className="ml-auto size-9 pointer-fine:size-6 rounded hover:not-disabled:bg-destructive/20 hover:not-disabled:text-destructive text-muted-foreground touch-manipulation"
      >
        <XIcon className="size-3.5" />
      </Button>
    </div>
  );
});
