"use client";

import { cn } from "@/lib/utils";

export type ForexSnapshotProps = {
  symbol: string;
  label?: string;
  timeframe: string;
  from?: string;
  to?: string;
  bars: number;
  last: number;
  changePct: number;
  rangePct: number;
  volatilityPct: number;
  sma: number;
  trend: "up" | "down" | "sideways";
  decimals?: number;
  cached?: boolean;
  ema21?: number | null;
  ema34?: number | null;
  ema89?: number | null;
  emaAlignment?: string;
  className?: string;
};

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function shortDate(iso?: string) {
  if (!iso) return "";
  return iso.slice(0, 10);
}

/**
 * Compact one-row metrics strip for forex tool results (replaces large StatsDisplay).
 */
export function ForexSnapshot({
  symbol,
  timeframe,
  from,
  to,
  bars,
  last,
  changePct,
  rangePct,
  volatilityPct,
  sma,
  trend,
  decimals = 2,
  cached,
  ema21,
  ema34,
  ema89,
  emaAlignment,
  className,
}: ForexSnapshotProps) {
  const up = changePct >= 0;
  const rangeLabel =
    from && to
      ? `${shortDate(from)} → ${shortDate(to)}`
      : `${timeframe.toUpperCase()} · ${bars} bars`;

  const hasEma = ema21 != null || ema34 != null || ema89 != null;

  const items: Array<{ k: string; v: React.ReactNode }> = [
    { k: "Last", v: fmt(last, decimals) },
    {
      k: "Chg",
      v: (
        <span className={up ? "text-emerald-400" : "text-red-400"}>
          {up ? "+" : ""}
          {changePct.toFixed(2)}%
        </span>
      ),
    },
    { k: "Range", v: `${rangePct.toFixed(2)}%` },
    { k: "Volσ", v: volatilityPct.toFixed(2) },
    { k: "SMA", v: fmt(sma, decimals) },
    {
      k: "Trend",
      v: (
        <span
          className={
            trend === "up"
              ? "text-emerald-400"
              : trend === "down"
                ? "text-red-400"
                : "text-muted-foreground"
          }
        >
          {trend}
        </span>
      ),
    },
  ];

  if (hasEma) {
    if (ema21 != null) items.push({ k: "EMA21", v: fmt(ema21, decimals) });
    if (ema34 != null) items.push({ k: "EMA34", v: fmt(ema34, decimals) });
    if (ema89 != null) items.push({ k: "EMA89", v: fmt(ema89, decimals) });
  }

  return (
    <div
      className={cn(
        "w-full max-w-2xl rounded-lg border border-border/60 bg-card/70 px-3 py-2 backdrop-blur",
        className,
      )}
      data-slot="forex-snapshot"
    >
      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">{symbol}</span>
        <span className="opacity-40">·</span>
        <span className="uppercase">{timeframe}</span>
        <span className="opacity-40">·</span>
        <span>{rangeLabel}</span>
        <span className="opacity-40">·</span>
        <span>{bars} bars</span>
        {emaAlignment ? (
          <>
            <span className="opacity-40">·</span>
            <span className="text-emerald-400/90">{emaAlignment}</span>
          </>
        ) : null}
        {cached ? (
          <>
            <span className="opacity-40">·</span>
            <span className="text-emerald-500/80">cache</span>
          </>
        ) : null}
      </div>
      <div
        className={cn(
          "grid gap-x-3 gap-y-1.5",
          hasEma
            ? "grid-cols-3 sm:grid-cols-4 lg:grid-cols-9"
            : "grid-cols-3 sm:grid-cols-6",
        )}
      >
        {items.map((it) => (
          <div key={it.k} className="min-w-0">
            <div className="text-[10px] tracking-wide text-muted-foreground uppercase">
              {it.k}
            </div>
            <div className="truncate text-sm font-medium tabular-nums">
              {it.v}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
