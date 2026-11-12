import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { cn } from "@/lib/utils";
import { RangeMeter } from "@/components/panelui/range-meter";
import { formatPlaybookPrice, metricTone, statusTone } from "./format";

export function PlaybookFunnelView({
  report,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
}) {
  const decimals = report.decimals;
  const position = Math.min(100, Math.max(0, report.stage1Structure.positionInRangePct));

  return (
    <div className="space-y-2.5">
      <section className="rounded-xl border border-border bg-card p-3">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {isVi ? "Dealing range" : "Dealing range"}
        </p>
        <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
          <span>{formatPlaybookPrice(report.stage1Structure.dealingRangeLow, decimals)}</span>
          <span>EQ {formatPlaybookPrice(report.stage1Structure.equilibrium, decimals)}</span>
          <span>{formatPlaybookPrice(report.stage1Structure.dealingRangeHigh, decimals)}</span>
        </div>
        <RangeMeter
          className="mt-2"
          min={0}
          max={100}
          value={position}
          marker={50}
          ticks={11}
          color="primary"
          label={isVi ? "Vị trí trong dealing range" : "Position in the dealing range"}
          valueText={`${position.toFixed(0)} percent of the dealing range`}
          formatValue={(value) => `${Math.round(value)}%`}
        />
        <p className="mt-2 text-xs text-foreground">
          {isVi ? report.stage1Structure.zoneRecommendationVi : report.stage1Structure.zoneRecommendationEn}
          {report.stage1Structure.inOteZone
            ? isVi
              ? " Giá đang nằm trong OTE 0.618-0.79."
              : " Price is inside the 0.618-0.79 OTE band."
            : ""}
        </p>
      </section>

      {report.stages.map((stage) => (
        <article key={stage.id} className="rounded-xl border border-border bg-card p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-mono text-muted-foreground">
                {isVi ? `Tầng ${stage.stageNumber}` : `Stage ${stage.stageNumber}`} · {stage.playbookSection}
              </p>
              <h2 className="text-sm font-semibold tracking-tight">
                {isVi ? stage.titleVi : stage.titleEn}
              </h2>
              <p className="text-xs text-muted-foreground">
                {isVi ? stage.questionVi : stage.questionEn}
              </p>
            </div>
            <span className={cn("rounded border px-1.5 py-0.5 text-[10px] font-semibold", statusTone(stage.status))}>
              {isVi ? stage.statusLabelVi : stage.statusLabelEn}
            </span>
          </div>
          <p className="mt-2 text-sm text-foreground">{isVi ? stage.verdictVi : stage.verdictEn}</p>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {stage.metrics.map((item) => (
              <div key={item.id} className="rounded-lg border border-border/50 bg-muted/30 px-2 py-1.5">
                <dt className="text-[10px] text-muted-foreground">{isVi ? item.labelVi : item.labelEn}</dt>
                <dd className={cn("font-mono text-xs font-semibold", metricTone(item.tone))}>{item.value}</dd>
                {(isVi ? item.subvalueVi : item.subvalueEn) ? (
                  <p className="text-[10px] text-muted-foreground">{isVi ? item.subvalueVi : item.subvalueEn}</p>
                ) : null}
              </div>
            ))}
          </dl>
          {stage.stageNumber === 1 ? (
            <ul className="mt-2 space-y-1">
              {report.stage1Structure.structureChecklist.map((item) => (
                <li key={item.id} className="text-[11px] text-muted-foreground">
                  <span className={item.passed ? "text-bull" : "text-warn"}>{item.passed ? "YES" : "NO"}</span>
                  {" "}
                  {isVi ? item.questionVi : item.questionEn}
                </li>
              ))}
            </ul>
          ) : null}
          {stage.stageNumber === 2 ? (
            <ul className="mt-2 space-y-1">
              {report.stage2Poi.activeZones.slice(0, 7).map((zone) => (
                <li key={zone.id} className="flex flex-wrap justify-between gap-2 text-[11px]">
                  <span>{isVi ? zone.labelVi : zone.labelEn}</span>
                  <span className="font-mono text-muted-foreground">
                    {formatPlaybookPrice(zone.midpoint, decimals)} · {isVi ? zone.freshnessLabelVi : zone.freshnessLabelEn}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {stage.stageNumber === 4 ? (
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">
              {report.stage4Timing.killzones.filter((kz) => kz.id !== "ny_lunch").map((kz) => (
                <li key={kz.id} className={cn("rounded border px-2 py-1 text-[11px]", kz.active ? "border-bull/40 text-bull" : "border-border/50 text-muted-foreground")}>
                  {kz.label} · VN {kz.vnHours} · NY {kz.nyHours}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-2 text-[11px] text-amber-200/90">
            {isVi ? `Lỗi thường gặp (Mục 13): ${stage.commonMistakeVi} ${stage.fixAdviceVi}` : `Common miss (Section 13): ${stage.commonMistakeEn} ${stage.fixAdviceEn}`}
          </p>
        </article>
      ))}
    </div>
  );
}
