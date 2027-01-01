"use client";

import { useMemo, useState } from "react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";

type CalcPair = "XAUUSD" | "US500";
const CALC_SL_PRESETS: Record<CalcPair, number[]> = {
  XAUUSD: [12, 18, 25, 35],
  US500: [15, 22, 30, 45],
};

export function Intraday10kSizingCalc() {
  const [calcPair, setCalcPair] = useState<CalcPair>("XAUUSD");
  const [riskPct, setRiskPct] = useState<number>(1.5);
  const [slPoints, setSlPoints] = useState<number>(18);
  const [ddTier, setDdTier] = useState<"normal" | "dd45" | "dd75">("normal");

  const handleSelectCalcPair = (next: CalcPair) => {
    setCalcPair(next);
    setSlPoints(next === "XAUUSD" ? 18 : 22);
  };

  const sizing = useMemo(() => {
    const account = 10_000;
    const throttle = ddTier === "dd75" ? 0.25 : ddTier === "dd45" ? 0.5 : 1.0;
    const effRiskPct = Number((riskPct * throttle).toFixed(2));
    const riskUsd = Number(((account * effRiskPct) / 100).toFixed(0));
    const rewardUsd = Number((riskUsd * 2.0).toFixed(0));
    const usdPerPointPerLot = calcPair === "XAUUSD" ? 100 : 1;
    const rawLots = riskUsd / (slPoints * usdPerPointPerLot);
    const lotSize = Math.max(0.01, Math.floor(rawLots * 100) / 100);
    const dailyCushionUsd = Math.max(0, 400 - riskUsd);
    const winsForP1 = Math.ceil(800 / Math.max(1, rewardUsd));
    const winsForP2 = Math.ceil(600 / Math.max(1, rewardUsd));
    return {
      effRiskPct,
      riskUsd,
      rewardUsd,
      lotSize,
      dailyCushionUsd,
      winsForP1,
      winsForP2,
    };
  }, [calcPair, riskPct, slPoints, ddTier]);
  return (
        <ArticleCard className="my-4 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Cặp:</span>
              <ButtonGroup>
                {(["XAUUSD", "US500"] as const).map((p) => (
                  <Button
                    key={p}
                    size="xs"
                    variant={calcPair === p ? "default" : "outline"}
                    onClick={() => handleSelectCalcPair(p)}
                  >
                    {p}
                  </Button>
                ))}
              </ButtonGroup>

              <span className="text-xs font-semibold text-muted-foreground ml-1">Risk gốc:</span>
              <ButtonGroup>
                {[1.0, 1.5, 2.0].map((r) => (
                  <Button
                    key={r}
                    size="xs"
                    variant={riskPct === r ? "default" : "outline"}
                    onClick={() => setRiskPct(r)}
                  >
                    {r.toFixed(1)}%
                  </Button>
                ))}
              </ButtonGroup>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Trạng thái vốn:</span>
              <ButtonGroup>
                {(
                  [
                    { id: "normal", label: "Bình thường" },
                    { id: "dd45", label: "DD >= 4,5% (50%)" },
                    { id: "dd75", label: "DD >= 7,5% (25%)" },
                  ] as const
                ).map((t) => (
                  <Button
                    key={t.id}
                    size="xs"
                    variant={ddTier === t.id ? "default" : "outline"}
                    onClick={() => setDdTier(t.id)}
                  >
                    {t.label}
                  </Button>
                ))}
              </ButtonGroup>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              Khoảng Stop-Loss ({calcPair === "XAUUSD" ? "USD/oz" : "điểm chỉ số"}):
            </span>
            <ButtonGroup>
              {CALC_SL_PRESETS[calcPair].map((pts) => (
                <Button
                  key={pts}
                  size="xs"
                  variant={slPoints === pts ? "default" : "outline"}
                  onClick={() => setSlPoints(pts)}
                >
                  {pts} {calcPair === "XAUUSD" ? "giá" : "pts"}
                </Button>
              ))}
            </ButtonGroup>
            <Badge variant="outline" size="sm" className="font-mono text-[11px]">
              {calcPair === "XAUUSD" ? "1 lot = 100 oz ($100/giá)" : "1 lot chuẩn CFD = $1/điểm"}
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Khối lượng (Lot)</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
                {sizing.lotSize.toFixed(2)} lot
              </div>
              <div className="text-[11px] text-muted-foreground">
                Risk thực tế: {sizing.effRiskPct}%
              </div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Rủi ro / Mục tiêu 2R</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
                -${sizing.riskUsd} / +${sizing.rewardUsd}
              </div>
              <div className="text-[11px] text-muted-foreground">Tỷ lệ R:R cố định 1:2</div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Đệm an toàn Daily 4%</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                +${sizing.dailyCushionUsd}
              </div>
              <div className="text-[11px] text-muted-foreground">Còn dư trước trần -$400</div>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
              <div className="text-[11px] text-muted-foreground">Số lệnh TP ròng để Pass</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
                P1: {sizing.winsForP1}, P2: {sizing.winsForP2}
              </div>
              <div className="text-[11px] text-muted-foreground">P1 +$800, P2 +$600</div>
            </div>
          </div>
        </ArticleCard>
  );
}
