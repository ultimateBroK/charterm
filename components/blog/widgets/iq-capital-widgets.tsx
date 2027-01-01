"use client";

import { useState } from "react";
import { ArticleCard, ArticleList } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";

type IqcPlanId =
  | "core-cfd"
  | "core-futures"
  | "core-dll-futures"
  | "flex-futures"
  | "rapid-futures-3d"
  | "instant";

type IqcSizeUsd = 25000 | 50000 | 100000 | 200000;

interface IqcPlanSpec {
  id: IqcPlanId;
  name: string;
  tagline: string;
  availableSizes: IqcSizeUsd[];
  upfrontPromo: Partial<Record<IqcSizeUsd, number>>;
  upfrontStandard: Partial<Record<IqcSizeUsd, number>>;
  activationFee: Partial<Record<IqcSizeUsd, number>>;
  targetPct: number;
  maxDdUsd: Partial<Record<IqcSizeUsd, number>>;
  riskGuard: Partial<Record<IqcSizeUsd, string>>;
  consistency: string;
  split: string;
  payoutCycle: string;
  maxAccounts: number;
  maxPayouts: string;
  caps: Partial<Record<IqcSizeUsd, string>>;
}

const IQC_SIZES: IqcSizeUsd[] = [25000, 50000, 100000, 200000];

