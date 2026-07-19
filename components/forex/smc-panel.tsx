"use client";

import { cn } from "@/lib/utils";

export type SmcPanelProps = {
  symbol: string;
  timeframe: string;
  last: number;
  decimals?: number;
  structure?: Array<{
    type: "bos" | "choch";
    direction: "bull" | "bear";
    level: number;
  }>;
  fvg?: Array<{
    direction: "bull" | "bear";
    top: number;
    bottom: number;
    mitigated: boolean;
  }>;
  orderBlocks?: Array<{
    direction: "bull" | "bear";
    top: number;
    bottom: number;
    status: "active" | "breaker" | "invalidated";
  }>;
  liquidity?: Array<{
    side: "buy_side" | "sell_side";
    level: number;
    swept: boolean;
    members: number;
  }>;
  premiumDiscount?: {
    zone: "premium" | "discount" | "equilibrium";
    position: number;
    equilibrium: number;
    dealingRangeHigh: number;
    dealingRangeLow: number;
    impulse?: "up" | "down";
    levels: {
      ote618: number;
      ote705: number;
      fib50: number;
    };
  } | null;
  mtf?: {
    htfTimeframe: string;
    htfBias: string;
    ltfBias: string;
    confluence: string;
  };
  nearestLevels?: { support?: number; resistance?: number };
  className?: string;
};

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function DirBadge({ dir }: { dir: "bull" | "bear" }) {
  return (
    <span
      className={cn(
        "rounded px-1 py-px text-[10px] font-semibold uppercase",
        dir === "bull"
          ? "bg-emerald-500/15 text-emerald-400"
          : "bg-red-500/15 text-red-400",
      )}
    >
      {dir}
    </span>
  );
}

export function SmcPanel({
  symbol,
  timeframe,
  last,
  decimals = 5,
  structure = [],
  fvg = [],
  orderBlocks = [],
  liquidity = [],
  premiumDiscount,
  mtf,
  nearestLevels,
  className,
}: SmcPanelProps) {
  const struct = structure.slice(0, 4);
  const zones = fvg.filter((f) => !f.mitigated).slice(0, 4);
  const obs = orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 4);
  const liq = liquidity.filter((l) => !l.swept).slice(0, 4);

  return (
    <div
      className={cn(
        "w-full max-w-2xl rounded-lg border border-violet-500/20 bg-card/70 px-3 py-2 backdrop-blur",
        className,
      )}
      data-slot="forex-smc"
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">{symbol}</span>
        <span className="opacity-40">·</span>
        <span className="uppercase">{timeframe}</span>
        <span className="opacity-40">·</span>
        <span>SMC / ICT</span>
        <span className="opacity-40">·</span>
        <span className="tabular-nums">last {fmt(last, decimals)}</span>
      </div>

      {mtf ? (
        <div className="mb-2 flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-violet-300">
            HTF {mtf.htfTimeframe.toUpperCase()} {mtf.htfBias}
          </span>
          <span className="rounded-md border border-border/50 px-2 py-0.5 text-muted-foreground">
            LTF {mtf.ltfBias}
          </span>
          <span
            className={cn(
              "rounded-md border px-2 py-0.5",
              mtf.confluence.startsWith("aligned")
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-300",
            )}
          >
            {mtf.confluence}
          </span>
        </div>
      ) : null}

      {premiumDiscount ? (
        <div className="mb-2 rounded-md border border-border/50 bg-background/40 px-2 py-1.5 text-[11px]">
          <span className="font-medium uppercase text-foreground/90">
            {premiumDiscount.zone}
          </span>
          <span className="text-muted-foreground">
            {" "}
            · pos {(premiumDiscount.position * 100).toFixed(0)}% · EQ{" "}
            {fmt(premiumDiscount.equilibrium, decimals)} · range{" "}
            {fmt(premiumDiscount.dealingRangeLow, decimals)}–
            {fmt(premiumDiscount.dealingRangeHigh, decimals)} · OTE{" "}
            {fmt(premiumDiscount.levels.ote618, decimals)}
          </span>
        </div>
      ) : null}

      {nearestLevels?.support != null || nearestLevels?.resistance != null ? (
        <div className="mb-2 flex flex-wrap gap-2 text-[11px]">
          {nearestLevels.support != null ? (
            <span className="text-emerald-400">
              Near S {fmt(nearestLevels.support, decimals)}
            </span>
          ) : null}
          {nearestLevels.resistance != null ? (
            <span className="text-red-400">
              Near R {fmt(nearestLevels.resistance, decimals)}
            </span>
          ) : null}
        </div>
      ) : null}

      {struct.length > 0 ? (
        <Section title="Structure">
          {struct.map((s, i) => (
            <Row key={`st-${i}`}>
              <span className="font-mono text-[11px] uppercase text-violet-300">
                {s.type}
              </span>
              <DirBadge dir={s.direction} />
              <span className="tabular-nums">{fmt(s.level, decimals)}</span>
            </Row>
          ))}
        </Section>
      ) : null}

      {zones.length > 0 ? (
        <Section title="FVG (active)">
          {zones.map((z, i) => (
            <Row key={`fvg-${i}`}>
              <DirBadge dir={z.direction} />
              <span className="tabular-nums">
                {fmt(z.bottom, decimals)} – {fmt(z.top, decimals)}
              </span>
            </Row>
          ))}
        </Section>
      ) : null}

      {obs.length > 0 ? (
        <Section title="Order / Breaker">
          {obs.map((o, i) => (
            <Row key={`ob-${i}`}>
              <DirBadge dir={o.direction} />
              <span
                className={cn(
                  "rounded px-1 text-[10px] uppercase",
                  o.status === "breaker"
                    ? "bg-amber-500/15 text-amber-400"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {o.status}
              </span>
              <span className="tabular-nums">
                {fmt(o.bottom, decimals)} – {fmt(o.top, decimals)}
              </span>
            </Row>
          ))}
        </Section>
      ) : null}

      {liq.length > 0 ? (
        <Section title="Liquidity (unswept)">
          {liq.map((l, i) => (
            <Row key={`liq-${i}`}>
              <span
                className={cn(
                  "rounded px-1 text-[10px] uppercase",
                  l.side === "buy_side"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-red-500/15 text-red-400",
                )}
              >
                {l.side === "buy_side" ? "BSL" : "SSL"}
              </span>
              <span className="tabular-nums">{fmt(l.level, decimals)}</span>
              <span className="text-muted-foreground">×{l.members}</span>
            </Row>
          ))}
        </Section>
      ) : null}

      {struct.length === 0 &&
      zones.length === 0 &&
      obs.length === 0 &&
      liq.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Không phát hiện FVG/OB/structure rõ trên window này — thử tăng lookback
          hoặc đổi swingLength.
        </p>
      ) : null}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-2 last:mb-0">
      <div className="mb-1 text-[10px] tracking-wide text-muted-foreground uppercase">
        {title}
      </div>
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-foreground/90">
      {children}
    </div>
  );
}
