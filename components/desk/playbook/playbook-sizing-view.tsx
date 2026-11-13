import { useMemo, useState, type ReactNode } from "react";
import { buildDcaHazardTable, type PlaybookTelemetryReport } from "@/lib/playbook";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";
import { NumberFlow } from "@/components/ui/number-flow";
import { formatPlaybookPrice } from "./format";

export function PlaybookSizingView({
  report,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
}) {
  const sizing = report.stage7Sizing;
  const [stopId, setStopId] = useState(sizing.stopPlacementOptions[0]?.id ?? "structure");
  const [step, setStep] = useState(sizing.dcaHazard.dcaStepDistance);
  const [adds, setAdds] = useState(5);
  const selected = sizing.stopPlacementOptions.find((option) => option.id === stopId) ?? sizing.stopPlacementOptions[0];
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

  return (
    <div className="space-y-2.5">
      <section className="rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Bốn cách đặt stop" : "Four stop placements"}</h2>
        <p className="text-xs text-muted-foreground">
          {isVi ? "Mục 8.1. Tiền suy ra từ stop, không ngược lại." : "Section 8.1. Money follows the stop, not the other way around."}
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {sizing.stopPlacementOptions.map((option) => (
            <Button
              key={option.id}
              variant="outline"
              size="sm"
              onClick={() => setStopId(option.id)}
              className={cn(
                "h-auto px-2 py-1 text-[11px] font-normal",
                stopId === option.id
                  ? "border-primary bg-primary/15 text-primary hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                  : "border-border text-muted-foreground hover:not-disabled:text-foreground",
              )}
            >
              {isVi ? option.nameVi : option.nameEn}
            </Button>
          ))}
        </div>
        {selected ? (
          <dl className="mt-3 grid gap-2 sm:grid-cols-4">
            <Stat
              label="Entry"
              value={<NumberFlow value={sizing.entryPrice} format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals }} />}
            />
            <Stat
              label="Stop"
              value={<NumberFlow value={selected.stopPrice} format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals }} />}
            />
            <Stat
              label="R:R"
              value={<NumberFlow value={selected.rrToTp1} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />}
            />
            <Stat
              label={isVi ? "Lot" : "Lot"}
              value={<NumberFlow value={selected.lotSize} format={{ minimumFractionDigits: 3, maximumFractionDigits: 3 }} />}
            />
          </dl>
        ) : null}
        <p className="mt-2 text-[11px] text-muted-foreground">
          {isVi
            ? `Hòa vốn cần thắng ${sizing.breakevenWinRatePct}%. Kỳ vọng ở WR 45% là ${sizing.expectancyAt45WrR}R, ở WR 55% là ${sizing.expectancyAt55WrR}R.`
            : `Breakeven needs a ${sizing.breakevenWinRatePct}% win rate. Expectancy is ${sizing.expectancyAt45WrR}R at 45% WR and ${sizing.expectancyAt55WrR}R at 55% WR.`}
        </p>
      </section>

      <section className="overflow-x-auto rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Bảng lot nhanh" : "Quick lot table"}</h2>
        <table className="mt-2 w-full min-w-[36rem] text-left text-[11px]">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 pr-2 font-medium">{isVi ? "Vốn" : "Balance"}</th>
              <th className="py-1 pr-2 font-medium">{isVi ? "Rủi ro" : "Risk"}</th>
              {sizing.quickLotTable[0]?.lotsByStopDistance.map((cell) => (
                <th key={cell.stopLabel} className="py-1 pr-2 font-medium">Stop {cell.stopLabel}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sizing.quickLotTable.map((row) => (
              <tr key={`${row.accountBalance}-${row.riskPercent}`} className="border-t border-border/50 font-mono">
                <td className="py-1 pr-2">{row.accountBalance.toLocaleString("en-US")}</td>
                <td className="py-1 pr-2">{row.riskPercent.toFixed(2)}%</td>
                {row.lotsByStopDistance.map((cell) => (
                  <td key={cell.stopLabel} className="py-1 pr-2">{cell.lotSize.toFixed(3)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-xl border border-bear/30 bg-card p-3">
        <h2 className="text-sm font-semibold text-bear">{isVi ? "Mô phỏng nhồi lệnh ngược chiều" : "Averaging-down hazard"}</h2>
        <p className="text-xs text-muted-foreground">
          {isVi
            ? "Mục 8.7. Lot đều, stop giữ nguyên khoảng cách sau entry cuối. Đây không phải kế hoạch vào lệnh."
            : "Section 8.7. Equal lots, stop kept a fixed distance beyond the last add. This is not an entry plan."}
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-[11px] text-muted-foreground">
            {isVi ? "Bước giá nhồi" : "Add step"}
            <input
              type="number"
              min="0"
              step="any"
              value={step}
              onChange={(event) => setStep(Number(event.target.value))}
              className="mt-1 block w-28 rounded border border-border bg-background px-2 py-1 font-mono text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
          </label>
          <label className="text-[11px] text-muted-foreground">
            {isVi ? "Số lần nhồi" : "Adds"}
            <select
              value={adds}
              onChange={(event) => setAdds(Number(event.target.value))}
              className="mt-1 block rounded border border-border bg-background px-2 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {[1, 2, 3, 4, 5].map((count) => (
                <option key={count} value={count}>{count}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-[11px]">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-2 font-medium">{isVi ? "Lần" : "Adds"}</th>
                <th className="py-1 pr-2 font-medium">{isVi ? "Tổng lot" : "Total lots"}</th>
                <th className="py-1 pr-2 font-medium">{isVi ? "Giá TB" : "Average"}</th>
                <th className="py-1 pr-2 font-medium">Stop</th>
                <th className="py-1 pr-2 font-medium">{isVi ? "Lỗ tại stop" : "Loss at stop"}</th>
                <th className="py-1 font-medium">{isVi ? "% tài khoản" : "Account %"}</th>
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.entryCount} className="border-t border-border/50 font-mono">
                  <td className="py-1 pr-2">{isVi ? row.labelVi : row.labelEn}</td>
                  <td className="py-1 pr-2">{row.totalLots.toFixed(3)}</td>
                  <td className="py-1 pr-2">{formatPlaybookPrice(row.averageEntryPrice, report.decimals)}</td>
                  <td className="py-1 pr-2">{formatPlaybookPrice(row.stopPrice, report.decimals)}</td>
                  <td className="py-1 pr-2">{row.lossAtStopUsd.toFixed(0)}</td>
                  <td className={cn("py-1", row.exceedsDailyGuard ? "text-red-300" : "text-foreground")}>{row.accountLossPct.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-2 space-y-1">
          {table.tailScenarios.map((scenario) => (
            <li key={`${scenario.entryCount}-${scenario.adversePrice}`} className="text-[11px] text-bear/80">
              {isVi ? scenario.scenarioVi : scenario.scenarioEn}: {formatPlaybookPrice(scenario.adversePrice, report.decimals)} → {scenario.lossUsd.toFixed(0)} USD ({scenario.accountLossPct.toFixed(2)}%)
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border border-border/50 bg-muted/30 px-2 py-1.5">
      <dt className="text-[10px] text-muted-foreground">{label}</dt>
      <dd className="font-sans font-semibold tabular-nums text-sm">{value}</dd>
    </div>
  );
}
