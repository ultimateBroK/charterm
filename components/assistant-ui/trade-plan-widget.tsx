"use client";

import type { SyntaxHighlighterProps } from "@assistant-ui/react-streamdown";
import { CheckIcon, Code2Icon, CopyIcon, LayoutGridIcon, TriangleAlertIcon } from "lucide-react";
import { type FC, memo, useMemo, useState } from "react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Checkbox } from "@/components/panelui/checkbox";
import { Slider } from "@/components/panelui/slider";
import { Tabs } from "@/components/panelui/tabs";
import { DirectionBadge } from "@/components/trading/trading-atoms";
import {
  computeLadderBounds,
  computeScenarioMetrics,
  formatPlanPrice,
  parseTradePlanSpec,
  type TradePlanConfidence,
  type TradePlanScenario,
  type TradePlanSide,
  type TradePlanSpec,
} from "@/lib/ai/trade-plan-spec";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type FocusMode = "ALL" | "SELL" | "BUY";

function verdictBadgeVariant(side: TradePlanSide): "success" | "destructive" | "secondary" {
  if (side === "BUY") return "success";
  if (side === "SELL") return "destructive";
  return "secondary";
}

function confidenceMeta(confidence: TradePlanConfidence, isVi: boolean) {
  if (confidence === "high") {
    return {
      label: isVi ? "Tin cậy CAO" : "HIGH confidence",
      dotClass: "bg-bull",
      textClass: "text-bull",
    };
  }
  if (confidence === "medium") {
    return {
      label: isVi ? "Tin cậy TB" : "MEDIUM confidence",
      dotClass: "bg-warn",
      textClass: "text-warn",
    };
  }
  return {
    label: isVi ? "Tin cậy THẤP" : "LOW confidence",
    dotClass: "bg-bear",
    textClass: "text-bear",
  };
}

function formatCompactBalance(balance: number): string {
  if (balance >= 1000 && balance % 1000 === 0) return `$${balance / 1000}k`;
  return `$${balance.toLocaleString("en-US")}`;
}

