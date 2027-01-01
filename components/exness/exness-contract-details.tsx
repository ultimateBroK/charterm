"use client";

import { Badge } from "@/components/panelui/badge";
import type {
  ExnessAccountInfo,
  ExnessHmrPeriod,
  ExnessInstrumentConditions,
  ExnessLimits,
} from "@/lib/exness/types";
import { exnessTripleSwapDay } from "./exness-calc";

export function ExnessContractDetailsBody({
  cond,
  account,
  hmrPeriods,
  limits,
  leverage,
  isVi,
}: {
  cond: ExnessInstrumentConditions | null | undefined;
  account?: ExnessAccountInfo;
  hmrPeriods: ExnessHmrPeriod[];
  limits?: ExnessLimits | null;
  leverage: number;
  isVi: boolean;
}) {
  if (!cond) {
    return (
      <p className="text-caption text-muted-foreground">
        {isVi
          ? "Chưa tải được thông số hợp đồng từ Exness API."
          : "Contract conditions have not loaded from Exness API yet."}
      </p>
    );
  }

  const pointSize = (10 ** -Math.max(0, cond.pointDigits)).toFixed(cond.pointDigits);
  const rows: [string, string][] = [
    [isVi ? "Quy mô hợp đồng" : "Contract size", cond.contractSize || "—"],
    ["Tick size", pointSize],
    [
      isVi ? "Lot tối thiểu / tối đa" : "Min / Max lot",
      `${cond.volumeMin} / ${cond.volumeMax}`,
    ],
    [isVi ? "Bước khối lượng" : "Volume step", `${cond.volumeStep} lot`],
    [isVi ? "Chế độ khớp lệnh" : "Execution mode", cond.execMode || "—"],
    [isVi ? "Tiền tệ tính ký quỹ" : "Margin currency", cond.marginCurrency || "—"],
    [isVi ? "Hệ số ký quỹ" : "Margin multiplier", `${cond.marginPercent || "1"}× (1:${leverage})`],
    ["Swap B / S", `${cond.swapLong || "0"} / ${cond.swapShort || "0"} ${isVi ? "điểm" : "pts"}`],
    ["Swap ×3", exnessTripleSwapDay(cond)],
    [
      "Margin call / Stop-out",
      `${account?.marginCallLevel ?? "—"}% / ${account?.stopoutLevel ?? "—"}%`,
    ],
    ...(limits?.globalAccountRate
      ? ([
          [
            isVi ? "Giới hạn API" : "API rate limit",
            `${limits.globalAccountRate.limit} req / ${limits.globalAccountRate.windowSeconds}s`,
          ],
        ] as [string, string][])
      : []),
  ];

  return (
    <div className="space-y-3 text-caption text-muted-foreground">
      <div className="rounded-xl border border-border/65 bg-muted/30 dark:bg-white/[0.025] overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-border/50 px-3 py-2">
          <strong className="font-sans text-caption font-semibold text-foreground">
            {isVi ? "Trạng thái phiên" : "Session status"}
          </strong>
          <Badge variant={cond.tradeMode === "enabled" ? "success" : "warning"} size="sm">
            {cond.tradeMode === "enabled"
              ? isVi ? "Mở cửa" : "Open"
              : cond.tradeMode || (isVi ? "Đóng cửa" : "Closed")}
          </Badge>
        </div>
        <div className="grid grid-cols-3 divide-x divide-border/50 text-micro">
          <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
            <span className="text-muted-foreground truncate">{isVi ? "Nhóm" : "Category"}</span>
            <span className="font-medium text-foreground truncate">{cond.category || "—"}</span>
          </div>
          <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
            <span className="text-muted-foreground truncate">{isVi ? "Chế độ" : "Calc mode"}</span>
            <span className="font-mono font-medium text-foreground truncate">{cond.calcMode || "—"}</span>
          </div>
          <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
            <span className="text-muted-foreground truncate">{isVi ? "Cặp tiền" : "Pair"}</span>
            <span className="font-mono font-medium text-foreground truncate">
              {cond.baseCurrency}/{cond.quoteCurrency}
            </span>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 gap-x-3 text-micro">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-mono tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      {hmrPeriods.length > 0 && (
        <div className="rounded-xl border border-warn/35 bg-warn/8 p-2.5 space-y-1.5 text-micro">
          <div className="font-semibold text-warn">
            {isVi
              ? `Giai đoạn nâng ký quỹ HMR (${hmrPeriods.length})`
              : `High margin requirement periods (${hmrPeriods.length})`}
          </div>
          <div className="space-y-1 max-h-28 overflow-y-auto scrollbar-thin font-mono tabular-nums text-foreground/90">
            {hmrPeriods.slice(0, 6).map((p, idx) => (
              <div key={`${p.start ?? ""}-${idx}`} className="flex items-center justify-between gap-2">
                <span className="truncate">{p.start ?? "—"} → {p.end ?? "—"}</span>
                <span className="shrink-0 text-warn">
                  {p.leverage ? `1:${p.leverage}` : p.marginPercent ? `${p.marginPercent}×` : "HMR"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {cond.tradeSessions.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-micro font-semibold text-foreground">
            {isVi ? "Lịch phiên giao dịch (UTC)" : "Weekly trading sessions (UTC)"}
          </div>
          <div className="max-h-36 overflow-y-auto scrollbar-thin rounded-xl border border-border/60 divide-y divide-border/45 text-micro font-mono tabular-nums">
            {cond.tradeSessions.map((s, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                <span className="truncate text-foreground/90">
                  {s.weekStartTime} → {s.weekEndTime}
                </span>
                <span className={s.tradeMode === "enabled" ? "text-bull shrink-0" : "text-muted-foreground shrink-0"}>
                  {s.tradeMode === "enabled" ? (isVi ? "Mở" : "Open") : (isVi ? "Đóng" : "Closed")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
