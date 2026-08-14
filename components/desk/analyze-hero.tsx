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
    <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {/* Card 1: Last Price & Change */}
      <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/[0.14] via-primary/[0.03] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <SparklesIcon className="size-3 text-primary" /> Live Price
          </span>
          <span className="font-mono text-[10px] uppercase font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-md">
            {symbol} · {timeframe.toUpperCase()}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-black font-mono tracking-tight text-foreground tabular-nums">
            {fmt(last, decimals)}
          </span>
          <span
            className={cn(
              "inline-flex items-center text-xs font-bold font-mono px-1.5 py-0.5 rounded-md border",
              up
                ? "text-emerald-500 bg-emerald-500/10 border-emerald-500/20"
                : "text-rose-500 bg-rose-500/10 border-rose-500/20",
            )}
          >
            {up ? <ArrowUpIcon className="size-3 mr-0.5" /> : <ArrowDownIcon className="size-3 mr-0.5" />}
            {up ? "+" : ""}{changePct.toFixed(2)}%
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          {bars ?? 0} {t.snapshot.bars} {cached ? `· ${t.snapshot.cache}` : ""}
        </div>
        <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-primary/[0.08] blur-3xl pointer-events-none" />
      </div>

      {/* Card 2: Market Trend & Bias */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          trend === "up"
            ? "bg-gradient-to-br from-emerald-500/[0.14] via-emerald-500/[0.04] to-transparent"
            : trend === "down"
              ? "bg-gradient-to-br from-rose-500/[0.14] via-rose-500/[0.04] to-transparent"
              : "bg-gradient-to-br from-amber-500/[0.06] via-background/40 to-transparent",
        )}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <ZapIcon className="size-3 text-emerald-500" /> Market Trend
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase border",
              trend === "up"
                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                : trend === "down"
                  ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                  : "bg-muted text-muted-foreground border-border/40",
            )}
          >
            {trend === "up" ? <ArrowUpIcon className="size-3" /> : trend === "down" ? <ArrowDownIcon className="size-3" /> : <MinusIcon className="size-3" />}
            {trend === "up" ? t.trend.up : trend === "down" ? t.trend.down : t.trend.sideways}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-xl font-black text-foreground capitalize">
            {biasHint}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          {mtf ? `HTF Bias: ${mtf.htfTimeframe.toUpperCase()}` : "Intraday Structure"}
        </div>
        <div className={cn(
          "absolute -bottom-6 -right-6 size-24 rounded-full blur-3xl pointer-events-none",
          trend === "up" ? "bg-emerald-500/[0.08]" : trend === "down" ? "bg-rose-500/[0.08]" : "bg-amber-500/[0.04]",
        )} />
      </div>

      {/* Card 3: SMC Dealing Range Zone */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          zoneTone === "bull"
            ? "bg-gradient-to-br from-emerald-500/[0.12] via-emerald-500/[0.03] to-transparent"
            : zoneTone === "bear"
              ? "bg-gradient-to-br from-amber-500/[0.12] via-amber-500/[0.03] to-transparent"
              : "bg-gradient-to-br from-indigo-500/[0.06] via-background/40 to-transparent",
        )}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <LayersIcon className="size-3 text-indigo-400" /> Dealing Range
          </span>
          <span
            className={cn(
              "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase",
              zoneTone === "bull"
                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                : zoneTone === "bear"
                  ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                  : "bg-muted text-muted-foreground border-border/40",
            )}
          >
            {zoneLabel}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-xl font-black font-mono text-foreground">
            {pd ? `${fmt(pd.equilibrium, decimals)}` : "—"}
          </span>
          <span className="text-xs text-muted-foreground">EQ Level</span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          {pd ? `DR: ${fmt(pd.dealingRangeLow, decimals)} – ${fmt(pd.dealingRangeHigh, decimals)}` : "No SMC range"}
        </div>
        <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-indigo-500/[0.08] blur-3xl pointer-events-none" />
      </div>

      {/* Card 4: SMC Order Flow Targets */}
      <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500/[0.14] via-amber-500/[0.04] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1">
            <TargetIcon className="size-3" /> SMC Order Flow
          </span>
          <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 font-mono px-2 py-0.5 rounded-md">
            {totalSmcTargets} Active
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-2xl font-black font-mono text-amber-500 dark:text-amber-400 tabular-nums">
            {activeFvgs.length} FVG / {activeObs.length} OB
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground/80 mt-1.5">
          {isVi ? "Vùng giá mở sẵn sàng hút thanh khoản" : "Active liquidity magnet targets"}
        </div>
        <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-amber-500/[0.08] blur-3xl pointer-events-none" />
      </div>
    </div>
  );
}
