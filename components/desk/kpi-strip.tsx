"use client";

import Link from "next/link";

import type {
  DeskCalendarResponse,
  DeskSessionResponse,
  DeskSnapshotRow,
  WatchlistResponse,
} from "@/lib/desk";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function Kpi({
  label,
  value,
  hint,
  href,
  accent,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  accent?: "emerald" | "red" | "amber" | "neutral";
  className?: string;
}) {
  const ring =
    accent === "emerald"
      ? "dark:border-emerald-500/20"
      : accent === "red"
        ? "dark:border-red-500/20"
        : accent === "amber"
          ? "dark:border-amber-500/20"
          : "dark:border-white/[0.06]";

  const body = (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border border-border/40 bg-card/60 px-3.5 py-3 transition-colors",
        "dark:bg-black/40 dark:hover:border-emerald-500/25",
        ring,
        href && "cursor-pointer",
        className,
      )}
    >
      <p className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1.5 truncate text-[15px] font-semibold tracking-tight tabular-nums sm:text-base">
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground/80">
          {hint}
        </p>
      ) : null}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
      >
        {body}
      </Link>
    );
  }
  return body;
}

function focusRow(
  watchlist?: WatchlistResponse | null,
): DeskSnapshotRow | null {
  if (!watchlist?.items.length) return null;
  return (
    watchlist.items.find((i) => i.symbol === DEFAULT_FOCUS_SYMBOL && !i.error) ??
    watchlist.items.find((i) => !i.error) ??
    null
  );
}

function trendLabel(
  trend: string,
  t: { up: string; down: string; sideways: string },
) {
  if (trend === "up") return t.up;
  if (trend === "down") return t.down;
  if (trend === "sideways") return t.sideways;
  return trend;
}

export function KpiStrip({
  watchlist,
  session,
  calendar,
  className,
}: {
  watchlist?: WatchlistResponse | null;
  session?: DeskSessionResponse | null;
  calendar?: DeskCalendarResponse | null;
  className?: string;
}) {
  const { t } = useI18n();
  const focus = focusRow(watchlist);
  const up = focus ? focus.changePct >= 0 : true;
  const sessionLabel =
    session?.sessions.map((s) => s.label).join(" · ") || t.common.quiet;
  const nextHigh = calendar?.events.find((e) => e.impact === "high");
  const sb = session?.silverBullets.find((s) => s.active);

  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-4",
        className,
      )}
    >
      <Kpi
        label={t.kpi.focusGold}
        value={
          focus
            ? `${focus.symbol} ${up ? "+" : ""}${focus.changePct.toFixed(2)}%`
            : DEFAULT_FOCUS_SYMBOL
        }
        hint={
          focus
            ? `${focus.last.toLocaleString(undefined, {
                maximumFractionDigits: focus.decimals,
              })} · ${trendLabel(focus.trend, t.trend)}`
            : t.common.loading
        }
        href={
          focus
            ? `/analyze?symbol=${focus.symbol}&tf=${focus.timeframe}`
            : `/analyze?symbol=${DEFAULT_FOCUS_SYMBOL}&tf=h1`
        }
        accent={focus ? (up ? "emerald" : "red") : "neutral"}
      />
      <Kpi
        label={t.kpi.session}
        value={sessionLabel}
        hint={
          sb
            ? `SB: ${sb.label.replace(" Silver Bullet", "")} · ${t.common.now}`
            : session?.killzones[0]
              ? `KZ: ${session.killzones[0].label.replace(" Killzone", "")}`
              : t.kpi.noKillzone
        }
        href="/sessions"
        accent="emerald"
      />
      <Kpi
        label={t.kpi.highImpact}
        value={String(calendar?.highImpactCount ?? "—")}
        hint={
          nextHigh
            ? `${nextHigh.currency} · ${nextHigh.title.slice(0, 22)}`
            : t.kpi.next24h
        }
        href="/calendar"
        accent={
          (calendar?.highImpactCount ?? 0) > 0 ? "amber" : "neutral"
        }
      />
      <Kpi
        label={t.kpi.watchlist}
        value={String(watchlist?.items.length ?? "—")}
        hint={
          watchlist
            ? `${watchlist.timeframe.toUpperCase()} · ${DEFAULT_FOCUS_SYMBOL} ${t.kpi.focusFirst}`
            : "H1"
        }
        href="/watchlist"
      />
    </div>
  );
}
