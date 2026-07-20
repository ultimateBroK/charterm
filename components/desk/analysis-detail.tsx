"use client";

import { useState } from "react";

import { LevelsPanel } from "@/components/forex/levels-panel";
import { localizeBias, useI18n } from "@/lib/i18n";
import type { DeskSeriesIndicators } from "@/lib/desk/types";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { cn } from "@/lib/utils";

import { AiSignalCard } from "./ai-signal-card";
import { DeskCard } from "./desk-card";

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function biasTone(b: string): "bull" | "bear" | "mix" | "neutral" {
  const s = b.toLowerCase();
  if (s.includes("bull")) return "bull";
  if (s.includes("bear")) return "bear";
  if (s.includes("mix") || s.includes("conflict")) return "mix";
  return "neutral";
}

function TonePill({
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
        "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px]",
        tone === "bull" && "border-bull/25 bg-bull/10 text-bull",
        tone === "bear" && "border-bear/25 bg-bear/10 text-bear",
        tone === "mix" && "border-warn/30 bg-warn/10 text-warn",
        (tone === "neutral" || !tone) &&
          "border-border/50 bg-muted/40 text-muted-foreground",
      )}
    >
      {label ? <span className="opacity-60">{label}</span> : null}
      <span className="font-medium">{value}</span>
    </span>
  );
}

