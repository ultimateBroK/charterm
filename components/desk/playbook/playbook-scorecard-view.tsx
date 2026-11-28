"use client";

import { useMemo, useState } from "react";
import { ScrollTextIcon } from "lucide-react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import {
  GaugeArc,
  GaugeDot,
  GaugeMarks,
  GaugeTickFill,
  GaugeTickLabels,
  GaugeZones,
  LinearGauge,
} from "@/components/gauge";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { Checkbox } from "@/components/panelui/checkbox";
import { Frame } from "@/components/panelui/frame";
import { RadarChart, type RadarChartDatum } from "@/components/panelui/radar-chart";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Sheet } from "@/components/panelui/sheet";
import { Stat } from "@/components/panelui/stat";
import { cn } from "@/lib/utils";

const GRADE_COPY = {
  A: { vi: "Hạng A: được vào lệnh với 0.25% đến 0.50%.", en: "Grade A: executable at 0.25% to 0.50%." },
  B: { vi: "Hạng B: đứng ngoài. Ghi nhật ký: B trade, đã bỏ.", en: "Grade B: stand aside. Journal: B trade, skipped." },
  C: { vi: "Hạng C: đóng chart. Không nhìn lại trong phiên này.", en: "Grade C: close the chart. Do not revisit it this session." },
} as const;

const RADAR_SHORT_LABELS: Record<string, string> = {
  htf_structure: "HTF Bias",
  zone_freshness: "Fresh POI",
  signal_candle: "Candle",
  liquidity_logic: "Liquidity",
  killzone_session: "Killzone",
  news_filter: "News",
  risk_reward: "R:R ≥ 2:1",
};

const RADAR_SHORT_LABELS_VI: Record<string, string> = {
  htf_structure: "Cấu trúc",
  zone_freshness: "POI tươi",
  signal_candle: "Nến tín",
  liquidity_logic: "Thanh khoản",
  killzone_session: "Killzone",
  news_filter: "Tin đỏ",
  risk_reward: "R:R ≥ 2:1",
};

function shortenAxisLabel(id: string, label: string, isVi: boolean): string {
  const mapped = isVi ? RADAR_SHORT_LABELS_VI[id] : RADAR_SHORT_LABELS[id];
  if (mapped) return mapped;
  const clean = label.replace(/^\d+\.\s*/, "");
  return clean.length > 12 ? `${clean.slice(0, 11)}…` : clean;
}

