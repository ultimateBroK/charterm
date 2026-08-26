"use client";

import { memo } from "react";
import { localizeBias, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type SmcPanelProps = {
  symbol: string;
  timeframe: string;
  last: number;
  decimals?: number;
  structure?: Array<{
    type: "bos" | "choch" | "mss";
    direction: "bull" | "bear";
    level: number;
    displacement?: boolean;
  }>;
  fvg?: Array<{
    direction: "bull" | "bear";
    type?: "bisi" | "sibi";
    top: number;
    bottom: number;
    ce?: number;
    mitigated: boolean;
    inversion?: boolean;
  }>;
  orderBlocks?: Array<{
    direction: "bull" | "bear";
    top: number;
    bottom: number;
    meanThreshold?: number;
    status: "active" | "mitigated" | "breaker" | "invalidated";
    isBreaker?: boolean;
  }>;
  liquidity?: Array<{
    side: "buy_side" | "sell_side";
    pattern?: "eqh" | "eql" | "swing_high" | "swing_low";
    level: number;
    swept: boolean;
    members: number;
  }>;
  drawOnLiquidity?: {
    bsl?: { side: "buy_side"; level: number; description: string };
    ssl?: { side: "sell_side"; level: number; description: string };
  };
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
  /**
   * Hide symbol/tf meta row when panel sits inside a DeskCard header.
   */
  embedded?: boolean;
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
        "rounded px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide",
        dir === "bull"
          ? "bg-primary-soft text-bull"
          : "bg-bear/15 text-bear",
      )}
    >
      {dir === "bull" ? "bull" : "bear"}
    </span>
  );
}

function BiasPill({
  label,
  value,
  tone,
}: {
  label?: string;
  value: string;
  tone?: "bull" | "bear" | "mix" | "neutral";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]",
        tone === "bull" &&
          "border-primary/25 bg-primary-soft text-primary",
        tone === "bear" && "border-bear/25 bg-bear/10 text-bear",
        tone === "mix" && "border-warn/30 bg-warn/10 text-warn",
        (tone === "neutral" || !tone) &&
          "border-border/50 bg-background/40 text-muted-foreground",
      )}
    >
      {label ? <span className="opacity-60">{label}</span> : null}
      <span className="font-medium">{value}</span>
    </span>
  );
}

function biasTone(b: string): "bull" | "bear" | "mix" | "neutral" {
  const s = b.toLowerCase();
  if (s.includes("bull")) return "bull";
  if (s.includes("bear")) return "bear";
  if (s.includes("mix") || s.includes("conflict")) return "mix";
  return "neutral";
}

function confluenceTone(c: string): "bull" | "bear" | "mix" | "neutral" {
  if (c.startsWith("aligned")) return "bull";
  if (c.includes("mixed") || c.includes("conflict")) return "mix";
  return "neutral";
}

function zoneTone(
  z: "premium" | "discount" | "equilibrium",
): "bull" | "bear" | "mix" | "neutral" {
  if (z === "discount") return "bull";
  if (z === "premium") return "bear";
  return "mix";
}

