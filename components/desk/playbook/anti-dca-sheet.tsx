"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangleIcon, MinusIcon, PlusIcon } from "lucide-react";
import { buildDcaHazardTable, type PlaybookTelemetryReport } from "@/lib/playbook";
import { computeDcaRecoveryMath, DAILY_GUARD_PCT } from "@/lib/playbook/pretrade-math";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Sheet } from "@/components/panelui/sheet";
import { Slider } from "@/components/panelui/slider";
import { FROSTED_PANEL_CARD } from "@/components/panelui/frosted-surface";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { cn } from "@/lib/utils";

export interface AntiDcaSheetProps {
  report: PlaybookTelemetryReport;
  selectedStopDistance: number;
  selectedLotSize: number;
  accountBalance: number;
  riskPercent: number;
  isVi: boolean;
  defaultOpen?: boolean;
}

export function AntiDcaSheet({
  report,
  selectedStopDistance,
  selectedLotSize,
  accountBalance,
  riskPercent,
  isVi,
  defaultOpen = false,
}: AntiDcaSheetProps) {
  const sizing = report.stage7Sizing;
  const baseStep = sizing.dcaHazard.dcaStepDistance > 0 ? sizing.dcaHazard.dcaStepDistance : 1;
  const [step, setStep] = useState(baseStep);
  const [adds, setAdds] = useState(5);

  // Reset step when symbol or report baseline changes so gold step never bleeds into FX
  useEffect(() => {
    setStep(baseStep);
  }, [baseStep, report.symbol]);

  const stepUnit = useMemo(() => {
    const raw = baseStep / 10;
    if (report.decimals >= 4) return Number(Math.max(0.0001, raw).toFixed(4));
    if (report.decimals >= 2) return Number(Math.max(0.01, raw).toFixed(2));
    return Number(Math.max(0.5, Math.round(raw * 2) / 2).toFixed(1));
  }, [baseStep, report.decimals]);

  const minStep = useMemo(
    () => Number(Math.max(stepUnit, baseStep * 0.2).toFixed(report.decimals)),
    [baseStep, report.decimals, stepUnit],
  );
  const maxStep = useMemo(
    () => Number(Math.max(minStep + stepUnit * 4, baseStep * 2.5).toFixed(report.decimals)),
    [baseStep, minStep, report.decimals, stepUnit],
  );

  const table = useMemo(
    () =>
      buildDcaHazardTable({
        symbol: sizing.symbol,
        direction: sizing.direction,
        accountBalance,
        riskPercent,
        entryPrice: sizing.entryPrice,
        stopDistance: selectedStopDistance > 0 ? selectedStopDistance : sizing.stopDistance || sizing.dcaHazard.stopDistance,
        dcaStep: step > 0 ? step : baseStep,
        lotPerEntry: selectedLotSize > 0 ? selectedLotSize : sizing.recommendedLotSize,
        maxAdds: adds,
      }),
    [accountBalance, adds, baseStep, riskPercent, selectedLotSize, selectedStopDistance, sizing, step],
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
  const recovery = useMemo(
    () => computeDcaRecoveryMath(worstLossPct, riskPercent, 2.0),
    [riskPercent, worstLossPct],
  );

  const slippageScenarios = table.tailScenarios.filter((_, idx) => idx % 2 === 0);
  const newsGapScenarios = table.tailScenarios.filter((_, idx) => idx % 2 === 1);

  return (
    <Sheet side="right" defaultOpen={defaultOpen}>
      <Sheet.Trigger
        render={
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="gap-1.5 border-bear/40 text-bear hover:not-disabled:bg-bear/10"
          />
        }
      >
        <AlertTriangleIcon className="size-3.5 shrink-0" aria-hidden="true" />
        <span>{isVi ? "Mô phỏng bẫy Anti-DCA" : "Anti-DCA hazard simulator"}</span>
        <span className="font-mono text-[11px] tabular-nums">-{worstLossPct.toFixed(2)}%</span>
      </Sheet.Trigger>

      <Sheet.Content className="w-[min(42rem,100vw)] max-w-none">
        <Sheet.Header
          title={isVi ? "Mô phỏng nhồi lệnh ngược chiều" : "Averaging-down hazard"}
          description={
            isVi
              ? "Mục 8.7. Lot đều, stop giữ nguyên khoảng cách sau entry cuối. Đây không phải kế hoạch vào lệnh."
              : "Section 8.7. Equal lots, stop kept a fixed distance beyond the last add. This is not an entry plan."
          }
        />

        <Sheet.Body className="space-y-3 overflow-x-hidden">
          <div className="grid gap-2 sm:grid-cols-2">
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

          <div className={cn("rounded-xl p-3 space-y-2", FROSTED_PANEL_CARD)}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-foreground">
                {isVi ? "Đường tăng lỗ theo số lần nhồi" : "Account loss curve per add"}
              </span>
              <Badge variant={worstLossPct > DAILY_GUARD_PCT ? "destructive" : "warning"} size="sm" className="font-mono">
                -{worstLossPct.toFixed(2)}%
              </Badge>
            </div>
            <AreaChart
              data={dcaChartData}
              xDataKey="add"
              height={168}
              label={isVi ? "Biểu đồ mức lỗ tài khoản khi nhồi lệnh" : "Account loss percentage by averaging-down adds"}
            >
              <AreaChart.Grid rows={4} />
              <AreaChart.Area dataKey="lossPct" color="destructive" />
              <AreaChart.ReferenceLine
                y={DAILY_GUARD_PCT}
                color="warning"
                label={isVi ? "Ngưỡng ngày 2%" : "2% Guard"}
              />
              <AreaChart.XAxis />
              <AreaChart.YAxis ticks={4} format={(value) => `${value.toFixed(1)}%`} />
              <AreaChart.Tooltip
                labels={{ lossPct: isVi ? "% tài khoản" : "Account loss" }}
                formatValue={(value) => `${value.toFixed(2)}%`}
              />
            </AreaChart>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className={cn("rounded-xl px-3 py-2", FROSTED_PANEL_CARD)}>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                {isVi ? "Lãi cần để về bờ" : "Gain to recover"}
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-bear tabular-nums">
                {recovery.blownAccount || recovery.gainNeededPct === null
                  ? isVi
                    ? "Cháy TK"
                    : "Blown"
                  : `+${recovery.gainNeededPct.toFixed(2)}%`}
              </div>
            </div>
            <div className={cn("rounded-xl px-3 py-2", FROSTED_PANEL_CARD)}>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                {isVi ? "Lệnh thắng 2R cần gỡ" : "2R wins to recover"}
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                {recovery.blownAccount || recovery.winsNeededAt2R === null
                  ? "∞"
                  : isVi
                    ? `${recovery.winsNeededAt2R} lệnh liên tiếp`
                    : `${recovery.winsNeededAt2R} straight wins`}
              </div>
            </div>
            <div className={cn("rounded-xl px-3 py-2", FROSTED_PANEL_CARD)}>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                {isVi ? "So với Daily Guard 2%" : "vs 2% Daily Guard"}
              </div>
              <div className={cn("mt-0.5 font-mono text-sm font-semibold tabular-nums", recovery.exceedsDailyGuard ? "text-bear" : "text-warn")}>
                {recovery.guardMultiple.toFixed(2)}×
              </div>
            </div>
          </div>

          <Table density="compact" striped className="w-full text-xs">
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
                    <RollingNumber value={row.totalLots} format={{ minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false }} duration={220} />
                  </TableCell>
                  <TableCell align="end" className="py-1 pr-2">
                    <RollingNumber value={row.averageEntryPrice} format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }} duration={220} />
                  </TableCell>
                  <TableCell align="end" className="py-1 pr-2">
                    <RollingNumber value={row.stopPrice} format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }} duration={220} />
                  </TableCell>
                  <TableCell align="end" className="py-1 pr-2">
                    <RollingNumber value={row.lossAtStopUsd} format={{ maximumFractionDigits: 0, useGrouping: false }} duration={220} />
                  </TableCell>
                  <TableCell align="end" className={cn("py-1", row.exceedsDailyGuard ? "text-bear font-semibold" : "text-foreground")}>
                    <RollingNumber value={row.accountLossPct / 100} format={{ style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }} duration={220} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {table.tailScenarios.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-xl border border-bear/30 bg-bear/5 p-2.5 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-bear">
                  {isVi ? "Trượt nhẹ qua stop" : "Slippage through stop"}
                </div>
                {slippageScenarios.map((scenario) => (
                  <div key={`slip-${scenario.entryCount}`} className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    <span className="text-muted-foreground">{scenario.entryCount}× · {scenario.adversePrice.toFixed(report.decimals)}</span>
                    <span className="text-bear font-semibold">-{Math.round(scenario.lossUsd)} USD ({scenario.accountLossPct.toFixed(2)}%)</span>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-bear/45 bg-bear/10 p-2.5 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-bear">
                  {isVi ? "Gap tin xuyên stop" : "News gap blow-through"}
                </div>
                {newsGapScenarios.map((scenario) => (
                  <div key={`gap-${scenario.entryCount}`} className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    <span className="text-muted-foreground">{scenario.entryCount}× · {scenario.adversePrice.toFixed(report.decimals)}</span>
                    <span className="text-bear font-semibold">-{Math.round(scenario.lossUsd)} USD ({scenario.accountLossPct.toFixed(2)}%)</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Sheet.Body>

        <Sheet.Footer>
          <Sheet.Close render={<Button variant="outline" className="w-full" />}>
            {isVi ? "Đóng" : "Close"}
          </Sheet.Close>
        </Sheet.Footer>
      </Sheet.Content>
    </Sheet>
  );
}
