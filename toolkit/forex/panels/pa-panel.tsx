"use client";

import type { ReactNode } from "react";
import { memo } from "react";
import { Tabs } from "@/components/panelui/tabs";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CalendarPanel, type CalendarPanelProps } from "./calendar-panel";
import { InterpretPanel, type InterpretPanelProps } from "./interpret-panel";
import { SessionPanel, type SessionPanelProps } from "./session-panel";
import { hasSession } from "./full-analysis";
import { ToolReveal } from "./tool-motion";

export type PaSwingPoint = {
  kind: "high" | "low";
  label: string;
  price: number;
  timestamp?: number;
};

export type PaSrZone = {
  price: number;
  kind: "support" | "resistance" | string;
  touches?: number;
  zoneHigh?: number;
  zoneLow?: number;
  pattern?: string;
  isFlip?: boolean;
  isMajorSwing?: boolean;
  hasStrongWick?: boolean;
  departureAtr?: number;
  chopped?: boolean;
};

export type PaSetup = {
  setup: string;
  direction: string;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2?: number;
  rrRatio?: number;
  totalScore?: number;
  grade?: string;
};

export type PaPanelProps = {
  symbol: string;
  timeframe: string;
  last: number;
  changePct?: number;
  decimals?: number;
  swingBias?: string;
  swingPattern?: string;
  lastSwings?: PaSwingPoint[];
  atr?: { period?: number; value?: number | null; pct?: number | null };
  pivot?: {
    method?: string;
    anchor?: string;
    pivot?: number;
    r1?: number;
    r2?: number;
    r3?: number;
    s1?: number;
    s2?: number;
    s3?: number;
  } | null;
  sr?: {
    supports?: number[];
    resistances?: number[];
    levels?: PaSrZone[];
  };
  nearestLevels?: { support?: number | null; resistance?: number | null };
  candle?: {
    relativeAtr?: number;
    closeThird?: string;
    isDisplacement?: boolean;
    htfBias?: string;
  };
  setup?: PaSetup | null;
  alternatives?: PaSetup[];
  htfTimeframe?: string;
  htfBias?: string;
  className?: string;
};

export type PaPlanFull = {
  symbol?: string;
  timeframe?: string;
  htfTimeframe?: string;
  source?: string;
  pa?: PaPanelProps;
  score?: InterpretPanelProps;
  session?: SessionPanelProps;
  calendar?: CalendarPanelProps;
  missing?: string[];
  [key: string]: unknown;
};

function fmt(n: number | null | undefined, decimals: number) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function biasMeta(bias?: string, isVi = true) {
  const b = (bias || "NEUTRAL").toUpperCase();
  if (b.includes("BULL")) {
    return { label: isVi ? "Tăng" : "Bullish", cls: "border-bull/35 bg-bull/10 text-bull" };
  }
  if (b.includes("BEAR")) {
    return { label: isVi ? "Giảm" : "Bearish", cls: "border-bear/35 bg-bear/10 text-bear" };
  }
  return { label: isVi ? "Đi ngang" : "Neutral", cls: "border-border/60 bg-muted/40 text-muted-foreground" };
}

function closeThirdLabel(raw?: string, isVi = true) {
  if (raw === "top_third") return isVi ? "Đóng 1/3 trên" : "Top third close";
  if (raw === "bottom_third") return isVi ? "Đóng 1/3 dưới" : "Bottom third close";
  return isVi ? "Đóng giữa thân" : "Mid-range close";
}

function setupLabel(setup: string, isVi: boolean) {
  const map: Record<string, [string, string]> = {
    trend_pullback: ["Hồi theo xu hướng", "Trend pullback"],
    breakout_retest: ["Phá vỡ & test lại", "Breakout retest"],
    false_breakout: ["Phá vỡ giả", "False breakout"],
    range_fade: ["Đảo chiều biên", "Range fade"],
    liquidity_sweep_reversal: ["Quét râu đảo chiều", "Sweep reversal"],
  };
  return map[setup]?.[isVi ? 0 : 1] ?? setup.replace(/_/g, " ");
}

