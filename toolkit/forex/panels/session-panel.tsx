"use client";

import { memo } from "react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type SessionWindowRow = {
  id: string;
  label: string;
  kind: "session" | "killzone";
  high: number;
  low: number;
  range: number;
  rangePct: number;
  changePct: number;
  bars: number;
};

export type SilverBulletRow = {
  id: string;
  label: string;
  activeNow: boolean;
  high?: number;
  low?: number;
  changePct?: number;
  bars: number;
};

export type SessionPanelProps = {
  symbol: string;
  timeframe: string;
  dayKey: string;
  last: number;
  decimals?: number;
  activeSessions: string[];
  activeKillzones: string[];
  sessionStats: SessionWindowRow[];
  killzoneStats: SessionWindowRow[];
  silverBullet?: {
    nowNy: string;
    dayKeyNy: string;
    active: string[];
    windows: SilverBulletRow[];
  };
  className?: string;
};

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const SessionPanel = memo(function SessionPanel({
  symbol,
  timeframe,
  dayKey,
  last,
  decimals = 5,
  activeSessions,
  activeKillzones,
  sessionStats,
  killzoneStats,
  silverBullet,
  className,
}: SessionPanelProps) {
  const { locale } = useI18n();
  return (
    <div
      className={cn(
        "glass-surface w-full max-w-(--thread-max-width) rounded-lg px-3 py-2",
        className,
      )}
      data-slot="forex-session"
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">{symbol}</span>
        <span className="opacity-40">·</span>
        <span className="uppercase">{timeframe}</span>
        <span className="opacity-40">·</span>
        <span>Sessions {dayKey}</span>
        <span className="opacity-40">·</span>
        <span className="tabular-nums">last {fmt(last, decimals)}</span>
      </div>

      <div className="mb-2 flex flex-wrap gap-1.5">
        {activeSessions.map((s) => (
          <span
            key={s}
            className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-600 dark:text-sky-300"
          >
            {s}
          </span>
        ))}
        {activeKillzones.map((k) => (
          <span
            key={k}
            className="rounded-md border border-warn/30 bg-warn/10 px-2 py-0.5 text-[11px] text-warn"
          >
            KZ {k}
          </span>
        ))}
        {silverBullet?.active.map((k) => (
          <span
            key={k}
            className="rounded-md border border-fuchsia-500/30 bg-fuchsia-500/10 px-2 py-0.5 text-[11px] text-fuchsia-300"
          >
            SB {k}
          </span>
        ))}
        {activeSessions.length === 0 &&
        activeKillzones.length === 0 &&
        (!silverBullet || silverBullet.active.length === 0) ? (
          <span className="text-[11px] text-muted-foreground">
            {locale === "vi"
              ? "Không có session/KZ/SB active"
              : "No active session / KZ / SB"}
          </span>
        ) : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <StatTable title="Sessions" rows={sessionStats} decimals={decimals} />
        <StatTable title="Killzones" rows={killzoneStats} decimals={decimals} />
      </div>

      {silverBullet ? (
        <div className="mt-2">
          <div className="mb-1 text-[10px] text-muted-foreground uppercase">
            Silver Bullet · NY {silverBullet.dayKeyNy}
            <span className="ml-1 normal-case opacity-70">
              ({silverBullet.nowNy})
            </span>
          </div>
          <div className="space-y-1">
            {silverBullet.windows.map((w) => (
              <div
                key={w.id}
                className={cn(
                  "flex items-baseline justify-between gap-2 rounded border px-2 py-1 text-[11px]",
                  w.activeNow
                    ? "border-fuchsia-500/40 bg-fuchsia-500/10"
                    : "border-border/40",
                )}
              >
                <span className="truncate font-medium">
                  {w.label}
                  {w.activeNow ? " · NOW" : ""}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {w.bars > 0 && w.high != null && w.low != null
                    ? `H ${fmt(w.high, decimals)} · L ${fmt(w.low, decimals)}`
                    : "—"}
                  {w.changePct != null ? (
                    <span
                      className={
                        w.changePct >= 0 ? " text-bull" : " text-bear"
                      }
                    >
                      {" "}
                      {w.changePct >= 0 ? "+" : ""}
                      {w.changePct.toFixed(2)}%
                    </span>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <p className="mt-1.5 text-[10px] text-muted-foreground">
        Killzones ICT America/New_York (AIO) · Silver Bullet NY (DST).
      </p>
    </div>
  );
});

function StatTable({
  title,
  rows,
  decimals,
}: {
  title: string;
  rows: SessionWindowRow[];
  decimals: number;
}) {
  if (rows.length === 0) {
    return (
      <div>
        <div className="mb-1 text-[10px] text-muted-foreground uppercase">
          {title}
        </div>
        <p className="text-[11px] text-muted-foreground">—</p>
      </div>
    );
  }
  return (
    <div>
      <div className="mb-1 text-[10px] text-muted-foreground uppercase">
        {title}
      </div>
      <div className="space-y-1">
        {rows.map((r) => (
          <div
            key={r.id}
            className="flex items-baseline justify-between gap-2 rounded border border-border/40 px-2 py-1 text-[11px]"
          >
            <span className="truncate font-medium">{r.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              H {fmt(r.high, decimals)} · L {fmt(r.low, decimals)} ·{" "}
              <span
                className={
                  r.changePct >= 0 ? "text-bull" : "text-bear"
                }
              >
                {r.changePct >= 0 ? "+" : ""}
                {r.changePct.toFixed(2)}%
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
