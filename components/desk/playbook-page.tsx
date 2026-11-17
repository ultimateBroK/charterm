"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { BookOpenCheckIcon, RefreshCwIcon } from "lucide-react";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PlaybookFunnelView } from "./playbook/playbook-funnel-view";
import { PlaybookScorecardView } from "./playbook/playbook-scorecard-view";
import { PlaybookSizingView } from "./playbook/playbook-sizing-view";
import { PlaybookAuditView } from "./playbook/playbook-audit-view";
import { Kpi } from "@/components/panelui/kpi";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { formatPlaybookPrice } from "./playbook/format";

const SYMBOLS = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD"] as const;
const TIMEFRAME_PAIRS = [
  { id: "d1-h1", htf: "d1", ltf: "h1", label: "D1 → H1" },
  { id: "h4-m15", htf: "h4", ltf: "m15", label: "H4 → M15" },
  { id: "h1-m5", htf: "h1", ltf: "m5", label: "H1 → M5" },
] as const;
const MODELS: Array<{ id: ExecutionModel; vi: string; en: string }> = [
  { id: "limit_ce", vi: "Limit CE 50%", en: "Limit CE 50%" },
  { id: "confirmation", vi: "Xác nhận", en: "Confirmation" },
  { id: "retest", vi: "Retest", en: "Retest" },
];
const BALANCES = [10_000, 25_000, 50_000, 100_000] as const;
const RISKS = [0.25, 0.5] as const;

type PlaybookTab = "funnel" | "scorecard" | "sizing" | "audit";

