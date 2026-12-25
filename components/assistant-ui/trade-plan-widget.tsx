"use client";

import type { SyntaxHighlighterProps } from "@assistant-ui/react-streamdown";
import { CheckIcon, Code2Icon, CopyIcon, LayoutGridIcon } from "lucide-react";
import { type FC, memo, useMemo, useState } from "react";
import { Button } from "@/components/panelui/button";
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

function sideTone(side: TradePlanSide) {
  if (side === "BUY") return "text-bull";
  if (side === "SELL") return "text-bear";
  return "text-foreground";
}

function sideBadgeClass(side: TradePlanSide) {
  if (side === "BUY") return "border-bull/35 bg-bull/10 text-bull";
  if (side === "SELL") return "border-bear/35 bg-bear/10 text-bear";
  return "border-border bg-background text-foreground";
}

function confidenceMeta(confidence: TradePlanConfidence, isVi: boolean) {
  if (confidence === "high") {
    return { label: isVi ? "Tin cậy CAO" : "HIGH confidence", cls: "text-bull" };
  }
  if (confidence === "medium") {
    return { label: isVi ? "Tin cậy TRUNG BÌNH" : "MEDIUM confidence", cls: "text-warn" };
  }
  return { label: isVi ? "Tin cậy THẤP" : "LOW confidence", cls: "text-bear" };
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

  const buyScenario = spec.scenarios.find((s) => s.side === "BUY" && s.entry && s.sl);
  const sellScenario = spec.scenarios.find((s) => s.side === "SELL" && s.entry && s.sl);
  const showBuy = Boolean(buyScenario && (focus === "ALL" || focus === "BUY"));
  const showSell = Boolean(sellScenario && (focus === "ALL" || focus === "SELL"));

  return (
    <div
      data-slot="trade-plan-ladder"
      className="rounded-lg border border-border bg-background px-3 py-2.5"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">
          {isVi
            ? `Vị trí giá (${formatPlanPrice(spec.symbol, bounds.min)} – ${formatPlanPrice(spec.symbol, bounds.max)})`
            : `Price ladder (${formatPlanPrice(spec.symbol, bounds.min)} – ${formatPlanPrice(spec.symbol, bounds.max)})`}
        </span>
        {spec.atr !== undefined ? (
          <span className="font-mono tabular-nums">ATR {spec.atr}</span>
        ) : null}
      </div>

      <div className="relative h-12 select-none" aria-hidden>
        <div className="absolute inset-x-0 top-5 h-2 rounded-full bg-border/80" />

        {spec.range ? (
          <div
            className="absolute top-5 h-2 rounded-full bg-muted-foreground/25"
            style={{
              left: `${pct(spec.range[0])}%`,
              width: `${Math.max(1, pct(spec.range[1]) - pct(spec.range[0]))}%`,
            }}
          />
        ) : null}

        {showBuy && buyScenario?.entry !== undefined && buyScenario.sl !== undefined ? (
          <div
            className="absolute top-4 h-4 rounded-sm border border-bull/70 bg-bull/25"
            style={{
              left: `${Math.min(pct(buyScenario.entry), pct(buyScenario.sl))}%`,
              width: `${Math.max(1.5, Math.abs(pct(buyScenario.entry) - pct(buyScenario.sl)))}%`,
            }}
          />
        ) : null}

        {showSell && sellScenario?.entry !== undefined && sellScenario.sl !== undefined ? (
          <div
            className="absolute top-4 h-4 rounded-sm border border-bear/70 bg-bear/25"
            style={{
              left: `${Math.min(pct(sellScenario.entry), pct(sellScenario.sl))}%`,
              width: `${Math.max(1.5, Math.abs(pct(sellScenario.entry) - pct(sellScenario.sl)))}%`,
            }}
          />
        ) : null}

        {spec.price !== undefined ? (
          <div
            className="absolute top-2 h-8 w-0.5 bg-foreground"
            style={{ left: `${pct(spec.price)}%` }}
          >
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-background">
              {formatPlanPrice(spec.symbol, spec.price)}
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-muted-foreground">
        <span className={cn(showBuy ? "text-bull" : "opacity-50")}>
          {buyScenario?.entry !== undefined
            ? `BUY ${formatPlanPrice(spec.symbol, buyScenario.entry)} / SL ${formatPlanPrice(spec.symbol, buyScenario.sl!)}`
            : spec.range
              ? `Low ${formatPlanPrice(spec.symbol, spec.range[0])}`
              : ""}
        </span>
        {spec.range ? (
          <span>
            {isVi ? "Biên" : "Range"} {formatPlanPrice(spec.symbol, spec.range[0])}–{formatPlanPrice(spec.symbol, spec.range[1])}
          </span>
        ) : null}
        <span className={cn(showSell ? "text-bear" : "opacity-50")}>
          {sellScenario?.entry !== undefined
            ? `SELL ${formatPlanPrice(spec.symbol, sellScenario.entry)} / SL ${formatPlanPrice(spec.symbol, sellScenario.sl!)}`
            : spec.range
              ? `High ${formatPlanPrice(spec.symbol, spec.range[1])}`
              : ""}
        </span>
      </div>
    </div>
  );
}

function ScenarioCard({
  symbol,
  balance,
  riskPct,
  scenario,
  highlighted,
  isVi,
}: {
  symbol: string;
  balance: number;
  riskPct: number;
  scenario: TradePlanScenario;
  highlighted: boolean;
  isVi: boolean;
}) {
  const [copied, setCopied] = useState(false);

  if (scenario.side === "WAIT") {
    return (
      <div className="col-span-full flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border border-border bg-background px-3 py-2.5 text-xs">
        <span className="font-mono font-semibold text-foreground">WAIT</span>
        <span className="text-muted-foreground">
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
      ? scenario.tp.map((p) => formatPlanPrice(symbol, p)).join(" · ")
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
        "min-w-0 rounded-lg border bg-background p-3 text-xs transition-colors",
        highlighted
          ? scenario.side === "BUY"
            ? "border-bull/70"
            : "border-bear/70"
          : "border-border",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className={cn("font-mono font-semibold", sideTone(scenario.side))}>
          {scenario.label ? `${scenario.side} · ${scenario.label}` : scenario.side}
        </span>
        {rrText ? (
          <span className="font-mono tabular-nums text-muted-foreground">{rrText}</span>
        ) : null}
      </div>

      <dl className="grid gap-1.5 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <dt className="font-sans text-muted-foreground">Entry</dt>
          <dd className="flex items-center gap-1.5 font-semibold text-foreground">
            {scenario.entry !== undefined ? (
              <button
                type="button"
                onClick={handleCopyEntry}
                aria-label={isVi ? `Chép giá Entry ${entryText}` : `Copy entry price ${entryText}`}
                className="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
              >
                {copied ? <CheckIcon className="size-3.5 text-bull" /> : <CopyIcon className="size-3.5" />}
              </button>
            ) : null}
            <span>{entryText}</span>
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-sans text-muted-foreground">SL</dt>
          <dd className="text-right text-foreground">
            {slText}
            {metrics ? (
              <span className="ml-1.5 text-muted-foreground">
                ({metrics.distancePips}p)
              </span>
            ) : null}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-sans text-muted-foreground">TP</dt>
          <dd className="text-right text-foreground">{tpText}</dd>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-sans text-muted-foreground">
            Lot ({formatCompactBalance(balance)})
          </dt>
          <dd className="text-right font-semibold text-foreground">
            {metrics ? (
              <>
                {metrics.lot.toFixed(2)}
                <span className="ml-1.5 font-normal text-muted-foreground">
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
            <dd className="text-right text-muted-foreground">{scenario.invalidate}</dd>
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
          className="my-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs text-muted-foreground"
        >
          <summary className="cursor-pointer font-medium text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            {isVi ? "Không thể hiển thị thẻ kế hoạch · xem JSON gốc" : "Could not render trade plan · view raw JSON"}
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-background p-2.5 font-mono text-xs text-foreground">
            {trimmed}
          </pre>
        </details>
      );
    }
    return (
      <div
        data-slot="trade-plan-pending"
        className="my-3 rounded-xl border border-border bg-card px-3.5 py-3 text-xs text-muted-foreground"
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
      className="@container/plan my-3 overflow-hidden rounded-xl border border-border bg-card text-foreground [overflow-wrap:anywhere]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-mono text-xs @[480px]/plan:text-sm font-semibold">
            {spec.symbol} · {spec.tf}
          </span>
          <span
            className={cn(
              "rounded border px-1.5 py-0.5 font-mono text-xs font-semibold",
              sideBadgeClass(spec.verdict),
            )}
          >
            {spec.verdict}
          </span>
          {spec.sessionNote ? (
            <span className="rounded border border-warn/35 bg-warn/10 px-1.5 py-0.5 text-xs font-medium text-warn">
              {spec.sessionNote}
            </span>
          ) : null}
        </div>

        <div className="flex w-full items-center justify-between gap-2 @[480px]/plan:w-auto @[480px]/plan:justify-end">
          {spec.price !== undefined ? (
            <span className="font-mono text-sm font-semibold tabular-nums">
              {formatPlanPrice(spec.symbol, spec.price)}
            </span>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 gap-1.5 px-2 text-xs text-muted-foreground"
            onClick={() => setShowSource((prev) => !prev)}
          >
            {showSource ? (
              <LayoutGridIcon aria-hidden className="size-3.5" />
            ) : (
              <Code2Icon aria-hidden className="size-3.5" />
            )}
            {showSource ? "Widget" : isVi ? "JSON gốc" : "Raw JSON"}
          </Button>
        </div>
      </div>

      {showSource ? (
        <pre className="overflow-x-auto bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground">
          {code.trim()}
        </pre>
      ) : (
        <div className="space-y-3 p-3.5">
          {spec.conflict || conf ? (
            <div
              className={cn(
                "flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs",
                spec.conflict
                  ? "border-warn/35 bg-warn/10 text-foreground"
                  : "border-border bg-background text-muted-foreground",
              )}
            >
              <span className="min-w-0 font-medium">
                {spec.conflict ?? (isVi ? "Đánh giá đa khung" : "Multi-timeframe read")}
              </span>
              {conf ? (
                <span className={cn("shrink-0 font-mono font-semibold", conf.cls)}>
                  {conf.label}
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Controls row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {hasBuy && hasSell ? (
              <div
                className="flex items-center gap-0.5 rounded-lg border border-border bg-background p-0.5"
                role="group"
                aria-label={isVi ? "Lọc kịch bản" : "Filter scenarios"}
              >
                {(["ALL", "SELL", "BUY"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={focus === mode}
                    onClick={() => setFocus(mode)}
                    className={cn(
                      "min-h-8 rounded-md px-2.5 font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                      focus === mode
                        ? "bg-primary font-semibold text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {mode === "ALL" ? (isVi ? "Cả 2" : "Both") : mode}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-muted-foreground">
                {isVi ? "Tính lại Lot theo rủi ro" : "Live risk sizing"}
              </span>
            )}

            <label className="flex w-full items-center gap-2 font-mono text-xs text-muted-foreground @[440px]/plan:w-auto">
              <span className="shrink-0">{isVi ? "Rủi ro" : "Risk"}</span>
              <input
                type="range"
                min={0.25}
                max={2.5}
                step={0.25}
                value={activeRisk}
                aria-label={isVi ? "Phần trăm rủi ro mỗi lệnh" : "Risk percent per trade"}
                onChange={(e) => {
                  setUserRiskTouched(true);
                  setRiskPct(Number(e.target.value));
                }}
                className="min-w-0 flex-1 accent-primary focus-visible:outline-2 focus-visible:outline-primary @[440px]/plan:w-24 @[440px]/plan:flex-none"
              />
              <span className="w-12 shrink-0 text-right font-semibold tabular-nums text-foreground">
                {activeRisk.toFixed(2)}%
              </span>
            </label>
          </div>

          {/* Horizontal price ladder */}
          <TradePlanLadder spec={spec} focus={focus} isVi={isVi} />

          {/* Scenario cards */}
          <div className="grid gap-2.5 @[500px]/plan:grid-cols-2">
            {spec.scenarios.map((scenario, idx) => (
              <ScenarioCard
                key={`${scenario.side}-${idx}`}
                symbol={spec.symbol}
                balance={spec.balance}
                riskPct={activeRisk}
                scenario={scenario}
                highlighted={focus !== "ALL" && focus === scenario.side}
                isVi={isVi}
              />
            ))}
          </div>

          {/* Interactive trigger checklist */}
          {spec.triggers.length > 0 ? (
            <div className="space-y-2 rounded-lg border border-border bg-background p-3">
              <div className="text-xs font-semibold text-foreground">
                {isVi ? "Điều kiện kích hoạt" : "Trigger checklist"}
              </div>
              <ul className="space-y-1.5">
                {spec.triggers.map((item, idx) => {
                  const isChecked = Boolean(checked[idx]);
                  return (
                    <li key={idx}>
                      <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed">
                        <span className="relative mt-0.5 inline-flex size-4 shrink-0 items-center justify-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) =>
                              setChecked((prev) => ({ ...prev, [idx]: e.target.checked }))
                            }
                            className="peer size-4 appearance-none rounded border border-border bg-card transition-colors checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-primary"
                          />
                          <CheckIcon
                            aria-hidden
                            className="pointer-events-none absolute size-3 text-primary-foreground opacity-0 peer-checked:opacity-100"
                          />
                        </span>
                        <span
                          className={cn(
                            isChecked ? "text-muted-foreground line-through" : "text-foreground",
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
