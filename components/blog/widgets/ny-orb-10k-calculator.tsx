"use client";

import { useMemo, useState } from "react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";

const SIM_PROFILES = {
  XAUUSD: {
    label: "XAUUSD (m5)",
    unitLabel: "lot (100 oz)",
    usdPerUnitPerPoint: 100,
    minSl: 0.8,
    slPresets: [4, 6, 8, 12],
    spreadNote: "Spread Gate đo trực tiếp $0,09 (giả định test $0,20 + trượt $0,05)",
    gate65: "42 lệnh, WR 52,4%, PF 2,13, +22,62R, DD 4,01% (ở 0,5% risk)",
  },
  NAS100: {
    label: "NAS100 (m5)",
    unitLabel: "hợp đồng ($1/điểm)",
    usdPerUnitPerPoint: 1,
    minSl: 6,
    slPresets: [35, 50, 75, 100],
    spreadNote: "Spread Gate đo trực tiếp 0,70 pt (giả định test 1,0 pt + trượt 0,4 pt)",
    gate65: "34 lệnh, WR 50,0%, PF 1,92, +15,76R, DD 1,50% (ở 0,5% risk)",
  },
  US500: {
    label: "US500 (m5)",
    unitLabel: "hợp đồng ($1/điểm)",
    usdPerUnitPerPoint: 1,
    minSl: 1.5,
    slPresets: [8, 12, 18, 25],
    spreadNote: "Spread Gate đo trực tiếp 0,38 pt (giả định test 0,5 pt + trượt 0,15 pt)",
    gate65: "39 lệnh, WR 41,0%, PF 1,33, +7,61R, DD 1,64% (ở 0,5% risk)",
  },
  US30: {
    label: "US30 (m15)",
    unitLabel: "hợp đồng ($1/điểm)",
    usdPerUnitPerPoint: 1,
    minSl: 10,
    slPresets: [60, 90, 130, 180],
    spreadNote: "Spread Gate đo trực tiếp 1,18 pt (giả định test 1,5 pt + trượt 0,5 pt)",
    gate65: "21 lệnh, WR 47,6%, PF 1,80, +8,80R, DD 2,48% (ở 0,5% risk)",
  },
} as const;

type SimAsset = keyof typeof SIM_PROFILES;

export function NyOrb10kCalculator() {
  const [selectedAsset, setSelectedAsset] = useState<SimAsset>("XAUUSD");
  const [riskPct, setRiskPct] = useState<number>(0.5);
  const [slDist, setSlDist] = useState<number>(6);

  const profile = SIM_PROFILES[selectedAsset];

  const handleAssetChange = (asset: SimAsset) => {
    setSelectedAsset(asset);
    setSlDist(SIM_PROFILES[asset].slPresets[1]);
  };

  const simCalc = useMemo(() => {
    const account = 10_000;
    const riskUsd = Number(((account * riskPct) / 100).toFixed(2));
    const rewardUsd = Number((riskUsd * 2).toFixed(2));
    const size = riskUsd / (slDist * profile.usdPerUnitPerPoint);
    const sameHourMaxLossPct = Number((riskPct * 3).toFixed(2));
    return {
      riskUsd,
      rewardUsd,
      size: size.toFixed(2),
      sameHourMaxLossPct,
      sameHourMaxLossUsd: Number((riskUsd * 3).toFixed(2)),
    };
  }, [profile.usdPerUnitPerPoint, riskPct, slDist]);

  return (
    <ArticleCard className="my-4 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Tài sản:</span>
          <ButtonGroup>
            {(Object.keys(SIM_PROFILES) as SimAsset[]).map((asset) => (
              <Button
                key={asset}
                size="xs"
                variant={selectedAsset === asset ? "default" : "outline"}
                onClick={() => handleAssetChange(asset)}
              >
                {SIM_PROFILES[asset].label}
              </Button>
            ))}
          </ButtonGroup>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Risk / lệnh:</span>
          <ButtonGroup>
            {[0.5, 1.0].map((r) => (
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
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">
          Khoảng Stop-Loss ({selectedAsset === "XAUUSD" ? "USD/oz" : "điểm"}):
        </span>
        <ButtonGroup>
          {profile.slPresets.map((pts) => (
            <Button
              key={pts}
              size="xs"
              variant={slDist === pts ? "default" : "outline"}
              onClick={() => setSlDist(pts)}
            >
              {pts} {selectedAsset === "XAUUSD" ? "giá" : "pts"}
            </Button>
          ))}
        </ButtonGroup>
        <Badge variant="outline" size="sm" className="font-mono text-[11px]">
          {profile.spreadNote}
        </Badge>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
        <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
          <div className="text-[11px] text-muted-foreground">Khối lượng chuẩn</div>
          <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
            {simCalc.size} {selectedAsset === "XAUUSD" ? "lot" : "HĐ"}
          </div>
          <div className="text-[11px] text-muted-foreground">{profile.unitLabel}</div>
        </div>
        <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
          <div className="text-[11px] text-muted-foreground">SL / TP 2,0R</div>
          <div className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
            -${simCalc.riskUsd} / +${simCalc.rewardUsd}
          </div>
          <div className="text-[11px] text-muted-foreground">Risk {riskPct.toFixed(1)}% tài khoản</div>
        </div>
        <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
          <div className="text-[11px] text-muted-foreground">Rủi ro nếu 3 chỉ số cùng SL</div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            -{simCalc.sameHourMaxLossPct}% (-${simCalc.sameHourMaxLossUsd})
          </div>
          <div className="text-[11px] text-muted-foreground">Đồng pha lúc 10:00 NY</div>
        </div>
        <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
          <div className="text-[11px] text-muted-foreground">Gate TradFi 65 ngày</div>
          <div className="mt-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 leading-snug">
            {profile.gate65}
          </div>
        </div>
      </div>
    </ArticleCard>
  );
}
