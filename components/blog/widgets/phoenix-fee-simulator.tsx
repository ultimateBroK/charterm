"use client";

import { useState } from "react";
import { CalculatorIcon } from "lucide-react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";

type PlanKey = "sharp" | "steady" | "forge";
type SizeKey = 5000 | 10000 | 25000 | 50000 | 100000;

interface PlanSpec {
  id: PlanKey;
  name: string;
  tag: string;
  targetPct: number;
  maxDdPct: number;
  dailyLossPct: number | null;
  ddType: string;
  minDays: string;
  consistency: string;
  cushionPct: number;
  payoutCapPct: number;
  payoutCapNote: string;
  profitDaysNote: string;
  lifetimeCapPct: number | null;
  listFees: Record<SizeKey, number>;
  allowsSoftDaily: boolean;
  allowsLowFees: boolean;
}

const PLANS: Record<PlanKey, PlanSpec> = {
  sharp: {
    id: "sharp",
    name: "Sharp",
    tag: "Rẻ nhất, sàn hẹp",
    targetPct: 9,
    maxDdPct: 3,
    dailyLossPct: 3,
    ddType: "Static (cố định)",
    minDays: "Không",
    consistency: "Không",
    cushionPct: 3,
    payoutCapPct: 3,
    payoutCapNote: "3 lần đầu, sau đó bỏ trần",
    profitDaysNote: "5 ngày ≥ 0,4%/ngày",
    lifetimeCapPct: null,
    listFees: { 5000: 21, 10000: 41, 25000: 107, 50000: 213, 100000: 427 },
    allowsSoftDaily: true,
    allowsLowFees: true,
  },
  steady: {
    id: "steady",
    name: "Steady",
    tag: "Gấp đôi đệm lỗ",
    targetPct: 10,
    maxDdPct: 6,
    dailyLossPct: 3,
    ddType: "Static (cố định)",
    minDays: "Không",
    consistency: "Không",
    cushionPct: 6,
    payoutCapPct: 4,
    payoutCapNote: "3 lần đầu, sau đó bỏ trần",
    profitDaysNote: "5 ngày ≥ 0,4%/ngày",
    lifetimeCapPct: null,
    listFees: { 5000: 47, 10000: 93, 25000: 236, 50000: 470, 100000: 927 },
    allowsSoftDaily: false,
    allowsLowFees: true,
  },
  forge: {
    id: "forge",
    name: "Forge (8% / 12%)",
    tag: "Tự chọn tham số",
    targetPct: 12,
    maxDdPct: 8,
    dailyLossPct: null,
    ddType: "EOD trailing (khóa ở vốn gốc)",
    minDays: "2 ngày",
    consistency: "51% eval / 30% funded",
    cushionPct: 4.8,
    payoutCapPct: 1.6,
    payoutCapNote: "Cố định tới khi hết trần",
    profitDaysNote: "≥ 4 ngày (không ngày > 30%)",
    lifetimeCapPct: 80,
    listFees: { 5000: 69, 10000: 137, 25000: 343, 50000: 686, 100000: 1371 },
    allowsSoftDaily: false,
    allowsLowFees: false,
  },
};

const SIZES: SizeKey[] = [5000, 10000, 25000, 50000, 100000];


