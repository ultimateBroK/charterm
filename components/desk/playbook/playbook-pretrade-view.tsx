"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeftIcon, RotateCcwIcon, ScrollTextIcon, ShieldCheckIcon } from "lucide-react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import {
  BALANCE_PRESETS,
  RISK_PRESETS,
  findClosestStopColumnIndex,
  sanitizePositiveNumber,
  scaleStopOption,
} from "@/lib/playbook/pretrade-math";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { Checkbox } from "@/components/panelui/checkbox";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Kpi } from "@/components/panelui/kpi";
import { RadioGroup } from "@/components/panelui/radio-group";
import { RangeMeter } from "@/components/panelui/range-meter";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Sheet } from "@/components/panelui/sheet";
import { Stat } from "@/components/panelui/stat";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { cn } from "@/lib/utils";
import { AntiDcaSheet } from "./anti-dca-sheet";

const GRADE_COPY = {
  A: {
    vi: "Hạng A: đủ điều kiện vào lệnh 0.25% – 0.50%.",
    en: "Grade A: executable at 0.25% to 0.50%.",
  },
  B: {
    vi: "Hạng B: đứng ngoài. Ghi nhật ký: B trade, đã bỏ.",
    en: "Grade B: stand aside. Journal: B trade, skipped.",
  },
  C: {
    vi: "Hạng C: đóng chart. Không nhìn lại trong phiên này.",
    en: "Grade C: close the chart. Do not revisit this session.",
  },
} as const;

export interface PlaybookPreTradeViewProps {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  initialAntiDcaOpen?: boolean;
  onOpenFunnel?: () => void;
  onOpenBacktest?: () => void;
}

