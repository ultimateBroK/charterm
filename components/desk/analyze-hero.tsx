"use client";

import { localizeBias, useI18n } from "@/lib/i18n";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { cn } from "@/lib/utils";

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
 * Compact focus strip — 4 KPIs only (not the full 9-metric dump).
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
  const { t } = useI18n();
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

  return (
    <div className={cn("glass-elevated rounded-2xl px-3 py-3 sm:px-4", className)}>
      <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
        <span className="font-semibold tracking-tight text-foreground">
          {symbol}
        </span>
        <span className="opacity-30">·</span>
        <span className="rounded bg-muted/60 px-1.5 py-px font-mono text-[10px] uppercase tracking-wide text-foreground/85">
          {timeframe}
        </span>
        {bars != null ? (
          <>
            <span className="opacity-30">·</span>
            <span className="tabular-nums">
              {bars} {t.snapshot.bars}
            </span>
          </>
        ) : null}
        {mtf ? (
          <>
            <span className="opacity-30">·</span>
            <span className="text-primary">
              HTF {mtf.htfTimeframe.toUpperCase()}
            </span>
          </>
        ) : null}
        {cached ? (
          <>
            <span className="opacity-30">·</span>
            <span className="rounded-full bg-primary/10 px-1.5 py-px text-[10px] text-primary">
              {t.snapshot.cache}
            </span>
          </>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-x-0 gap-y-3 divide-border/40 sm:grid-cols-4 sm:divide-x dark:divide-white/[0.06]">
        <Kpi
          label={t.snapshot.last}
          value={fmt(last, decimals)}
          className="sm:pr-3"
        />
        <Kpi
          label={t.snapshot.chg}
          value={`${up ? "+" : ""}${changePct.toFixed(2)}%`}
          valueClassName={up ? "text-bull" : "text-bear"}
          className="sm:px-3"
        />
        <Kpi
          label={t.snapshot.trend}
          value={
            trend === "up"
              ? t.trend.up
              : trend === "down"
                ? t.trend.down
                : t.trend.sideways
          }
          valueClassName={
            trend === "up"
              ? "text-bull"
              : trend === "down"
                ? "text-bear"
                : "text-muted-foreground"
          }
          className="sm:px-3"
        />
        <Kpi
          label={t.analyze.heroZone}
          value={zoneLabel}
          hint={biasHint}
          valueClassName={
            zoneTone === "bull"
              ? "text-bull"
              : zoneTone === "bear"
                ? "text-bear"
                : undefined
          }
          className="sm:pl-3"
        />
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  valueClassName,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  valueClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
        {label}
      </div>
      <div
        className={cn(
          "mt-0.5 truncate text-[15px] font-semibold tabular-nums tracking-tight sm:text-base",
          valueClassName,
        )}
      >
        {value}
      </div>
      {hint ? (
        <div className="mt-0.5 truncate text-[10px] text-muted-foreground/80">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