const IQC_PLANS: Record<IqcPlanId, IqcPlanSpec> = {
  "core-cfd": {
    id: "core-cfd",
    name: "Core CFD + Crypto",
    tagline: "1-Step, 90/10, Không DLL, Không Consistency khi thi",
    availableSizes: [50000, 100000, 200000],
    upfrontPromo: { 50000: 29, 100000: 75, 200000: 150 },
    upfrontStandard: { 50000: 39, 100000: 100, 200000: 200 },
    activationFee: { 50000: 129, 100000: 149, 200000: 999 },
    targetPct: 8,
    maxDdUsd: { 50000: 3000, 100000: 6000, 200000: 10000 },
    riskGuard: {
      50000: "Max Pos Loss 1% ($500) Eval / 0,5% ($250) Funded (3 Strikes)",
      100000: "Max Pos Loss 1% ($1.000) Eval / 0,5% ($500) Funded (3 Strikes)",
      200000: "Max Pos Loss 1% ($2.000) Eval / 0,5% ($1.000) Funded (3 Strikes)",
    },
    consistency: "Eval: Không, Funded: <= 30% Best Day",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "Mỗi 10 ngày giao dịch active",
    maxAccounts: 10,
    maxPayouts: "Không giới hạn (tới mốc xét IQ Elite)",
    caps: {
      50000: "$1.500 (R1–2) -> $2.000 (R3–4) -> $2.500 (R5+)",
      100000: "$2.000 (R1–2) -> $2.500 (R3–4) -> $3.000 (R5+)",
      200000: "$3.000 (R1–2) -> $3.500 (R3–4) -> $4.000 (R5+)",
    },
  },
  "core-futures": {
    id: "core-futures",
    name: "Core Futures (Max Pos Loss)",
    tagline: "1-Step, 90/10, Không DLL, Target 6%",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 101, 100000: 169 },
    upfrontStandard: { 50000: 135, 100000: 225 },
    activationFee: { 50000: 129, 100000: 149 },
    targetPct: 6,
    maxDdUsd: { 50000: 2000, 100000: 3000 },
    riskGuard: {
      50000: "Max Pos Loss 1% ($500) Eval / 0,5% ($250) Funded, 5 Minis / 50 Micros",
      100000: "Max Pos Loss 1% ($1.000) Eval / 0,5% ($500) Funded, 10 Minis / 100 Micros",
    },
    consistency: "Eval: Không, Funded: <= 30% Best Day",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "Mỗi 10 ngày giao dịch active",
    maxAccounts: 10,
    maxPayouts: "Không giới hạn (tới mốc xét IQ Elite)",
    caps: {
      50000: "$1.500 (R1–2) -> $2.000 (R3–4) -> $2.500 (R5+)",
      100000: "$2.000 (R1–2) -> $2.500 (R3–4) -> $3.000 (R5+)",
    },
  },
  "core-dll-futures": {
    id: "core-dll-futures",
    name: "Core-DLL Futures (Tradovate/TV)",
    tagline: "Soft Lock DLL, Không giới hạn lỗ từng lệnh",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 101, 100000: 169 },
    upfrontStandard: { 50000: 135, 100000: 225 },
    activationFee: { 50000: 129, 100000: 149 },
    targetPct: 6,
    maxDdUsd: { 50000: 2000, 100000: 3000 },
    riskGuard: {
      50000: "DLL $1.000/ngày (Soft Lock tới hôm sau), Hỗ trợ Tradovate",
      100000: "DLL $1.500/ngày (Soft Lock tới hôm sau), Hỗ trợ Tradovate",
    },
    consistency: "Eval: Không, Funded: <= 30% Best Day",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "Mỗi 10 ngày giao dịch active",
    maxAccounts: 10,
    maxPayouts: "Không giới hạn (tới mốc xét IQ Elite)",
    caps: {
      50000: "$1.500 (R1–2) -> $2.000 (R3–4) -> $2.500 (R5+)",
      100000: "$2.000 (R1–2) -> $2.500 (R3–4) -> $3.000 (R5+)",
    },
  },
  "flex-futures": {
    id: "flex-futures",
    name: "Flex Futures (Mới 12/2026)",
    tagline: "$0 Activation, 0% Consistency, 5 ngày lãi",
    availableSizes: [25000, 50000, 100000],
    upfrontPromo: { 25000: 95, 50000: 139, 100000: 225 },
    upfrontStandard: { 25000: 95, 50000: 139, 100000: 225 },
    activationFee: { 25000: 0, 50000: 0, 100000: 0 },
    targetPct: 6,
    maxDdUsd: { 25000: 1000, 50000: 2000, 100000: 3000 },
    riskGuard: {
      25000: "DLL $650 (add-on No-DLL +$30 ở checkout), Min Profit Day $150",
      50000: "DLL $1.300 (add-on No-DLL +$30 ở checkout), Min Profit Day $250",
      100000: "DLL $1.800 (add-on No-DLL +$30 ở checkout), Min Profit Day $500",
    },
    consistency: "Không có (cả Eval lẫn Funded)",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "5 ngày lãi đạt ngưỡng (tối đa 5 lần rút)",
    maxAccounts: 5,
    maxPayouts: "Tối đa 5 lần rút (đóng TK sau lần thứ 5)",
    caps: {
      25000: "$500 -> $750 -> $750 -> $1.000 -> $1.000",
      50000: "$1.000 -> $1.250 -> $1.500 -> $1.750 -> $2.000",
      100000: "$1.500 -> $1.750 -> $2.000 -> $2.250 -> $2.500",
    },
  },
  "rapid-futures-3d": {
    id: "rapid-futures-3d",
    name: "Rapid Futures (1D / 3D)",
    tagline: "Rút 1–3 ngày, 80/20 Split, Đóng TK sau lần 5",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 101, 100000: 169 },
    upfrontStandard: { 50000: 135, 100000: 225 },
    activationFee: { 50000: 0, 100000: 0 },
    targetPct: 6,
    maxDdUsd: { 50000: 2000, 100000: 3000 },
    riskGuard: {
      50000: "1D: DLL $1.000 (max 1 vi phạm); 3D: không DLL, Consistency 40%",
      100000: "1D: DLL $1.500 (max 1 vi phạm); 3D: không DLL, Consistency 40%",
    },
    consistency: "1D: Không, 3D: <= 40% Best Day",
    split: "80% Trader / 20% Quỹ",
    payoutCycle: "1 ngày (1D) hoặc 3 ngày (3D), Không Reset",
    maxAccounts: 5,
    maxPayouts: "Tối đa 5 lần rút (đóng TK sau lần thứ 5)",
    caps: {
      50000: "1D: $1.000/$1.500; 3D: $2.000 mỗi chu kỳ",
      100000: "1D: $1.500/$2.000; 3D: $2.000 (R1–2) đến $3.000 (R3–5)",
    },
  },
  instant: {
    id: "instant",
    name: "Instant Funding (CFD/Futures)",
    tagline: "Bỏ qua Eval, Vào thẳng Funded, 90/10 Split",
    availableSizes: [50000, 100000],
    upfrontPromo: { 50000: 262, 100000: 524 },
    upfrontStandard: { 50000: 349, 100000: 699 },
    activationFee: { 50000: 0, 100000: 0 },
    targetPct: 0,
    maxDdUsd: { 50000: 3000, 100000: 5000 },
    riskGuard: {
      50000: "Max Pos Loss 0,5% ($250) hoặc DLL tùy bản, Reset tối đa 2 lần",
      100000: "Max Pos Loss 0,5% ($500) hoặc DLL tùy bản, Reset tối đa 2 lần",
    },
    consistency: "30% Best Day (Target ngầm = Best Day ÷ 0,30)",
    split: "90% Trader / 10% Quỹ",
    payoutCycle: "10 ngày giao dịch active đầu tiên",
    maxAccounts: 10,
    maxPayouts: "Không giới hạn (tới mốc xét IQ Elite)",
    caps: {
      50000: "$1.500 (R1–2) -> $2.000 (R3–4) -> $2.500 (R5+)",
      100000: "$2.000 (R1–2) -> $2.500 (R3–4) -> $3.000 (R5+)",
    },
  },
};

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US")}`;
}

