"use client";

import { memo, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ActivityIcon, FlameIcon, LayersIcon } from "lucide-react";

import type { DeskSnapshotRow } from "@/lib/desk";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const MAJOR_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "AUD",
  "CAD",
  "CHF",
  "NZD",
  "XAU",
  "BTC",
] as const;

type CurrencyScore = {
  currency: string;
  score: number;
  pairCount: number;
};

export const CurrencyStrengthMatrix = memo(function CurrencyStrengthMatrix({
  items,
  className,
}: {
  items?: DeskSnapshotRow[];
  className?: string;
}) {
  const { t } = useI18n();

  const strengths = useMemo(() => {
    if (!items?.length) return [];

    const scores: Record<string, { total: number; count: number }> = {};
    for (const ccy of MAJOR_CURRENCIES) {
      scores[ccy] = { total: 0, count: 0 };
    }

    for (const item of items) {
      if (item.error || item.bars === 0) continue;
      const sym = item.symbol.toUpperCase();

      // Check for 6-char forex pairs or commodities
      let base = "";
      let quote = "";

      if (sym.length === 6) {
        base = sym.slice(0, 3);
        quote = sym.slice(3, 6);
      } else if (sym.startsWith("XAU") || sym.startsWith("XAG") || sym.startsWith("BTC")) {
        base = sym.slice(0, 3);
        quote = sym.slice(3);
      }

      if (scores[base]) {
        scores[base].total += item.changePct;
        scores[base].count += 1;
      }
      if (scores[quote]) {
        scores[quote].total -= item.changePct;
        scores[quote].count += 1;
      }
    }

    const list: CurrencyScore[] = Object.entries(scores)
      .filter(([_, data]) => data.count > 0)
      .map(([ccy, data]) => ({
        currency: ccy,
        score: Number((data.total / Math.max(1, data.count)).toFixed(2)),
        pairCount: data.count,
      }))
      .sort((a, b) => b.score - a.score);

    return list;
  }, [items]);

  if (!strengths.length) return null;

  const maxAbs = Math.max(...strengths.map((s) => Math.abs(s.score)), 0.5);
  const strongest = strengths[0];
  const weakest = strengths[strengths.length - 1];

  return (
    <div
      className={cn(
        "glass-surface flex flex-col rounded-2xl p-4 transition-all duration-300",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b glass-hairline pb-2.5">
        <div className="flex items-center gap-2">
          <LayersIcon className="size-4 text-primary" />
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              {t.overview.currencyStrength}
            </h3>
            <p className="text-[10px] text-muted-foreground">
              {t.overview.currencyStrengthDesc}
            </p>
          </div>
        </div>

        {/* Strongest & Weakest Callout Badge */}
        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          {strongest && strongest.score > 0 && (
            <span className="flex items-center gap-1 rounded bg-bull/15 px-1.5 py-0.5 font-bold text-bull">
              <FlameIcon className="size-3" />
              {strongest.currency} +{strongest.score}%
            </span>
          )}
          {weakest && weakest.score < 0 && (
            <span className="flex items-center gap-1 rounded bg-bear/15 px-1.5 py-0.5 font-bold text-bear">
              <ActivityIcon className="size-3" />
              {weakest.currency} {weakest.score}%
            </span>
          )}
        </div>
      </div>

      {/* Matrix Strength Bars */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
        {strengths.map((item) => {
          const up = item.score >= 0;
          const barWidth = Math.min(100, (Math.abs(item.score) / maxAbs) * 100);

          return (
            <Link
              key={item.currency}
              to="/"
              search={{ symbol: item.currency === "USD" ? "EURUSD" : `${item.currency}USD`, tf: "h1" }}
              className={cn(
                "group relative flex flex-col justify-between overflow-hidden rounded-xl border glass-hairline bg-muted/20 p-2.5 transition-all",
                "hover:glass-accent-ring active:scale-[0.98]",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-black tracking-tight text-foreground group-hover:text-primary transition-colors">
                  {item.currency}
                </span>
                <span
                  className={cn(
                    "font-mono text-[11px] font-bold tabular-nums",
                    up ? "text-bull" : "text-bear",
                  )}
                >
                  {up ? "+" : ""}
                  {item.score.toFixed(2)}%
                </span>
              </div>

              {/* Progress bar */}
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    up ? "bg-bull" : "bg-bear",
                  )}
                  style={{ width: `${Math.max(barWidth, 8)}%` }}
                />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
});
