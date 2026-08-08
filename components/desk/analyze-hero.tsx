"use client";

import { localizeBias, useI18n } from "@/lib/i18n";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { cn } from "@/lib/utils";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  LayersIcon,
  MinusIcon,
  SparklesIcon,
  TargetIcon,
  ZapIcon,
} from "lucide-react";

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

type Props = {
  symbol: string;
  timeframe: string;
  last: number;
  changePct: number;
  trend: "up" | "down" | "sideways" | string;
  decimals: number;
  bars?: number;
  cached?: boolean;
  smc?: DeskSmcResponse | null;
  className?: string;
};

/**
 * Executive Summary Cards Banner for /analyze page.
 */
export function AnalyzeHero({
  symbol,
  timeframe,
  last,
  changePct,
  trend,
  decimals,
  bars,
  cached,
  smc,
  className,
}: Props) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const up = changePct >= 0;
  const pd = smc?.premiumDiscount;

  const zoneLabel = pd
    ? pd.zone === "premium"
      ? t.smc.premium
      : pd.zone === "discount"
        ? t.smc.discount
        : t.smc.equilibrium
    : "—";

  const zoneTone =
    pd?.zone === "discount"
      ? "bull"
      : pd?.zone === "premium"
        ? "bear"
        : "neutral";

  const mtf = smc?.mtf;
  const biasHint = mtf
    ? localizeBias(mtf.confluence, t.bias)
    : trend === "up"
      ? t.trend.up
      : trend === "down"
        ? t.trend.down
        : t.trend.sideways;

  const activeFvgs = smc?.fvg?.filter((x) => !x.mitigated) ?? [];
  const activeObs = smc?.orderBlocks?.filter((x) => x.status === "active") ?? [];
  const totalSmcTargets = activeFvgs.length + activeObs.length;

  return (
    <div className={cn("grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {/* Card 1: Last Price & Change */}
      <div className="rounded-xl border border-primary/25 bg-gradient-to-br from-primary-soft/20 via-background to-background p-3.5 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <SparklesIcon className="size-3 text-primary" /> Live Price
          </span>
          <span className="font-mono text-[10px] uppercase font-semibold text-foreground/80 bg-muted px-1.5 py-0.5 rounded">
            {symbol} · {timeframe.toUpperCase()}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-black font-mono tracking-tight text-foreground">
            {fmt(last, decimals)}
          </span>
          <span
            className={cn(
              "inline-flex items-center text-xs font-bold font-mono",
              up ? "text-emerald-500" : "text-red-500",
            )}
          >
            {up ? <ArrowUpIcon className="size-3 mr-0.5" /> : <ArrowDownIcon className="size-3 mr-0.5" />}
            {up ? "+" : ""}{changePct.toFixed(2)}%
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1">
          {bars ?? 0} {t.snapshot.bars} {cached ? `· ${t.snapshot.cache}` : ""}
        </div>
      </div>

      {/* Card 2: Market Trend & Bias */}
      <div className="rounded-xl border border-border/50 bg-card p-3.5 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <ZapIcon className="size-3 text-emerald-500" /> Market Trend
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
              trend === "up"
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : trend === "down"
                  ? "bg-red-500/15 text-red-500"
                  : "bg-muted text-muted-foreground",
            )}
          >
            {trend === "up" ? <ArrowUpIcon className="size-3" /> : trend === "down" ? <ArrowDownIcon className="size-3" /> : <MinusIcon className="size-3" />}
            {trend === "up" ? t.trend.up : trend === "down" ? t.trend.down : t.trend.sideways}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl font-black text-foreground capitalize">
            {biasHint}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1">
          {mtf ? `HTF Bias: ${mtf.htfTimeframe.toUpperCase()}` : "Intraday Structure"}
        </div>
      </div>

      {/* Card 3: SMC Dealing Range Zone */}
      <div className="rounded-xl border border-border/50 bg-card p-3.5 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <LayersIcon className="size-3 text-indigo-400" /> Dealing Range
          </span>
          <span
            className={cn(
              "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase",
              zoneTone === "bull"
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                : zoneTone === "bear"
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                  : "bg-muted text-muted-foreground border-border/40",
            )}
          >
            {zoneLabel}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl font-black font-mono text-foreground">
            {pd ? `${fmt(pd.equilibrium, decimals)}` : "—"}
          </span>
          <span className="text-xs text-muted-foreground">EQ Level</span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1">
          {pd ? `DR: ${fmt(pd.dealingRangeLow, decimals)} – ${fmt(pd.dealingRangeHigh, decimals)}` : "No SMC range"}
        </div>
      </div>

      {/* Card 4: SMC Order Flow Targets */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1">
            <TargetIcon className="size-3" /> SMC Order Flow
          </span>
          <span className="text-[10px] font-bold text-amber-500 font-mono">
            {totalSmcTargets} Active
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl font-black font-mono text-amber-500 dark:text-amber-400 tabular-nums">
            {activeFvgs.length} FVG / {activeObs.length} OB
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground/80 mt-1">
          {isVi ? "Vùng giá mở sẵn sàng hút thanh khoản" : "Active liquidity magnet targets"}
        </div>
      </div>
    </div>
  );
}