export function PlaybookPage({ initialReport }: { initialReport?: PlaybookTelemetryReport }) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const tab = (searchParams.get("tab") || "funnel") as PlaybookTab;
  const symbol = (searchParams.get("symbol") || initialReport?.symbol || "XAUUSD").toUpperCase();
  const timeframe = (searchParams.get("tf") || initialReport?.timeframe || "m15").toLowerCase();
  const htf = (searchParams.get("htf") || initialReport?.htfTimeframe || "h4").toLowerCase();
  const executionModel = (searchParams.get("model") || initialReport?.executionModel || "limit_ce") as ExecutionModel;
  const accountBalance = Number(searchParams.get("balance") || initialReport?.accountBalance || 10_000);
  const requestedRisk = Number(searchParams.get("risk") || initialReport?.riskPercent || 0.5);
  const riskPercent = requestedRisk === 0.25 ? 0.25 : 0.5;

  const [report, setReport] = useState<PlaybookTelemetryReport | null>(initialReport ?? null);
  const [loading, setLoading] = useState(!initialReport);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        symbol,
        timeframe,
        htf,
        executionModel,
        accountBalance: String(accountBalance),
        riskPercent: String(riskPercent),
        bypassCache: "true",
      });
      const res = await fetch(`/api/desk/playbook?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error || "Playbook request failed");
      setReport(json.data as PlaybookTelemetryReport);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Playbook request failed");
    } finally {
      setLoading(false);
    }
  }, [accountBalance, executionModel, htf, riskPercent, symbol, timeframe]);

  useEffect(() => {
    if (initialReport) return;
    void load();
  }, [initialReport, load]);

  const pushSearch = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(location.searchStr);
    for (const [key, value] of Object.entries(patch)) {
      if (value == null || value === "") next.delete(key);
      else next.set(key, value);
    }
    navigate({
      to: "/model-lab",
      search: Object.fromEntries(next.entries()),
    });
  };

  const pairId = TIMEFRAME_PAIRS.find((pair) => pair.htf === htf && pair.ltf === timeframe)?.id ?? "h4-m15";
  const verdict = report?.topVerdict;

  return (
    <div data-testid="playbook-page" className="flex flex-col flex-1 min-h-0 w-full lg:overflow-hidden p-2 sm:p-2.5 gap-2.5">
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
            <BookOpenCheckIcon className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold tracking-tight">
              {isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"}
            </h1>
            <p className="text-[11px] text-muted-foreground">
              {isVi
                ? "Phễu tám tầng trên nến đã đóng: cấu trúc, vùng giá, điểm A+ và lot."
                : "Eight-stage funnel on closed bars: structure, location, A+ score, and size."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 max-w-full">
          <ControlGroup label={isVi ? "Cặp" : "Symbol"}>
            {SYMBOLS.map((item) => (
              <Choice key={item} active={symbol === item} onClick={() => pushSearch({ symbol: item })}>
                {item}
              </Choice>
            ))}
          </ControlGroup>
          <ControlGroup label={isVi ? "Khung" : "Frames"}>
            {TIMEFRAME_PAIRS.map((pair) => (
              <Choice
                key={pair.id}
                active={pairId === pair.id}
                onClick={() => pushSearch({ htf: pair.htf, tf: pair.ltf })}
              >
                {pair.label}
              </Choice>
            ))}
          </ControlGroup>
          <ControlGroup label={isVi ? "Vào lệnh" : "Entry"}>
            {MODELS.map((model) => (
              <Choice key={model.id} active={executionModel === model.id} onClick={() => pushSearch({ model: model.id })}>
                {isVi ? model.vi : model.en}
              </Choice>
            ))}
          </ControlGroup>
          <ControlGroup label={isVi ? "Vốn" : "Balance"}>
            {BALANCES.map((balance) => (
              <Choice key={balance} active={accountBalance === balance} onClick={() => pushSearch({ balance: String(balance) })}>
                {balance / 1000}k
              </Choice>
            ))}
          </ControlGroup>
          <ControlGroup label={isVi ? "Rủi ro" : "Risk"}>
            {RISKS.map((risk) => (
              <Choice key={risk} active={riskPercent === risk} onClick={() => pushSearch({ risk: String(risk) })}>
                {risk.toFixed(2)}%
              </Choice>
            ))}
          </ControlGroup>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => void load()}
            disabled={loading}
            aria-label={isVi ? "Tải lại nến" : "Reload bars"}
            className="size-11 pointer-fine:size-7 text-muted-foreground hover:not-disabled:text-foreground touch-manipulation"
            title={isVi ? "Tải lại nến" : "Reload bars"}
          >
            <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin space-y-2.5 pr-0.5">
      {loading && !report ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          {isVi ? "Đang đọc nến và chấm điểm..." : "Reading bars and scoring the setup..."}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-bear/40 bg-card p-3 text-sm text-bear">
          {error}
        </p>
      ) : null}
      {!loading && !error && !report ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          {isVi ? "Chưa có báo cáo. Tải lại nến." : "No report yet. Reload the bars."}
        </p>
      ) : null}

      {verdict && report ? (
        <section className="rounded-xl border border-border bg-card p-3" data-testid="playbook-verdict">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold">{isVi ? verdict.verdictTitleVi : verdict.verdictTitleEn}</h2>
              <p className="mt-1 max-w-xl text-xs text-muted-foreground">{isVi ? verdict.verdictSummaryVi : verdict.verdictSummaryEn}</p>
            </div>
            <Kpi className="w-full max-w-xs gap-1 sm:w-56">
              <Kpi.Header>
                <Kpi.Title className="text-[11px] uppercase tracking-wider">{isVi ? "Điểm A+" : "A+ score"}</Kpi.Title>
              </Kpi.Header>
              <Kpi.Content>
                <Kpi.Value className="text-2xl">
                  <RollingNumber value={verdict.totalScore} />
                  <span className="text-sm font-medium text-muted-foreground">/9</span>
                </Kpi.Value>
              </Kpi.Content>
              <Kpi.Progress
                value={verdict.totalScore}
                maxValue={9}
                color={verdict.totalScore >= 7 ? "success" : "warning"}
                label={verdict.totalScore >= 7 ? (isVi ? "Đạt ngưỡng A" : "Grade A") : (isVi ? "Dưới ngưỡng A" : "Below grade A")}
                showValueLabel
              />
            </Kpi>
          </div>
          <ol className="mt-2 grid gap-2 lg:grid-cols-3">
            <li className="text-xs"><span className="text-muted-foreground">1. </span>{isVi ? verdict.question1DirectionVi : verdict.question1DirectionEn}</li>
            <li className="text-xs"><span className="text-muted-foreground">2. </span>{isVi ? verdict.question2ZoneVi : verdict.question2ZoneEn}</li>
            <li className="text-xs"><span className="text-muted-foreground">3. </span>{isVi ? verdict.question3ActionVi : verdict.question3ActionEn}</li>
          </ol>
          <p className="mt-2 font-mono text-[11px] text-muted-foreground flex flex-wrap items-baseline gap-1">
            <span>Entry</span>
            <RollingNumber
              value={report.stage7Sizing.entryPrice}
              format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
              duration={280}
            />
            <span>· SL</span>
            <RollingNumber
              value={report.stage7Sizing.stopLoss}
              format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
              duration={280}
            />
            <span>· TP1</span>
            <RollingNumber
              value={report.stage7Sizing.takeProfit1}
              format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
              duration={280}
            />
            <span>· TP2</span>
            <RollingNumber
              value={report.stage7Sizing.takeProfit2}
              format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
              duration={280}
            />
            <span>· Lot</span>
            <RollingNumber
              value={report.stage7Sizing.recommendedLotSize}
              format={{ minimumFractionDigits: 2, maximumFractionDigits: 3, useGrouping: false }}
              duration={280}
            />
          </p>
        </section>
      ) : null}

      {report ? (
        <div data-testid="playbook-tab" data-tab={tab}>
          {tab === "scorecard" ? <PlaybookScorecardView report={report} isVi={isVi} /> : null}
          {tab === "sizing" ? <PlaybookSizingView report={report} isVi={isVi} /> : null}
          {tab === "audit" ? <PlaybookAuditView report={report} isVi={isVi} /> : null}
          {tab !== "scorecard" && tab !== "sizing" && tab !== "audit" ? <PlaybookFunnelView report={report} isVi={isVi} /> : null}
        </div>
      ) : null}
      </div>
    </div>
  );
}

function ControlGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ButtonGroup
      aria-label={label}
      className="max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ButtonGroup.Text size="xs" className="h-auto px-1.5 text-[10px]">
        {label}
      </ButtonGroup.Text>
      {children}
    </ButtonGroup>
  );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant="ghost"
      size="xs"
      aria-pressed={active}
      onClick={onClick}
      className="min-h-9 pointer-fine:min-h-0 pointer-fine:h-6 px-2 pointer-fine:px-1.5 text-[11px] touch-manipulation"
    >
      {children}
    </Button>
  );
}