export function IqCapitalSimulator() {
  const [selectedPlan, setSelectedPlan] = useState<IqcPlanId>("core-cfd");
  const [selectedSize, setSelectedSize] = useState<IqcSizeUsd>(50000);

  const plan = IQC_PLANS[selectedPlan];
  const effectiveSize = plan.availableSizes.includes(selectedSize)
    ? selectedSize
    : plan.availableSizes[0];

  const promoFee = plan.upfrontPromo[effectiveSize] ?? 0;
  const standardFee = plan.upfrontStandard[effectiveSize] ?? 0;
  const activationFee = plan.activationFee[effectiveSize] ?? 0;
  const totalCostPromo = promoFee + activationFee;
  const totalCostStd = standardFee + activationFee;
  const maxDdUsd = plan.maxDdUsd[effectiveSize] ?? 0;
  const targetUsd = Math.round((effectiveSize * plan.targetPct) / 100);
  const riskGuard = plan.riskGuard[effectiveSize] ?? "";
  const capSummary = plan.caps[effectiveSize] ?? "";
  const costPer1kRisk = maxDdUsd > 0 ? (totalCostPromo / (maxDdUsd / 1000)).toFixed(1) : "N/A";

  const handlePlanChange = (nextPlan: IqcPlanId) => {
    setSelectedPlan(nextPlan);
    if (!IQC_PLANS[nextPlan].availableSizes.includes(selectedSize)) {
      setSelectedSize(IQC_PLANS[nextPlan].availableSizes[0]);
    }
  };

  return (
        <ArticleCard variant="blue" className="space-y-5 my-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Mô phỏng thông số, iqcapital.io &amp; Help Center (12/2026)
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {plan.name} ({formatUsd(effectiveSize)})
              </h4>
            </div>
            <Badge variant="info" size="sm" className="font-mono">
              {plan.tagline}
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn dòng sản phẩm
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(IQC_PLANS) as IqcPlanId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={selectedPlan === id ? "default" : "outline"}
                  onClick={() => handlePlanChange(id)}
                >
                  {IQC_PLANS[id].name}
                </Button>
              ))}
            </div>

            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
              2. Chọn quy mô tài khoản danh nghĩa
            </div>
            <div className="flex flex-wrap gap-2">
              {IQC_SIZES.map((size) => {
                const enabled = plan.availableSizes.includes(size);
                return (
                  <Button
                    key={size}
                    size="xs"
                    disabled={!enabled}
                    variant={effectiveSize === size ? "default" : "outline"}
                    onClick={() => enabled && setSelectedSize(size)}
                  >
                    <span className="font-mono">{formatUsd(size)}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Phí thi (Promo / Chuẩn)</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                {formatUsd(promoFee)}
                {standardFee !== promoFee ? ` / ${formatUsd(standardFee)}` : ""}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Activation Fee</div>
              <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
                {activationFee === 0 ? "$0 (Free)" : formatUsd(activationFee)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Tổng vốn tối thiểu</div>
              <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
                {formatUsd(totalCostPromo)}
                {totalCostStd !== totalCostPromo ? `–${formatUsd(totalCostStd)}` : ""}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Target qua vòng</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
                {plan.targetPct === 0 ? "Vào thẳng" : `+${formatUsd(targetUsd)} (${plan.targetPct}%)`}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Max EoD Drawdown</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bear mt-1 tabular-nums">
                -{formatUsd(maxDdUsd)} ({((maxDdUsd / effectiveSize) * 100).toFixed(1)}%)
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Chi phí / $1K DD</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                ${costPer1kRisk}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/25 p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs sm:text-sm">
            <div className="space-y-1">
              <div>
                <span className="font-mono text-muted-foreground">Khóa rủi ro: </span>
                <span className="font-medium text-foreground">{riskGuard}</span>
              </div>
              <div>
                <span className="font-mono text-muted-foreground">Consistency: </span>
                <span className="font-medium text-foreground">{plan.consistency}</span>
              </div>
            </div>
            <div className="space-y-1 md:text-right">
              <div>
                <span className="font-mono text-muted-foreground">Split &amp; Chu kỳ: </span>
                <span className="font-semibold text-primary">{plan.split}</span>, {plan.payoutCycle}
              </div>
              <div>
                <span className="font-mono text-muted-foreground">Trần mỗi lần rút: </span>
                <span className="font-medium text-foreground">{capSummary}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Giới hạn: tối đa {plan.maxAccounts} TK, {plan.maxPayouts}
              </div>
            </div>
          </div>
        </ArticleCard>
  );
}

export function IqCapitalStrikesGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Managing Director</div>
            <div className="font-serif font-semibold text-foreground">Christoph Radecker</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Giao dịch từ 2008, đạt +97,3% trong 90 ngày (Á quân WCTC Forex 2022), 4 lần Top 5 Robbins World Cup, từng xây dựng NinjaTrader châu Âu.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Advisory Board (IQ Elite)</div>
            <div className="font-serif font-semibold text-foreground">Patrick Nill &amp; Cộng sự</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Patrick Nill (2 lần vô địch WCTC), Fabio Valentini và Imre Gams. Playbook của họ được dùng để huấn luyện AI Coach trong IQ Elite.
            </p>
          </ArticleCard>
          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Hậu thuẫn &amp; Kiểm định</div>
            <div className="font-serif font-semibold text-foreground">$10M+ &amp; TÜV Rheinland</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Trustpilot nêu hậu thuẫn $10M+ từ Phemex. Chứng nhận TÜV Rheinland (Đức) đánh giá năng lực/quy trình, không phải giấy phép môi giới.
            </p>
          </ArticleCard>
        </div>
  );
}

export function IqCapitalChecklistGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard className="p-4 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              4 điều kiện rút (Core / Core-DLL)
            </div>
            <ArticleList ordered spacing="tight" className="text-xs sm:text-sm text-muted-foreground">
              <li>Đủ 10 ngày active (ngày thứ 10 chốt 23:15 CET).</li>
              <li>Đạt Consistency &lt;= 30% trong chu kỳ.</li>
              <li>Thỏa Scalping 15 giây (&gt;= 50% lãi và &gt;= 50% lệnh).</li>
              <li>Không quá 2 lần Soft Breach (Max Pos Loss).</li>
            </ArticleList>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-2.5">
            <div className="font-serif font-semibold text-foreground">
              Luật rút 50% và 50% lãi mới (từ lần 2)
            </div>
            <ArticleList spacing="tight" className="text-xs sm:text-sm text-muted-foreground">
              <li>Rút tối đa 50% tổng lãi hiện có và không vượt trần Cap của gói.</li>
              <li>100K Core lãi $6.000: trần lần 1–2 là $2.000 (nhận $1.800 sau 90/10), còn $4.000 làm đệm.</li>
              <li>Từ lần rút 2: muốn rút X phải tạo thêm tối thiểu 50% × X lãi mới tính từ sau lần rút trước.</li>
            </ArticleList>
          </ArticleCard>
        </div>
  );
}
