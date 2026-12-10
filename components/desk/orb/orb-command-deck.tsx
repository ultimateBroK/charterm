"use client";

import { Link } from "@tanstack/react-router";
import {
  BanIcon,
  BookOpenIcon,
  ClockIcon,
  RefreshCwIcon,
} from "lucide-react";
import {
  ORB_SYMBOL_CONFIG,
  ORB_SYMBOLS,
  type OrbLiveState,
  type OrbPortfolioStats,
  type OrbSignalRecord,
  type OrbSymbol,
} from "@/lib/orb/orb-engine";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { RollingNumber } from "@/components/panelui/rolling-number";

export type OrbRiskPreset = 0.5 | 1;

export interface OrbCommandDeckProps {
  symbol: OrbSymbol;
  onSelectSymbol: (next: OrbSymbol) => void;
  riskPercent: OrbRiskPreset;
  onSelectRisk: (next: OrbRiskPreset) => void;
  liveState: OrbLiveState | null;
  liveClock?: { nyTime: string; vnTime: string } | null;
  latestSignal: OrbSignalRecord | null;
  stats: OrbPortfolioStats | null;
  isStreamConnected: boolean;
  loading: boolean;
  cancelling: boolean;
  isVi: boolean;
  onReload: () => void;
  onCancelPending: (id: string) => void;
}

export function orbStatusBadgeVariant(
  status: OrbSignalRecord["status"],
): "success" | "destructive" | "warning" | "info" | "outline" {
  switch (status) {
    case "TP_HIT":
      return "success";
    case "SL_HIT":
      return "destructive";
    case "ACTIVE":
      return "info";
    case "PENDING":
      return "warning";
    default:
      return "outline";
  }
}

export function orbStatusLabel(sig: OrbSignalRecord, isVi: boolean): string {
  switch (sig.status) {
    case "PENDING":
      return isVi
        ? `CHỜ LIMIT (${sig.barsElapsed}/${sig.maxPendingBars})`
        : `PENDING (${sig.barsElapsed}/${sig.maxPendingBars})`;
    case "ACTIVE":
      return isVi ? "ĐANG CHẠY" : "ACTIVE";
    case "TP_HIT":
      return isVi ? "CHỐT TP 2R" : "TP HIT 2R";
    case "SL_HIT":
      return isVi ? "CHẠM SL" : "SL HIT";
    case "EXPIRED":
      return isVi ? "HẾT HẠN (10N)" : "EXPIRED";
    case "INVALIDATED":
      return isVi ? "VÔ HIỆU" : "INVALIDATED";
    case "CANCELLED":
      return isVi ? "ĐÃ HỦY" : "CANCELLED";
  }
}

function accentRailClass(
  latestSignal: OrbSignalRecord | null,
  liveState: OrbLiveState | null,
): string {
  if (latestSignal) {
    if (latestSignal.status === "TP_HIT") return "bg-bull/85";
    if (latestSignal.status === "SL_HIT") return "bg-bear/85";
    if (latestSignal.status === "PENDING") return "bg-warn/85";
    if (latestSignal.status === "ACTIVE") {
      return latestSignal.stance === "buy" ? "bg-bull/85" : "bg-bear/85";
    }
  }
  if (liveState?.phase === "scanning_fvg") return "bg-bull/70";
  if (liveState?.phase === "forming_or") return "bg-warn/80";
  return "bg-border/60";
}

