"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  BookOpenCheckIcon,
  CalculatorIcon,
  ClipboardCheckIcon,
  LayersIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PlaybookFunnelView } from "./playbook/playbook-funnel-view";
import { PlaybookScorecardView } from "./playbook/playbook-scorecard-view";
import { PlaybookSizingView } from "./playbook/playbook-sizing-view";
import { PlaybookAuditView } from "./playbook/playbook-audit-view";
import { EmptyState } from "./empty-state";
import { Badge } from "@/components/panelui/badge";
import { Breadcrumb } from "@/components/panelui/breadcrumb";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { NavigationMenu } from "@/components/panelui/navigation-menu";
import { Progress, type ProgressSegment } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";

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

const SUB_PAGES: Array<{
  id: PlaybookTab;
  vi: string;
  en: string;
  icon: typeof LayersIcon;
}> = [
    { id: "funnel", vi: "8 Bước Thực Chiến", en: "8-Step Funnel", icon: LayersIcon },
    { id: "scorecard", vi: "Scorecard A+", en: "A+ Scorecard", icon: ClipboardCheckIcon },
    { id: "sizing", vi: "Lot & Anti-DCA", en: "Sizing & Anti-DCA", icon: CalculatorIcon },
    { id: "audit", vi: "Audit 100 Lệnh", en: "100-Trade Audit", icon: BarChart3Icon },
  ];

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

  const pushSearch = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(location.searchStr);
      for (const [key, value] of Object.entries(patch)) {
        if (value == null || value === "") next.delete(key);
        else next.set(key, value);
      }
      navigate({
        to: "/model-lab",
        search: Object.fromEntries(next.entries()),
      });
    },
    [location.searchStr, navigate],
  );

  const handleTabChange = useCallback(
    (nextTab: PlaybookTab) => {
      pushSearch({ tab: nextTab === "funnel" ? null : nextTab });
    },
    [pushSearch],
  );

  const pairId = TIMEFRAME_PAIRS.find((pair) => pair.htf === htf && pair.ltf === timeframe)?.id ?? "h4-m15";
  const verdict = report?.topVerdict;

  const scoreSegments = useMemo<ProgressSegment[]>(() => {
    const items = report?.stage6Scorecard.scorecard.items ?? [];
    if (!items.length) return [];
    const totalMax = items.reduce((sum, item) => sum + item.maxScore, 0) || 9;
    return items.map((item) => ({
      value: (item.score / totalMax) * 100,
      color: item.score >= item.maxScore ? "success" : item.score > 0 ? "warning" : "muted",
      label: isVi ? item.nameVi : item.name,
    }));
  }, [isVi, report]);

  const stanceBadge = verdict
    ? verdict.stance === "buy"
      ? { variant: "success" as const, label: isVi ? "CANH MUA" : "BUY BIAS" }
      : verdict.stance === "sell"
        ? { variant: "destructive" as const, label: isVi ? "CANH BÁN" : "SELL BIAS" }
        : { variant: "warning" as const, label: isVi ? "ĐỨNG NGOÀI" : "WAIT" }
    : null;

  const activeTab: PlaybookTab =
    tab === "scorecard" || tab === "sizing" || tab === "audit" ? tab : "funnel";
  const activeSubPage = SUB_PAGES.find((item) => item.id === activeTab) ?? SUB_PAGES[0];

  return (
    <div
      data-testid="playbook-page"
      className="flex flex-col flex-1 min-h-0 w-full lg:h-full lg:overflow-hidden p-1.5 sm:p-2 gap-1.5"
    >
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden xl:flex size-6 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/12 text-primary">
            <BookOpenCheckIcon className="size-3.5" aria-hidden="true" />
          </div>
          <Breadcrumb size="sm" aria-label={isVi ? "Đường dẫn Playbook" : "Playbook breadcrumb"}>
            <Breadcrumb.List>
              <Breadcrumb.Item>
                <Breadcrumb.Link
                  href="/model-lab"
                  onClick={(event) => {
                    event.preventDefault();
                    handleTabChange("funnel");
                  }}
                  title={
                    isVi
                      ? "Phễu tám tầng trên nến đã đóng: cấu trúc, vùng giá, điểm A+ và lot."
                      : "Eight-stage funnel on closed bars: structure, location, A+ score, and size."
                  }
                >
                  <h1 className="inline text-xs font-semibold tracking-tight text-foreground">
                    {isVi ? "Playbook Price Action 2026" : "Price Action Playbook 2026"}
                  </h1>
                </Breadcrumb.Link>
              </Breadcrumb.Item>
              <Breadcrumb.Item>
                <Breadcrumb.Page className="text-xs font-medium">
                  {isVi ? activeSubPage.vi : activeSubPage.en}
                </Breadcrumb.Page>
              </Breadcrumb.Item>
              <Breadcrumb.Item className="hidden sm:inline-flex">
                <Badge variant="outline" size="sm" className="font-mono text-[10px]">
                  {symbol} · {htf.toUpperCase()}→{timeframe.toUpperCase()}
                </Badge>
              </Breadcrumb.Item>
            </Breadcrumb.List>
          </Breadcrumb>
        </div>

        <div className="flex flex-wrap items-center gap-1 max-w-full">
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
          <ControlGroup label={isVi ? "Vào" : "Entry"}>
            {MODELS.map((model) => (
              <Choice key={model.id} active={executionModel === model.id} onClick={() => pushSearch({ model: model.id })}>
                {isVi ? model.vi : model.en}
              </Choice>
            ))}
          </ControlGroup>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => void load()}
            disabled={loading}
            aria-label={isVi ? "Tải lại nến" : "Reload bars"}
            title={isVi ? "Tải lại nến" : "Reload bars"}
            className="size-11 pointer-fine:size-7 text-muted-foreground hover:not-disabled:text-foreground touch-manipulation"
          >
            <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} aria-hidden="true" />
          </Button>
        </div>
      </header>

      <NavigationMenu
        variant="bar"
        openOn="press"
        aria-label={isVi ? "Trang con Playbook" : "Playbook sub-pages"}
        className="shrink-0"
        barClassName="min-h-9 rounded-xl border border-border bg-card/80 px-1.5 py-1 shadow-none ring-0"
      >
        <NavigationMenu.List className="flex-wrap gap-0.5">
          {SUB_PAGES.map((page) => {
            const Icon = page.icon;
            const href = page.id === "funnel" ? "/model-lab" : `/model-lab?tab=${page.id}`;
            return (
              <NavigationMenu.Item key={page.id}>
                <NavigationMenu.Link
                  href={href}
                  active={activeTab === page.id}
                  icon={<Icon className="size-3.5" aria-hidden="true" />}
                  onClick={(event) => {
                    event.preventDefault();
                    handleTabChange(page.id);
                  }}
                  className="h-7 px-2.5 text-xs"
                >
                  {isVi ? page.vi : page.en}
                </NavigationMenu.Link>
              </NavigationMenu.Item>
            );
          })}

          <NavigationMenu.Item value="account-risk">
            <NavigationMenu.Trigger
              icon={<SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />}
              className="h-7 px-2.5 text-xs font-mono"
            >
              {accountBalance / 1000}k · {riskPercent.toFixed(2)}%
            </NavigationMenu.Trigger>
            <NavigationMenu.Content className="w-[21rem] p-3">
              <NavigationMenu.Group label={isVi ? "Cấu hình vốn & rủi ro" : "Account & risk profile"}>
                <NavigationMenu.Setting label={isVi ? "Số dư" : "Balance"}>
                  <NavigationMenu.Options
                    aria-label={isVi ? "Số dư tài khoản" : "Account balance"}
                    value={String(accountBalance)}
                    onValueChange={(value) => pushSearch({ balance: String(value) })}
                  >
                    {BALANCES.map((balance) => (
                      <NavigationMenu.Option key={balance} value={String(balance)} className="font-mono text-[11px]">
                        {balance / 1000}k
                      </NavigationMenu.Option>
                    ))}
                  </NavigationMenu.Options>
                </NavigationMenu.Setting>
                <NavigationMenu.Separator />
                <NavigationMenu.Setting label={isVi ? "Rủi ro" : "Risk"}>
                  <NavigationMenu.Options
                    aria-label={isVi ? "Rủi ro mỗi lệnh" : "Risk per trade"}
                    value={String(riskPercent)}
                    onValueChange={(value) => pushSearch({ risk: String(value) })}
                  >
                    {RISKS.map((risk) => (
                      <NavigationMenu.Option key={risk} value={String(risk)} className="font-mono text-[11px]">
                        {risk.toFixed(2)}%
                      </NavigationMenu.Option>
                    ))}
                  </NavigationMenu.Options>
                </NavigationMenu.Setting>
              </NavigationMenu.Group>
              <NavigationMenu.Footer>
                <span className="text-[11px] text-muted-foreground">
                  {isVi ? "Chuẩn Playbook: 0.25% đến 0.50% mỗi lệnh" : "Playbook standard: 0.25% to 0.50% per trade"}
                </span>
              </NavigationMenu.Footer>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>

        <NavigationMenu.Actions className="hidden md:flex items-center gap-1.5 pe-1">
          <Badge variant="secondary" size="sm" className="font-mono text-[10px]">
            {isVi ? "Vốn" : "Bal"} {accountBalance.toLocaleString("en-US")}
          </Badge>
          <Badge variant="outline" size="sm" className="font-mono text-[10px]">
            {isVi ? "Rủi ro" : "Risk"} {riskPercent.toFixed(2)}%
          </Badge>
        </NavigationMenu.Actions>
      </NavigationMenu>

      {loading && !report ? (
        <Frame variant="band" className="shrink-0">
          <Frame.Header>
            <Frame.Title>{isVi ? "Đang đọc nến và chấm điểm..." : "Reading bars and scoring the setup..."}</Frame.Title>
            <Frame.Description>
              {isVi
                ? `Đang tổng hợp dữ liệu ${symbol} (${htf.toUpperCase()} → ${timeframe.toUpperCase()}) trên nến đã đóng.`
                : `Evaluating ${symbol} (${htf.toUpperCase()} → ${timeframe.toUpperCase()}) on closed bars.`}
            </Frame.Description>
          </Frame.Header>
          <Frame.Panel className="p-4">
            <Progress
              indeterminate
              size="sm"
              color="primary"
              aria-label={isVi ? "Đang tải báo cáo Playbook" : "Loading Playbook report"}
            />
          </Frame.Panel>
        </Frame>
      ) : null}

      {error ? (
        <Frame role="alert" className="shrink-0 border-bear/40">
          <Frame.Panel>
            <Frame.Row>
              <Frame.Media className="text-bear">
                <AlertTriangleIcon className="size-4" aria-hidden="true" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title>{isVi ? "Không thể tải dữ liệu Playbook" : "Unable to load Playbook report"}</Frame.Title>
                <Frame.Description className="whitespace-normal text-bear">{error}</Frame.Description>
              </Frame.Content>
              <Frame.Actions>
                <Button variant="outline" size="sm" onClick={() => void load()}>
                  {isVi ? "Thử lại" : "Retry"}
                </Button>
              </Frame.Actions>
            </Frame.Row>
          </Frame.Panel>
        </Frame>
      ) : null}

      {!loading && !error && !report ? (
        <EmptyState
          icon={BookOpenCheckIcon}
          title={isVi ? "Chưa có báo cáo Playbook" : "No Playbook report yet"}
          description={
            isVi
              ? "Tải lại nến để đánh giá 8 tầng cấu trúc, vùng giá và điểm A+."
              : "Reload closed bars to evaluate the 8-stage structure, POI, and A+ score."
          }
          action={
            <Button variant="default" size="sm" onClick={() => void load()}>
              {isVi ? "Tải lại nến" : "Reload bars"}
            </Button>
          }
          chatQuery={`Phân tích ${symbol} ${timeframe.toUpperCase()} theo Playbook 2026`}
        />
      ) : null}

      {verdict && report ? (
        <Card size="sm" as="section" className="shrink-0 rounded-xl shadow-none" data-testid="playbook-verdict">
          <div className="grid gap-2 px-3 py-1.5 lg:grid-cols-[minmax(0,1.25fr)_auto_13rem] lg:items-center">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                {stanceBadge ? (
                  <Badge variant={stanceBadge.variant} size="sm" dot={verdict.executable}>
                    {stanceBadge.label}
                  </Badge>
                ) : null}
                <h2 className="text-xs sm:text-sm font-semibold tracking-tight truncate">
                  {isVi ? verdict.verdictTitleVi : verdict.verdictTitleEn}
                </h2>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground truncate">
                {htf.toUpperCase()}{" "}
                {isVi ? report.stage1Structure.htfStructureLabelVi : report.stage1Structure.htfStructureLabelEn} ·{" "}
                {report.stage1Structure.zone === "discount"
                  ? "Discount"
                  : report.stage1Structure.zone === "premium"
                    ? "Premium"
                    : "EQ"}{" "}
                {report.stage1Structure.positionInRangePct.toFixed(0)}% ·{" "}
                {report.stage4Timing.activeKillzoneLabel ?? (isVi ? "Ngoài KZ" : "Outside KZ")}
              </p>
            </div>

            <Kpi.Group
              orientation="horizontal"
              className="grid grid-cols-3 gap-2 divide-x-0 sm:grid-cols-5 lg:flex lg:flex-row lg:gap-0 lg:divide-x lg:border-x lg:border-border/70 lg:px-3"
            >
              <TradeLevelKpi label="Entry" value={report.stage7Sizing.entryPrice} decimals={report.decimals} />
              <TradeLevelKpi label="SL" value={report.stage7Sizing.stopLoss} decimals={report.decimals} toneClass="text-bear" />
              <TradeLevelKpi label="TP1" value={report.stage7Sizing.takeProfit1} decimals={report.decimals} toneClass="text-bull" />
              <TradeLevelKpi label="TP2" value={report.stage7Sizing.takeProfit2} decimals={report.decimals} toneClass="text-bull" />
              <TradeLevelKpi label="Lot" value={report.stage7Sizing.recommendedLotSize} decimals={3} minDecimals={2} />
            </Kpi.Group>

            <div className="flex flex-col justify-center gap-1 rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Điểm A+" : "A+ score"}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    <RollingNumber value={verdict.totalScore} />
                    <span className="text-[11px] font-normal text-muted-foreground">/9</span>
                  </span>
                  <Badge variant={verdict.totalScore >= 7 ? "success" : "warning"} size="sm">
                    {verdict.totalScore >= 7 ? (isVi ? "Hạng A" : "Grade A") : (isVi ? "< A" : "< Grade A")}
                  </Badge>
                </div>
              </div>
              <Progress
                value={verdict.totalScore}
                maxValue={9}
                size="xs"
                segments={scoreSegments.length ? scoreSegments : undefined}
                aria-label={isVi ? "Điểm A+ theo 7 tiêu chí" : "A+ score across 7 criteria"}
              />
            </div>
          </div>
        </Card>
      ) : null}

      {report ? (
        <div
          data-testid="playbook-tab"
          data-tab={tab}
          className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col"
        >
          {tab === "scorecard" ? <PlaybookScorecardView report={report} isVi={isVi} /> : null}
          {tab === "sizing" ? <PlaybookSizingView report={report} isVi={isVi} /> : null}
          {tab === "audit" ? <PlaybookAuditView report={report} isVi={isVi} /> : null}
          {tab !== "scorecard" && tab !== "sizing" && tab !== "audit" ? (
            <PlaybookFunnelView report={report} isVi={isVi} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function TradeLevelKpi({
  label,
  value,
  decimals,
  minDecimals,
  toneClass,
}: {
  label: string;
  value: number;
  decimals: number;
  minDecimals?: number;
  toneClass?: string;
}) {
  return (
    <Kpi className="gap-0 lg:px-2.5 lg:first:ps-0 lg:last:pe-0">
      <Kpi.Title className="text-[10px] uppercase tracking-wider">{label}</Kpi.Title>
      <Kpi.Value className={cn("font-mono text-xs sm:text-[13px] font-semibold leading-tight", toneClass)}>
        <RollingNumber
          value={value}
          format={{
            minimumFractionDigits: minDecimals ?? decimals,
            maximumFractionDigits: decimals,
            useGrouping: false,
          }}
          duration={260}
        />
      </Kpi.Value>
    </Kpi>
  );
}

function ControlGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ButtonGroup
      aria-label={label}
      className="max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ButtonGroup.Text size="xs" className="hidden 2xl:flex h-auto px-1.5 text-[10px]">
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
      className="min-h-10 pointer-fine:min-h-0 pointer-fine:h-5.5 px-1.5 text-[11px] touch-manipulation"
    >
      {children}
    </Button>
  );
}
