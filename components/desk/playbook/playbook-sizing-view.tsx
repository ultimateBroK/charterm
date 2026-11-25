"use client";

import { useMemo, useState, type ReactNode } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { buildDcaHazardTable, type PlaybookTelemetryReport } from "@/lib/playbook";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Kpi } from "@/components/panelui/kpi";
import { RadioGroup } from "@/components/panelui/radio-group";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Slider } from "@/components/panelui/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { cn } from "@/lib/utils";

export function PlaybookSizingView({
  report,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
}) {
  const sizing = report.stage7Sizing;
  const [stopId, setStopId] = useState(sizing.stopPlacementOptions[0]?.id ?? "structure");
  const baseStep = sizing.dcaHazard.dcaStepDistance > 0 ? sizing.dcaHazard.dcaStepDistance : 1;
  const [step, setStep] = useState(baseStep);
  const [adds, setAdds] = useState(5);

  const selected =
    sizing.stopPlacementOptions.find((option) => option.id === stopId) ?? sizing.stopPlacementOptions[0];

  const stepUnit = useMemo(() => {
    const raw = baseStep / 10;
    if (report.decimals >= 4) return Number(Math.max(0.0001, raw).toFixed(4));
    if (report.decimals >= 2) return Number(Math.max(0.01, raw).toFixed(2));
    return Number(Math.max(0.5, Math.round(raw * 2) / 2).toFixed(1));
  }, [baseStep, report.decimals]);

  const minStep = useMemo(() => Number(Math.max(stepUnit, baseStep * 0.2).toFixed(report.decimals)), [baseStep, report.decimals, stepUnit]);
  const maxStep = useMemo(() => Number(Math.max(minStep + stepUnit * 4, baseStep * 2.5).toFixed(report.decimals)), [baseStep, minStep, report.decimals, stepUnit]);

  const table = useMemo(
    () =>
      buildDcaHazardTable({
        symbol: sizing.symbol,
        direction: sizing.direction,
        accountBalance: sizing.accountBalance,
        riskPercent: sizing.riskPercent,
        entryPrice: sizing.entryPrice,
        stopDistance: selected?.stopDistance || sizing.stopDistance || sizing.dcaHazard.stopDistance,
        dcaStep: step > 0 ? step : sizing.dcaHazard.dcaStepDistance,
        lotPerEntry: selected?.lotSize || sizing.recommendedLotSize,
        maxAdds: adds,
      }),
    [adds, selected, sizing, step],
  );

  const dcaChartData = useMemo<AreaChartDatum[]>(
    () =>
      table.rows.map((row) => ({
        add: `#${row.entryCount}`,
        lossPct: Number(row.accountLossPct.toFixed(2)),
      })),
    [table.rows],
  );

  const worstLossPct = table.rows[table.rows.length - 1]?.accountLossPct ?? 0;

  return (
    <div className="grid grid-cols-1 gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
      <div className="flex flex-col min-h-0 min-w-0 gap-2">
        <Card size="sm" as="section" className="shrink-0 min-w-0 overflow-hidden rounded-2xl shadow-none">
          <Card.Header className="py-2 px-3">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Bốn cách đặt stop" : "Four stop placements"}
            </Card.Title>
            <Card.Description className="text-[13px]">
              {isVi ? "Mục 8.1. Tiền suy ra từ stop, không ngược lại." : "Section 8.1. Money follows the stop, not the other way around."}
            </Card.Description>
            <Card.Action>
              {selected ? (
                <Badge variant={selected.rrToTp1 >= 2 ? "success" : "warning"} size="sm" className="font-mono">
                  R:R {selected.rrToTp1.toFixed(2)}:1
                </Badge>
              ) : null}
            </Card.Action>
          </Card.Header>

          <Card.Content className="px-3 pb-2 space-y-2 min-w-0">
            <RadioGroup
              orientation="horizontal"
              value={stopId}
              onValueChange={(next) => setStopId(String(next) as typeof stopId)}
              aria-label={isVi ? "Bốn cách đặt stop" : "Four stop placements"}
              className="grid grid-cols-2 gap-1.5"
            >
              {sizing.stopPlacementOptions.map((option) => (
                <RadioGroup.Card
                  key={option.id}
                  value={option.id}
                  appearance="filled"
                  color="primary"
                  className="p-2 gap-2 rounded-xl items-center"
                >
                  <RadioGroup.CardBody>
                    <RadioGroup.CardTitle className="text-xs font-medium truncate">
                      {isVi ? option.nameVi : option.nameEn}
                    </RadioGroup.CardTitle>
                  </RadioGroup.CardBody>
                  <RadioGroup.CardAside className="text-[11px] font-mono text-muted-foreground">
                    {option.rrToTp1.toFixed(1)}R
                  </RadioGroup.CardAside>
                </RadioGroup.Card>
              ))}
            </RadioGroup>

            {selected ? (
              <>
                <p className="text-[13px] text-muted-foreground leading-snug whitespace-normal break-words" title={isVi ? selected.formulaVi : selected.formulaEn}>
                  {isVi ? selected.formulaVi : selected.formulaEn}
                </p>
                <Kpi.Group
                  orientation="horizontal"
                  surface
                  className="grid grid-cols-2 gap-2 rounded-xl p-2.5 divide-x-0 *:px-0 sm:flex sm:flex-row sm:gap-0 sm:divide-x sm:*:px-4 sm:*:first:ps-0 sm:*:last:pe-0"
                >
                  <StatCell
                    label="Entry"
                    value={
                      <RollingNumber
                        value={sizing.entryPrice}
                        format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals }}
                      />
                    }
                  />
                  <StatCell
                    label="Stop"
                    value={
                      <RollingNumber
                        value={selected.stopPrice}
                        format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals }}
                      />
                    }
                  />
                  <StatCell
                    label="R:R"
                    value={
                      <RollingNumber
                        value={selected.rrToTp1}
                        format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                      />
                    }
                  />
                  <StatCell
                    label="Lot"
                    value={
                      <RollingNumber
                        value={selected.lotSize}
                        format={{ minimumFractionDigits: 3, maximumFractionDigits: 3 }}
                      />
                    }
                  />
                </Kpi.Group>
              </>
            ) : null}
          </Card.Content>

          <Card.Footer variant="panel" className="py-1.5 px-3 text-[13px] text-muted-foreground flex-wrap gap-1">
            {isVi ? (
              <>
                <span>Hòa vốn cần thắng</span>
                <RollingNumber value={sizing.breakevenWinRatePct} format={{ maximumFractionDigits: 1 }} duration={260} />
                <span>%. Kỳ vọng ở WR 45% là</span>
                <RollingNumber value={sizing.expectancyAt45WrR} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} duration={260} />
                <span>R, ở WR 55% là</span>
                <RollingNumber value={sizing.expectancyAt55WrR} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} duration={260} />
                <span>R.</span>
              </>
            ) : (
              <>
                <span>Breakeven needs a</span>
                <RollingNumber value={sizing.breakevenWinRatePct} format={{ maximumFractionDigits: 1 }} duration={260} />
                <span>% win rate. Expectancy is</span>
                <RollingNumber value={sizing.expectancyAt45WrR} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} duration={260} />
                <span>R at 45% WR and</span>
                <RollingNumber value={sizing.expectancyAt55WrR} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} duration={260} />
                <span>R at 55% WR.</span>
              </>
            )}
          </Card.Footer>
        </Card>

        <Card size="sm" as="section" className="min-w-0 overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-2 px-3 shrink-0">
            <Card.Title as="h2" className="text-xs font-semibold">{isVi ? "Bảng lot nhanh" : "Quick lot table"}</Card.Title>
          </Card.Header>
          <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin px-3 pb-2">
            <Table density="compact" striped className="w-full text-[13px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-6 py-1 px-1.5 font-medium">{isVi ? "Vốn" : "Balance"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 px-1.5 font-medium">{isVi ? "Rủi ro" : "Risk"}</TableHead>
                  {sizing.quickLotTable[0]?.lotsByStopDistance.map((cell) => (
                    <TableHead key={cell.stopLabel} align="end" className="h-6 py-1 px-1.5 font-medium">
                      Stop {cell.stopLabel}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sizing.quickLotTable.map((row) => (
                  <TableRow key={`${row.accountBalance}-${row.riskPercent}`} className="font-mono">
                    <TableCell className="py-1 px-1.5 tabular-nums">{row.accountBalance.toLocaleString("en-US")}</TableCell>
                    <TableCell align="end" className="py-1 px-1.5">{row.riskPercent.toFixed(2)}%</TableCell>
                    {row.lotsByStopDistance.map((cell) => (
                      <TableCell key={cell.stopLabel} align="end" className="py-1 px-1.5">
                        {cell.lotSize.toFixed(3)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card.Content>
        </Card>
      </div>

      <Card size="sm" as="section" className="min-w-0 overflow-hidden lg:h-full lg:min-h-0 flex flex-col rounded-2xl border-bear/35 shadow-none">
        <Card.Header className="py-2 px-3 shrink-0">
          <Card.Title as="h2" className="text-xs font-semibold text-bear">
            {isVi ? "Mô phỏng nhồi lệnh ngược chiều" : "Averaging-down hazard"}
          </Card.Title>
          <Card.Description className="text-[13px]">
            {isVi
              ? "Mục 8.7. Lot đều, stop giữ nguyên khoảng cách sau entry cuối. Đây không phải kế hoạch vào lệnh."
              : "Section 8.7. Equal lots, stop kept a fixed distance beyond the last add. This is not an entry plan."}
          </Card.Description>
          <Card.Action>
            <Badge variant={worstLossPct > 2 ? "destructive" : "warning"} size="sm" className="font-mono">
              -{worstLossPct.toFixed(2)}%
            </Badge>
          </Card.Action>
        </Card.Header>

        <Card.Content className="min-w-0 flex-1 min-h-0 flex flex-col gap-2 px-3 pb-2 lg:overflow-y-auto scrollbar-thin">
          <div className="grid gap-2 sm:grid-cols-2 shrink-0">
            <Slider
              variant="fill"
              color="warning"
              size="sm"
              label={isVi ? "Bước giá nhồi" : "Add step"}
              min={minStep}
              max={maxStep}
              step={stepUnit}
              value={Math.min(maxStep, Math.max(minStep, step))}
              onValueChange={(next) => setStep(next)}
              format={(value) => value.toFixed(report.decimals)}
            >
              <Slider.Step by={-stepUnit} aria-label={isVi ? "Giảm bước nhồi" : "Decrease add step"}>
                <MinusIcon />
              </Slider.Step>
              <Slider.Step by={stepUnit} aria-label={isVi ? "Tăng bước nhồi" : "Increase add step"}>
                <PlusIcon />
              </Slider.Step>
            </Slider>

            <Slider
              variant="fill"
              color="destructive"
              size="sm"
              label={isVi ? "Số lần nhồi" : "Adds"}
              min={1}
              max={5}
              step={1}
              value={adds}
              onValueChange={(next) => setAdds(next)}
              format={(value) => `${value}×`}
            >
              <Slider.Step by={-1} aria-label={isVi ? "Giảm số lần nhồi" : "Decrease adds"}>
                <MinusIcon />
              </Slider.Step>
              <Slider.Step by={1} aria-label={isVi ? "Tăng số lần nhồi" : "Increase adds"}>
                <PlusIcon />
              </Slider.Step>
            </Slider>
          </div>

          <div className="shrink-0 overflow-hidden rounded-xl border border-border/65 bg-background/45">
            <div className="flex items-center justify-between gap-2 border-b border-border/55 px-3 py-1.5">
              <span className="text-[13px] font-medium text-foreground">{isVi ? "Đường tăng lỗ theo số lần nhồi" : "Account loss curve per add"}</span>
              <span className="font-mono text-[13px] font-medium text-bear">
                {worstLossPct.toFixed(2)}%
              </span>
            </div>
            <div className="p-2">
              <AreaChart
                data={dcaChartData}
                xDataKey="add"
                height={108}
                label={isVi ? "Biểu đồ mức lỗ tài khoản khi nhồi lệnh" : "Account loss percentage by averaging-down adds"}
              >
                <AreaChart.Grid rows={3} />
                <AreaChart.Area dataKey="lossPct" color="destructive" />
                <AreaChart.ReferenceLine
                  y={2}
                  color="warning"
                  label={isVi ? "Ngưỡng ngày 2%" : "2% Guard"}
                />
                <AreaChart.XAxis />
                <AreaChart.YAxis ticks={3} format={(value) => `${value.toFixed(1)}%`} />
                <AreaChart.Tooltip
                  labels={{ lossPct: isVi ? "% tài khoản" : "Account loss" }}
                  formatValue={(value) => `${value.toFixed(2)}%`}
                />
              </AreaChart>
            </div>
          </div>

          <Table density="compact" striped containerClassName="shrink-0" className="min-w-[27rem] text-[13px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Lần" : "Adds"}</TableHead>
                <TableHead align="end" className="h-6 py-1 pr-2 font-medium">{isVi ? "Tổng lot" : "Total lots"}</TableHead>
                <TableHead align="end" className="h-6 py-1 pr-2 font-medium">{isVi ? "Giá TB" : "Average"}</TableHead>
                <TableHead align="end" className="h-6 py-1 pr-2 font-medium">Stop</TableHead>
                <TableHead align="end" className="h-6 py-1 pr-2 font-medium">{isVi ? "Lỗ tại stop" : "Loss at stop"}</TableHead>
                <TableHead align="end" className="h-6 py-1 font-medium">{isVi ? "% tài khoản" : "Account %"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.rows.map((row) => (
                <TableRow key={row.entryCount} className="font-mono">
                  <TableCell className="py-1 pr-2">{isVi ? row.labelVi : row.labelEn}</TableCell>
                  <TableCell align="end" className="py-1 pr-2">
                    <RollingNumber
                      value={row.totalLots}
                      format={{ minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false }}
                      duration={240}
                    />
                  </TableCell>
                  <TableCell align="end" className="py-1 pr-2">
                    <RollingNumber
                      value={row.averageEntryPrice}
                      format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
                      duration={240}
                    />
                  </TableCell>
                  <TableCell align="end" className="py-1 pr-2">
                    <RollingNumber
                      value={row.stopPrice}
                      format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
                      duration={240}
                    />
                  </TableCell>
                  <TableCell align="end" className="py-1 pr-2">
                    <RollingNumber
                      value={row.lossAtStopUsd}
                      format={{ maximumFractionDigits: 0, useGrouping: false }}
                      duration={240}
                    />
                  </TableCell>
                  <TableCell align="end" className={cn("py-1", row.exceedsDailyGuard ? "text-bear font-semibold" : "text-foreground")}>
                    <RollingNumber
                      value={row.accountLossPct / 100}
                      format={{ style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                      duration={240}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <ul className="flex flex-wrap gap-x-4 gap-y-0.5 pt-0.5">
            {table.tailScenarios.map((scenario) => (
              <li key={`${scenario.entryCount}-${scenario.adversePrice}`} className="text-xs text-bear flex flex-wrap items-baseline gap-1">
                <span>{isVi ? scenario.scenarioVi : scenario.scenarioEn}:</span>
                <RollingNumber
                  value={scenario.adversePrice}
                  format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
                  duration={240}
                />
                <span>→</span>
                <RollingNumber
                  value={scenario.lossUsd}
                  format={{ maximumFractionDigits: 0, useGrouping: false }}
                  duration={240}
                />
                <span>USD (</span>
                <RollingNumber
                  value={scenario.accountLossPct / 100}
                  format={{ style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                  duration={240}
                />
                <span>)</span>
              </li>
            ))}
          </ul>
        </Card.Content>
      </Card>
    </div>
  );
}

function StatCell({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Kpi className="gap-0">
      <Kpi.Title className="text-xs uppercase tracking-wider">{label}</Kpi.Title>
      <Kpi.Value className="font-mono text-sm font-semibold tabular-nums">{value}</Kpi.Value>
    </Kpi>
  );
}
