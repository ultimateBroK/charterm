"use client";

import { useI18n } from "@/lib/i18n";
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
  /**
   * `compact` — chat tools (max-w-2xl).
   * `desk` — full-width Analyze strip, denser chrome.
   */
  variant?: "compact" | "desk";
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
 * Compact metrics strip for forex tool results / Analyze desk.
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
  variant = "compact",
}: ForexSnapshotProps) {
  const { t } = useI18n();
  const up = changePct >= 0;
  const rangeLabel =
    from && to
      ? `${shortDate(from)} → ${shortDate(to)}`
      : `${timeframe.toUpperCase()} · ${bars} ${t.snapshot.bars}`;

  const hasEma = ema21 != null || ema34 != null || ema89 != null;
  const isDesk = variant === "desk";

  const items: Array<{ k: string; v: React.ReactNode; accent?: boolean }> = [
    { k: t.snapshot.last, v: fmt(last, decimals) },
    {
      k: t.snapshot.chg,
      accent: true,
      v: (
        <span className={up ? "text-emerald-400" : "text-red-400"}>
          {up ? "+" : ""}
          {changePct.toFixed(2)}%
        </span>
      ),
    },
    { k: t.snapshot.range, v: `${rangePct.toFixed(2)}%` },
    { k: t.snapshot.vol, v: volatilityPct.toFixed(2) },
    { k: t.snapshot.sma, v: fmt(sma, decimals) },
    {
      k: t.snapshot.trend,
      accent: true,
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
          {trend === "up"
            ? t.trend.up
            : trend === "down"
              ? t.trend.down
              : t.trend.sideways}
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
        "w-full backdrop-blur",
        isDesk
          ? "rounded-xl border border-border/40 bg-card/50 px-3 py-2.5 dark:border-white/[0.06] dark:bg-black/40 sm:px-4"
          : "max-w-2xl rounded-lg border border-border/60 bg-card/70 px-3 py-2",
        className,
      )}
      data-slot="forex-snapshot"
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
        <span className="font-semibold tracking-tight text-foreground">
          {symbol}
        </span>
        <span className="opacity-30">·</span>
        <span className="rounded bg-muted/50 px-1.5 py-px font-mono text-[10px] uppercase tracking-wide text-foreground/80">
          {timeframe}
        </span>
        <span className="opacity-30">·</span>
        <span className="tabular-nums">{rangeLabel}</span>
        <span className="opacity-30">·</span>
        <span className="tabular-nums">
          {bars} {t.snapshot.bars}
        </span>
        {emaAlignment ? (
          <>
            <span className="opacity-30">·</span>
            <span className="text-emerald-400/90">{emaAlignment}</span>
          </>
        ) : null}
        {cached ? (
          <>
            <span className="opacity-30">·</span>
            <span className="rounded-full bg-emerald-500/10 px-1.5 py-px text-[10px] text-emerald-500/90">
              {t.snapshot.cache}
            </span>
          </>
        ) : null}
      </div>

      <div
        className={cn(
          "grid gap-y-2",
          isDesk
            ? cn(
                "gap-x-0 divide-x divide-border/30 dark:divide-white/[0.05]",
                hasEma
                  ? "grid-cols-3 sm:grid-cols-5 lg:grid-cols-9"
                  : "grid-cols-3 sm:grid-cols-6",
              )
            : cn(
                "gap-x-3",
                hasEma
                  ? "grid-cols-3 sm:grid-cols-4 lg:grid-cols-9"
                  : "grid-cols-3 sm:grid-cols-6",
              ),
        )}
      >
        {items.map((it) => (
          <div
            key={it.k}
            className={cn(
              "min-w-0",
              isDesk && "px-2.5 first:pl-0 last:pr-0 sm:px-3",
            )}
          >
            <div className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {it.k}
            </div>
            <div
              className={cn(
                "mt-0.5 truncate tabular-nums tracking-tight",
                isDesk ? "text-[14px] font-semibold sm:text-[15px]" : "text-sm font-medium",
              )}
            >
              {it.v}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