export function OrbCommandDeck({
  symbol,
  onSelectSymbol,
  riskPercent,
  onSelectRisk,
  liveState,
  liveClock,
  latestSignal,
  stats,
  isStreamConnected,
  loading,
  cancelling,
  isVi,
  onReload,
  onCancelPending,
}: OrbCommandDeckProps) {
  const cfg = ORB_SYMBOL_CONFIG[symbol];
  const decimals = cfg.decimals;
  const fmtPx = (v: number | null | undefined) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? v.toFixed(decimals) : "—";

  const phaseBadgeVariant =
    liveState?.phase === "scanning_fvg"
      ? "success"
      : liveState?.phase === "forming_or"
        ? "warning"
        : "outline";

  const nyClock = liveClock?.nyTime ?? liveState?.nyTimeFormatted ?? "—";
  const vnClock = liveClock?.vnTime ?? liveState?.vnTimeFormatted ?? "—";

  return (
    <section
      aria-label={isVi ? "Bảng điều khiển chiến thuật NY ORB + FVG" : "NY ORB + FVG Command Deck"}
      className="@container/deck relative shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-card px-2.5 py-2 sm:px-3 flex flex-col gap-2"
    >
      {/* 1.5px directional top accent rail */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-[1.5px] transition-colors duration-200",
          accentRailClass(latestSignal, liveState),
        )}
      />

      {/* Top Row: Strategy Identity + Symbol Selector + Phase + Risk + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "size-2 rounded-full shrink-0",
                isStreamConnected ? "bg-bull animate-pulse" : "bg-primary/70",
              )}
              aria-hidden="true"
            />
            <span className="font-mono text-xs font-bold tracking-tight text-foreground">
              NY ORB(30m) + FVG
            </span>
          </div>

          <ButtonGroup>
            {ORB_SYMBOLS.map((sym) => {
              const c = ORB_SYMBOL_CONFIG[sym];
              const active = sym === symbol;
              return (
                <Button
                  key={sym}
                  type="button"
                  size="xs"
                  variant={active ? "default" : "outline"}
                  onClick={() => onSelectSymbol(sym)}
                  className="h-9 sm:h-7 touch-manipulation font-mono text-[11px] px-2.5 sm:px-2"
                >
                  {sym}
                  <span className="hidden @md/deck:inline opacity-70 ml-1">
                    {c.timeframe.toUpperCase()}
                  </span>
                </Button>
              );
            })}
          </ButtonGroup>

          {liveState ? (
            <Badge
              variant={phaseBadgeVariant}
              size="sm"
              dot={liveState.phase === "scanning_fvg" ? "pulse" : false}
              className="text-[11px] font-medium"
            >
              {isVi ? liveState.phaseLabelVi : liveState.phaseLabelEn}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <ButtonGroup aria-label={isVi ? "Mức rủi ro mỗi lệnh" : "Risk per trade"}>
            {([0.5, 1] as const).map((pct) => {
              const active = riskPercent === pct;
              return (
                <Button
                  key={pct}
                  type="button"
                  size="xs"
                  variant={active ? "default" : "outline"}
                  onClick={() => onSelectRisk(pct)}
                  className="h-9 sm:h-7 touch-manipulation font-mono text-[11px] px-2"
                >
                  {pct === 0.5 ? (isVi ? "0,5%" : "0.5%") : "1.0%"}
                </Button>
              );
            })}
          </ButtonGroup>

          <Link
            to="/blog/$slug"
            params={{ slug: "chien-thuat-orderflow-ny-orb-fvg-vang-va-chi-so-my-2026" }}
            className="inline-flex h-9 sm:h-7 touch-manipulation items-center gap-1 rounded-lg border border-border/70 px-2.5 sm:px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-border transition-colors"
          >
            <BookOpenIcon className="size-3.5 sm:size-3" aria-hidden="true" />
            <span className="hidden @lg/deck:inline">{isVi ? "Bài nghiên cứu" : "Research"}</span>
          </Link>

          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onReload}
            disabled={loading}
            aria-label={isVi ? "Làm mới dữ liệu" : "Reload telemetry"}
            className="h-9 sm:h-7 touch-manipulation gap-1 text-[11px] px-2.5 sm:px-2"
          >
            <RefreshCwIcon className={cn("size-3.5 sm:size-3", loading && "animate-spin")} aria-hidden="true" />
            <span className="hidden @xl/deck:inline">{isVi ? "Quét lại" : "Rescan"}</span>
          </Button>
        </div>
      </div>

      {/* Bottom Row: OR Telemetry + Active/Latest Signal Strip + Portfolio Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-border/50 text-xs">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1.5 font-mono">
            <ClockIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
            <span className="text-[11px] text-muted-foreground">NY:</span>
            <span className="font-semibold text-foreground tabular-nums">{nyClock}</span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              (VN {vnClock})
            </span>
          </div>

          <div className="h-3 w-px bg-border/70 hidden @md/deck:block" />

          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className="text-muted-foreground">ORH:</span>
            <span className="font-semibold text-warn">{fmtPx(liveState?.orHigh)}</span>
            <span className="text-muted-foreground">ORL:</span>
            <span className="font-semibold text-warn">{fmtPx(liveState?.orLow)}</span>
            {liveState?.orRange ? (
              <span className="text-muted-foreground hidden @2xl/deck:inline">
                ({isVi ? "Biên" : "Range"} {fmtPx(liveState.orRange)})
              </span>
            ) : null}
          </div>

          <div className="h-3 w-px bg-border/70 hidden @xl/deck:block" />

          {latestSignal ? (
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] tabular-nums">
              <Badge
                variant={latestSignal.stance === "buy" ? "success" : "destructive"}
                size="sm"
                className="font-mono text-[10px]"
              >
                {latestSignal.stance === "buy" ? "BUY LIMIT" : "SELL LIMIT"}
              </Badge>
              <Badge
                variant={orbStatusBadgeVariant(latestSignal.status)}
                size="sm"
                className="font-mono text-[10px]"
              >
                {orbStatusLabel(latestSignal, isVi)}
              </Badge>
              <span>E: <strong>{fmtPx(latestSignal.entryPrice)}</strong></span>
              <span className="text-bear">SL: {fmtPx(latestSignal.stopLoss)}</span>
              <span className="text-bull">TP: {fmtPx(latestSignal.takeProfit)}</span>
              <span className="text-muted-foreground hidden @3xl/deck:inline">
                ({latestSignal.lotSize} · ${latestSignal.riskUsd})
              </span>
              {latestSignal.status === "PENDING" ? (
                <Button
                  type="button"
                  size="xs"
                  variant="destructive"
                  disabled={cancelling}
                  onClick={() => onCancelPending(latestSignal.id)}
                  className="h-9 sm:h-6 touch-manipulation px-2 sm:px-1.5 text-[10px] gap-1"
                >
                  <BanIcon className="size-3 sm:size-2.5" aria-hidden="true" />
                  <span>{isVi ? "Hủy" : "Cancel"}</span>
                </Button>
              ) : null}
            </div>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              {isVi ? `Chưa có setup ORB+FVG hôm nay cho ${symbol}` : `No ORB+FVG setup today for ${symbol}`}
            </span>
          )}
        </div>

        {stats ? (
          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums shrink-0">
            <span className="text-muted-foreground">$10K Sim:</span>
            <span
              className={cn(
                "font-bold",
                stats.netPnlUsd >= 0 ? "text-bull" : "text-bear",
              )}
            >
              $<RollingNumber value={stats.finalBalance} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
            </span>
            <span className="text-muted-foreground hidden @lg/deck:inline">
              WR {stats.winRatePct}% · PF {stats.profitFactor} · DD {stats.maxDrawdownPct}%
            </span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
