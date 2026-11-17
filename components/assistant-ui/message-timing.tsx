"use client";

import React from "react";
import { useMessageTiming } from "@assistant-ui/react";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Clock, Zap, Gauge, Cpu, Wrench, Activity } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function renderRollingDuration(ms?: number) {
  if (ms === undefined || ms === null || Number.isNaN(ms)) return null;
  if (ms < 1000) {
    return (
      <span className="inline-flex items-baseline">
        <RollingNumber value={Math.round(ms)} format={{ maximumFractionDigits: 0, useGrouping: false }} duration={240} />
        ms
      </span>
    );
  }
  return (
    <span className="inline-flex items-baseline">
      <RollingNumber value={ms / 1000} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false }} duration={240} />
      s
    </span>
  );
}

export function MessageTiming() {
  const timing = useMessageTiming();
  const { locale } = useI18n();

  if (!timing) return null;

  const {
    firstTokenTime,
    totalStreamTime,
    tokensPerSecond,
    totalChunks,
    toolCallCount,
  } = timing;

  const durationNode = renderRollingDuration(totalStreamTime) || renderRollingDuration(firstTokenTime);
  if (!durationNode) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          shape="pill"
          className={cn(
            "group h-auto gap-1.5 px-2 py-0.5 text-[11px] font-medium font-mono text-muted-foreground/80 hover:not-disabled:text-foreground hover:not-disabled:bg-accent/60 border border-transparent hover:not-disabled:border-border/40 select-none",
          )}
          title={locale === "vi" ? "Chi tiết thời gian phản hồi" : "Message timing details"}
        >
          <Clock className="size-3 text-muted-foreground/70 group-hover:text-primary transition-colors shrink-0" />
          {durationNode}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-56 p-3 text-xs bg-popover/95 backdrop-blur-md border border-border/60 shadow-md rounded-xl space-y-2"
      >
        <div className="flex items-center justify-between border-b border-border/40 pb-1.5 font-medium text-foreground">
          <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground font-mono">
            <Activity className="size-3.5 text-primary" />
            {locale === "vi" ? "Chỉ số phản hồi" : "Performance Stats"}
          </span>
          <span className="text-[10px] font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20">
            {durationNode}
          </span>
        </div>

        <div className="space-y-1.5 text-muted-foreground text-[11px]">
          {firstTokenTime !== undefined && (
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Zap className="size-3 text-warn/80" />
                <span>TTFT (First Token):</span>
              </span>
              <span className="font-mono font-semibold text-foreground inline-flex items-baseline">
                <RollingNumber value={firstTokenTime} format={{ maximumFractionDigits: 0, useGrouping: false }} duration={240} />
                ms
              </span>
            </div>
          )}

          {totalStreamTime !== undefined && (
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Clock className="size-3 text-bull/80" />
                <span>{locale === "vi" ? "Tổng thời gian:" : "Total Time:"}</span>
              </span>
              <span className="font-mono font-semibold text-foreground">
                {renderRollingDuration(totalStreamTime)}
              </span>
            </div>
          )}

          {tokensPerSecond !== undefined && tokensPerSecond > 0 && (
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Gauge className="size-3 text-info/80" />
                <span>{locale === "vi" ? "Tốc độ:" : "Speed:"}</span>
              </span>
              <span className="font-mono font-semibold text-foreground inline-flex items-baseline gap-0.5">
                <RollingNumber value={tokensPerSecond} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={240} />
                <span>tok/s</span>
              </span>
            </div>
          )}

          {toolCallCount !== undefined && toolCallCount > 0 && (
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Wrench className="size-3 text-primary/80" />
                <span>{locale === "vi" ? "Công cụ gọi:" : "Tool Calls:"}</span>
              </span>
              <span className="font-mono font-semibold text-foreground">
                <RollingNumber value={toolCallCount} format={{ maximumFractionDigits: 0 }} duration={240} />
              </span>
            </div>
          )}

          {totalChunks !== undefined && totalChunks > 0 && (
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Cpu className="size-3 text-muted-foreground" />
                <span>Chunks:</span>
              </span>
              <span className="font-mono font-semibold text-foreground">
                <RollingNumber value={totalChunks} format={{ maximumFractionDigits: 0 }} duration={240} />
              </span>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
