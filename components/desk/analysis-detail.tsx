"use client";

import { useState } from "react";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  MinusIcon,
  LayersIcon,
  TargetIcon,
  ShieldAlertIcon,
  ActivityIcon,
  BarChart2Icon,
  ZapIcon,
  ClockIcon,
} from "lucide-react";

import { LevelsPanel } from "@/components/forex/levels-panel";
import { localizeBias, useI18n } from "@/lib/i18n";
import type { DeskSeriesIndicators } from "@/lib/desk/types";
import type { DeskSmcResponse } from "@/lib/desk/smc";
import { cn } from "@/lib/utils";

import { AiSignalCard } from "./ai-signal-card";
import { AiPredictionHistory } from "./ai-prediction-history";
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
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
        tone === "bull" && "border-bull/30 bg-bull/15 text-bull",
        tone === "bear" && "border-bear/30 bg-bear/15 text-bear",
        tone === "mix" && "border-warn/30 bg-warn/15 text-warn",
        (tone === "neutral" || !tone) &&
          "border-border/50 bg-muted/40 text-muted-foreground",
      )}
    >
      {label ? <span className="opacity-70 font-sans">{label}:</span> : null}
      <span>{value}</span>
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
  const rows = [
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
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <TonePill label="Stack Alignment" value={alignLabel} tone={alignTone} />
        <span className="font-mono text-xs font-bold text-foreground">
          Last: {fmt(last, decimals)}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {rows.map((r) => (
          <div
            key={r.k}
            className="rounded-xl border border-border/50 bg-muted/20 p-2.5 space-y-1"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-muted-foreground">{r.k}</span>
              {r.above != null ? (
                <span
                  className={cn(
                    "text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded",
                    r.above ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear",
                  )}
                >
                  {r.above ? "Above ↑" : "Below ↓"}
                </span>
              ) : null}
            </div>
            <div className="font-mono text-sm font-bold text-foreground">
              {r.v != null ? fmt(r.v, decimals) : "—"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MetricRow({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "bull" | "bear" | "mix" | "neutral";
}) {
  return (
    <div className="rounded-xl border border-border/40 bg-muted/20 px-3 py-2 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <span className="text-xs font-semibold text-foreground/90">
          {label}
        </span>
        {hint ? (
          <p className="truncate text-[10px] text-muted-foreground/80 font-medium">{hint}</p>
        ) : null}
      </div>
      <span
        className={cn(
          "shrink-0 font-mono text-xs font-bold tabular-nums",
          tone === "bull" && "text-bull",
          tone === "bear" && "text-bear",
          tone === "mix" && "text-warn",
        )}
      >
        {value}
      </span>
    </div>
  );
}

function OscillatorsPanel({
  indicators,
  decimals,
}: {
  indicators: DeskSeriesIndicators;
  decimals: number;
}) {
  const { t } = useI18n();
  const { classic } = indicators;
  const { rsi, macd, adx, atr, bollinger } = classic;

  const rsiTone =
    rsi.zone === "overbought"
      ? "bear"
      : rsi.zone === "oversold"
        ? "bull"
        : "neutral";
  const rsiZoneLabel =
    rsi.zone === "overbought"
      ? t.analyze.rsiOverbought
      : rsi.zone === "oversold"
        ? t.analyze.rsiOversold
        : rsi.zone === "neutral"
          ? t.analyze.rsiNeutral
          : t.analyze.emaInsufficient;

  const macdTone =
    macd.cross === "bullish"
      ? "bull"
      : macd.cross === "bearish"
        ? "bear"
        : "neutral";
  const macdCrossLabel =
    macd.cross === "bullish"
      ? t.analyze.macdBullCross
      : macd.cross === "bearish"
        ? t.analyze.macdBearCross
        : macd.cross === "none"
          ? t.analyze.macdNoCross
          : t.analyze.emaInsufficient;

  const adxStrengthLabel =
    adx.strength === "weak"
      ? t.analyze.adxWeak
      : adx.strength === "moderate"
        ? t.analyze.adxModerate
        : adx.strength === "strong"
          ? t.analyze.adxStrong
          : adx.strength === "very_strong"
            ? t.analyze.adxVeryStrong
            : t.analyze.emaInsufficient;

  const adxBiasTone =
    adx.bias === "bullish"
      ? "bull"
      : adx.bias === "bearish"
        ? "bear"
        : "neutral";

  const adxBiasLabel =
    adx.bias === "bullish"
      ? t.analyze.adxBiasBull
      : adx.bias === "bearish"
        ? t.analyze.adxBiasBear
        : adx.bias === "neutral"
          ? t.analyze.adxBiasNeutral
          : t.analyze.emaInsufficient;

  const bbPosLabel =
    bollinger.position === "above_upper"
      ? t.analyze.bbAbove
      : bollinger.position === "below_lower"
        ? t.analyze.bbBelow
        : bollinger.position === "inside"
          ? t.analyze.bbInside
          : t.analyze.emaInsufficient;

  return (
    <div className="space-y-3">
      {/* QUICK SUMMARY BADGES */}
      <div className="flex flex-wrap gap-1.5">
        <TonePill label="RSI" value={rsiZoneLabel} tone={rsiTone} />
        <TonePill label="MACD" value={macdCrossLabel} tone={macdTone} />
        <TonePill
          label="ADX Trend"
          value={`${adxStrengthLabel} · ${adxBiasLabel}`}
          tone={adxBiasTone}
        />
      </div>

      {/* METRICS GRID */}
      <div className="grid gap-2 sm:grid-cols-2">
        <MetricRow
          label={`RSI (${rsi.period ?? 14})`}
          value={rsi.value != null ? rsi.value.toFixed(1) : "—"}
          hint={rsiZoneLabel}
          tone={rsiTone}
        />
        <MetricRow
          label="MACD (Line / Signal)"
          value={
            macd.macd != null
              ? `${fmt(macd.macd, Math.min(decimals + 1, 5))} / ${macd.signal != null ? fmt(macd.signal, Math.min(decimals + 1, 5)) : "—"}`
              : "—"
          }
          hint={`Hist ${macd.histogram != null ? fmt(macd.histogram, Math.min(decimals + 1, 5)) : "—"} · ${macdCrossLabel}`}
          tone={macdTone}
        />
        <MetricRow
          label="ADX (+DI / −DI)"
          value={
            adx.adx != null
              ? `${adx.adx.toFixed(1)} (${adx.plusDi?.toFixed(1) ?? "—"} / ${adx.minusDi?.toFixed(1) ?? "—"})`
              : "—"
          }
          hint={`${adxStrengthLabel} · ${adxBiasLabel}`}
          tone={adxBiasTone}
        />
        <MetricRow
          label="ATR Volatility"
          value={
            atr.value != null
              ? `${fmt(atr.value, decimals)}${atr.pct != null ? ` (${atr.pct}%)` : ""}`
              : "—"
          }
          hint={t.analyze.atrHint}
        />
        <MetricRow
          label="Bollinger Bands"
          value={
            bollinger.middle != null
              ? `${fmt(bollinger.lower ?? 0, decimals)} - ${fmt(bollinger.upper ?? 0, decimals)}`
              : "—"
          }
          hint={`%B ${bollinger.percentB ?? "—"} · BW ${bollinger.bandwidth ?? "—"}% · ${bbPosLabel}`}
        />
      </div>
    </div>
  );
}

function BiasPanel({ smc }: { smc: DeskSmcResponse }) {
  const { t } = useI18n();
  const mtf = smc.mtf;
  const pd = smc.premiumDiscount;

  return (
    <div className="space-y-3.5">
      {/* HIGH-LEVEL BIAS BADGES */}
      {mtf ? (
        <div className="flex flex-wrap items-center gap-2">
          <TonePill
            label={`HTF (${mtf.htfTimeframe.toUpperCase()})`}
            value={localizeBias(mtf.htfBias, t.bias)}
            tone={biasTone(mtf.htfBias)}
          />
          <TonePill
            label="LTF"
            value={localizeBias(mtf.ltfBias, t.bias)}
            tone={biasTone(mtf.ltfBias)}
          />
          <TonePill
            label="Confluence"
            value={localizeBias(mtf.confluence, t.bias)}
            tone={biasTone(mtf.confluence)}
          />
        </div>
      ) : null}

      {/* RANGE METER & ZONE */}
      {pd ? (
        <div className="rounded-xl border border-border/50 bg-muted/20 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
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
            <span className="text-xs font-mono font-bold text-foreground">
              Range Pos: {(pd.position * 100).toFixed(0)}%
              {pd.impulse ? ` · ${pd.impulse}` : ""}
            </span>
          </div>

          <RangeMeter position={pd.position} />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 pt-1">
            <MiniMetric k="Equilibrium" v={fmt(pd.equilibrium, smc.decimals)} />
            <MiniMetric k="OTE .618" v={fmt(pd.levels.ote618, smc.decimals)} />
            <MiniMetric k="OTE .705" v={fmt(pd.levels.ote705, smc.decimals)} />
            <MiniMetric k="Fib 50%" v={fmt(pd.levels.fib50, smc.decimals)} />
            <MiniMetric k="Range Low" v={fmt(pd.dealingRangeLow, smc.decimals)} />
            <MiniMetric k="Range High" v={fmt(pd.dealingRangeHigh, smc.decimals)} />
          </div>
        </div>
      ) : null}

      {/* VISUAL MULTI-TF CARDS (REPLACES TEXT PARAGRAPHS) */}
      {mtf ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {/* HTF CARD */}
          <div className="rounded-xl border border-border/50 bg-background p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                High Timeframe ({mtf.htfTimeframe.toUpperCase()})
              </span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-black uppercase",
                  biasTone(mtf.htfBias) === "bull" && "bg-bull/15 text-bull",
                  biasTone(mtf.htfBias) === "bear" && "bg-bear/15 text-bear",
                  biasTone(mtf.htfBias) === "mix" && "bg-warn/15 text-warn",
                )}
              >
                {localizeBias(mtf.htfBias, t.bias)}
              </span>
            </div>
            {mtf.htfLastStructure ? (
              <div className="font-mono text-xs font-semibold text-foreground flex items-center justify-between pt-1">
                <span>Struct: {mtf.htfLastStructure.type.toUpperCase()}</span>
                <span className={mtf.htfLastStructure.direction === "bull" ? "text-bull" : "text-bear"}>
                  @{fmt(mtf.htfLastStructure.level, smc.decimals)}
                </span>
              </div>
            ) : null}
          </div>

          {/* LTF CARD */}
          <div className="rounded-xl border border-border/50 bg-background p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Low Timeframe (Current)
              </span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-black uppercase",
                  biasTone(mtf.ltfBias) === "bull" && "bg-bull/15 text-bull",
                  biasTone(mtf.ltfBias) === "bear" && "bg-bear/15 text-bear",
                  biasTone(mtf.ltfBias) === "mix" && "bg-warn/15 text-warn",
                )}
              >
                {localizeBias(mtf.ltfBias, t.bias)}
              </span>
            </div>
            {mtf.ltfLastStructure ? (
              <div className="font-mono text-xs font-semibold text-foreground flex items-center justify-between pt-1">
                <span>Struct: {mtf.ltfLastStructure.type.toUpperCase()}</span>
                <span className={mtf.ltfLastStructure.direction === "bull" ? "text-bull" : "text-bear"}>
                  @{fmt(mtf.ltfLastStructure.level, smc.decimals)}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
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
        className="relative h-2.5 overflow-hidden rounded-full border border-border/40"
        style={{
          background:
            "linear-gradient(90deg, color-mix(in oklab, var(--bull) 35%, transparent), var(--muted), color-mix(in oklab, var(--bear) 35%, transparent))",
        }}
      >
        <div
          className="absolute top-0 bottom-0 w-px bg-foreground/40"
          style={{ left: "50%" }}
        />
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-info"
          style={{ left: "38.2%" }}
          title="OTE zone"
        />
        <div
          className={cn(
            "absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background shadow-md",
            !extended && "bg-foreground",
          )}
          style={{
            left: `${pct}%`,
            ...(extended ? { background: "var(--warn)" } : null),
          }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[9px] font-semibold text-muted-foreground uppercase">
        <span>{t.smc.discount}</span>
        <span>{t.smc.equilibrium}</span>
        <span>{t.smc.premium}</span>
      </div>
    </div>
  );
}

function MiniMetric({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-lg border border-border/40 bg-background/80 px-2.5 py-1.5 font-mono text-xs">
      <div className="text-[9px] font-sans font-medium text-muted-foreground uppercase">
        {k}
      </div>
      <div className="font-bold text-foreground mt-0.5">{v}</div>
    </div>
  );
}

function SmcStructurePanel({
  smc,
  decimals,
}: {
  smc: DeskSmcResponse;
  decimals: number;
}) {
  const { t } = useI18n();
  const structure = smc.structure.slice(0, 4);
  const fvg = smc.fvg.filter((f) => !f.mitigated).slice(0, 4);
  const obs = smc.orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 4);
  const liq = smc.liquidity.filter((l) => !l.swept).slice(0, 4);

  const sections = [
    {
      title: t.smc.structure,
      count: structure.length,
      empty: structure.length === 0,
      body: structure.map((s, i) => (
        <Row key={`st-${i}`}>
          <span className="w-10 font-mono text-[10px] font-bold uppercase text-info">
            {s.type}
          </span>
          <DirBadge dir={s.direction} />
          <span className="ml-auto font-mono text-[11px] font-bold text-foreground">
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
          <span className="ml-auto font-mono text-[11px] font-bold text-foreground">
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
              "rounded px-1.5 py-0.2 text-[9px] font-bold uppercase",
              o.status === "breaker"
                ? "bg-warn/15 text-warn"
                : "bg-muted text-muted-foreground",
            )}
          >
            {o.status}
          </span>
          <span className="ml-auto font-mono text-[11px] font-bold text-foreground">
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
              "rounded px-1.5 py-0.2 text-[9px] font-black uppercase",
              l.side === "buy_side"
                ? "bg-bull/15 text-bull"
                : "bg-bear/15 text-bear",
            )}
          >
            {l.side === "buy_side" ? "BSL" : "SSL"}
          </span>
          <span className="font-mono text-[11px] font-bold text-foreground">
            {fmt(l.level, decimals)}
          </span>
          <span className="ml-auto text-[10px] text-muted-foreground font-semibold">
            ×{l.members}
          </span>
        </Row>
      )),
    },
  ];

  return (
    <div className="space-y-3">
      {smc.nearestLevels.support != null || smc.nearestLevels.resistance != null ? (
        <div className="flex items-center justify-between rounded-xl border border-border/40 bg-muted/20 px-3 py-2 font-mono text-xs">
          <div>
            <span className="text-[10px] font-sans font-semibold text-muted-foreground uppercase mr-1">
              Near S:
            </span>
            <span className="font-bold text-bull">
              {smc.nearestLevels.support != null ? fmt(smc.nearestLevels.support, decimals) : "—"}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-sans font-semibold text-muted-foreground uppercase mr-1">
              Near R:
            </span>
            <span className="font-bold text-bear">
              {smc.nearestLevels.resistance != null ? fmt(smc.nearestLevels.resistance, decimals) : "—"}
            </span>
          </div>
        </div>
      ) : null}

      <div className="grid gap-2.5 sm:grid-cols-2">
        {sections.map((sec) => (
          <div key={sec.title} className="rounded-xl border border-border/50 bg-background p-2.5 space-y-1.5">
            <div className="flex items-center justify-between border-b border-border/30 pb-1.5 px-0.5">
              <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                {sec.title}
              </span>
              <span className="rounded bg-muted px-1.5 py-0.2 font-mono text-[10px] font-bold text-muted-foreground">
                {sec.count}
              </span>
            </div>
            {sec.empty ? (
              <p className="py-2 text-center font-mono text-[11px] text-muted-foreground/60">—</p>
            ) : (
              <div className="space-y-1">{sec.body}</div>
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
        "rounded px-1.5 py-0.2 text-[9px] font-black uppercase tracking-wide",
        dir === "bull" ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear",
      )}
    >
      {dir}
    </span>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-muted/20 px-2 py-1 text-xs">
      {children}
    </div>
  );
}

function ElliottWavePanel({
  indicators,
  decimals,
}: {
  indicators: DeskSeriesIndicators;
  decimals: number;
}) {
  const ew = indicators.elliottWave;
  if (!ew) {
    return (
      <p className="py-3 text-center text-xs text-muted-foreground">
        Chưa có dữ liệu Sóng Elliott cho cặp tiền này.
      </p>
    );
  }

  const phaseTone =
    ew.phase === "impulse_bullish"
      ? "bull"
      : ew.phase === "impulse_bearish"
        ? "bear"
        : ew.phase === "corrective_abc"
          ? "mix"
          : "neutral";

  const phaseLabel =
    ew.phase === "impulse_bullish"
      ? "Sóng Đẩy Tăng (Motive 5-Wave)"
      : ew.phase === "impulse_bearish"
        ? "Sóng Đẩy Giảm (Motive 5-Wave)"
        : ew.phase === "corrective_abc"
          ? "Sóng Điều Chỉnh (Corrective ABC)"
          : "Trung Tính / Đang Tích Lũy";

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TonePill label="Trạng Thái" value={phaseLabel} tone={phaseTone} />
          <TonePill
            label="Sóng Hiện Tại"
            value={ew.currentWave !== "neutral" ? `Sóng ${ew.currentWave}` : "—"}
            tone={phaseTone}
          />
        </div>
        <span className="text-xs font-mono font-bold text-foreground">
          Độ tin cậy: {ew.confidence}%
        </span>
      </div>

      {/* SUMMARY BANNER */}
      <div className="rounded-xl border border-border/50 bg-muted/20 p-3 space-y-1.5">
        <div className="text-[11px] font-semibold text-muted-foreground uppercase">
          Tóm Tắt Mô Hình Sóng
        </div>
        <p className="text-xs font-medium text-foreground">{ew.summary}</p>
        {ew.targetPrice != null ? (
          <div className="pt-1 flex items-center gap-2 text-xs">
            <span className="font-semibold text-muted-foreground">Mục tiêu Fibonacci:</span>
            <span className="font-mono font-bold text-info">
              {fmt(ew.targetPrice, decimals)}
            </span>
          </div>
        ) : null}
      </div>

      {/* WAVE RULES VERIFICATION */}
      <div className="rounded-xl border border-border/50 bg-background p-3 space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Kiểm Tra Quy Tắc Sóng Elliott (Wave Rules)
        </div>
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <div className="rounded-lg border border-border/40 bg-muted/20 p-2 text-center">
            <div className="text-[10px] text-muted-foreground font-semibold">Sóng 2 không hồi 100% W1</div>
            <div className={cn("font-bold mt-1", ew.rulesValid.wave2Valid ? "text-bull" : "text-bear")}>
              {ew.rulesValid.wave2Valid ? "✓ Đạt" : "✗ Vi phạm"}
            </div>
          </div>
          <div className="rounded-lg border border-border/40 bg-muted/20 p-2 text-center">
            <div className="text-[10px] text-muted-foreground font-semibold">Sóng 3 không ngắn nhất</div>
            <div className={cn("font-bold mt-1", ew.rulesValid.wave3Valid ? "text-bull" : "text-bear")}>
              {ew.rulesValid.wave3Valid ? "✓ Đạt" : "✗ Vi phạm"}
            </div>
          </div>
          <div className="rounded-lg border border-border/40 bg-muted/20 p-2 text-center">
            <div className="text-[10px] text-muted-foreground font-semibold">Sóng 4 không phạm vùng W1</div>
            <div className={cn("font-bold mt-1", ew.rulesValid.wave4Valid ? "text-bull" : "text-bear")}>
              {ew.rulesValid.wave4Valid ? "✓ Đạt" : "✗ Vi phạm"}
            </div>
          </div>
        </div>
      </div>

      {/* DETECTED WAVE POINTS LIST */}
      {ew.points.length > 0 ? (
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Các Đỉnh / Đáy Sóng Được Nhận Diện ({ew.points.length} điểm)
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ew.points.map((pt, i) => (
              <div
                key={`ew-pt-${i}`}
                className="rounded-lg border border-border/40 bg-muted/20 px-2.5 py-1.5 flex items-center justify-between"
              >
                <span className="font-mono text-xs font-black text-info">
                  Sóng {pt.label}
                </span>
                <span className="font-mono text-xs font-bold text-foreground">
                  {fmt(pt.price, decimals)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

type DetailTab = "bias" | "levels" | "ema" | "osc" | "structure" | "elliott";

export function AnalysisDetail({
  indicators,
  smc,
  last,
  decimals,
  bars,
  changePct,
  trend,
}: {
  indicators: DeskSeriesIndicators;
  smc: DeskSmcResponse | null;
  last: number;
  decimals: number;
  bars?: Array<{ open: number; high: number; low: number; close: number }>;
  changePct?: number;
  trend?: string;
}) {
  const { t } = useI18n();
  const [tab, setTab] = useState<DetailTab>("bias");

  const tabList: Array<{ id: DetailTab; label: string }> = [
    { id: "bias", label: "Bias & Multi-TF" },
    { id: "structure", label: "SMC Structure" },
    { id: "elliott", label: "Elliott Wave" },
    { id: "levels", label: t.analyze.tabLevels },
    { id: "ema", label: t.analyze.tabEma },
    { id: "osc", label: t.analyze.tabOsc },
  ];

  return (
    <div className="flex flex-col gap-3 sm:gap-3.5">
      {smc ? (
        <AiSignalCard
          symbol={smc.symbol}
          timeframe={smc.timeframe}
          last={last}
          decimals={decimals}
          bars={bars}
          changePct={changePct}
          trend={trend}
          indicators={indicators}
          smc={smc}
        />
      ) : null}

      <AiPredictionHistory currentSymbol={smc?.symbol} />

      <DeskCard
        title={t.analyze.detailsTitle}
        description={t.analyze.detailsDescription}
        flush
        action={
          <div
            className="glass-chip flex max-w-full flex-wrap rounded-xl p-1 gap-1 bg-muted/40 border border-border/50"
            role="tablist"
          >
            {tabList.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={tab === x.id}
                onClick={() => setTab(x.id)}
                className={cn(
                  "rounded-lg px-3 py-1 text-xs font-bold transition-all",
                  tab === x.id
                    ? "bg-background text-foreground shadow-sm ring-1 ring-border"
                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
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
            <p className="text-xs text-muted-foreground">{t.analyze.loadingSmc}</p>
          )
        ) : null}

        {tab === "structure" ? (
          smc ? (
            <SmcStructurePanel smc={smc} decimals={decimals} />
          ) : (
            <p className="text-xs text-muted-foreground">{t.analyze.loadingSmc}</p>
          )
        ) : null}

        {tab === "elliott" ? (
          <ElliottWavePanel indicators={indicators} decimals={decimals} />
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
              className="shadow-none"
            />
          ) : (
            <p className="text-xs text-muted-foreground">
              No technical levels available for this pair.
            </p>
          )
        ) : null}

        {tab === "ema" ? (
          <EmaPanel indicators={indicators} last={last} decimals={decimals} />
        ) : null}

        {tab === "osc" ? (
          <OscillatorsPanel indicators={indicators} decimals={decimals} />
        ) : null}
      </DeskCard>
    </div>
  );
}