export function PlaybookScorecardView({
  report,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
}) {
  const items = report.stage6Scorecard.scorecard.items;
  const [manual, setManual] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.score])),
  );

  const total = useMemo(
    () => items.reduce((sum, item) => sum + (manual ? (scores[item.id] ?? 0) : item.score), 0),
    [items, manual, scores],
  );
  const grade = total >= 7 ? "A" : total >= 5 ? "B" : "C";
  const verdict = GRADE_COPY[grade];
  const gradeVariant = grade === "A" ? "success" : grade === "B" ? "warning" : "destructive";

  const radarData = useMemo<RadarChartDatum[]>(
    () =>
      items.map((item) => {
        const enginePct = item.maxScore > 0 ? Math.round((item.score / item.maxScore) * 100) : 0;
        const manualVal = scores[item.id] ?? item.score;
        const manualPct = item.maxScore > 0 ? Math.round((manualVal / item.maxScore) * 100) : 0;
        return {
          pillar: shortenAxisLabel(item.id, isVi ? item.nameVi : item.name, isVi),
          engine: enginePct,
          ...(manual ? { manual: manualPct } : {}),
        };
      }),
    [isVi, items, manual, scores],
  );

  const gradeColor = grade === "A" ? "var(--bull)" : grade === "B" ? "var(--warn)" : "var(--bear)";

  return (
    <div className="grid grid-cols-1 gap-2 min-w-0 md:grid-cols-2 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(16rem,0.9fr)_minmax(0,1.2fr)_minmax(16rem,0.95fr)]">
      <div className="flex flex-col min-h-0 min-w-0 gap-2">
        <Card size="sm" as="section" className="shrink-0 min-w-0 rounded-2xl shadow-none">
          <Card.Header className="py-2 px-3">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Chế độ chấm điểm" : "Grading mode"}
            </Card.Title>
            <Card.Action>
              <ButtonGroup aria-label={isVi ? "Chế độ chấm điểm" : "Scoring mode"}>
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={!manual}
                  onClick={() => setManual(false)}
                  className="min-h-10 pointer-fine:min-h-0 pointer-fine:h-5.5 px-2 text-[13px] touch-manipulation"
                >
                  {isVi ? "Điểm máy" : "Engine"}
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={manual}
                  onClick={() => setManual(true)}
                  className="min-h-10 pointer-fine:min-h-0 pointer-fine:h-5.5 px-2 text-[13px] touch-manipulation"
                >
                  {isVi ? "Chấm tay" : "Manual"}
                </Button>
              </ButtonGroup>
            </Card.Action>
          </Card.Header>
          <Card.Content className="px-3 pb-2.5 space-y-2">
            <Stat>
              <Stat.Content>
                <Stat.Label className="text-[13px] leading-snug">
                  {isVi ? verdict.vi : verdict.en}
                </Stat.Label>
                <Stat.Value
                  size="sm"
                  className={cn(
                    grade === "A" ? "text-bull" : grade === "B" ? "text-warn" : "text-bear",
                  )}
                >
                  <RollingNumber value={total} />
                  <Stat.Unit>/9</Stat.Unit>
                </Stat.Value>
              </Stat.Content>
              <Badge variant={gradeVariant} size="sm">
                {isVi ? `Hạng ${grade}` : `Grade ${grade}`}
              </Badge>
            </Stat>
            <LinearGauge
              value={total}
              min={0}
              max={9}
              orientation="horizontal"
              length={240}
              padding={{ top: 10, right: 10, bottom: 20, left: 10 }}
              transition={{ type: "spring", visualDuration: 0.4, bounce: 0.14 }}
              aria-label={isVi ? "Phân bổ điểm A+" : "A+ score breakdown"}
            >
              <GaugeZones
                zones={[
                  { to: 5, color: "var(--bear)" },
                  { to: 7, color: "var(--warn)" },
                  { to: 9, color: "var(--bull)" },
                ]}
                width={7}
                opacity={0.22}
                gap={3}
                cap="round"
              />
              <GaugeTickFill
                count={9}
                offset={-11}
                length={4}
                litLength={6.5}
                width={2}
                color={gradeColor}
                dimColor="color-mix(in oklab, var(--muted-foreground) 25%, transparent)"
              />
              <GaugeArc width={7} color={gradeColor} cap="round" />
              <GaugeMarks values={[7]} length={12} width={2} color="var(--foreground)" opacity={0.85} />
              <GaugeDot radius={4.5} color={gradeColor} halo={3} haloColor="var(--card)" />
              <GaugeTickLabels
                count={3}
                offset={-19}
                fontSize={9}
                font="mono"
                color="var(--muted-foreground)"
              />
            </LinearGauge>
          </Card.Content>
        </Card>

        <Frame variant="band" className="flex-1 min-h-0 min-w-0 flex flex-col">
          <Frame.Header className="py-1.5 px-3 shrink-0">
            <Frame.Title className="text-xs font-semibold">{isVi ? "Hình thái 7 trụ A+" : "7-pillar A+ profile"}</Frame.Title>
            <Frame.Action className="font-mono text-xs">{total}/9</Frame.Action>
          </Frame.Header>
          <Frame.Panel className="flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden">
            <RadarChart
              data={radarData}
              axisKey="pillar"
              domain={[0, 100]}
              size={195}
              label={isVi ? "Biểu đồ 7 tiêu chí Scorecard A+" : "7-criteria A+ Scorecard radar"}
            >
              <RadarChart.Grid rings={4} />
              <RadarChart.Axis fontSize={10} offset={8} />
              <RadarChart.Series
                dataKey="engine"
                name={isVi ? "Điểm máy" : "Engine"}
                color="primary"
                fillOpacity={0.2}
                showDots
              />
              {manual ? (
                <RadarChart.Series
                  dataKey="manual"
                  name={isVi ? "Chấm tay" : "Manual"}
                  color="info"
                  fillOpacity={0.14}
                  showDots
                />
              ) : null}
              <RadarChart.Legend />
              <RadarChart.Tooltip formatValue={(value) => `${Math.round(value)}%`} />
            </RadarChart>
          </Frame.Panel>
        </Frame>
      </div>

      <Frame className="min-w-0 lg:h-full lg:min-h-0 flex flex-col rounded-2xl">
        <Frame.Header className="py-2 px-3 shrink-0">
          <Frame.Title className="text-xs font-semibold">{isVi ? "Scorecard A+ 9 điểm" : "9-point A+ scorecard"}</Frame.Title>
          <Frame.Action className="text-xs">
            {isVi ? "7 tiêu chí" : "7 criteria"}
          </Frame.Action>
        </Frame.Header>
        <Frame.Panel className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin rounded-t-xl">
          {items.map((item) => {
            const score = manual ? (scores[item.id] ?? 0) : item.score;
            return (
              <Frame.Row key={item.id} className="flex-col items-stretch gap-1.5 px-3 py-2 sm:flex-row sm:items-center">
                <Frame.Content>
                  <p className="text-xs font-medium text-foreground whitespace-normal leading-tight">
                    {isVi ? item.nameVi : item.name}
                  </p>
                  <p className="text-xs text-muted-foreground whitespace-normal leading-snug">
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
                            className="min-h-9 pointer-fine:min-h-0 pointer-fine:h-5.5 min-w-7 pointer-fine:min-w-6 px-1.5 text-[13px] font-mono touch-manipulation"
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
      </Frame>

      <Frame className="min-w-0 md:col-span-2 lg:col-span-1 lg:h-full lg:min-h-0 flex flex-col rounded-2xl">
        <Frame.Header className="py-2 px-3 shrink-0">
          <Frame.Title className="text-xs font-semibold">{isVi ? "Chín câu hỏi trước khi bóp cò" : "Nine questions before the trigger"}</Frame.Title>
          <Frame.Action className="font-mono text-xs">
            SOP 10.2 · {report.stage6Scorecard.sopPassedCount}/9
          </Frame.Action>
        </Frame.Header>
        <Frame.Panel className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin rounded-t-xl">
          {report.stage6Scorecard.sopChecklist.map((question) => (
            <Frame.Row key={question.index} className="px-3 py-1.5 items-start">
              <Frame.Content>
                <p className="text-xs font-normal text-foreground whitespace-normal leading-snug">
                  <span className="font-mono text-muted-foreground">{question.index}. </span>
                  {isVi ? question.questionVi : question.questionEn}
                </p>
                {!question.passed ? (
                  <p className="text-xs whitespace-normal text-warn leading-snug">
                    {isVi ? question.ifNoActionVi : question.ifNoActionEn}
                  </p>
                ) : null}
              </Frame.Content>
              <Frame.Actions>
                <Badge variant={question.passed ? "success" : "warning"} size="sm">
                  {question.passed ? (isVi ? "Có" : "Yes") : (isVi ? "Không" : "No")}
                </Badge>
              </Frame.Actions>
            </Frame.Row>
          ))}
        </Frame.Panel>
        <Frame.Footer className="py-1.5 px-3 flex-wrap justify-between gap-1.5 shrink-0">
          <span className="text-xs text-muted-foreground">
            {isVi ? "10 luật kỷ luật" : "10 screen rules"}
          </span>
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
