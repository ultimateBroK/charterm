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
        <button
          type="button"
          onClick={stepBackward}
          disabled={cursorIndex <= 1}
          title="Tua lùi 1 nến (Step Back)"
          aria-label="Step Back"
          className="flex size-9 pointer-fine:size-7 items-center justify-center rounded border border-border/60 bg-muted/30 hover:bg-accent disabled:opacity-30 disabled:pointer-events-none transition touch-manipulation"
        >
          <SkipBackIcon className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={togglePlay}
          title={isPlaying ? "Tạm dừng (Pause)" : "Bắt đầu chạy nến (Play)"}
          className={cn(
            "flex h-9 pointer-fine:h-7 items-center gap-1.5 rounded px-2.5 font-medium transition touch-manipulation",
            isPlaying
              ? "bg-amber-500 text-black hover:bg-amber-400 font-semibold"
              : "bg-primary text-primary-foreground hover:bg-primary/90",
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
        </button>

        <button
          type="button"
          onClick={stepForward}
          disabled={cursorIndex >= totalBars - 1}
          title="Tua tới 1 nến (Step Forward)"
          aria-label="Step Forward"
          className="flex size-9 pointer-fine:size-7 items-center justify-center rounded border border-border/60 bg-muted/30 hover:bg-accent disabled:opacity-30 disabled:pointer-events-none transition touch-manipulation"
        >
          <SkipForwardIcon className="size-3.5" />
        </button>
      </div>

      {/* Speed Selector */}
      <div className="flex items-center rounded border border-border/60 bg-muted/20 p-0.5">
        {speeds.map((s) => (
          <button
            key={s.ms}
            type="button"
            onClick={() => setSpeedMs(s.ms)}
            className={cn(
              "min-h-8 pointer-fine:min-h-0 rounded px-2 pointer-fine:px-1.5 py-0.5 font-mono text-[10px] font-medium transition touch-manipulation",
              speedMs === s.ms
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s.label}
          </button>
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
      <button
        type="button"
        onClick={stopReplay}
        title="Thoát chế độ Replay"
        aria-label="Thoát chế độ Replay"
        className="ml-auto flex size-9 pointer-fine:size-6 items-center justify-center rounded hover:bg-destructive/20 hover:text-destructive text-muted-foreground transition touch-manipulation"
      >
        <XIcon className="size-3.5" />
      </button>
    </div>
  );
});
