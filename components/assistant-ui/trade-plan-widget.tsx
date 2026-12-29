"use client";

import type { SyntaxHighlighterProps } from "@assistant-ui/react-streamdown";
import { CheckIcon, Code2Icon, CopyIcon, LayoutGridIcon } from "lucide-react";
import { type FC, memo, useMemo, useState } from "react";
import { Alert } from "@/components/panelui/alert";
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
      variant: "success" as const,
    };
  }
  if (confidence === "medium") {
    return {
      label: isVi ? "Tin cậy TB" : "MEDIUM confidence",
      variant: "warning" as const,
    };
  }
  return {
    label: isVi ? "Tin cậy THẤP" : "LOW confidence",
    variant: "destructive" as const,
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

  return (
    <div
      data-slot="trade-plan-ladder"
      className="space-y-2 border-y border-border/55 py-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-micro">
        <span className="font-sans font-medium text-muted-foreground">
          {isVi ? "Thang giá" : "Price ladder"}{" "}
          <span className="font-mono tabular-nums text-foreground/85">
            {formatPlanPrice(spec.symbol, bounds.min)} – {formatPlanPrice(spec.symbol, bounds.max)}
          </span>
        </span>
        {spec.atr !== undefined ? (
          <Badge variant="outline" size="sm" className="font-mono tabular-nums text-micro h-4.5 px-1.5">
            ATR {spec.atr}
          </Badge>
        ) : null}
      </div>

      {/* Dedicated track space with generous top margin so price pill never collides with labels */}
      <div className="relative mt-1 h-10 select-none" aria-hidden="true">
        <div className="absolute inset-x-0 top-6 h-1.5 rounded-full bg-border/65" />

        {spec.range ? (
          <div
            className="absolute top-6 h-1.5 rounded-full bg-foreground/20"
            style={{
              left: `${pct(spec.range[0])}%`,
              width: `${Math.max(1, pct(spec.range[1]) - pct(spec.range[0]))}%`,
            }}
          />
        ) : null}

        {showBuy && buyScenario?.entry !== undefined && buyScenario.sl !== undefined ? (
          <div
            className="absolute top-[20px] h-3.5 rounded-sm border border-bull/70 bg-bull/25"
            style={{
              left: `${Math.min(pct(buyScenario.entry), pct(buyScenario.sl))}%`,
              width: `${Math.max(1.5, Math.abs(pct(buyScenario.entry) - pct(buyScenario.sl)))}%`,
            }}
          />
        ) : null}

        {showSell && sellScenario?.entry !== undefined && sellScenario.sl !== undefined ? (
          <div
            className="absolute top-[20px] h-3.5 rounded-sm border border-bear/70 bg-bear/25"
            style={{
              left: `${Math.min(pct(sellScenario.entry), pct(sellScenario.sl))}%`,
              width: `${Math.max(1.5, Math.abs(pct(sellScenario.entry) - pct(sellScenario.sl)))}%`,
            }}
          />
        ) : null}

        {spec.price !== undefined ? (
          <div
            className="absolute top-4 h-6 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
            style={{ left: `${pct(spec.price)}%` }}
          >
            <div className="absolute -top-4.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 font-mono text-micro leading-none font-semibold tabular-nums text-background">
              {formatPlanPrice(spec.symbol, spec.price)}
            </div>
          </div>
        ) : null}
      </div>

      {/* Clean non-overlapping semantic legend row */}
      <div className="grid gap-1 font-mono text-micro tabular-nums text-muted-foreground pt-0.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {buyScenario?.entry !== undefined ? (
            <span className={cn("inline-flex items-center gap-1.5", showBuy ? "text-bull" : "opacity-60")}>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bull shrink-0" />
              <span>
                BUY {formatPlanPrice(spec.symbol, buyScenario.entry)} / SL {formatPlanPrice(spec.symbol, buyScenario.sl!)}
              </span>
            </span>
          ) : null}
          {sellScenario?.entry !== undefined ? (
            <span className={cn("inline-flex items-center gap-1.5", showSell ? "text-bear" : "opacity-60")}>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bear shrink-0" />
              <span>
                SELL {formatPlanPrice(spec.symbol, sellScenario.entry)} / SL {formatPlanPrice(spec.symbol, sellScenario.sl!)}
              </span>
            </span>
          ) : null}
        </div>
        {spec.range ? (
          <span className="text-muted-foreground/80">
            {isVi ? "Biên" : "Range"} {formatPlanPrice(spec.symbol, spec.range[0])}–{formatPlanPrice(spec.symbol, spec.range[1])}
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
  isVi,
}: {
  symbol: string;
  balance: number;
  balanceIsDefault?: boolean;
  riskPct: number;
  scenario: TradePlanScenario;
  highlighted: boolean;
  isVi: boolean;
}) {
  const [copied, setCopied] = useState(false);

  if (scenario.side === "WAIT") {
    return (
      <div className="col-span-full flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl border border-border/60 bg-muted/25 px-3 py-2 text-caption">
        <Badge variant="secondary" size="sm" className="font-mono text-micro">
          WAIT
        </Badge>
        <span className="text-muted-foreground leading-snug">
          {scenario.note || scenario.invalidate || (isVi ? "Đứng ngoài chờ xác nhận" : "Stand aside for confirmation")}
        </span>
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
      className={cn(
        "min-w-0 rounded-xl border bg-muted/20 dark:bg-white/[0.02] p-3 text-caption transition-colors",
        highlighted
          ? scenario.side === "BUY"
            ? "border-bull/55 bg-bull/5"
            : "border-bear/55 bg-bear/5"
          : "border-border/65",
      )}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-border/50 pb-2">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <DirectionBadge type={scenario.side} size="xs" />
          {scenario.label ? (
            <span className="truncate font-sans text-micro font-medium text-muted-foreground">
              {scenario.label}
            </span>
          ) : null}
        </div>
        {rrText ? (
          <Badge variant="outline" size="sm" className="font-mono tabular-nums text-micro h-4.5 px-1.5 shrink-0">
            {rrText}
          </Badge>
        ) : null}
      </div>

      <dl className="grid gap-1.5 text-micro font-mono tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <dt className="font-sans text-muted-foreground">Entry</dt>
          <dd className="flex items-center gap-1 font-semibold text-foreground">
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
                {copied ? <CheckIcon className="size-3 text-bull" /> : <CopyIcon className="size-3" />}
              </Button>
            ) : null}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-sans text-muted-foreground">SL</dt>
          <dd className="text-right text-bear">
            <span className="font-semibold">{slText}</span>
            {metrics ? (
              <span className="ml-1 text-muted-foreground">({metrics.distancePips}p)</span>
            ) : null}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-sans text-muted-foreground">TP</dt>
          <dd className="text-right font-semibold text-bull">{tpText}</dd>
        </div>

        <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-border/40">
          <dt className="font-sans text-muted-foreground">
            Lot ({formatCompactBalance(balance)}
            {balanceIsDefault ? (isVi ? " mô phỏng" : " sim") : ""})
          </dt>
          <dd className="text-right font-semibold text-foreground">
            {metrics ? (
              <>
                {metrics.lot.toFixed(2)}
                <span className="ml-1 font-normal text-muted-foreground">
                  (${Math.round(metrics.actualRiskUsd)})
                </span>
              </>
            ) : (
              "—"
            )}
          </dd>
        </div>

        {scenario.invalidate ? (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="font-sans text-muted-foreground">
              {isVi ? "Hủy kèo" : "Invalidate"}
            </dt>
            <dd className="text-right font-sans text-muted-foreground">{scenario.invalidate}</dd>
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
          className="my-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-caption text-muted-foreground"
        >
          <summary className="cursor-pointer font-medium text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            {isVi ? "Không thể hiển thị thẻ kế hoạch (xem JSON gốc)" : "Could not render trade plan (view raw JSON)"}
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-muted/35 p-2.5 font-mono text-micro text-foreground">
            {trimmed}
          </pre>
        </details>
      );
    }
    return (
      <div
        data-slot="trade-plan-pending"
        className="my-3 rounded-xl border border-border bg-card px-3.5 py-3 text-caption text-muted-foreground"
      >
        {isVi ? "Đang tạo kế hoạch giao dịch..." : "Building trade plan..."}
      </div>
    );
  }

  const activeRisk = userRiskTouched ? riskPct : spec.defaultRiskPct;
  const hasBuy = spec.scenarios.some((s) => s.side === "BUY" && s.entry !== undefined);
  const hasSell = spec.scenarios.some((s) => s.side === "SELL" && s.entry !== undefined);
  const conf = spec.confidence ? confidenceMeta(spec.confidence, isVi) : null;

  return (
    <section
      data-slot="trade-plan-widget"
      data-symbol={spec.symbol}
      data-verdict={spec.verdict}
      aria-label={isVi ? `Kế hoạch giao dịch ${spec.symbol}` : `Trade plan ${spec.symbol}`}
      className="@container/plan my-3 overflow-hidden rounded-2xl border border-border/75 bg-card text-foreground [overflow-wrap:anywhere]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/20 px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-body font-bold tracking-tight">
            {spec.symbol}
          </span>
          <Badge variant="outline" size="sm" className="font-mono text-micro h-4.5 px-1.5">
            {spec.tf.toUpperCase()}
          </Badge>
          <Badge variant={verdictBadgeVariant(spec.verdict)} size="sm" className="font-mono text-micro h-4.5 px-1.5">
            {spec.verdict}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          {spec.price !== undefined ? (
            <span className="font-mono text-body font-semibold tabular-nums">
              {formatPlanPrice(spec.symbol, spec.price)}
            </span>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-6 gap-1 px-2 text-micro text-muted-foreground hover:text-foreground"
            onClick={() => setShowSource((prev) => !prev)}
          >
            {showSource ? (
              <LayoutGridIcon aria-hidden="true" className="size-3" />
            ) : (
              <Code2Icon aria-hidden="true" className="size-3" />
            )}
            <span>{showSource ? "Widget" : isVi ? "JSON gốc" : "Raw JSON"}</span>
          </Button>
        </div>
      </div>

      {showSource ? (
        <pre className="overflow-x-auto bg-muted/15 p-3.5 font-mono text-micro leading-relaxed text-foreground">
          {code.trim()}
        </pre>
      ) : (
        <div className="space-y-3 p-3.5">
          {spec.sessionNote ? (
            <Alert tone="warning" variant="plain">
              <Alert.Icon />
              <Alert.Description className="text-micro leading-snug">
                {spec.sessionNote}
              </Alert.Description>
            </Alert>
          ) : null}

          {spec.conflict || conf ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/55 bg-muted/25 dark:bg-white/[0.02] px-3 py-2 text-micro">
              <span className="min-w-0 font-sans font-medium leading-snug text-foreground/90">
                {spec.conflict ?? (isVi ? "Đánh giá đa khung" : "Multi-timeframe read")}
              </span>
              {conf ? (
                <Badge variant={conf.variant} size="sm" className="shrink-0 font-sans text-micro">
                  {conf.label}
                </Badge>
              ) : null}
            </div>
          ) : null}

          {/* Controls row: native PanelUI segmented Tabs + fill Slider */}
          <div className="flex flex-col gap-2 @[460px]/plan:flex-row @[460px]/plan:items-center @[460px]/plan:justify-between">
            {hasBuy && hasSell ? (
              <Tabs
                variant="segmented"
                value={focus}
                onValueChange={(next) => {
                  if (next === "ALL" || next === "SELL" || next === "BUY") {
                    setFocus(next);
                  }
                }}
                className="gap-0 shrink-0"
              >
                <Tabs.List
                  aria-label={isVi ? "Lọc kịch bản" : "Filter scenarios"}
                  className="grid w-full @[460px]/plan:w-auto grid-cols-3 rounded-xl p-0.5"
                >
                  {(["ALL", "SELL", "BUY"] as const).map((mode) => (
                    <Tabs.Trigger
                      key={mode}
                      value={mode}
                      className="h-6 rounded-lg px-2.5 font-sans text-micro font-medium"
                    >
                      {mode === "ALL" ? (isVi ? "Cả 2" : "Both") : mode}
                    </Tabs.Trigger>
                  ))}
                </Tabs.List>
              </Tabs>
            ) : (
              <span className="font-sans text-micro font-medium text-muted-foreground">
                {isVi ? "Tính lại Lot theo rủi ro" : "Live risk sizing"}
              </span>
            )}

            <div className="min-w-0 flex-1 @[460px]/plan:max-w-[210px]">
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
          </div>

          {/* Horizontal price ladder */}
          <TradePlanLadder spec={spec} focus={focus} isVi={isVi} />

          {/* Scenario cards */}
          <div className="grid gap-2.5 @[480px]/plan:grid-cols-2">
            {spec.scenarios.map((scenario, idx) => (
              <ScenarioCard
                key={`${scenario.side}-${idx}`}
                symbol={spec.symbol}
                balance={spec.balance}
                balanceIsDefault={spec.balanceIsDefault}
                riskPct={activeRisk}
                scenario={scenario}
                highlighted={focus !== "ALL" && focus === scenario.side}
                isVi={isVi}
              />
            ))}
          </div>

          {/* Interactive trigger checklist using PanelUI Checkbox */}
          {spec.triggers.length > 0 ? (
            <div className="space-y-2 border-t border-border/55 pt-2.5">
              <div className="font-sans text-micro font-semibold text-foreground">
                {isVi ? "Điều kiện kích hoạt" : "Trigger checklist"}
              </div>
              <ul className="space-y-1.5">
                {spec.triggers.map((item, idx) => {
                  const isChecked = Boolean(checked[idx]);
                  return (
                    <li key={idx}>
                      <label className="flex cursor-pointer items-start gap-2.5 text-micro leading-relaxed">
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
                            isChecked ? "text-muted-foreground line-through" : "text-foreground/90",
                          )}
                        >
                          {item.side ? (
                            <span
                              className={cn(
                                "mr-1.5 font-mono font-semibold",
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