function TradePlanLadder({
  spec,
  focus,
  isVi,
}: {
  spec: TradePlanSpec;
  focus: FocusMode;
  isVi: boolean;
}) {
  const bounds = useMemo(() => computeLadderBounds(spec, focus), [spec, focus]);
  if (!bounds) return null;

  const pct = (price: number) =>
    Math.min(100, Math.max(0, ((price - bounds.min) / bounds.span) * 100));

  const buyScenario = spec.scenarios.find((s) => s.side === "BUY" && s.entry !== undefined && s.sl !== undefined);
  const sellScenario = spec.scenarios.find((s) => s.side === "SELL" && s.entry !== undefined && s.sl !== undefined);
  const showBuy = Boolean(buyScenario && (focus === "ALL" || focus === "BUY"));
  const showSell = Boolean(sellScenario && (focus === "ALL" || focus === "SELL"));
  const pricePct = spec.price !== undefined ? pct(spec.price) : 50;
  const bothBands = showBuy && showSell;

  // Avoid clipping the floating price tag at the left or right edge of the card.
  const pillAlignClass =
    pricePct < 14
      ? "left-0 translate-x-0"
      : pricePct > 86
        ? "right-0 left-auto translate-x-0"
        : "left-1/2 -translate-x-1/2";

  return (
    <div data-slot="trade-plan-ladder" className="space-y-1.5 pt-1">
      <div className="relative h-12 select-none" aria-hidden="true">
        <div className="absolute inset-x-0 top-7 h-1.5 rounded-full bg-border/65" />

        {spec.range ? (
          <div
            className="absolute top-7 h-1.5 rounded-full bg-foreground/20"
            style={{
              left: `${pct(spec.range[0])}%`,
              width: `${Math.max(1, pct(spec.range[1]) - pct(spec.range[0]))}%`,
            }}
          />
        ) : null}

        {/* Separate vertical lanes when both BUY and SELL bands are visible so colors never blend. */}
        {showBuy && buyScenario?.entry !== undefined && buyScenario.sl !== undefined ? (
          <div
            className={cn(
              "absolute h-2.5 rounded-sm border border-bull/75 bg-bull/25 transition-[top,left,width,height,background-color,border-color] duration-200",
              bothBands ? "top-5" : "top-6.5 h-3",
            )}
            style={{
              left: `${Math.min(pct(buyScenario.entry), pct(buyScenario.sl))}%`,
              width: `${Math.max(1.5, Math.abs(pct(buyScenario.entry) - pct(buyScenario.sl)))}%`,
            }}
          />
        ) : null}

        {showSell && sellScenario?.entry !== undefined && sellScenario.sl !== undefined ? (
          <div
            className={cn(
              "absolute h-2.5 rounded-sm border border-bear/75 bg-bear/25 transition-[top,left,width,height,background-color,border-color] duration-200",
              bothBands ? "top-8" : "top-6.5 h-3",
            )}
            style={{
              left: `${Math.min(pct(sellScenario.entry), pct(sellScenario.sl))}%`,
              width: `${Math.max(1.5, Math.abs(pct(sellScenario.entry) - pct(sellScenario.sl)))}%`,
            }}
          />
        ) : null}

        {spec.price !== undefined ? (
          <div
            className="absolute top-4.5 h-6 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
            style={{ left: `${pricePct}%` }}
          >
            <div
              className={cn(
                "absolute -top-4.5 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 font-mono text-micro leading-none font-semibold tabular-nums text-background",
                pillAlignClass,
              )}
            >
              {formatPlanPrice(spec.symbol, spec.price)}
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-micro tabular-nums text-muted-foreground">
        {buyScenario?.entry !== undefined ? (
          <span className={cn("inline-flex items-center gap-1.5", showBuy ? "text-bull" : "opacity-60")}>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-bull" />
            <span>
              BUY {formatPlanPrice(spec.symbol, buyScenario.entry)} / SL {formatPlanPrice(spec.symbol, buyScenario.sl!)}
            </span>
          </span>
        ) : null}
        <span className="text-micro text-muted-foreground">
          {isVi ? "Thang" : "Scale"} {formatPlanPrice(spec.symbol, bounds.min)}–{formatPlanPrice(spec.symbol, bounds.max)}
        </span>
        {sellScenario?.entry !== undefined ? (
          <span className={cn("inline-flex items-center gap-1.5", showSell ? "text-bear" : "opacity-60")}>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-bear" />
            <span>
              SELL {formatPlanPrice(spec.symbol, sellScenario.entry)} / SL {formatPlanPrice(spec.symbol, sellScenario.sl!)}
            </span>
          </span>
        ) : null}
      </div>
    </div>
  );
}

function ScenarioCard({
  symbol,
  balance,
  balanceIsDefault,
  riskPct,
  scenario,
  highlighted,
  wide,
  isVi,
}: {
  symbol: string;
  balance: number;
  balanceIsDefault?: boolean;
  riskPct: number;
  scenario: TradePlanScenario;
  highlighted: boolean;
  wide?: boolean;
  isVi: boolean;
}) {
  const [copied, setCopied] = useState(false);

  if (scenario.side === "WAIT") {
    return (
      <div className="col-span-full bg-card">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 bg-muted/25 px-3.5 py-2 text-xs">
          <Badge variant="secondary" size="sm" className="h-5 px-2 font-mono text-micro">
            WAIT
          </Badge>
          <span className="text-muted-foreground leading-snug">
            {scenario.note || scenario.invalidate || (isVi ? "Đứng ngoài chờ xác nhận" : "Stand aside for confirmation")}
          </span>
        </div>
      </div>
    );
  }

  const metrics = computeScenarioMetrics(symbol, scenario, balance, riskPct);
  const entryText =
    scenario.entry !== undefined ? formatPlanPrice(symbol, scenario.entry) : "—";
  const slText =
    scenario.sl !== undefined ? formatPlanPrice(symbol, scenario.sl) : "—";
  const tpText =
    scenario.tp.length > 0
      ? scenario.tp.map((p) => formatPlanPrice(symbol, p)).join(", ")
      : "—";
  const rrText =
    metrics && metrics.rr.length > 0
      ? metrics.rr.map((r) => `1:${r.toFixed(1)}`).join(" / ")
      : null;

  const handleCopyEntry = () => {
    if (scenario.entry === undefined || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    navigator.clipboard.writeText(entryText).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      },
      () => {},
    );
  };

  return (
    <div
      data-slot="trade-plan-scenario"
      data-side={scenario.side}
      data-layout={wide ? "wide" : "split"}
      className={cn(
        "min-w-0 bg-card px-3.5 py-2.5 text-xs transition-colors",
        wide && "col-span-full",
        highlighted && (
          scenario.side === "BUY"
            ? "bg-bull/[0.04] ring-1 ring-inset ring-bull/45"
            : "bg-bear/[0.04] ring-1 ring-inset ring-bear/45"
        ),
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-border/45 pb-2">
        <div className="inline-flex min-w-0 items-center gap-2">
          <DirectionBadge type={scenario.side} size="xs" />
          {scenario.label ? (
            <span className="truncate font-sans text-xs font-medium text-muted-foreground">
              {scenario.label}
            </span>
          ) : null}
        </div>
        {rrText ? (
          <Badge variant="outline" size="sm" className="h-5 shrink-0 px-2 font-mono text-micro tabular-nums">
            {rrText}
          </Badge>
        ) : null}
      </div>

      <dl
        className={cn(
          "grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-body tabular-nums",
          wide && "@[520px]/plan:grid-cols-4",
        )}
      >
        <div className="min-w-0">
          <dt className="font-sans text-micro leading-tight text-muted-foreground">Entry</dt>
          <dd className="mt-0.5 flex min-h-5 items-center gap-1 font-semibold text-foreground">
            <span>{entryText}</span>
            {scenario.entry !== undefined ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={handleCopyEntry}
                aria-label={isVi ? `Chép giá Entry ${entryText}` : `Copy entry price ${entryText}`}
                className="size-5 rounded text-muted-foreground hover:text-foreground"
              >
                {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
              </Button>
            ) : null}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="font-sans text-micro leading-tight text-muted-foreground">SL</dt>
          <dd className="mt-0.5 flex min-h-5 flex-wrap items-center gap-x-1 text-bear">
            <span className="font-semibold">{slText}</span>
            {metrics ? (
              <span className="text-xs font-normal text-muted-foreground">({metrics.distancePips}p)</span>
            ) : null}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="font-sans text-micro leading-tight text-muted-foreground">TP</dt>
          <dd className="mt-0.5 flex min-h-5 items-center font-semibold text-bull break-words">{tpText}</dd>
        </div>

        <div className="min-w-0">
          <dt className="font-sans text-micro leading-tight text-muted-foreground">
            Lot ({formatCompactBalance(balance)}
            {balanceIsDefault ? (isVi ? " mô phỏng" : " sim") : ""})
          </dt>
          <dd className="mt-0.5 flex min-h-5 flex-wrap items-center gap-x-1 font-semibold text-foreground">
            {metrics ? (
              <>
                <span>{metrics.lot.toFixed(2)}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  (${Math.round(metrics.actualRiskUsd)})
                </span>
              </>
            ) : (
              "—"
            )}
          </dd>
        </div>

        {scenario.invalidate ? (
          <div className="col-span-full flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-border/40 pt-2 text-xs">
            <dt className="shrink-0 font-sans text-muted-foreground">
              {isVi ? "Hủy kèo" : "Invalidate"}
            </dt>
            <dd className="min-w-0 font-sans text-foreground/90">{scenario.invalidate}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

export const TradePlanWidget: FC<SyntaxHighlighterProps> = memo(function TradePlanWidget({
  code,
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const spec = useMemo(() => parseTradePlanSpec(code), [code]);
  const [riskPct, setRiskPct] = useState<number>(() => spec?.defaultRiskPct ?? 1);
  const [userRiskTouched, setUserRiskTouched] = useState(false);
  const [focus, setFocus] = useState<FocusMode>("ALL");
  const [showSource, setShowSource] = useState(false);
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  if (!spec) {
    const trimmed = code.trim();
    const looksComplete = trimmed.startsWith("{") && trimmed.endsWith("}");
    if (looksComplete) {
      return (
        <details
          data-slot="trade-plan-invalid"
          className="my-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-body text-muted-foreground"
        >
          <summary className="cursor-pointer font-medium text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            {isVi ? "Không thể hiển thị thẻ kế hoạch (xem JSON gốc)" : "Could not render trade plan (view raw JSON)"}
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-muted/35 p-2.5 font-mono text-xs text-foreground">
            {trimmed}
          </pre>
        </details>
      );
    }
    return (
      <div
        data-slot="trade-plan-pending"
        className="my-3 rounded-xl border border-border bg-card px-3.5 py-3 text-body text-muted-foreground"
      >
        {isVi ? "Đang tạo kế hoạch giao dịch..." : "Building trade plan..."}
      </div>
    );
  }

  const activeRisk = userRiskTouched ? riskPct : spec.defaultRiskPct;
  const activeScenarios = spec.scenarios.filter((s) => s.side !== "WAIT");
  const waitScenarios = spec.scenarios.filter((s) => s.side === "WAIT");
  const hasBuy = activeScenarios.some((s) => s.side === "BUY" && s.entry !== undefined);
  const hasSell = activeScenarios.some((s) => s.side === "SELL" && s.entry !== undefined);
  const hasSizing = activeScenarios.length > 0;
  const hasMeta = Boolean(spec.range || spec.atr !== undefined);
  const conf = spec.confidence ? confidenceMeta(spec.confidence, isVi) : null;
  const showLadder = Boolean(computeLadderBounds(spec, focus));
  const showContext = Boolean(spec.sessionNote || spec.conflict || conf);
  const showControlsBand = Boolean(hasSizing || hasMeta || showLadder);

  return (
    <section
      data-slot="trade-plan-widget"
      data-symbol={spec.symbol}
      data-verdict={spec.verdict}
      aria-label={isVi ? `Kế hoạch giao dịch ${spec.symbol}` : `Trade plan ${spec.symbol}`}
      className="@container/plan my-2.5 overflow-hidden rounded-xl border border-border/80 bg-card text-foreground [overflow-wrap:anywhere]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/20 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-heading font-bold tracking-tight">
            {spec.symbol}
          </span>
          <Badge variant="outline" size="sm" className="h-5 px-2 font-mono text-micro">
            {spec.tf.toUpperCase()}
          </Badge>
          <Badge variant={verdictBadgeVariant(spec.verdict)} size="sm" className="h-5 px-2 font-mono text-micro">
            {spec.verdict}
          </Badge>
        </div>

        <div className="flex items-center gap-2.5">
          {spec.price !== undefined ? (
            <span className="font-mono text-heading font-semibold tabular-nums">
              {formatPlanPrice(spec.symbol, spec.price)}
            </span>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setShowSource((prev) => !prev)}
          >
            {showSource ? (
              <LayoutGridIcon aria-hidden="true" className="size-3.5" />
            ) : (
              <Code2Icon aria-hidden="true" className="size-3.5" />
            )}
            <span>{showSource ? "Widget" : isVi ? "JSON gốc" : "Raw JSON"}</span>
          </Button>
        </div>
      </div>

      {showSource ? (
        <pre className="overflow-x-auto bg-muted/15 p-3.5 font-mono text-xs leading-relaxed text-foreground">
          {code.trim()}
        </pre>
      ) : (
        <div>
          {showContext ? (
            <div className="space-y-1.5 border-b border-border/60 px-3.5 py-2.5 text-body">
              {spec.conflict || conf ? (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="min-w-0 font-sans font-medium leading-snug text-foreground">
                    {spec.conflict ?? (isVi ? "Đánh giá đa khung" : "Multi-timeframe read")}
                  </span>
                  {conf ? (
                    <span
                      data-slot="trade-plan-confidence"
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 font-sans text-xs font-medium",
                        conf.textClass,
                      )}
                    >
                      <span aria-hidden="true" className={cn("size-1.5 rounded-full", conf.dotClass)} />
                      {conf.label}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {spec.sessionNote ? (
                <p
                  role="status"
                  data-slot="trade-plan-warning"
                  className="flex items-start gap-2 font-sans text-xs leading-snug text-warn"
                >
                  <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  <span className="min-w-0">{spec.sessionNote}</span>
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Controls + Price Ladder in one compact band */}
          {showControlsBand ? (
            <div className="space-y-2 border-b border-border/60 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {hasBuy && hasSell ? (
                  <Tabs
                    variant="segmented"
                    value={focus}
                    onValueChange={(next) => {
                      if (next === "ALL" || next === "SELL" || next === "BUY") {
                        setFocus(next);
                      }
                    }}
                    className="shrink-0 gap-0"
                  >
                    <Tabs.List
                      aria-label={isVi ? "Lọc kịch bản" : "Filter scenarios"}
                      className="grid w-full grid-cols-3 @[460px]/plan:w-auto"
                    >
                      {(["ALL", "SELL", "BUY"] as const).map((mode) => (
                        <Tabs.Trigger
                          key={mode}
                          value={mode}
                          className="h-7 px-3 font-sans text-xs font-medium"
                        >
                          {mode === "ALL" ? (isVi ? "Cả 2" : "Both") : mode}
                        </Tabs.Trigger>
                      ))}
                    </Tabs.List>
                  </Tabs>
                ) : hasSizing ? (
                  <span className="font-sans text-xs font-medium text-muted-foreground">
                    {isVi ? "Tính lại Lot" : "Risk sizing"}
                  </span>
                ) : null}

                {hasMeta ? (
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums text-muted-foreground">
                    {spec.range ? (
                      <span>
                        {isVi ? "Biên" : "Range"} {formatPlanPrice(spec.symbol, spec.range[0])}–{formatPlanPrice(spec.symbol, spec.range[1])}
                      </span>
                    ) : null}
                    {spec.atr !== undefined ? (
                      <Badge variant="outline" size="sm" className="h-5 px-2 font-mono text-micro tabular-nums">
                        ATR {spec.atr}
                      </Badge>
                    ) : null}
                  </div>
                ) : null}

                {hasSizing ? (
                  <div className="w-full min-w-[170px] @[520px]/plan:ml-auto @[520px]/plan:max-w-[260px] @[520px]/plan:flex-1">
                    <Slider
                      variant="fill"
                      color="primary"
                      size="sm"
                      label={isVi ? "Rủi ro" : "Risk"}
                      min={0.25}
                      max={2.5}
                      step={0.25}
                      value={activeRisk}
                      format={(v) => `${v.toFixed(2)}%`}
                      onValueChange={(next) => {
                        setUserRiskTouched(true);
                        setRiskPct(next);
                      }}
                    />
                  </div>
                ) : null}
              </div>

              <TradePlanLadder spec={spec} focus={focus} isVi={isVi} />
            </div>
          ) : null}

          {/* Flush hairline scenario grid — never leaves an orphan empty half-cell */}
          <div className="grid gap-px bg-border/70 @[480px]/plan:grid-cols-2">
            {activeScenarios.map((scenario, idx) => {
              const isOddLast = activeScenarios.length % 2 === 1 && idx === activeScenarios.length - 1;
              return (
                <ScenarioCard
                  key={`${scenario.side}-${idx}`}
                  symbol={spec.symbol}
                  balance={spec.balance}
                  balanceIsDefault={spec.balanceIsDefault}
                  riskPct={activeRisk}
                  scenario={scenario}
                  highlighted={focus !== "ALL" && focus === scenario.side}
                  wide={isOddLast}
                  isVi={isVi}
                />
              );
            })}
            {waitScenarios.map((scenario, idx) => (
              <ScenarioCard
                key={`WAIT-${idx}`}
                symbol={spec.symbol}
                balance={spec.balance}
                balanceIsDefault={spec.balanceIsDefault}
                riskPct={activeRisk}
                scenario={scenario}
                highlighted={false}
                isVi={isVi}
              />
            ))}
          </div>

          {/* Compact trigger checklist band */}
          {spec.triggers.length > 0 ? (
            <div className="space-y-1.5 border-t border-border/60 bg-muted/10 px-3.5 py-2.5">
              <div className="font-sans text-micro font-semibold uppercase tracking-wide text-muted-foreground">
                {isVi ? "Điều kiện kích hoạt" : "Trigger checklist"}
              </div>
              <ul className="space-y-1.5">
                {spec.triggers.map((item, idx) => {
                  const isChecked = Boolean(checked[idx]);
                  return (
                    <li key={idx}>
                      <label className="flex cursor-pointer items-start gap-2.5 text-body leading-snug">
                        <span className="mt-0.5 shrink-0">
                          <Checkbox
                            size="sm"
                            checked={isChecked}
                            onCheckedChange={(val) =>
                              setChecked((prev) => ({ ...prev, [idx]: Boolean(val) }))
                            }
                            label={item.text}
                          />
                        </span>
                        <span
                          className={cn(
                            isChecked ? "text-muted-foreground line-through" : "text-foreground/95",
                          )}
                        >
                          {item.side ? (
                            <span
                              className={cn(
                                "mr-1.5 font-mono text-xs font-semibold",
                                item.side === "BUY"
                                  ? "text-bull"
                                  : item.side === "SELL"
                                    ? "text-bear"
                                    : item.side === "RISK"
                                      ? "text-warn"
                                      : "text-foreground",
                              )}
                            >
                              {item.side}
                            </span>
                          ) : null}
                          {item.text}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
});