export const PaPanel = memo(function PaPanel({
  symbol,
  timeframe,
  last,
  changePct,
  decimals = 5,
  swingBias,
  swingPattern,
  lastSwings = [],
  atr,
  pivot,
  sr,
  nearestLevels,
  candle,
  setup,
  htfTimeframe,
  htfBias,
  className,
}: PaPanelProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const bMeta = biasMeta(swingBias, isVi);
  const hMeta = htfBias && htfBias !== "UNAVAILABLE" ? biasMeta(htfBias, isVi) : null;
  const zones = Array.isArray(sr?.levels) ? sr.levels.slice(0, 6) : [];

  return (
    <ToolReveal className={cn("w-full min-w-0 space-y-3 text-xs", className)}>
      {/* Header row: Swing structure & current price */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-foreground">
            {symbol} {timeframe.toUpperCase()}
          </span>
          <span className={cn("rounded-md border px-1.5 py-0.5 text-[11px] font-medium", bMeta.cls)}>
            {bMeta.label} {swingPattern ? `(${swingPattern})` : ""}
          </span>
          {hMeta && htfTimeframe ? (
            <span className={cn("rounded-md border px-1.5 py-0.5 text-[11px]", hMeta.cls)}>
              HTF {htfTimeframe.toUpperCase()} {hMeta.label}
            </span>
          ) : null}
        </div>
        <div className="flex items-baseline gap-2 font-mono tabular-nums">
          <span className="text-sm font-semibold text-foreground">{fmt(last, decimals)}</span>
          {changePct != null && Number.isFinite(changePct) ? (
            <span className={cn("text-[11px]", changePct >= 0 ? "text-bull" : "text-bear")}>
              {changePct >= 0 ? "+" : ""}
              {changePct.toFixed(2)}%
            </span>
          ) : null}
        </div>
      </div>

      {/* Candle PA + ATR + Nearest S/R summary strip (flat, hairline divided) */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-border/50 pb-2.5 @[520px]/tool:grid-cols-4">
        <div className="min-w-0">
          <div className="text-micro text-muted-foreground">ATR (14)</div>
          <div className="mt-0.5 font-mono font-medium tabular-nums text-foreground">
            {fmt(atr?.value, decimals)}
            {atr?.pct != null ? (
              <span className="ml-1 text-micro text-muted-foreground">({atr.pct.toFixed(2)}%)</span>
            ) : null}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-micro text-muted-foreground">{isVi ? "Nến hiện tại" : "Candle"}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-foreground">
            <span className="font-medium">{closeThirdLabel(candle?.closeThird, isVi)}</span>
            {candle?.relativeAtr != null ? (
              <span className="font-mono text-micro text-muted-foreground tabular-nums">
                {candle.relativeAtr.toFixed(1)}x ATR
              </span>
            ) : null}
            {candle?.isDisplacement ? (
              <span className="rounded bg-primary/15 px-1 py-px text-micro font-semibold text-primary">
                {isVi ? "Xung lực" : "Disp"}
              </span>
            ) : null}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-micro text-muted-foreground">{isVi ? "Hỗ trợ gần nhất" : "Nearest support"}</div>
          <div className="mt-0.5 font-mono font-medium tabular-nums text-bull">
            {fmt(nearestLevels?.support ?? sr?.supports?.[0], decimals)}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-micro text-muted-foreground">{isVi ? "Kháng cự gần nhất" : "Nearest resistance"}</div>
          <div className="mt-0.5 font-mono font-medium tabular-nums text-bear">
            {fmt(nearestLevels?.resistance ?? sr?.resistances?.[0], decimals)}
          </div>
        </div>
      </div>

      {/* Key S/R Zones Table */}
      {zones.length > 0 ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-micro font-medium text-muted-foreground">
            <span>{isVi ? "Vùng Hỗ trợ / Kháng cự (S/R)" : "Support & Resistance zones"}</span>
            <span className="font-mono text-micro tabular-nums">{zones.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-micro">
              <thead>
                <tr className="border-b border-border/50 text-micro text-muted-foreground">
                  <th className="py-1 pr-2 font-medium">{isVi ? "Loại" : "Side"}</th>
                  <th className="py-1 px-2 font-medium">{isVi ? "Vùng giá" : "Zone"}</th>
                  <th className="py-1 px-2 text-right font-medium">{isVi ? "Chạm" : "Touches"}</th>
                  <th className="py-1 pl-2 font-medium">{isVi ? "Đặc tính" : "Flags"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/35">
                {zones.map((z, i) => {
                  const isSup = z.kind === "support";
                  const flags = [
                    z.isFlip ? (isVi ? "Đảo vai" : "Flip") : null,
                    z.isMajorSwing ? (isVi ? "Đỉnh/đáy chính" : "Major") : null,
                    z.hasStrongWick ? (isVi ? "Râu mạnh" : "Wick") : null,
                    z.chopped ? (isVi ? "Nhiễu" : "Chopped") : null,
                  ].filter(Boolean);
                  return (
                    <tr key={`${z.kind}-${z.price}-${i}`}>
                      <td className="py-1.5 pr-2">
                        <span className={cn("font-medium", isSup ? "text-bull" : "text-bear")}>
                          {isSup ? (isVi ? "Hỗ trợ" : "S") : (isVi ? "Kháng cự" : "R")}
                        </span>
                      </td>
                      <td className="py-1.5 px-2 font-mono tabular-nums text-foreground">
                        {z.zoneLow != null && z.zoneHigh != null && z.zoneLow !== z.zoneHigh
                          ? `${fmt(z.zoneLow, decimals)} – ${fmt(z.zoneHigh, decimals)}`
                          : fmt(z.price, decimals)}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums text-muted-foreground">
                        {z.touches ?? "—"}
                      </td>
                      <td className="py-1.5 pl-2">
                        {flags.length > 0 ? (
                          <span className="text-muted-foreground">{flags.join(", ")}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          {isVi ? "Chưa phát hiện vùng S/R rõ ràng trên khung này." : "No clear S/R zones detected on this timeframe."}
        </p>
      )}

      {/* Compact Pivot Fib row */}
      {pivot && pivot.pivot != null ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/50 pt-2 font-mono text-micro tabular-nums">
          <span className="font-sans text-micro font-medium text-muted-foreground">
            Pivot {pivot.anchor ? `(${pivot.anchor})` : ""}
          </span>
          <span className="text-bear">R2 {fmt(pivot.r2, decimals)}</span>
          <span className="text-bear/80">R1 {fmt(pivot.r1, decimals)}</span>
          <span className="font-semibold text-foreground">P {fmt(pivot.pivot, decimals)}</span>
          <span className="text-bull/80">S1 {fmt(pivot.s1, decimals)}</span>
          <span className="text-bull">S2 {fmt(pivot.s2, decimals)}</span>
        </div>
      ) : null}

      {/* Recent Swings */}
      {lastSwings.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2 text-micro">
          <span className="text-micro text-muted-foreground">{isVi ? "Swing gần:" : "Swings:"}</span>
          {lastSwings.slice(-5).map((sw, idx) => (
            <span
              key={`${sw.label}-${idx}`}
              className="inline-flex items-center gap-1 rounded bg-muted/40 px-1.5 py-0.5 font-mono tabular-nums text-micro"
            >
              <span className={sw.kind === "high" ? "text-bear" : "text-bull"}>{sw.label}</span>
              <span className="text-foreground/85">{fmt(sw.price, decimals)}</span>
            </span>
          ))}
        </div>
      ) : null}

      {/* Qualified Price Action Setup (if present) */}
      {setup ? (
        <div
          className={cn(
            "rounded-xl border p-3",
            setup.direction?.toUpperCase() === "BUY" ? "border-bull/35 bg-bull/5" : "border-bear/35 bg-bear/5",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              {setup.direction?.toUpperCase()} ({setupLabel(setup.setup, isVi)})
              {setup.grade ? (
                <span className="ml-1.5 font-mono text-micro text-muted-foreground">
                  [{setup.grade}{setup.totalScore != null ? ` ${setup.totalScore}/9` : ""}]
                </span>
              ) : null}
            </span>
            {setup.rrRatio != null ? (
              <span className="font-mono text-[11px] font-semibold text-primary tabular-nums">
                R:R 1:{setup.rrRatio.toFixed(1)}
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
            <span>Entry <strong className="text-foreground">{fmt(setup.entryPrice, decimals)}</strong></span>
            <span>SL <strong className="text-bear">{fmt(setup.stopLoss, decimals)}</strong></span>
            <span>TP1 <strong className="text-bull">{fmt(setup.takeProfit1, decimals)}</strong></span>
            {setup.takeProfit2 != null ? (
              <span>TP2 <strong className="text-bull">{fmt(setup.takeProfit2, decimals)}</strong></span>
            ) : null}
          </div>
        </div>
      ) : null}
    </ToolReveal>
  );
});

export function paFrames(data: PaPlanFull): Array<{ id: string; pa: PaPanelProps }> {
  const frames = new Map<string, PaPanelProps>();
  const main = (data.pa?.timeframe || data.timeframe || "m15").toUpperCase();
  for (const [key, payload] of Object.entries(data)) {
    if (!/^pa(?:[mhdw]\d+|mn)?$/i.test(key) || !payload || typeof payload !== "object") continue;
    if ("error" in payload) continue;
    const p = payload as PaPanelProps;
    if (!Number.isFinite(p.last)) continue;
    const id = (p.timeframe || key.slice(2) || main).toUpperCase();
    if (!frames.has(id) || key === "pa") {
      frames.set(id, { ...p, timeframe: id, symbol: p.symbol || data.symbol || "" });
    }
  }
  const order = [main, data.htfTimeframe?.toUpperCase(), "H4", "H1", "M30", "M15", "M5"];
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return Array.from(frames.entries())
    .map(([id, pa]) => ({ id, pa }))
    .sort((a, b) => rank(a.id) - rank(b.id));
}

function AllOverviewSection({
  title,
  count,
  children,
}: {
  title: string;
  count?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="space-y-2 pt-3.5 first:pt-0">
      <div className="flex items-center justify-between gap-2 px-0.5 text-micro font-semibold text-muted-foreground">
        <span>{title}</span>
        {count ? <span className="font-mono font-normal tabular-nums">{count}</span> : null}
      </div>
      {children}
    </section>
  );
}

function MultiTfSummaryTable({
  frames,
  isVi,
}: {
  frames: Array<{ id: string; pa: PaPanelProps }>;
  isVi: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border/60 bg-background/40 dark:bg-black/30">
      <table className="w-full border-collapse text-left text-micro">
        <thead>
          <tr className="border-b border-border/50 text-muted-foreground">
            <th className="px-3 py-2 font-medium">{isVi ? "Khung" : "TF"}</th>
            <th className="px-2 py-2 font-medium">{isVi ? "Cấu trúc" : "Bias"}</th>
            <th className="px-2 py-2 text-right font-medium">{isVi ? "Giá / %" : "Price / %"}</th>
            <th className="px-2 py-2 text-right font-medium">ATR</th>
            <th className="px-2 py-2 font-medium">{isVi ? "Nến" : "Candle"}</th>
            <th className="px-2 py-2 text-right font-medium">{isVi ? "Hỗ trợ" : "Support"}</th>
            <th className="px-3 py-2 text-right font-medium">{isVi ? "Kháng cự" : "Resist."}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/35">
          {frames.map(({ id, pa }) => {
            const dec = pa.decimals ?? 2;
            const bm = biasMeta(pa.swingBias, isVi);
            return (
              <tr key={id} className="transition-colors hover:bg-muted/30">
                <td className="px-3 py-2 font-mono font-semibold text-foreground">{id}</td>
                <td className="px-2 py-2">
                  <span className={cn("inline-flex rounded-md border px-1.5 py-0.5 font-medium whitespace-nowrap", bm.cls)}>
                    {bm.label}{pa.swingPattern ? ` (${pa.swingPattern})` : ""}
                  </span>
                </td>
                <td className="px-2 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                  <span className="font-medium text-foreground">{fmt(pa.last, dec)}</span>
                  {pa.changePct != null && Number.isFinite(pa.changePct) ? (
                    <span className={cn("ml-1.5", pa.changePct >= 0 ? "text-bull" : "text-bear")}>
                      {pa.changePct >= 0 ? "+" : ""}{pa.changePct.toFixed(2)}%
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2 text-right font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                  {fmt(pa.atr?.value, dec)}
                </td>
                <td className="px-2 py-2 text-foreground/85 whitespace-nowrap">
                  {closeThirdLabel(pa.candle?.closeThird, isVi)}
                </td>
                <td className="px-2 py-2 text-right font-mono tabular-nums text-bull whitespace-nowrap">
                  {fmt(pa.nearestLevels?.support ?? pa.sr?.supports?.[0], dec)}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums text-bear whitespace-nowrap">
                  {fmt(pa.nearestLevels?.resistance ?? pa.sr?.resistances?.[0], dec)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function paPlanBody(data: PaPlanFull, isVi: boolean) {
  const frames = paFrames(data);
  const sections: { label: string; id: string; body: ReactNode }[] = frames.map(
    ({ id, pa }) => ({
      id,
      label: id,
      body: <PaPanel {...pa} />,
    }),
  );

  const scoreNode =
    data.score && Number.isFinite(data.score.score) && data.score.signal ? (
      <InterpretPanel
        symbol={data.score.symbol || data.symbol || ""}
        timeframe={data.score.timeframe || data.timeframe || "M15"}
        last={data.score.last ?? 0}
        score={data.score.score}
        signal={data.score.signal}
        confidence={data.score.confidence || "medium"}
        tierLabel={data.score.tierLabel || "PA & S/R Confluence"}
        regime={data.score.regime || "mixed"}
        familyAlignment={data.score.familyAlignment}
        factors={data.score.factors}
        available={data.score.available}
        missing={data.score.missing}
      />
    ) : null;

  if (scoreNode) {
    sections.push({
      id: "score",
      label: isVi ? "Điểm" : "Score",
      body: scoreNode,
    });
  }

  const sessionNode = hasSession(data.session) ? <SessionPanel {...data.session} /> : null;
  if (sessionNode) {
    sections.push({
      id: "session",
      label: isVi ? "Phiên" : "Session",
      body: sessionNode,
    });
  }

  const calendarNode =
    data.calendar && Array.isArray(data.calendar.events) ? (
      <CalendarPanel {...data.calendar} variant="compact" hideHeader />
    ) : null;
  if (calendarNode) {
    sections.push({
      id: "calendar",
      label: isVi ? "Lịch" : "Calendar",
      body: calendarNode,
    });
  }

  const activeSetupFrame = frames.find((f) => Boolean(f.pa.setup));
  const missing = (data.missing ?? []).map((v) =>
    isVi && v === "calendar" ? "lịch kinh tế" : v,
  );
  if (!sections.length && !missing.length) return null;

  const first = sections[0];
  return (
    <div className="min-w-0 space-y-2.5">
      {missing.length > 0 ? (
        <p className="text-xs text-warn [overflow-wrap:anywhere]">
          {isVi ? "Thiếu dữ liệu" : "Unavailable"}: {missing.join(", ")}
        </p>
      ) : null}
      {sections.length <= 1 ? (
        first?.body
      ) : (
        <Tabs key={sections.map((s) => s.id).join("-")} defaultValue={first.id} variant="underline" className="gap-3.5">
          <Tabs.List aria-label={isVi ? "Kế hoạch PA & S/R" : "PA & S/R plan"} className="gap-0.5 rounded-full border border-border/55 bg-muted/35 p-0.5 dark:bg-white/[0.03]">
            {sections.map((s) => (
              <Tabs.Trigger key={s.id} value={s.id} className="h-7 px-2.5 text-[11px] @[440px]/tool:h-8 @[440px]/tool:px-3 @[440px]/tool:text-xs">
                {s.label}
              </Tabs.Trigger>
            ))}
            <Tabs.Trigger value="all" className="h-7 px-2.5 text-[11px] @[440px]/tool:h-8 @[440px]/tool:px-3 @[440px]/tool:text-xs">
              {isVi ? "Tất cả" : "All"}
            </Tabs.Trigger>
          </Tabs.List>
          {sections.map((s) => (
            <Tabs.Content key={s.id} value={s.id}>
              {s.body}
            </Tabs.Content>
          ))}
          <Tabs.Content value="all" className="space-y-3.5 divide-y divide-border/45">
            {scoreNode ? (
              <AllOverviewSection title={isVi ? "1. Đánh giá tổng quan" : "1. Verdict & Confluence"}>
                {scoreNode}
              </AllOverviewSection>
            ) : null}
            {frames.length > 0 ? (
              <AllOverviewSection
                title={isVi ? "2. Ma trận đa khung thời gian" : "2. Multi-Timeframe Matrix"}
                count={`${frames.length} ${isVi ? "khung" : "frames"}`}
              >
                <MultiTfSummaryTable frames={frames} isVi={isVi} />
              </AllOverviewSection>
            ) : null}
            {activeSetupFrame?.pa.setup ? (
              <AllOverviewSection
                title={isVi ? `3. Thiết lập nổi bật (${activeSetupFrame.id})` : `3. Featured Setup (${activeSetupFrame.id})`}
              >
                <div
                  className={cn(
                    "rounded-xl border p-3",
                    activeSetupFrame.pa.setup.direction?.toUpperCase() === "BUY"
                      ? "border-bull/35 bg-bull/5"
                      : "border-bear/35 bg-bear/5",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-foreground">
                      {activeSetupFrame.pa.setup.direction?.toUpperCase()} ({setupLabel(activeSetupFrame.pa.setup.setup, isVi)})
                    </span>
                    {activeSetupFrame.pa.setup.rrRatio != null ? (
                      <span className="font-mono text-micro font-semibold text-primary tabular-nums">
                        R:R 1:{activeSetupFrame.pa.setup.rrRatio.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-micro tabular-nums text-muted-foreground">
                    <span>Entry <strong className="text-foreground">{fmt(activeSetupFrame.pa.setup.entryPrice, activeSetupFrame.pa.decimals ?? 2)}</strong></span>
                    <span>SL <strong className="text-bear">{fmt(activeSetupFrame.pa.setup.stopLoss, activeSetupFrame.pa.decimals ?? 2)}</strong></span>
                    <span>TP1 <strong className="text-bull">{fmt(activeSetupFrame.pa.setup.takeProfit1, activeSetupFrame.pa.decimals ?? 2)}</strong></span>
                  </div>
                </div>
              </AllOverviewSection>
            ) : null}
            {sessionNode ? (
              <AllOverviewSection title={isVi ? "Phiên & Killzones" : "Sessions & Killzones"}>
                {sessionNode}
              </AllOverviewSection>
            ) : null}
            {calendarNode ? (
              <AllOverviewSection
                title={isVi ? "Lịch kinh tế" : "Economic Calendar"}
                count={
                  data.calendar?.highImpactCount
                    ? isVi
                      ? `${data.calendar.highImpactCount} mạnh`
                      : `${data.calendar.highImpactCount} high`
                    : undefined
                }
              >
                {calendarNode}
              </AllOverviewSection>
            ) : null}
          </Tabs.Content>
        </Tabs>
      )}
    </div>
  );
}
