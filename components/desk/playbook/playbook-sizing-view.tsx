import { useMemo, useState, type ReactNode } from "react";
import { buildDcaHazardTable, type PlaybookTelemetryReport } from "@/lib/playbook";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { cn } from "@/lib/utils";
import { RollingNumber } from "@/components/panelui/rolling-number";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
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
        <ButtonGroup
          aria-label={isVi ? "Bốn cách đặt stop" : "Four stop placements"}
          className="mt-2 max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {sizing.stopPlacementOptions.map((option) => (
            <Button
              key={option.id}
              variant="ghost"
              size="xs"
              aria-pressed={stopId === option.id}
              onClick={() => setStopId(option.id)}
              className="h-7 px-2 text-[11px] font-medium"
            >
              {isVi ? option.nameVi : option.nameEn}
            </Button>
          ))}
        </ButtonGroup>
        {selected ? (
          <dl className="mt-3 grid gap-2 sm:grid-cols-4">
            <Stat
              label="Entry"
              value={<RollingNumber value={sizing.entryPrice} format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals }} />}
            />
            <Stat
              label="Stop"
              value={<RollingNumber value={selected.stopPrice} format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals }} />}
            />
            <Stat
              label="R:R"
              value={<RollingNumber value={selected.rrToTp1} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />}
            />
            <Stat
              label={isVi ? "Lot" : "Lot"}
              value={<RollingNumber value={selected.lotSize} format={{ minimumFractionDigits: 3, maximumFractionDigits: 3 }} />}
            />
          </dl>
        ) : null}
        <p className="mt-2 text-[11px] text-muted-foreground flex flex-wrap items-baseline gap-1">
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
        </p>
      </section>

      <section className="rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Bảng lot nhanh" : "Quick lot table"}</h2>
        <Table density="compact" striped containerClassName="mt-2" className="min-w-[36rem] text-[11px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-7 py-1 pr-2 font-medium">{isVi ? "Vốn" : "Balance"}</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">{isVi ? "Rủi ro" : "Risk"}</TableHead>
              {sizing.quickLotTable[0]?.lotsByStopDistance.map((cell) => (
                <TableHead key={cell.stopLabel} align="end" className="h-7 py-1 pr-2 font-medium">
                  Stop {cell.stopLabel}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sizing.quickLotTable.map((row) => (
              <TableRow key={`${row.accountBalance}-${row.riskPercent}`} className="font-mono">
                <TableCell className="py-1.5 pr-2 tabular-nums">{row.accountBalance.toLocaleString("en-US")}</TableCell>
                <TableCell align="end" className="py-1.5 pr-2">{row.riskPercent.toFixed(2)}%</TableCell>
                {row.lotsByStopDistance.map((cell) => (
                  <TableCell key={cell.stopLabel} align="end" className="py-1.5 pr-2">
                    {cell.lotSize.toFixed(3)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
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
        <Table density="compact" striped containerClassName="mt-2" className="min-w-[40rem] text-[11px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-7 py-1 pr-2 font-medium">{isVi ? "Lần" : "Adds"}</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">{isVi ? "Tổng lot" : "Total lots"}</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">{isVi ? "Giá TB" : "Average"}</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">Stop</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">{isVi ? "Lỗ tại stop" : "Loss at stop"}</TableHead>
              <TableHead align="end" className="h-7 py-1 font-medium">{isVi ? "% tài khoản" : "Account %"}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.rows.map((row) => (
              <TableRow key={row.entryCount} className="font-mono">
                <TableCell className="py-1.5 pr-2">{isVi ? row.labelVi : row.labelEn}</TableCell>
                <TableCell align="end" className="py-1.5 pr-2">
                  <RollingNumber
                    value={row.totalLots}
                    format={{ minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false }}
                    duration={240}
                  />
                </TableCell>
                <TableCell align="end" className="py-1.5 pr-2">
                  <RollingNumber
                    value={row.averageEntryPrice}
                    format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
                    duration={240}
                  />
                </TableCell>
                <TableCell align="end" className="py-1.5 pr-2">
                  <RollingNumber
                    value={row.stopPrice}
                    format={{ minimumFractionDigits: report.decimals, maximumFractionDigits: report.decimals, useGrouping: false }}
                    duration={240}
                  />
                </TableCell>
                <TableCell align="end" className="py-1.5 pr-2">
                  <RollingNumber
                    value={row.lossAtStopUsd}
                    format={{ maximumFractionDigits: 0, useGrouping: false }}
                    duration={240}
                  />
                </TableCell>
                <TableCell align="end" className={cn("py-1.5", row.exceedsDailyGuard ? "text-red-300" : "text-foreground")}>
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
        <ul className="mt-2 space-y-1">
          {table.tailScenarios.map((scenario) => (
            <li key={`${scenario.entryCount}-${scenario.adversePrice}`} className="text-[11px] text-bear/80 flex flex-wrap items-baseline gap-1">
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
