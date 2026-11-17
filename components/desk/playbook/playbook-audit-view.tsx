import type { ReactNode } from "react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { SETUP_METADATA, type PriceActionSetupType } from "@/lib/signals/price-action-engine";
import { Kpi } from "@/components/panelui/kpi";
import { RollingNumber } from "@/components/panelui/rolling-number";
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

      <section className="overflow-x-auto rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Hiệu suất theo setup" : "Performance by setup"}</h2>
        <table className="mt-2 w-full min-w-[36rem] text-left text-[11px]">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 pr-2 font-medium">Setup</th>
              <th className="py-1 pr-2 font-medium">{isVi ? "Lệnh" : "Trades"}</th>
              <th className="py-1 pr-2 font-medium">WR</th>
              <th className="py-1 pr-2 font-medium">E (R)</th>
              <th className="py-1 font-medium">PF</th>
            </tr>
          </thead>
          <tbody>
            {SETUPS.map((setup) => {
              const stat = audit.setupBreakdown.find((row) => row.setup === setup);
              const meta = SETUP_METADATA[setup];
              return (
                <tr key={setup} className="border-t border-border/50">
                  <td className="py-1 pr-2">{meta.section} {isVi ? meta.vi : meta.en}</td>
                  <td className="py-1 pr-2 font-mono">{stat?.tradesCount ?? 0}</td>
                  <td className="py-1 pr-2 font-mono">{(stat?.winRate ?? 0).toFixed(1)}%</td>
                  <td className="py-1 pr-2 font-mono">{(stat?.expectancyR ?? 0).toFixed(2)}</td>
                  <td className="py-1 font-mono">{(stat?.profitFactor ?? 0).toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {isVi
            ? `Hạng A đã vào: ${audit.gradeDistribution.gradeA}. Hạng B/C đã bỏ: ${audit.gradeDistribution.skippedTrades}.`
            : `Grade A taken: ${audit.gradeDistribution.gradeA}. Grade B/C skipped: ${audit.gradeDistribution.skippedTrades}.`}
        </p>
      </section>

      <section className="overflow-x-auto rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Xác suất chuỗi thua trong 100 lệnh" : "Losing-streak probability in 100 trades"}</h2>
        <p className="text-[11px] text-muted-foreground">{isVi ? "Mục 8.4. Chuỗi thua là toán, không phải hệ thống hỏng." : "Section 8.4. A losing streak is math, not a broken system."}</p>
        <table className="mt-2 w-full min-w-[28rem] text-left text-[11px]">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 pr-2 font-medium">WR</th>
              <th className="py-1 pr-2 font-medium">{isVi ? "Chuỗi ≥5" : "Streak ≥5"}</th>
              <th className="py-1 pr-2 font-medium">{isVi ? "Chuỗi ≥8" : "Streak ≥8"}</th>
              <th className="py-1 pr-2 font-medium">{isVi ? "Chuỗi ≥10" : "Streak ≥10"}</th>
              <th className="py-1 font-medium">{isVi ? "Chuỗi ≥12" : "Streak ≥12"}</th>
            </tr>
          </thead>
          <tbody>
            {audit.losingStreakTable.map((row) => (
              <tr key={row.winRatePct} className="border-t border-border/50 font-mono">
                <td className="py-1 pr-2">{row.winRatePct}%</td>
                <td className="py-1 pr-2">{row.streak5Pct.toFixed(1)}%</td>
                <td className="py-1 pr-2">{row.streak8Pct.toFixed(1)}%</td>
                <td className="py-1 pr-2">{row.streak10Pct.toFixed(1)}%</td>
                <td className="py-1">{row.streak12Pct.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="overflow-x-auto rounded-xl border border-border bg-card p-3">
        <h2 className="text-sm font-semibold">{isVi ? "Lệnh vừa kiểm chứng" : "Recently audited trades"}</h2>
        {audit.recentTrades.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {isVi ? "Chưa có lệnh đóng. Không sửa luật trên mẫu rỗng." : "No closed trades yet. Do not rewrite the rule on an empty sample."}
          </p>
        ) : (
          <table className="mt-2 w-full min-w-[40rem] text-left text-[11px]">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-2 font-medium">#</th>
                <th className="py-1 pr-2 font-medium">Setup</th>
                <th className="py-1 pr-2 font-medium">{isVi ? "Hướng" : "Side"}</th>
                <th className="py-1 pr-2 font-medium">R</th>
                <th className="py-1 pr-2 font-medium">MAE</th>
                <th className="py-1 font-medium">MFE</th>
              </tr>
            </thead>
            <tbody>
              {audit.recentTrades.map((trade) => (
                <tr key={trade.id} className="border-t border-border/50 font-mono">
                  <td className="py-1 pr-2">{trade.id}</td>
                  <td className="py-1 pr-2">{isVi ? trade.setupNameVi : trade.setupNameEn}</td>
                  <td className="py-1 pr-2">{trade.direction}</td>
                  <td className="py-1 pr-2">{trade.pnlR.toFixed(2)}</td>
                  <td className="py-1 pr-2">{formatPlaybookPrice(trade.maePoints, decimals)}</td>
                  <td className="py-1">{formatPlaybookPrice(trade.mfePoints, decimals)}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