export const SmcPanel = memo(function SmcPanel({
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
  embedded = false,
}: SmcPanelProps) {
  const { t } = useI18n();
  const struct = structure.slice(0, 4);
  const zones = fvg.filter((f) => !f.mitigated).slice(0, 4);
  const obs = orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 4);
  const liq = liquidity.filter((l) => !l.swept).slice(0, 4);
  const hasStructure =
    struct.length > 0 || zones.length > 0 || obs.length > 0 || liq.length > 0;

  return (
    <div
      className={cn(
        !embedded &&
          "glass-surface w-full max-w-(--thread-max-width) rounded-lg px-3 py-2",
        embedded && "w-full",
        className,
      )}
      data-slot="forex-smc"
    >
      {!embedded ? (
        <div className="mb-2.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
          <span className="font-medium text-foreground">{symbol}</span>
          <span className="opacity-40">·</span>
          <span className="uppercase">{timeframe}</span>
          <span className="opacity-40">·</span>
          <span>SMC / ICT</span>
          <span className="opacity-40">·</span>
          <span className="tabular-nums">last {fmt(last, decimals)}</span>
        </div>
      ) : (
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">
            {symbol}
            <span className="mx-1 opacity-40">·</span>
            <span className="uppercase">{timeframe}</span>
          </span>
          <span className="font-mono text-sm font-semibold tabular-nums tracking-tight">
            {fmt(last, decimals)}
          </span>
        </div>
      )}

      {/* Bias row — scan first */}
      {mtf ? (
        <div className="mb-3 flex flex-wrap gap-1.5">
          <BiasPill
            label={`HTF ${mtf.htfTimeframe.toUpperCase()}`}
            value={localizeBias(mtf.htfBias, t.bias)}
            tone={biasTone(mtf.htfBias)}
          />
          <BiasPill
            label="LTF"
            value={localizeBias(mtf.ltfBias, t.bias)}
            tone={biasTone(mtf.ltfBias)}
          />
          <BiasPill
            value={localizeBias(mtf.confluence, t.bias)}
            tone={confluenceTone(mtf.confluence)}
          />
        </div>
      ) : null}

      {/* Dealing range position meter */}
      {premiumDiscount ? (
        <div className="glass-inset mb-3 rounded-xl p-2.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <BiasPill
              label={t.smc.zone}
              value={
                premiumDiscount.zone === "premium"
                  ? t.smc.premium
                  : premiumDiscount.zone === "discount"
                    ? t.smc.discount
                    : t.smc.equilibrium
              }
              tone={zoneTone(premiumDiscount.zone)}
            />
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {t.smc.pos} {(premiumDiscount.position * 100).toFixed(0)}%
              {premiumDiscount.impulse ? (
                <span className="ml-1.5 opacity-70">
                  · {t.smc.impulse} {premiumDiscount.impulse}
                </span>
              ) : null}
            </span>
          </div>

          <PositionMeter
            position={premiumDiscount.position}
            low={premiumDiscount.dealingRangeLow}
            high={premiumDiscount.dealingRangeHigh}
            eq={premiumDiscount.equilibrium}
            ote={premiumDiscount.levels.ote618}
            decimals={decimals}
          />

          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] sm:grid-cols-4">
            <Metric
              k={t.smc.equilibrium}
              v={fmt(premiumDiscount.equilibrium, decimals)}
            />
            <Metric
              k="OTE .618"
              v={fmt(premiumDiscount.levels.ote618, decimals)}
            />
            <Metric
              k={t.smc.rangeLow}
              v={fmt(premiumDiscount.dealingRangeLow, decimals)}
            />
            <Metric
              k={t.smc.rangeHigh}
              v={fmt(premiumDiscount.dealingRangeHigh, decimals)}
            />
          </div>
        </div>
      ) : null}

      {nearestLevels?.support != null || nearestLevels?.resistance != null ? (
        <div className="mb-3 flex flex-wrap gap-3 text-[11px]">
          {nearestLevels.support != null ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-primary/80" />
              <span className="text-muted-foreground">{t.smc.nearS}</span>
              <span className="font-mono tabular-nums text-bull">
                {fmt(nearestLevels.support, decimals)}
              </span>
            </span>
          ) : null}
          {nearestLevels.resistance != null ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-bear/80" />
              <span className="text-muted-foreground">{t.smc.nearR}</span>
              <span className="font-mono tabular-nums text-bear">
                {fmt(nearestLevels.resistance, decimals)}
              </span>
            </span>
          ) : null}
        </div>
      ) : null}

      {hasStructure ? (
        <div className="space-y-2.5">
          {struct.length > 0 ? (
            <Section title={t.smc.structure} count={struct.length}>
              {struct.map((s, i) => (
                <Row key={`st-${i}`}>
                  <span className="w-12 font-mono text-[11px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">
                    {s.type}
                  </span>
                  <DirBadge dir={s.direction} />
                  {s.displacement ? (
                    <span className="rounded bg-primary/10 px-1 py-0.2 text-[9px] font-semibold text-primary uppercase">
                      Disp
                    </span>
                  ) : null}
                  <span className="ml-auto font-mono text-[12px] tabular-nums">
                    {fmt(s.level, decimals)}
                  </span>
                </Row>
              ))}
            </Section>
          ) : null}

          {zones.length > 0 ? (
            <Section title={t.smc.fvg} count={zones.length}>
              {zones.map((z, i) => {
                const ce = z.ce ?? (z.top + z.bottom) / 2;
                return (
                  <Row key={`fvg-${i}`}>
                    <DirBadge dir={z.direction} />
                    {z.inversion ? (
                      <span className="rounded bg-warn/15 px-1 text-[9px] font-medium text-warn uppercase">
                        IFVG
                      </span>
                    ) : null}
                    <div className="ml-auto flex items-baseline gap-1.5 font-mono text-[12px] tabular-nums">
                      <span>
                        {fmt(z.bottom, decimals)} – {fmt(z.top, decimals)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        (CE {fmt(ce, decimals)})
                      </span>
                    </div>
                  </Row>
                );
              })}
            </Section>
          ) : null}

          {obs.length > 0 ? (
            <Section title={t.smc.orderBlock} count={obs.length}>
              {obs.map((o, i) => {
                const mt = o.meanThreshold ?? (o.top + o.bottom) / 2;
                return (
                  <Row key={`ob-${i}`}>
                    <DirBadge dir={o.direction} />
                    <span
                      className={cn(
                        "rounded px-1 text-[10px]",
                        o.status === "breaker"
                          ? "bg-warn/15 text-warn"
                          : o.status === "active"
                            ? "bg-muted/80 text-muted-foreground"
                            : "bg-muted/50 text-muted-foreground/70",
                      )}
                    >
                      {o.status === "breaker"
                        ? t.analyze.obBreaker
                        : o.status === "active"
                          ? t.analyze.obActive
                          : o.status}
                    </span>
                    <div className="ml-auto flex items-baseline gap-1.5 font-mono text-[12px] tabular-nums">
                      <span>
                        {fmt(o.bottom, decimals)} – {fmt(o.top, decimals)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        (MT {fmt(mt, decimals)})
                      </span>
                    </div>
                  </Row>
                );
              })}
            </Section>
          ) : null}

          {liq.length > 0 ? (
            <Section title={t.smc.liquidity} count={liq.length}>
              {liq.map((l, i) => (
                <Row key={`liq-${i}`}>
                  <span
                    className={cn(
                      "rounded px-1.5 text-[10px] font-semibold uppercase",
                      l.side === "buy_side"
                        ? "bg-primary-soft text-bull"
                        : "bg-bear/15 text-bear",
                    )}
                  >
                    {l.side === "buy_side" ? "BSL" : "SSL"}
                  </span>
                  <span className="font-mono text-[12px] tabular-nums">
                    {fmt(l.level, decimals)}
                  </span>
                  <span className="ml-auto text-[11px] text-muted-foreground">
                    ×{l.members}
                  </span>
                </Row>
              ))}
            </Section>
          ) : null}
        </div>
      ) : (
        <EmptyStructure
          title={t.smc.emptyTitle}
          body={t.smc.emptyBody}
        />
      )}
    </div>
  );
});