function EmaPanel({
  indicators,
  last,
  decimals,
}: {
  indicators: DeskSeriesIndicators;
  last: number;
  decimals: number;
}) {
  const { t } = useI18n();
  const { ema } = indicators;
  const rows: Array<{
    k: string;
    v: number | null;
    above: boolean | null;
  }> = [
    { k: "EMA 21", v: ema.ema21, above: ema.priceVsEma.above21 },
    { k: "EMA 34", v: ema.ema34, above: ema.priceVsEma.above34 },
    { k: "EMA 89", v: ema.ema89, above: ema.priceVsEma.above89 },
  ];

  const alignTone =
    ema.alignment === "bullish_stack"
      ? "bull"
      : ema.alignment === "bearish_stack"
        ? "bear"
        : ema.alignment === "mixed"
          ? "mix"
          : "neutral";

  const alignLabel =
    ema.alignment === "bullish_stack"
      ? t.analyze.emaBull
      : ema.alignment === "bearish_stack"
        ? t.analyze.emaBear
        : ema.alignment === "mixed"
          ? t.analyze.emaMixed
          : t.analyze.emaInsufficient;

  return (
    <div>
      <div className="mb-2.5">
        <TonePill value={alignLabel} tone={alignTone} />
      </div>
      <div className="space-y-1">
        {rows.map((r) => (
          <div
            key={r.k}
            className="glass-inset flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5"
          >
            <span className="text-[11px] font-medium text-muted-foreground">
              {r.k}
            </span>
            <div className="flex items-center gap-2">
              {r.above != null ? (
                <span
                  className={cn(
                    "text-[10px] font-medium uppercase tracking-wide",
                    r.above ? "text-bull" : "text-bear",
                  )}
                >
                  {r.above ? t.analyze.priceAbove : t.analyze.priceBelow}
                </span>
              ) : null}
              <span className="font-mono text-[12px] font-semibold tabular-nums">
                {r.v != null ? fmt(r.v, decimals) : "—"}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex items-baseline justify-between text-[11px] text-muted-foreground">
        <span>{t.snapshot.last}</span>
        <span className="font-mono tabular-nums text-foreground">
          {fmt(last, decimals)}
        </span>
      </div>
    </div>
  );
}

function BiasPanel({ smc }: { smc: DeskSmcResponse }) {
  const { t } = useI18n();
  const mtf = smc.mtf;
  const pd = smc.premiumDiscount;

  return (
    <div>
      {mtf ? (
        <div className="mb-3 flex flex-wrap gap-1.5">
          <TonePill
            label={`HTF ${mtf.htfTimeframe.toUpperCase()}`}
            value={localizeBias(mtf.htfBias, t.bias)}
            tone={biasTone(mtf.htfBias)}
          />
          <TonePill
            label="LTF"
            value={localizeBias(mtf.ltfBias, t.bias)}
            tone={biasTone(mtf.ltfBias)}
          />
          <TonePill
            value={localizeBias(mtf.confluence, t.bias)}
            tone={biasTone(mtf.confluence)}
          />
        </div>
      ) : null}

      {pd ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TonePill
              label={t.smc.zone}
              value={
                pd.zone === "premium"
                  ? t.smc.premium
                  : pd.zone === "discount"
                    ? t.smc.discount
                    : t.smc.equilibrium
              }
              tone={
                pd.zone === "discount"
                  ? "bull"
                  : pd.zone === "premium"
                    ? "bear"
                    : "mix"
              }
            />
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {t.smc.pos}{" "}
              {pd.position > 1 || pd.position < 0
                ? `ext ${(pd.position * 100).toFixed(0)}%`
                : `${(pd.position * 100).toFixed(0)}%`}
              {pd.impulse ? (
                <span className="ml-1.5 opacity-70">
                  · {t.smc.impulse} {pd.impulse}
                </span>
              ) : null}
            </span>
          </div>

          <RangeMeter position={pd.position} />

          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-3">
            <MiniMetric
              k={t.smc.equilibrium}
              v={fmt(pd.equilibrium, smc.decimals)}
            />
            <MiniMetric k="OTE .618" v={fmt(pd.levels.ote618, smc.decimals)} />
            <MiniMetric k="OTE .705" v={fmt(pd.levels.ote705, smc.decimals)} />
            <MiniMetric k="Fib 50" v={fmt(pd.levels.fib50, smc.decimals)} />
            <MiniMetric
              k={t.smc.rangeLow}
              v={fmt(pd.dealingRangeLow, smc.decimals)}
            />
            <MiniMetric
              k={t.smc.rangeHigh}
              v={fmt(pd.dealingRangeHigh, smc.decimals)}
            />
          </div>
        </div>
      ) : (
        <p className="text-[12px] text-muted-foreground">{t.smc.emptyTitle}</p>
      )}

      {mtf ? <MtfHumanSummary mtf={mtf} decimals={smc.decimals} /> : null}
    </div>
  );
}

function MtfHumanSummary({
  mtf,
  decimals,
}: {
  mtf: NonNullable<DeskSmcResponse["mtf"]>;
  decimals: number;
}) {
  const { t } = useI18n();
  const lines: string[] = [];

  lines.push(
    `${t.analyze.mtfHtf} (${mtf.htfTimeframe.toUpperCase()}): ${localizeBias(mtf.htfBias, t.bias)}`,
  );
  lines.push(`${t.analyze.mtfLtf}: ${localizeBias(mtf.ltfBias, t.bias)}`);
  lines.push(
    `${t.analyze.mtfConfluence}: ${localizeBias(mtf.confluence, t.bias)}`,
  );

  if (mtf.htfZone) {
    const zoneLabel =
      mtf.htfZone === "premium"
        ? t.smc.premium
        : mtf.htfZone === "discount"
          ? t.smc.discount
          : t.smc.equilibrium;
    const pos =
      mtf.htfPosition != null
        ? ` · ${t.smc.pos} ${Math.round(Math.min(1.5, Math.max(-0.5, mtf.htfPosition)) * 100)}%`
        : "";
    lines.push(`${t.analyze.mtfHtfZone}: ${zoneLabel}${pos}`);
  }

  if (mtf.htfLastStructure) {
    const s = mtf.htfLastStructure;
    lines.push(
      `${t.analyze.mtfHtfStruct}: ${s.type.toUpperCase()} ${s.direction === "bull" ? t.bias.bullish : t.bias.bearish} @ ${fmt(s.level, decimals)}`,
    );
  }
  if (mtf.ltfLastStructure) {
    const s = mtf.ltfLastStructure;
    lines.push(
      `${t.analyze.mtfLtfStruct}: ${s.type.toUpperCase()} ${s.direction === "bull" ? t.bias.bullish : t.bias.bearish} @ ${fmt(s.level, decimals)}`,
    );
  }

  return (
    <div className="mt-3 space-y-1 border-t glass-hairline pt-2.5">
      {lines.map((line) => (
        <p
          key={line}
          className="text-[12px] leading-relaxed text-muted-foreground"
        >
          {line}
        </p>
      ))}
    </div>
  );
}

function RangeMeter({ position }: { position: number }) {
  const { t } = useI18n();
  const pct = Math.min(100, Math.max(0, position * 100));
  const extended = position > 1 || position < 0;
  return (
    <div>
      <div
        className="relative h-2.5 overflow-hidden rounded-full"
        style={{
          background:
            "linear-gradient(90deg, color-mix(in oklab, var(--bull) 35%, transparent), var(--muted), color-mix(in oklab, var(--bear) 35%, transparent))",
        }}
      >
        <div
          className="absolute top-0 bottom-0 w-px bg-foreground/35"
          style={{ left: "50%" }}
        />
        <div
          className="absolute top-0 bottom-0 w-px bg-info/60"
          style={{ left: "38.2%", background: "var(--info)" }}
          title="OTE zone"
        />
        <div
          className={cn(
            "absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background shadow",
            !extended && "bg-foreground",
          )}
          style={{
            left: `${pct}%`,
            ...(extended ? { background: "var(--warn)" } : null),
          }}
          title={
            extended
              ? `Extended ${(position * 100).toFixed(0)}% of range`
              : `${pct.toFixed(0)}% of range`
          }
        />
      </div>
      <div className="mt-1 flex justify-between text-[9px] tracking-wide text-muted-foreground/70 uppercase">
        <span>{t.smc.discount}</span>
        <span>{t.smc.equilibrium}</span>
        <span>{t.smc.premium}</span>
      </div>
    </div>
  );
}

function MiniMetric({ k, v }: { k: string; v: string }) {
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

function StructurePanel({ smc }: { smc: DeskSmcResponse }) {
  const { t } = useI18n();
  const decimals = smc.decimals;
  const structure = smc.structure.slice(0, 6);
  const fvg = smc.fvg.filter((f) => !f.mitigated).slice(0, 6);
  const obs = smc.orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 6);
  const liq = smc.liquidity.filter((l) => !l.swept).slice(0, 6);

  const sections = [
    {
      title: t.smc.structure,
      count: structure.length,
      empty: structure.length === 0,
      body: structure.map((s, i) => (
        <Row key={`st-${i}`}>
          <span className="w-11 font-mono text-[11px] uppercase tracking-wide text-info">
            {s.type}
          </span>
          <DirBadge dir={s.direction} />
          <span className="ml-auto font-mono text-[12px] tabular-nums">
            {fmt(s.level, decimals)}
          </span>
        </Row>
      )),
    },
    {
      title: t.smc.fvg,
      count: fvg.length,
      empty: fvg.length === 0,
      body: fvg.map((z, i) => (
        <Row key={`fvg-${i}`}>
          <DirBadge dir={z.direction} />
          <span className="ml-auto font-mono text-[12px] tabular-nums">
            {fmt(z.bottom, decimals)} – {fmt(z.top, decimals)}
          </span>
        </Row>
      )),
    },
    {
      title: t.smc.orderBlock,
      count: obs.length,
      empty: obs.length === 0,
      body: obs.map((o, i) => (
        <Row key={`ob-${i}`}>
          <DirBadge dir={o.direction} />
          <span
            className={cn(
              "rounded px-1 text-[10px]",
              o.status === "breaker"
                ? "bg-warn/10 text-warn"
                : "bg-muted/80 text-muted-foreground",
            )}
          >
            {o.status === "breaker"
              ? t.analyze.obBreaker
              : o.status === "active"
                ? t.analyze.obActive
                : o.status}
          </span>
          <span className="ml-auto font-mono text-[12px] tabular-nums">
            {fmt(o.bottom, decimals)} – {fmt(o.top, decimals)}
          </span>
        </Row>
      )),
    },
    {
      title: t.smc.liquidity,
      count: liq.length,
      empty: liq.length === 0,
      body: liq.map((l, i) => (
        <Row key={`liq-${i}`}>
          <span
            className={cn(
              "rounded px-1.5 text-[10px] font-semibold uppercase",
              l.side === "buy_side"
                ? "bg-bull/10 text-bull"
                : "bg-bear/10 text-bear",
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
      )),
    },
  ];

  return (
    <div>
      {smc.nearestLevels.support != null ||
      smc.nearestLevels.resistance != null ? (
        <p className="mb-2.5 text-[11px] text-muted-foreground">
          {t.smc.nearS}{" "}
          {smc.nearestLevels.support != null
            ? fmt(smc.nearestLevels.support, decimals)
            : "—"}{" "}
          · {t.smc.nearR}{" "}
          {smc.nearestLevels.resistance != null
            ? fmt(smc.nearestLevels.resistance, decimals)
            : "—"}
        </p>
      ) : null}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {sections.map((sec) => (
          <div key={sec.title} className="glass-inset rounded-xl p-2">
            <div className="mb-1.5 flex items-center justify-between px-0.5">
              <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                {sec.title}
              </span>
              <span className="text-[10px] tabular-nums text-muted-foreground/60">
                {sec.count}
              </span>
            </div>
            {sec.empty ? (
              <p className="px-1 py-2 text-[11px] text-muted-foreground/70">—</p>
            ) : (
              <div className="flex flex-col gap-0.5">{sec.body}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function DirBadge({ dir }: { dir: "bull" | "bear" }) {
  return (
    <span
      className={cn(
        "rounded px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide",
        dir === "bull" ? "bg-bull/10 text-bull" : "bg-bear/10 text-bear",
      )}
    >
      {dir}
    </span>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md px-1 py-1 text-xs text-foreground/90 hover:bg-muted/15">
      {children}
    </div>
  );
}

type DetailTab = "bias" | "levels" | "ema" | "structure";

export function AnalysisDetail({
  indicators,
  smc,
  last,
  decimals,
  changePct,
  trend,
}: {
  indicators: DeskSeriesIndicators;
  smc: DeskSmcResponse | null;
  last: number;
  decimals: number;
  changePct?: number;
  trend?: string;
}) {
  const { t } = useI18n();
  const [tab, setTab] = useState<DetailTab>("bias");

  const tabs: Array<{ id: DetailTab; label: string; show: boolean }> = [
    { id: "bias", label: t.analyze.tabBias, show: true },
    { id: "levels", label: t.analyze.tabLevels, show: true },
    { id: "ema", label: t.analyze.tabEma, show: true },
    { id: "structure", label: t.analyze.tabStructure, show: Boolean(smc) },
  ];

  return (
    <div className="flex flex-col gap-3 sm:gap-3.5">
      {smc ? (
        <AiSignalCard
          symbol={smc.symbol}
          timeframe={smc.timeframe}
          last={last}
          decimals={decimals}
          changePct={changePct}
          trend={trend}
          indicators={indicators}
          smc={smc}
        />
      ) : null}

      <DeskCard
        title={t.analyze.detailsTitle}
        description={t.analyze.detailsDescription}
        flush
        action={
          <div
            className="glass-chip flex max-w-full flex-wrap rounded-lg p-0.5"
            role="tablist"
            aria-label={t.analyze.detailsTitle}
          >
            {tabs
              .filter((x) => x.show)
              .map((x) => (
                <button
                  key={x.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === x.id}
                  onClick={() => setTab(x.id)}
                  className={cn(
                    "rounded-md px-2 py-1 text-[11px] font-semibold touch-manipulation transition-colors sm:px-2.5",
                    tab === x.id
                      ? "bg-primary/15 text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground/80",
                  )}
                >
                  {x.label}
                </button>
              ))}
          </div>
        }
      >
        {tab === "bias" ? (
          smc ? (
            <BiasPanel smc={smc} />
          ) : (
            <p className="text-[12px] text-muted-foreground">
              {t.analyze.loadingSmc}
            </p>
          )
        ) : null}

        {tab === "levels" ? (
          indicators.pivot ||
          indicators.sr.supports.length ||
          indicators.sr.resistances.length ? (
            <LevelsPanel
              pivot={indicators.pivot}
              supports={indicators.sr.supports}
              resistances={indicators.sr.resistances}
              decimals={decimals}
              className="max-w-none border-0 bg-transparent p-0 shadow-none"
            />
          ) : (
            <p className="text-[12px] text-muted-foreground">—</p>
          )
        ) : null}

        {tab === "ema" ? (
          <EmaPanel
            indicators={indicators}
            last={last}
            decimals={decimals}
          />
        ) : null}

        {tab === "structure" && smc ? <StructurePanel smc={smc} /> : null}
      </DeskCard>
    </div>
  );
}