export function PlaybookPreTradeView({
  report,
  isVi,
  initialAntiDcaOpen = false,
  onOpenFunnel,
  onOpenBacktest,
}: PlaybookPreTradeViewProps) {
  const items = report.stage6Scorecard.scorecard.items;
  const sizing = report.stage7Sizing;
  const sopQuestions = report.stage6Scorecard.sopChecklist;

  const [manual, setManual] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.score])),
  );
  const [sopOverrides, setSopOverrides] = useState<Record<number, boolean>>({});
  const [stopId, setStopId] = useState(sizing.stopPlacementOptions[0]?.id ?? "structure");
  const [balanceInput, setBalanceInput] = useState(String(sizing.accountBalance || 10_000));
  const [customRiskPct, setCustomRiskPct] = useState<number>(sizing.riskPercent || 0.5);

  // Reset per-symbol/bar overrides cleanly when switching instruments or bar closes
  useEffect(() => {
    setScores(Object.fromEntries(items.map((item) => [item.id, item.score])));
    setSopOverrides({});
    setStopId(sizing.stopPlacementOptions[0]?.id ?? "structure");
  }, [items, report.confirmedBarTime, report.symbol, sizing.stopPlacementOptions]);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + (manual ? (scores[item.id] ?? 0) : item.score), 0),
    [items, manual, scores],
  );
  const grade = total >= 7 ? "A" : total >= 5 ? "B" : "C";
  const verdict = GRADE_COPY[grade];
  const pointsToGradeA = Math.max(0, 7 - total);

  const blockers = useMemo(
    () =>
      items.filter((item) => {
        const val = manual ? (scores[item.id] ?? 0) : item.score;
        return val < item.maxScore;
      }),
    [items, manual, scores],
  );

  const customBalance = useMemo(
    () => sanitizePositiveNumber(Number(balanceInput), sizing.accountBalance || 10_000, 100, 100_000_000),
    [balanceInput, sizing.accountBalance],
  );

  const selectedStop =
    sizing.stopPlacementOptions.find((option) => option.id === stopId) ?? sizing.stopPlacementOptions[0];

  const baseRiskUsd = sizing.riskUsd > 0 ? sizing.riskUsd : (sizing.accountBalance * sizing.riskPercent) / 100;

  const scaledSelected = useMemo(() => {
    if (!selectedStop) return null;
    return scaleStopOption(selectedStop, baseRiskUsd, customBalance, customRiskPct);
  }, [baseRiskUsd, customBalance, customRiskPct, selectedStop]);

  const closestStopColIdx = useMemo(
    () => findClosestStopColumnIndex(sizing.quickLotTable, selectedStop?.stopDistance ?? sizing.stopDistance),
    [selectedStop?.stopDistance, sizing.quickLotTable, sizing.stopDistance],
  );

  const effectiveSop = useMemo(
    () =>
      sopQuestions.map((q) => ({
        ...q,
        effectivePassed: manual && sopOverrides[q.index] !== undefined ? sopOverrides[q.index]! : q.passed,
      })),
    [manual, sopOverrides, sopQuestions],
  );
  const sopPassedCount = effectiveSop.filter((q) => q.effectivePassed).length;
  const triggerReady = total >= 7 && sopPassedCount >= 7;

  const stage6Report = report.stages.find((s) => s.stageNumber === 6);
  const gradeDist = report.stage8Audit.gradeDistribution;
  const timing = report.stage4Timing;
  const structure = report.stage1Structure;

  const resetManual = () => {
    setScores(Object.fromEntries(items.map((item) => [item.id, item.score])));
    setSopOverrides({});
  };

  return (
    <div
      data-testid="playbook-pretrade-view"
      className="grid grid-cols-1 gap-2 min-w-0 md:grid-cols-2 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(19rem,1.05fr)_minmax(20rem,1.15fr)_minmax(18rem,0.95fr)]"
    >
      {/* Column 1: A+ Grading Mode + 7 Criteria Scorecard + Blocker Path */}
      <div className="flex flex-col min-h-0 min-w-0 gap-2 lg:h-full">
        <Frame variant="band" render={<section />} className="shrink-0 min-w-0">
          <Frame.Header className="py-1.5 px-2.5 items-center">
            <Frame.Title className="text-xs font-semibold">
              {isVi ? "Chế độ chấm điểm" : "Grading mode"}
            </Frame.Title>
            <Frame.Action className="flex items-center gap-1">
              {manual ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={resetManual}
                  aria-label={isVi ? "Đặt lại về điểm máy" : "Reset to engine scores"}
                  title={isVi ? "Đặt lại về điểm máy" : "Reset to engine scores"}
                  className="size-6"
                >
                  <RotateCcwIcon className="size-3" aria-hidden="true" />
                </Button>
              ) : null}
              <ButtonGroup aria-label={isVi ? "Chế độ chấm điểm" : "Scoring mode"}>
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={!manual}
                  onClick={() => setManual(false)}
                  className="min-h-9 pointer-fine:min-h-0 pointer-fine:h-5.5 px-2 text-xs touch-manipulation"
                >
                  {isVi ? "Điểm máy" : "Engine"}
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={manual}
                  onClick={() => setManual(true)}
                  className="min-h-9 pointer-fine:min-h-0 pointer-fine:h-5.5 px-2 text-xs touch-manipulation"
                >
                  {isVi ? "Chấm tay" : "Manual"}
                </Button>
              </ButtonGroup>
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="px-3 py-2.5 gap-2">
            <Stat>
              <Stat.Content className="gap-0.5">
                <Stat.Label className="text-xs leading-snug">
                  {isVi ? verdict.vi : verdict.en}
                </Stat.Label>
                <Stat.Value
                  size="sm"
                  className={cn(
                    "font-mono",
                    grade === "A" ? "text-bull" : grade === "B" ? "text-warn" : "text-bear",
                  )}
                >
                  <RollingNumber value={total} />
                  <Stat.Unit>/9</Stat.Unit>
                </Stat.Value>
              </Stat.Content>
              <Stat.Badge
                className={cn(
                  "font-semibold",
                  grade === "A" ? "text-bull" : grade === "B" ? "text-warn" : "text-bear",
                )}
              >
                {isVi ? `Hạng ${grade}` : `Grade ${grade}`}
              </Stat.Badge>
            </Stat>
            <div className="flex flex-col gap-1">
              <RangeMeter
                min={0}
                max={9}
                value={total}
                marker={7}
                ticks={19}
                size="compact"
                color={grade === "A" ? "success" : grade === "B" ? "warning" : "destructive"}
                formatValue={(v) => `${v}/9`}
                label={isVi ? "Phân bổ điểm A+" : "A+ score breakdown"}
                valueText={`${total} out of 9`}
              />
              <RangeMeter.Scale
                start="0/9"
                end={isVi ? "Hạng A ≥ 7/9" : "Grade A ≥ 7/9"}
                className="font-mono text-[11px]"
              />
            </div>
          </Frame.Panel>
        </Frame>

        <Frame className="min-w-0 lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl">
          <Frame.Header className="py-2 px-3 shrink-0">
            <Frame.Title className="text-xs font-semibold">
              {isVi ? "Scorecard A+ 9 điểm" : "9-point A+ scorecard"}
            </Frame.Title>
            <Frame.Action className="font-mono text-xs">
              {pointsToGradeA === 0
                ? isVi
                  ? "Đạt ngưỡng A"
                  : "Grade A met"
                : isVi
                  ? `Thiếu +${pointsToGradeA}đ`
                  : `Need +${pointsToGradeA} pts`}
            </Frame.Action>
          </Frame.Header>
          <Frame.Panel className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin rounded-t-xl">
            {items.map((item) => {
              const score = manual ? (scores[item.id] ?? 0) : item.score;
              return (
                <Frame.Row key={item.id} className="flex-col items-stretch gap-1 px-3 py-1.5 sm:flex-row sm:items-center">
                  <Frame.Content>
                    <p className="text-xs font-medium text-foreground whitespace-normal leading-tight">
                      {isVi ? item.nameVi : item.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground whitespace-normal leading-snug">
                      {isVi ? item.reasonVi : item.reason}
                    </p>
                  </Frame.Content>
                  <Frame.Actions className="justify-between sm:justify-end">
                    {manual ? (
                      item.maxScore === 1 ? (
                        <Checkbox
                          checked={score === 1}
                          color="success"
                          label={isVi ? item.nameVi : item.name}
                          onCheckedChange={(checked) =>
                            setScores((prev) => ({ ...prev, [item.id]: checked ? 1 : 0 }))
                          }
                        />
                      ) : (
                        <ButtonGroup aria-label={isVi ? item.nameVi : item.name}>
                          {Array.from({ length: item.maxScore + 1 }, (_, value) => (
                            <Button
                              key={value}
                              variant="ghost"
                              size="xs"
                              aria-pressed={score === value}
                              onClick={() => setScores((prev) => ({ ...prev, [item.id]: value }))}
                              className="min-h-8 pointer-fine:min-h-0 pointer-fine:h-5.5 min-w-6 px-1.5 text-xs font-mono touch-manipulation"
                            >
                              {value}
                            </Button>
                          ))}
                        </ButtonGroup>
                      )
                    ) : null}
                    <Badge
                      variant={score >= item.maxScore ? "success" : score > 0 ? "warning" : "outline"}
                      size="sm"
                      className="font-mono"
                    >
                      {score}/{item.maxScore}
                    </Badge>
                  </Frame.Actions>
                </Frame.Row>
              );
            })}
          </Frame.Panel>
          <Frame.Footer className="py-2 px-3 flex-col items-stretch gap-1 shrink-0 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {blockers.length === 0
                  ? isVi
                    ? "Không có điểm chặn — tất cả tiêu chí đạt."
                    : "No blockers — all criteria passed."
                  : isVi
                    ? `Đang chặn (${blockers.length}): ${blockers.map((b) => b.nameVi).slice(0, 2).join(", ")}`
                    : `Blocking (${blockers.length}): ${blockers.map((b) => b.name).slice(0, 2).join(", ")}`}
              </span>
              {gradeDist.gradeA + gradeDist.gradeB + gradeDist.skippedTrades > 0 ? (
                <span className="font-mono text-muted-foreground shrink-0 tabular-nums">
                  100T: A {gradeDist.gradeA} · B {gradeDist.gradeB} · Skip {gradeDist.skippedTrades}
                </span>
              ) : report.liveStats && report.liveStats.closedTradesCount > 0 ? (
                <span className="font-mono text-muted-foreground shrink-0 tabular-nums">
                  {isVi
                    ? `Live: ${report.liveStats.closedTradesCount} lệnh · WR ${report.liveStats.winRatePct.toFixed(0)}%`
                    : `Live: ${report.liveStats.closedTradesCount} trades · WR ${report.liveStats.winRatePct.toFixed(0)}%`}
                </span>
              ) : onOpenBacktest ? (
                <button
                  type="button"
                  onClick={onOpenBacktest}
                  className="font-mono text-primary hover:underline shrink-0 cursor-pointer"
                >
                  {isVi ? "Kiểm chứng 100T →" : "100T Backtest →"}
                </button>
              ) : null}
            </div>
            {stage6Report ? (
              <p className="text-muted-foreground leading-snug">
                {isVi ? stage6Report.fixAdviceVi : stage6Report.fixAdviceEn}
              </p>
            ) : null}
          </Frame.Footer>
        </Frame>
      </div>

      {/* Column 2: Interactive Position Sizer + 4 Stop Placements + Quick Lot Table + Anti-DCA Trigger */}
      <div className="flex flex-col min-h-0 min-w-0 gap-2 lg:h-full">
        <Card size="sm" as="section" className="shrink-0 min-w-0 overflow-hidden rounded-2xl shadow-none">
          <Card.Header className="py-2 px-3">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Bốn cách đặt stop" : "Four stop placements"}
            </Card.Title>
            <Card.Description className="text-[11px]">
              {isVi ? "Mục 8.1. Tiền suy ra từ stop, không ngược lại." : "Section 8.1. Money follows the stop, not the other way around."}
            </Card.Description>
            <Card.Action>
              {selectedStop ? (
                <Badge variant={selectedStop.rrToTp1 >= 2 ? "success" : "warning"} size="sm" className="font-mono">
                  R:R {selectedStop.rrToTp1.toFixed(2)}:1
                </Badge>
              ) : null}
            </Card.Action>
          </Card.Header>

          <Card.Content className="px-3 pb-2 space-y-2 min-w-0">
            {/* Interactive Balance + Risk % Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/65 bg-muted/30 dark:border-white/[0.09] dark:bg-white/[0.02] px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground shrink-0">
                  {isVi ? "Vốn" : "Bal"}
                </span>
                <Input
                  type="number"
                  size="sm"
                  min={100}
                  step={1000}
                  value={balanceInput}
                  onChange={(e) => setBalanceInput(e.target.value)}
                  aria-label={isVi ? "Vốn tài khoản USD" : "Account balance USD"}
                  className="h-6 w-24 px-2 font-mono text-xs tabular-nums"
                />
                <div className="hidden xl:flex items-center gap-0.5">
                  {BALANCE_PRESETS.slice(1, 4).map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      variant={customBalance === preset ? "secondary" : "ghost"}
                      size="xs"
                      onClick={() => setBalanceInput(String(preset))}
                      className="h-5.5 px-1.5 font-mono text-[10px]"
                    >
                      {preset / 1000}k
                    </Button>
                  ))}
                </div>
              </div>

              <ButtonGroup aria-label={isVi ? "Tỷ lệ rủi ro mỗi lệnh" : "Risk percent per trade"}>
                {RISK_PRESETS.map((pct) => (
                  <Button
                    key={pct}
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-pressed={Math.abs(customRiskPct - pct) < 0.01}
                    onClick={() => setCustomRiskPct(pct)}
                    className="h-6 px-1.5 font-mono text-[11px] tabular-nums"
                  >
                    {pct.toFixed(2)}%
                  </Button>
                ))}
              </ButtonGroup>
            </div>

            <RadioGroup
              orientation="horizontal"
              value={stopId}
              onValueChange={(next) => setStopId(String(next) as typeof stopId)}
              aria-label={isVi ? "Bốn cách đặt stop" : "Four stop placements"}
              className="grid grid-cols-2 gap-1.5"
            >
              {sizing.stopPlacementOptions.map((option) => {
                const proj = scaleStopOption(option, baseRiskUsd, customBalance, customRiskPct);
                return (
                  <RadioGroup.Card
                    key={option.id}
                    value={option.id}
                    appearance="filled"
                    color="primary"
                    className="p-2 gap-1.5 rounded-xl items-center"
                  >
                    <RadioGroup.CardBody>
                      <RadioGroup.CardTitle className="text-xs font-medium truncate">
                        {isVi ? option.nameVi : option.nameEn}
                      </RadioGroup.CardTitle>
                    </RadioGroup.CardBody>
                    <RadioGroup.CardAside className="text-[11px] font-mono text-muted-foreground whitespace-nowrap">
                      {proj.lotSize.toFixed(2)}L · {option.rrToTp1.toFixed(1)}R
                    </RadioGroup.CardAside>
                  </RadioGroup.Card>
                );
              })}
            </RadioGroup>

            {selectedStop && scaledSelected ? (
              <>
                <p className="text-[11px] text-muted-foreground leading-snug whitespace-normal break-words">
                  {isVi ? selectedStop.formulaVi : selectedStop.formulaEn}
                </p>
                <Kpi.Group
                  orientation="horizontal"
                  surface
                  className="grid grid-cols-2 gap-2 rounded-xl p-2 divide-x-0 *:px-0 sm:grid-cols-5 sm:gap-1"
                >
                  <StatCell
                    label="Entry"
                    value={
                      <RollingNumber
                        value={sizing.entryPrice}
                        format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
                      />
                    }
                  />
                  <StatCell
                    label="Stop"
                    tone="text-bear"
                    value={
                      <RollingNumber
                        value={selectedStop.stopPrice}
                        format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
                      />
                    }
                  />
                  <StatCell
                    label="Lot"
                    value={
                      <RollingNumber
                        value={scaledSelected.lotSize}
                        format={{ minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false }}
                      />
                    }
                  />
                  <StatCell
                    label={isVi ? "Rủi ro" : "Risk"}
                    tone="text-bear"
                    value={`-$${Math.round(scaledSelected.riskUsd)}`}
                  />
                  <StatCell
                    label="TP1"
                    tone="text-bull"
                    value={`+$${Math.round(scaledSelected.tp1Usd)}`}
                  />
                </Kpi.Group>
              </>
            ) : null}
          </Card.Content>

          <Card.Footer variant="panel" className="py-1.5 px-3 text-[11px] text-muted-foreground flex-wrap gap-1">
            {isVi ? (
              <>
                <span>Hòa vốn:</span>
                <strong className="font-mono text-foreground">{sizing.breakevenWinRatePct.toFixed(1)}%</strong>
                <span>· Kỳ vọng WR 45%:</span>
                <strong className="font-mono text-foreground">{sizing.expectancyAt45WrR.toFixed(2)}R</strong>
                <span>· WR 55%:</span>
                <strong className="font-mono text-foreground">{sizing.expectancyAt55WrR.toFixed(2)}R</strong>
              </>
            ) : (
              <>
                <span>Breakeven:</span>
                <strong className="font-mono text-foreground">{sizing.breakevenWinRatePct.toFixed(1)}%</strong>
                <span>· 45% WR:</span>
                <strong className="font-mono text-foreground">{sizing.expectancyAt45WrR.toFixed(2)}R</strong>
                <span>· 55% WR:</span>
                <strong className="font-mono text-foreground">{sizing.expectancyAt55WrR.toFixed(2)}R</strong>
              </>
            )}
          </Card.Footer>
        </Card>

        <Card size="sm" as="section" className="min-w-0 overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-2 px-3 shrink-0">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Bảng lot nhanh" : "Quick lot table"}
            </Card.Title>
            <Card.Action className="font-mono text-[11px] text-muted-foreground">
              {isVi ? "Đệm spread:" : "Spread buf:"} {timing.slSpreadBuffer.toFixed(report.decimals)}
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin px-3 pb-2">
            <Table density="compact" striped className="w-full text-xs">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-6 py-1 px-1.5 font-medium">{isVi ? "Vốn" : "Balance"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 px-1.5 font-medium">{isVi ? "Rủi ro" : "Risk"}</TableHead>
                  {sizing.quickLotTable[0]?.lotsByStopDistance.map((cell, idx) => (
                    <TableHead
                      key={cell.stopLabel}
                      align="end"
                      className={cn(
                        "h-6 py-1 px-1.5 font-medium",
                        idx === closestStopColIdx && "text-primary font-semibold",
                      )}
                    >
                      Stop {cell.stopLabel}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sizing.quickLotTable.map((row) => {
                  const isRowMatch =
                    row.accountBalance === customBalance &&
                    Math.abs(row.riskPercent - customRiskPct) < 0.01;
                  return (
                    <TableRow
                      key={`${row.accountBalance}-${row.riskPercent}`}
                      className={cn("font-mono", isRowMatch && "bg-primary/10")}
                    >
                      <TableCell className="py-1 px-1.5 tabular-nums">{row.accountBalance.toLocaleString("en-US")}</TableCell>
                      <TableCell align="end" className="py-1 px-1.5">{row.riskPercent.toFixed(2)}%</TableCell>
                      {row.lotsByStopDistance.map((cell, idx) => (
                        <TableCell
                          key={cell.stopLabel}
                          align="end"
                          className={cn(
                            "py-1 px-1.5",
                            isRowMatch && idx === closestStopColIdx && "text-primary font-bold",
                          )}
                        >
                          {cell.lotSize.toFixed(3)}
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card.Content>
          <Card.Footer variant="panel" className="py-1.5 px-3 flex-wrap justify-between gap-2 shrink-0">
            <span className="text-[11px] text-muted-foreground">
              {isVi ? "Mục 8.7 · Không nhồi lệnh ngược chiều" : "Sec 8.7 · Never average down"}
            </span>
            <AntiDcaSheet
              report={report}
              selectedStopDistance={selectedStop?.stopDistance ?? sizing.stopDistance}
              selectedLotSize={scaledSelected?.lotSize ?? sizing.recommendedLotSize}
              accountBalance={customBalance}
              riskPercent={customRiskPct}
              isVi={isVi}
              defaultOpen={initialAntiDcaOpen}
            />
          </Card.Footer>
        </Card>
      </div>

      {/* Column 3: SOP 10.2 Trigger Gate + Live Context + 10 Screen Rules Sheet */}
      <Frame className="min-w-0 md:col-span-2 lg:col-span-1 lg:h-full lg:min-h-0 flex flex-col rounded-2xl">
        <Frame.Header className="py-2 px-3 shrink-0">
          <Frame.Title className="text-xs font-semibold">
            {isVi ? "Chín câu hỏi trước khi bóp cò" : "Nine questions before the trigger"}
          </Frame.Title>
          <Frame.Action className="flex items-center gap-1.5">
            <span className="font-mono text-xs text-muted-foreground">
              SOP 10.2 · {sopPassedCount}/9
            </span>
            <Badge variant={triggerReady ? "success" : "warning"} size="sm">
              {triggerReady ? (isVi ? "VÀO ĐƯỢC" : "GO") : isVi ? "ĐỨNG NGOÀI" : "HOLD"}
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin rounded-t-xl">
          {effectiveSop.map((question) => (
            <Frame.Row key={question.index} className="px-3 py-1.5 items-start">
              <Frame.Content>
                <p className="text-xs font-normal text-foreground whitespace-normal leading-snug">
                  <span className="font-mono text-muted-foreground">{question.index}. </span>
                  {isVi ? question.questionVi : question.questionEn}
                </p>
                {!question.effectivePassed ? (
                  <p className="text-[11px] whitespace-normal text-warn leading-snug">
                    {isVi ? question.ifNoActionVi : question.ifNoActionEn}
                  </p>
                ) : null}
              </Frame.Content>
              <Frame.Actions>
                {manual ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-pressed={question.effectivePassed}
                    onClick={() =>
                      setSopOverrides((prev) => ({
                        ...prev,
                        [question.index]: !question.effectivePassed,
                      }))
                    }
                    className="h-6 px-1.5"
                  >
                    <Badge variant={question.effectivePassed ? "success" : "warning"} size="sm">
                      {question.effectivePassed ? (isVi ? "Có" : "Yes") : isVi ? "Không" : "No"}
                    </Badge>
                  </Button>
                ) : (
                  <Badge variant={question.effectivePassed ? "success" : "warning"} size="sm">
                    {question.effectivePassed ? (isVi ? "Có" : "Yes") : isVi ? "Không" : "No"}
                  </Badge>
                )}
              </Frame.Actions>
            </Frame.Row>
          ))}
        </Frame.Panel>

        {/* Live Context Strip */}
        <div className="shrink-0 grid grid-cols-3 divide-x divide-border/50 border-t border-border/60 bg-background/50 px-2 py-1.5 text-[11px]">
          <div className="px-1.5 min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">HTF / LTF</div>
            <div className="font-mono font-semibold truncate">
              {structure.htfBias.toUpperCase().slice(0, 4)} / {structure.ltfBias.toUpperCase().slice(0, 4)}
            </div>
          </div>
          <div className="px-1.5 min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Killzone</div>
            <div className={cn("font-mono font-semibold truncate", timing.isInKillzone ? "text-bull" : "text-muted-foreground")}>
              {timing.activeKillzoneLabel ?? (isVi ? "Ngoài KZ" : "Outside")}
            </div>
          </div>
          <div className="px-1.5 min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{isVi ? "Tin đỏ" : "News"}</div>
            <div className={cn("font-mono font-semibold truncate", timing.hasHighImpactNewsSoon ? "text-bear" : "text-bull")}>
              {timing.hasHighImpactNewsSoon
                ? `${timing.minutesToNews ?? 0}m`
                : isVi
                  ? "Sạch"
                  : "Clear"}
            </div>
          </div>
        </div>

        <Frame.Footer className="py-1.5 px-3 flex-wrap justify-between gap-1.5 shrink-0">
          {onOpenFunnel ? (
            <Button type="button" variant="ghost" size="xs" onClick={onOpenFunnel} className="gap-1">
              <ArrowLeftIcon className="size-3" aria-hidden="true" />
              {isVi ? "Đọc Thị Trường" : "Market Read"}
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
              {isVi ? "10 luật kỷ luật" : "10 screen rules"}
            </span>
          )}
          <Sheet side="right">
            <Sheet.Trigger render={<Button variant="outline" size="xs" className="gap-1.5" />}>
              <ScrollTextIcon className="size-3.5" aria-hidden="true" />
              {isVi ? "Mười luật treo cạnh màn hình" : "Ten rules beside the screen"}
            </Sheet.Trigger>
            <Sheet.Content>
              <Sheet.Header
                title={isVi ? "Mười luật treo cạnh màn hình" : "Ten rules beside the screen"}
                description={isVi ? "Đọc nhanh trước khi vào lệnh." : "Quick discipline check before execution."}
              />
              <Sheet.Body className="overflow-x-hidden">
                <Frame variant="plain" className="min-w-0">
                  <Frame.Panel className="rounded-xl min-w-0">
                    {report.stage6Scorecard.screenRules.map((rule) => (
                      <Frame.Row key={rule.index} className="items-start gap-2.5 px-3 py-2.5 min-w-0">
                        <span className="font-mono text-xs text-muted-foreground w-5 shrink-0 text-right tabular-nums pt-0.5">
                          {rule.index}.
                        </span>
                        <p className="min-w-0 flex-1 text-xs leading-relaxed text-foreground whitespace-normal break-words">
                          {isVi ? rule.ruleVi : rule.ruleEn}
                        </p>
                      </Frame.Row>
                    ))}
                  </Frame.Panel>
                </Frame>
              </Sheet.Body>
              <Sheet.Footer>
                <Sheet.Close render={<Button variant="outline" className="w-full" />}>
                  {isVi ? "Đóng" : "Close"}
                </Sheet.Close>
              </Sheet.Footer>
            </Sheet.Content>
          </Sheet>
        </Frame.Footer>
      </Frame>
    </div>
  );
}

function StatCell({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <Kpi className="gap-0">
      <Kpi.Title className="text-[10px] uppercase tracking-wider">{label}</Kpi.Title>
      <Kpi.Value className={cn("font-mono text-xs font-semibold tabular-nums", tone)}>{value}</Kpi.Value>
    </Kpi>
  );
}
