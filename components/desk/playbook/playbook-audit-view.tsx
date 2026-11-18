"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import { SETUP_METADATA, type PriceActionSetupType } from "@/lib/signals/price-action-engine";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { FunnelChart, type FunnelDatum } from "@/components/panelui/funnel-chart";
import { Kpi } from "@/components/panelui/kpi";
import { MirrorAreaChart, type MirrorAreaChartDatum } from "@/components/panelui/mirror-area-chart";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Sheet } from "@/components/panelui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { cn } from "@/lib/utils";
import { formatPlaybookPrice } from "./format";

const SETUPS: Array<Exclude<PriceActionSetupType, "none">> = [
  "trend_pullback",
  "breakout_retest",
  "liquidity_sweep_reversal",
  "range_fade",
  "false_breakout",
  "smc_a_sequence",
];

export function PlaybookAuditView({
  report,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
}) {
  const audit = report.stage8Audit;
  const decimals = report.decimals;
  const [selectedTrade, setSelectedTrade] = useState<BacktestTrade | null>(null);

  const equityData = useMemo<AreaChartDatum[]>(
    () =>
      report.backtest.equityCurve.map((point, index) => ({
        step: `#${index + 1}`,
        balance: Number(point.balance.toFixed(2)),
      })),
    [report.backtest.equityCurve],
  );

  const excursionData = useMemo<MirrorAreaChartDatum[]>(
    () =>
      audit.recentTrades.map((trade) => ({
        trade: `#${trade.id}`,
        mfe: Number(trade.mfePoints.toFixed(decimals)),
        mae: Number(trade.maePoints.toFixed(decimals)),
      })),
    [audit.recentTrades, decimals],
  );

  const evaluatedTotal =
    audit.gradeDistribution.gradeA + audit.gradeDistribution.gradeB + audit.gradeDistribution.gradeC;

  const funnelData = useMemo<FunnelDatum[]>(() => {
    const base = Math.max(evaluatedTotal, audit.totalTrades);
    if (base <= 0) return [];
    return [
      { label: isVi ? "Tín hiệu" : "Evaluated", value: base, color: "info" },
      { label: isVi ? "Hạng A vào" : "Grade A", value: audit.gradeDistribution.gradeA, color: "primary" },
      { label: isVi ? "Lệnh thắng" : "Wins", value: audit.winTrades, color: "success" },
    ];
  }, [audit.gradeDistribution.gradeA, audit.totalTrades, audit.winTrades, evaluatedTotal, isVi]);

  return (
    <div className="flex flex-col gap-2 lg:flex-1 lg:min-h-0">
      <Kpi.Group
        orientation="horizontal"
        surface
        className="shrink-0 grid grid-cols-1 gap-2.5 rounded-2xl p-2.5 divide-x-0 sm:grid-cols-2 lg:flex lg:flex-row lg:gap-0 lg:divide-x"
      >
        <MetricCell
          label={isVi ? "Win rate" : "Win rate"}
          value={<RollingNumber value={audit.winRatePct / 100} format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }} />}
          detail={`${audit.winTrades}/${audit.totalTrades || 0}`}
        />
        <MetricCell
          label="Expectancy"
          value={
            <span className={cn("inline-flex items-baseline", audit.expectancyR > 0 ? "text-bull" : audit.expectancyR < 0 ? "text-bear" : "text-foreground")}>
              <RollingNumber value={audit.expectancyR} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
              R
            </span>
          }
          detail={`PF ${audit.profitFactor}`}
        />
        <MetricCell
          label={isVi ? "MAE trung bình" : "Average MAE"}
          value={<RollingNumber value={audit.avgMaePoints} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />}
          detail={isVi ? audit.maeDiagnosticVi : audit.maeDiagnosticEn}
        />
        <MetricCell
          label={isVi ? "MFE trung bình" : "Average MFE"}
          value={<RollingNumber value={audit.avgMfePoints} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />}
          detail={isVi ? audit.mfeDiagnosticVi : audit.mfeDiagnosticEn}
        />
      </Kpi.Group>

      {(equityData.length >= 2 || excursionData.length >= 2 || funnelData.length > 0) ? (
        <div className="shrink-0 grid gap-2 lg:grid-cols-3">
          {equityData.length >= 2 ? (
            <Frame variant="band">
              <Frame.Header className="py-1 px-3">
                <Frame.Title className="text-[11px]">{isVi ? "Đường vốn kiểm chứng" : "Backtest equity curve"}</Frame.Title>
                <Frame.Action className="font-mono text-[11px]">
                  {report.backtest.finalBalance.toFixed(0)} USD
                </Frame.Action>
              </Frame.Header>
              <Frame.Panel className="p-2">
                <AreaChart
                  data={equityData}
                  xDataKey="step"
                  height={115}
                  label={isVi ? "Đường vốn kiểm chứng theo lệnh" : "Backtest equity curve across trades"}
                >
                  <AreaChart.Grid rows={3} />
                  <AreaChart.Area dataKey="balance" color={report.backtest.finalBalance >= report.backtest.initialBalance ? "success" : "destructive"} />
                  <AreaChart.ReferenceLine
                    y={report.backtest.initialBalance}
                    color="muted-foreground"
                    label={isVi ? "Vốn gốc" : "Initial"}
                  />
                  <AreaChart.XAxis ticks={4} />
                  <AreaChart.YAxis ticks={3} format={(v) => `${Math.round(v)}`} />
                  <AreaChart.Tooltip
                    labels={{ balance: isVi ? "Số dư" : "Balance" }}
                    formatValue={(v) => `${v.toFixed(2)} USD`}
                  />
                </AreaChart>
              </Frame.Panel>
            </Frame>
          ) : null}

          {excursionData.length >= 2 ? (
            <Frame variant="band">
              <Frame.Header className="py-1 px-3">
                <Frame.Title className="text-[11px]">{isVi ? "MFE vs MAE từng lệnh" : "MFE vs MAE excursion"}</Frame.Title>
                <Frame.Action className="font-mono text-[11px]">
                  {audit.recentTrades.length} {isVi ? "lệnh" : "trades"}
                </Frame.Action>
              </Frame.Header>
              <Frame.Panel className="p-2">
                <MirrorAreaChart
                  data={excursionData}
                  xDataKey="trade"
                  aspectRatio={2.85}
                  label={isVi ? "So sánh MFE và MAE từng lệnh" : "MFE above baseline vs MAE below baseline"}
                >
                  <MirrorAreaChart.Grid variant="lines" spacing={2} />
                  <MirrorAreaChart.Area
                    dataKey="mfe"
                    side="top"
                    label="MFE"
                    color="success"
                  />
                  <MirrorAreaChart.Area
                    dataKey="mae"
                    side="bottom"
                    label="MAE"
                    color="destructive"
                  />
                  <MirrorAreaChart.Baseline />
                  <MirrorAreaChart.XAxis ticks={5} />
                  <MirrorAreaChart.YAxis
                    formatTop={(v) => `+${v.toFixed(decimals)}`}
                    formatBottom={(v) => `-${v.toFixed(decimals)}`}
                  />
                  <MirrorAreaChart.Tooltip
                    formatValue={(v) => v.toFixed(decimals)}
                  />
                </MirrorAreaChart>
              </Frame.Panel>
            </Frame>
          ) : null}

          {funnelData.length > 0 ? (
            <Frame variant="band">
              <Frame.Header className="py-1 px-3">
                <Frame.Title className="text-[11px]">{isVi ? "Phễu tín hiệu → thắng" : "Qualification funnel"}</Frame.Title>
                <Frame.Action className="font-mono text-[11px]">
                  {audit.gradeDistribution.skippedTrades} {isVi ? "bỏ" : "skip"}
                </Frame.Action>
              </Frame.Header>
              <Frame.Panel className="p-2">
                <FunnelChart
                  data={funnelData}
                  height={115}
                  label={isVi ? "Phễu chuyển đổi tín hiệu kiểm chứng" : "Backtest qualification funnel"}
                >
                  <FunnelChart.Stages />
                  <FunnelChart.Labels share="top" />
                </FunnelChart>
              </Frame.Panel>
            </Frame>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-2 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.9fr)_minmax(0,1.15fr)]">
        <Card size="sm" as="section" className="lg:h-full lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-1.5 px-3 shrink-0">
            <Card.Title as="h2" className="text-xs font-semibold">{isVi ? "Hiệu suất theo setup" : "Performance by setup"}</Card.Title>
            <Card.Action className="font-mono text-[10px] text-muted-foreground">
              A: {audit.gradeDistribution.gradeA} · B/C: {audit.gradeDistribution.skippedTrades}
            </Card.Action>
          </Card.Header>
          <Card.Content className="flex-1 min-h-0 overflow-y-auto scrollbar-thin px-3 pb-2">
            <Table density="compact" striped className="min-w-[22rem] text-[11px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-6 py-1 pr-2 font-medium">Setup</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">{isVi ? "Lệnh" : "Tr"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">WR</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">E(R)</TableHead>
                  <TableHead align="end" className="h-6 py-1 font-medium">PF</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {SETUPS.map((setup) => {
                  const stat = audit.setupBreakdown.find((row) => row.setup === setup);
                  const meta = SETUP_METADATA[setup];
                  const exp = stat?.expectancyR ?? 0;
                  return (
                    <TableRow key={setup}>
                      <TableCell className="py-1 pr-2 truncate max-w-[10rem]">{meta.section} {isVi ? meta.vi : meta.en}</TableCell>
                      <TableCell align="end" className="py-1 pr-2 font-mono">{stat?.tradesCount ?? 0}</TableCell>
                      <TableCell align="end" className="py-1 pr-2 font-mono">{(stat?.winRate ?? 0).toFixed(1)}%</TableCell>
                      <TableCell align="end" className={cn("py-1 pr-2 font-mono", exp > 0 ? "text-bull" : exp < 0 ? "text-bear" : "text-foreground")}>
                        {exp.toFixed(2)}
                      </TableCell>
                      <TableCell align="end" className="py-1 font-mono">{(stat?.profitFactor ?? 0).toFixed(2)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card.Content>
        </Card>

        <Card size="sm" as="section" className="lg:h-full lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-1.5 px-3 shrink-0">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Xác suất chuỗi thua trong 100 lệnh" : "Losing-streak probability in 100 trades"}
            </Card.Title>
            <Card.Description className="text-[10px]">
              {isVi ? "Mục 8.4. Chuỗi thua là toán, không phải hệ thống hỏng." : "Section 8.4. A losing streak is math, not a broken system."}
            </Card.Description>
          </Card.Header>
          <Card.Content className="flex-1 min-h-0 overflow-y-auto scrollbar-thin px-3 pb-2">
            <Table density="compact" striped className="min-w-[18rem] text-[11px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-6 py-1 pr-2 font-medium">WR</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">≥5</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">≥8</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">≥10</TableHead>
                  <TableHead align="end" className="h-6 py-1 font-medium">≥12</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {audit.losingStreakTable.map((row) => (
                  <TableRow key={row.winRatePct} className="font-mono">
                    <TableCell className="py-1.5 pr-2 tabular-nums">{row.winRatePct}%</TableCell>
                    <TableCell align="end" className="py-1.5 pr-2">{row.streak5Pct.toFixed(1)}%</TableCell>
                    <TableCell align="end" className="py-1.5 pr-2">{row.streak8Pct.toFixed(1)}%</TableCell>
                    <TableCell align="end" className="py-1.5 pr-2">{row.streak10Pct.toFixed(1)}%</TableCell>
                    <TableCell align="end" className="py-1.5">{row.streak12Pct.toFixed(1)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card.Content>
        </Card>

        <Card size="sm" as="section" className="lg:h-full lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-1.5 px-3 shrink-0">
            <Card.Title as="h2" className="text-xs font-semibold">{isVi ? "Lệnh vừa kiểm chứng" : "Recently audited trades"}</Card.Title>
            {audit.recentTrades.length > 0 ? (
              <Card.Description className="text-[10px]">
                {isVi ? "Chọn dòng để xem chi tiết MAE/MFE." : "Click a row to inspect MAE/MFE."}
              </Card.Description>
            ) : null}
          </Card.Header>
          <Card.Content className="flex-1 min-h-0 px-3 pb-2 flex flex-col">
            {audit.recentTrades.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {isVi ? "Chưa có lệnh đóng. Không sửa luật trên mẫu rỗng." : "No closed trades yet. Do not rewrite the rule on an empty sample."}
              </p>
            ) : (
              <Table density="compact" striped framed maxHeight="100%" containerClassName="flex-1 min-h-0" className="min-w-[24rem] text-[11px]">
                <TableHeader className="in-data-[sticky]:bg-card">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="h-6 py-1 pr-2 font-medium">#</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">Setup</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Hướng" : "Side"}</TableHead>
                    <TableHead align="end" className="h-6 py-1 pr-2 font-medium">R</TableHead>
                    <TableHead align="end" className="h-6 py-1 pr-2 font-medium">MAE</TableHead>
                    <TableHead align="end" className="h-6 py-1 font-medium">MFE</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {audit.recentTrades.map((trade) => (
                    <TableRow
                      key={trade.id}
                      tabIndex={0}
                      role="button"
                      onClick={() => setSelectedTrade(trade)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedTrade(trade);
                        }
                      }}
                      className="font-mono cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <TableCell className="py-1 pr-2">{trade.id}</TableCell>
                      <TableCell className="py-1 pr-2 font-sans truncate max-w-[7rem]">{isVi ? trade.setupNameVi : trade.setupNameEn}</TableCell>
                      <TableCell className="py-1 pr-2">
                        <Badge variant={trade.direction === "buy" ? "success" : "destructive"} size="sm">
                          {trade.direction.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell align="end" className={cn("py-1 pr-2", trade.pnlR >= 0 ? "text-bull" : "text-bear")}>
                        {trade.pnlR.toFixed(2)}
                      </TableCell>
                      <TableCell align="end" className="py-1 pr-2">{formatPlaybookPrice(trade.maePoints, decimals)}</TableCell>
                      <TableCell align="end" className="py-1">{formatPlaybookPrice(trade.mfePoints, decimals)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card.Content>
        </Card>
      </div>

      <Sheet side="right" open={selectedTrade !== null} onOpenChange={(open) => { if (!open) setSelectedTrade(null); }}>
        <Sheet.Content>
          {selectedTrade ? (
            <>
              <Sheet.Header
                title={`#${selectedTrade.id} · ${isVi ? selectedTrade.setupNameVi : selectedTrade.setupNameEn}`}
                description={`${selectedTrade.direction.toUpperCase()} · ${selectedTrade.exitReason}`}
              />
              <Sheet.Body className="space-y-3">
                <Frame variant="plain">
                  <Frame.Panel className="rounded-xl">
                    <TradeDetailRow label="Entry" value={formatPlaybookPrice(selectedTrade.entryPrice, decimals)} />
                    <TradeDetailRow label="Stop Loss" value={formatPlaybookPrice(selectedTrade.stopLoss, decimals)} />
                    <TradeDetailRow label="Take Profit 1" value={formatPlaybookPrice(selectedTrade.takeProfit1, decimals)} />
                    <TradeDetailRow label={isVi ? "Giá thoát" : "Exit price"} value={formatPlaybookPrice(selectedTrade.exitPrice, decimals)} />
                    <TradeDetailRow label={isVi ? "Kết quả (R)" : "Result (R)"} value={`${selectedTrade.pnlR.toFixed(2)}R`} />
                    <TradeDetailRow label="MAE / MFE" value={`${formatPlaybookPrice(selectedTrade.maePoints, decimals)} / ${formatPlaybookPrice(selectedTrade.mfePoints, decimals)}`} />
                    <TradeDetailRow label={isVi ? "Số nến giữ" : "Bars held"} value={String(selectedTrade.barsHeld)} />
                  </Frame.Panel>
                </Frame>
              </Sheet.Body>
              <Sheet.Footer>
                <Sheet.Close render={<Button variant="outline" className="w-full" />}>
                  {isVi ? "Đóng" : "Close"}
                </Sheet.Close>
              </Sheet.Footer>
            </>
          ) : null}
        </Sheet.Content>
      </Sheet>
    </div>
  );
}

function MetricCell({ label, value, detail }: { label: string; value: ReactNode; detail: string }) {
  return (
    <Kpi className="gap-0.5 lg:px-3 lg:first:ps-0 lg:last:pe-0">
      <Kpi.Header>
        <Kpi.Title className="text-[10px] uppercase tracking-wider">{label}</Kpi.Title>
      </Kpi.Header>
      <Kpi.Content>
        <Kpi.Value className="font-sans text-base leading-tight">{value}</Kpi.Value>
      </Kpi.Content>
      <Kpi.Footer className="text-[10px] truncate" title={detail}>{detail}</Kpi.Footer>
    </Kpi>
  );
}

function TradeDetailRow({ label, value }: { label: string; value: string }) {
  return (
    <Frame.Row className="px-3 py-2">
      <Frame.Content>
        <Frame.Title className="text-xs text-muted-foreground">{label}</Frame.Title>
      </Frame.Content>
      <Frame.Actions className="font-mono text-xs font-medium">{value}</Frame.Actions>
    </Frame.Row>
  );
}