const fmtUsd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export function PhoenixFeeSimulator() {
  const [planKey, setPlanKey] = useState<PlanKey>("sharp");
  const [size, setSize] = useState<SizeKey>(25000);
  const [useLaunch, setUseLaunch] = useState(true);
  const [lowFees, setLowFees] = useState(false);
  const [softDaily, setSoftDaily] = useState(false);

  const plan = PLANS[planKey];
  const baseFee = plan.listFees[size];
  const promoFee = useLaunch ? baseFee * 0.7 : baseFee;
  const addonRate =
    (plan.allowsLowFees && lowFees ? 0.2 : 0) +
    (plan.allowsSoftDaily && softDaily ? 0.3 : 0);
  const finalFee = promoFee * (1 + addonRate);

  const targetUsd = (size * plan.targetPct) / 100;
  const maxDdUsd = (size * plan.maxDdPct) / 100;
  const dailyUsd = plan.dailyLossPct === null ? null : (size * plan.dailyLossPct) / 100;
  const cushionUsd = (size * plan.cushionPct) / 100;
  const payoutCapUsd = (size * plan.payoutCapPct) / 100;
  const profitDayUsd = size * 0.004;
  const traderCapTakeHome = payoutCapUsd * 0.9;
  const lifetimeUsd = plan.lifetimeCapPct === null ? null : (size * plan.lifetimeCapPct) / 100;
  return (
        <ArticleCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-caption font-sans font-medium text-muted-foreground">
                Mô phỏng tài khoản Phoenix Perpetuals
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground">
                {plan.name} {fmtUsd(size)} ({plan.tag})
              </h4>
            </div>
            <Badge variant="warning" className="font-mono">
              {useLaunch ? "Mã LAUNCH -30%" : "Giá niêm yết"}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(PLANS) as PlanKey[]).map((key) => (
              <Button
                key={key}
                size="sm"
                variant={planKey === key ? "default" : "outline"}
                onClick={() => {
                  setPlanKey(key);
                  if (!PLANS[key].allowsLowFees) setLowFees(false);
                  if (!PLANS[key].allowsSoftDaily) setSoftDaily(false);
                }}
              >
                {PLANS[key].name}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={size === s ? "secondary" : "ghost"}
                onClick={() => setSize(s)}
                className="font-mono"
              >
                ${s / 1000}K
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={useLaunch ? "default" : "outline"}
              onClick={() => setUseLaunch((v) => !v)}
            >
              LAUNCH -30%
            </Button>
            {plan.allowsLowFees && (
              <Button
                size="sm"
                variant={lowFees ? "default" : "outline"}
                onClick={() => setLowFees((v) => !v)}
              >
                Low Fees (+20%)
              </Button>
            )}
            {plan.allowsSoftDaily && (
              <Button
                size="sm"
                variant={softDaily ? "default" : "outline"}
                onClick={() => setSoftDaily((v) => !v)}
              >
                Soft Daily Limit (+30%)
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border-subtle">
            <div>
              <div className="text-[11px] text-muted-foreground">Phí thanh toán một lần</div>
              <div className="font-mono text-lg font-semibold text-foreground tabular-nums">
                {fmtUsd(finalFee)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Gốc {fmtUsd(baseFee)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Mục tiêu / Max DD</div>
              <div className="font-mono text-lg font-semibold text-foreground tabular-nums">
                {fmtUsd(targetUsd)} / {fmtUsd(maxDdUsd)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {plan.ddType}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Daily Loss / Đệm rút</div>
              <div className="font-mono text-lg font-semibold text-foreground tabular-nums">
                {dailyUsd === null ? "Không" : fmtUsd(dailyUsd)} / {fmtUsd(cushionUsd)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {plan.profitDaysNote}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Trần 1 lần rút (nhận 90%)</div>
              <div className="font-mono text-lg font-semibold text-primary tabular-nums">
                {fmtUsd(traderCapTakeHome)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Gross {fmtUsd(payoutCapUsd)} · {plan.payoutCapNote}
              </div>
            </div>
          </div>

          <div className="text-xs text-muted-foreground">
            Ngưỡng tính ngày lãi trên {plan.name}: {planKey === "forge" ? `không ngày nào vượt 30% tổng lãi từ lần rút trước (tối thiểu 4 ngày).` : `${fmtUsd(profitDayUsd)}/ngày từ lệnh đã đóng.`}
            {lifetimeUsd !== null ? ` Trần rút trọn đời của Forge 8%/12%: ${fmtUsd(lifetimeUsd)} gross trước khi đóng tài khoản.` : " Không có trần rút trọn đời."}
          </div>
        </ArticleCard>
  );
}