function PositionMeter({
  position,
  low,
  high,
  eq,
  ote,
  decimals,
}: {
  position: number;
  low: number;
  high: number;
  eq: number;
  ote: number;
  decimals: number;
}) {
  const pct = Math.min(100, Math.max(0, position * 100));
  const span = high - low || 1;
  const eqPct = ((eq - low) / span) * 100;
  const otePct = ((ote - low) / span) * 100;

  return (
    <div>
      <div className="relative h-2 overflow-hidden rounded-full bg-gradient-to-r from-bull/25 via-muted/40 to-bear/25">
        {/* EQ marker */}
        <div
          className="absolute top-0 bottom-0 w-px bg-foreground/40"
          style={{ left: `${Math.min(100, Math.max(0, eqPct))}%` }}
          title={`EQ ${fmt(eq, decimals)}`}
        />
        {/* OTE marker */}
        <div
          className="absolute top-0 bottom-0 w-px bg-violet-400/70"
          style={{ left: `${Math.min(100, Math.max(0, otePct))}%` }}
          title={`OTE ${fmt(ote, decimals)}`}
        />
        {/* Price position */}
        <div
          className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow-sm"
          style={{ left: `${pct}%` }}
        />
      </div>
      <PositionMeterLabels />
    </div>
  );
}

function PositionMeterLabels() {
  const { t } = useI18n();
  return (
    <div className="mt-1 flex justify-between text-[9px] tracking-wide text-muted-foreground/70 uppercase">
      <span>{t.smc.discount}</span>
      <span>{t.smc.equilibrium}</span>
      <span>{t.smc.premium}</span>
    </div>
  );
}

function Metric({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[9px] tracking-wide text-muted-foreground/80 uppercase">
        {k}
      </div>
      <div className="truncate font-mono text-[11px] tabular-nums text-foreground/90">
        {v}
      </div>
    </div>
  );
}

function EmptyStructure({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border/50 bg-muted/10 px-3 py-4 text-center dark:border-white/[0.06]">
      <p className="text-[12px] font-medium text-foreground/80">{title}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        {body}
      </p>
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="glass-inset rounded-lg px-2 py-1.5">
      <div className="mb-1 flex items-center justify-between px-0.5">
        <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
          {title}
        </span>
        {count != null ? (
          <span className="text-[10px] tabular-nums text-muted-foreground/60">
            {count}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md px-1 py-1 text-xs text-foreground/90 hover:bg-muted/20">
      {children}
    </div>
  );
}
