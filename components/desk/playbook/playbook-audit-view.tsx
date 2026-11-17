import type { ReactNode } from "react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { SETUP_METADATA, type PriceActionSetupType } from "@/lib/signals/price-action-engine";
import { Kpi } from "@/components/panelui/kpi";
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

  return (
    <div className="space-y-2.5">
      <section className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          label={isVi ? "Win rate" : "Win rate"}
          value={<RollingNumber value={audit.winRatePct / 100} format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }} />}
          detail={`${audit.winTrades}/${audit.totalTrades || 0}`}
        />
        <Card
          label="Expectancy"
          value={
            <span className="inline-flex items-baseline">
              <RollingNumber value={audit.expectancyR} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
              R
            </span>
          }
          detail={`PF ${audit.profitFactor}`}
        />
        <Card
          label={isVi ? "MAE trung bình" : "Average MAE"}
          value={<RollingNumber value={audit.avgMaePoints} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />}
          detail={isVi ? audit.maeDiagnosticVi : audit.maeDiagnosticEn}
        />
        <Card
          label={isVi ? "MFE trung bình" : "Average MFE"}
          value={<RollingNumber value={audit.avgMfePoints} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />}
          detail={isVi ? audit.mfeDiagnosticVi : audit.mfeDiagnosticEn}
        />
      </section>

      <section className="rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Hiệu suất theo setup" : "Performance by setup"}</h2>
        <Table density="compact" striped containerClassName="mt-2" className="min-w-[36rem] text-[11px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-7 py-1 pr-2 font-medium">Setup</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">{isVi ? "Lệnh" : "Trades"}</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">WR</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">E (R)</TableHead>
              <TableHead align="end" className="h-7 py-1 font-medium">PF</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SETUPS.map((setup) => {
              const stat = audit.setupBreakdown.find((row) => row.setup === setup);
              const meta = SETUP_METADATA[setup];
              return (
                <TableRow key={setup}>
                  <TableCell className="py-1.5 pr-2">{meta.section} {isVi ? meta.vi : meta.en}</TableCell>
                  <TableCell align="end" className="py-1.5 pr-2 font-mono">{stat?.tradesCount ?? 0}</TableCell>
                  <TableCell align="end" className="py-1.5 pr-2 font-mono">{(stat?.winRate ?? 0).toFixed(1)}%</TableCell>
                  <TableCell align="end" className="py-1.5 pr-2 font-mono">{(stat?.expectancyR ?? 0).toFixed(2)}</TableCell>
                  <TableCell align="end" className="py-1.5 font-mono">{(stat?.profitFactor ?? 0).toFixed(2)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {isVi
            ? `Hạng A đã vào: ${audit.gradeDistribution.gradeA}. Hạng B/C đã bỏ: ${audit.gradeDistribution.skippedTrades}.`
            : `Grade A taken: ${audit.gradeDistribution.gradeA}. Grade B/C skipped: ${audit.gradeDistribution.skippedTrades}.`}
        </p>
      </section>

      <section className="rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Xác suất chuỗi thua trong 100 lệnh" : "Losing-streak probability in 100 trades"}</h2>
        <p className="text-[11px] text-muted-foreground">{isVi ? "Mục 8.4. Chuỗi thua là toán, không phải hệ thống hỏng." : "Section 8.4. A losing streak is math, not a broken system."}</p>
        <Table density="compact" striped containerClassName="mt-2" className="min-w-[28rem] text-[11px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-7 py-1 pr-2 font-medium">WR</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">{isVi ? "Chuỗi ≥5" : "Streak ≥5"}</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">{isVi ? "Chuỗi ≥8" : "Streak ≥8"}</TableHead>
              <TableHead align="end" className="h-7 py-1 pr-2 font-medium">{isVi ? "Chuỗi ≥10" : "Streak ≥10"}</TableHead>
              <TableHead align="end" className="h-7 py-1 font-medium">{isVi ? "Chuỗi ≥12" : "Streak ≥12"}</TableHead>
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
      </section>

      <section className="rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Lệnh vừa kiểm chứng" : "Recently audited trades"}</h2>
        {audit.recentTrades.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {isVi ? "Chưa có lệnh đóng. Không sửa luật trên mẫu rỗng." : "No closed trades yet. Do not rewrite the rule on an empty sample."}
          </p>
        ) : (
          <Table density="compact" striped framed maxHeight="320px" containerClassName="mt-2" className="min-w-[40rem] text-[11px]">
            <TableHeader className="in-data-[sticky]:bg-card">
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-7 py-1 pr-2 font-medium">#</TableHead>
                <TableHead className="h-7 py-1 pr-2 font-medium">Setup</TableHead>
                <TableHead className="h-7 py-1 pr-2 font-medium">{isVi ? "Hướng" : "Side"}</TableHead>
                <TableHead align="end" className="h-7 py-1 pr-2 font-medium">R</TableHead>
                <TableHead align="end" className="h-7 py-1 pr-2 font-medium">MAE</TableHead>
                <TableHead align="end" className="h-7 py-1 font-medium">MFE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {audit.recentTrades.map((trade) => (
                <TableRow key={trade.id} className="font-mono">
                  <TableCell className="py-1.5 pr-2">{trade.id}</TableCell>
                  <TableCell className="py-1.5 pr-2">{isVi ? trade.setupNameVi : trade.setupNameEn}</TableCell>
                  <TableCell className="py-1.5 pr-2">{trade.direction}</TableCell>
                  <TableCell align="end" className="py-1.5 pr-2">{trade.pnlR.toFixed(2)}</TableCell>
                  <TableCell align="end" className="py-1.5 pr-2">{formatPlaybookPrice(trade.maePoints, decimals)}</TableCell>
                  <TableCell align="end" className="py-1.5">{formatPlaybookPrice(trade.mfePoints, decimals)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}

function Card({ label, value, detail }: { label: string; value: ReactNode; detail: string }) {
  return (
    <Kpi surface className="rounded-2xl p-3 shadow-none">
      <Kpi.Header>
        <Kpi.Title className="text-[11px] uppercase tracking-wider">{label}</Kpi.Title>
      </Kpi.Header>
      <Kpi.Content>
        <Kpi.Value className="font-sans text-lg">{value}</Kpi.Value>
      </Kpi.Content>
      <Kpi.Footer className="text-[11px]">{detail}</Kpi.Footer>
    </Kpi>
  );
}
