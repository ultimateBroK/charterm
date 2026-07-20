"use client";

import Link from "next/link";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  CandlestickChartIcon,
  MessageSquareIcon,
} from "lucide-react";

import type { DeskSnapshotRow, DeskSessionResponse } from "@/lib/desk";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import {
  formatRemaining,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { MiniSparkline } from "./mini-sparkline";

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: Math.min(decimals, 2),
    maximumFractionDigits: decimals,
  });
}

/** Focus tile — one solid block, no nested chrome. */
export function OverviewHero({
  focus,
  session,
  className,
}: {
  focus: DeskSnapshotRow | null;
  session?: DeskSessionResponse | null;
  className?: string;
}) {
  const { t } = useI18n();
  const symbol = focus?.symbol ?? DEFAULT_FOCUS_SYMBOL;
  const up = focus ? focus.changePct >= 0 : true;
  const dead = !focus || Boolean(focus.error) || focus.bars === 0;
  const primary = session?.sessions[0];
  const rem =
    primary && session
      ? windowRemainingMin(session.minuteOfDay, {
          startMin: primary.startMin,
          endMin: primary.endMin,
        })
      : null;
  const analyzeHref = `/analyze?symbol=${symbol}&tf=${focus?.timeframe ?? "h1"}`;
  const chatQ = `${symbol} ${focus?.timeframe ?? "h1"}: overview + levels + session`;

  return (
    <section
      className={cn(
        "glass-elevated flex h-full flex-col justify-between rounded-2xl p-4",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-medium tracking-[0.1em] text-muted-foreground uppercase">
            {t.overview.heroFocus}
          </p>
          <h2 className="mt-1 font-mono text-2xl font-bold tracking-tight sm:text-3xl">
            {symbol}
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {focus?.label ?? "Gold / USD"} ·{" "}
            {(focus?.timeframe ?? "h1").toUpperCase()}
            {primary ? (
              <span className="text-foreground/70">
                {" "}
                · {primary.label}
                {rem != null ? ` · ${formatRemaining(rem)}` : ""}
              </span>
            ) : null}
          </p>
        </div>
        {!dead && focus ? (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-0.5 rounded-md px-2 py-1 text-[13px] font-semibold tabular-nums",
              up
                ? "bg-primary-soft text-primary"
                : "bg-bear/10 text-bear",
            )}
          >
            {up ? (
              <ArrowUpRightIcon className="size-3.5" />
            ) : (
              <ArrowDownRightIcon className="size-3.5" />
            )}
            {up ? "+" : ""}
            {focus.changePct.toFixed(2)}%
          </span>
        ) : null}
      </div>

      <p
        className={cn(
          "mt-3 font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl",
          dead && "text-muted-foreground",
        )}
      >
        {dead || !focus ? "—" : fmt(focus.last, focus.decimals)}
      </p>

      {!dead && focus ? (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
          <span>
            {t.snapshot.range}{" "}
            <span className="font-mono tabular-nums text-foreground/80">
              {focus.rangePct.toFixed(2)}%
            </span>
          </span>
          <span>
            {t.snapshot.vol}{" "}
            <span className="font-mono tabular-nums text-foreground/80">
              {focus.volatilityPct.toFixed(2)}
            </span>
          </span>
          <span>
            {t.snapshot.sma}{" "}
            <span className="font-mono tabular-nums text-foreground/80">
              {fmt(focus.sma, focus.decimals)}
            </span>
          </span>
        </div>
      ) : (
        <p className="mt-2 text-[12px] text-muted-foreground">
          {t.overview.heroLoading}
        </p>
      )}

      <div className="mt-3 min-h-[48px]">
        {focus?.spark?.length ? (
          <MiniSparkline
            values={focus.spark}
            positive={up}
            className="h-12 w-full max-w-none"
            width={280}
            height={48}
            strokeWidth={1.75}
            fill
          />
        ) : (
          <div className="h-12 w-full rounded-md bg-muted/10" />
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <Link
          href={analyzeHref}
          className={cn(
            "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-[12px] font-semibold",
            "bg-primary text-primary-foreground hover:bg-primary/90",
          )}
        >
          <CandlestickChartIcon className="size-3.5" />
          {t.overview.heroAnalyze}
        </Link>
        <Link
          href={`/chat?q=${encodeURIComponent(chatQ)}`}
          className={cn(
            "glass-chip inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-[12px] font-medium",
            "hover:border-[color:var(--glass-border-accent)] hover:text-primary",
          )}
        >
          <MessageSquareIcon className="size-3.5" />
          {t.overview.heroChat}
        </Link>
      </div>
    </section>
  );
}
