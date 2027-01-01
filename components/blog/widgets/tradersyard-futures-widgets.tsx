"use client";

import { useState } from "react";
import { TrendingUpIcon } from "lucide-react";
import { ArticleCard, ArticleList } from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";

type TyPlanId = "standard" | "premium";
type TySizeUsd = 25000 | 50000 | 100000 | 150000;

interface TyPlanSpec {
  id: TyPlanId;
  name: string;
  tagline: string;
  targetPct: number;
  eodDdPct: number;
  step1Consistency: string;
  fundedConsistency: string;
  minProfitDaysFunded: string;
  fees: Record<TySizeUsd, number>;
  maxMinis: Record<TySizeUsd, number>;
  maxMicros: Record<TySizeUsd, number>;
  capPreSplit: Record<TySizeUsd, number>;
  capPostSplit: Record<TySizeUsd, number>;
}

const TY_SIZES: TySizeUsd[] = [25000, 50000, 100000, 150000];

const TY_PLANS: Record<TyPlanId, TyPlanSpec> = {
  standard: {
    id: "standard",
    name: "Futures Standard",
    tagline: "Phí thấp, Không Consistency khi Funded",
    targetPct: 5,
    eodDdPct: 3,
    step1Consistency: "< 40% (Best Day / Tổng lãi)",
    fundedConsistency: "Không có (Tự do tỷ trọng ngày)",
    minProfitDaysFunded: "5 ngày riêng biệt (>= 0,3% vốn gốc/ngày)",
    fees: { 25000: 49, 50000: 99, 100000: 219, 150000: 339 },
    maxMinis: { 25000: 1, 50000: 2, 100000: 4, 150000: 6 },
    maxMicros: { 25000: 10, 50000: 20, 100000: 40, 150000: 60 },
    capPreSplit: { 25000: 1000, 50000: 1500, 100000: 2500, 150000: 3500 },
    capPostSplit: { 25000: 930, 50000: 1380, 100000: 2280, 150000: 3180 },
  },
  premium: {
    id: "premium",
    name: "Futures Premium",
    tagline: "Gấp đôi Contract, Đệm 4% EoD, Không Min Days",
    targetPct: 6,
    eodDdPct: 4,
    step1Consistency: "< 51% (Best Day / Tổng lãi)",
    fundedConsistency: "< 40% cộng dồn vĩnh viễn (trừ tiền đã rút)",
    minProfitDaysFunded: "Không yêu cầu",
    fees: { 25000: 109, 50000: 219, 100000: 459, 150000: 699 },
    maxMinis: { 25000: 2, 50000: 4, 100000: 8, 150000: 12 },
    maxMicros: { 25000: 20, 50000: 40, 100000: 80, 150000: 120 },
    capPreSplit: { 25000: 2000, 50000: 3000, 100000: 4000, 150000: 5000 },
    capPostSplit: { 25000: 1830, 50000: 2730, 100000: 3630, 150000: 4530 },
  },
};

const FUTURES_SYMBOLS_GROUPS = [
  {
    group: "Chỉ số Mỹ & Quốc tế",
    symbols: "ES, MES, NQ, MNQ, YM, RTY, M2K, EMD, NKD, NIY",
  },
  {
    group: "Kim loại quý & Công nghiệp",
    symbols: "GC, MGC (Vàng), SI, QI (Bạc), HG (Đồng), PL, PA",
  },
  {
    group: "Năng lượng",
    symbols: "CL, QM (Dầu WTI), NG, QG (Khí tự nhiên), RB (Xăng RBOB)",
  },
  {
    group: "Tiền tệ (FX Futures)",
    symbols: "6E, M6E, E7 (EUR), 6B, M6B (GBP), 6A, M6A (AUD), 6C (CAD), 6S, MSF.F (CHF), RP.F",
  },
  {
    group: "Trái phiếu & Lãi suất Mỹ",
    symbols: "ZT (2Y), ZF (5Y), ZN (10Y), TN (Ultra 10Y), UB (Ultra Bond), ZQ (Fed Funds)",
  },
  {
    group: "Nông sản & Crypto Micro",
    symbols: "ZC, MZC, ZS, MZS, ZL, MZL, ZM, MZM, MZW.F, ZO, ZR, LE, GF, MBT.F (BTC), MET.F (ETH)",
  },
];

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US")}`;
}

export function TradersyardSimulator() {
  const [selectedPlan, setSelectedPlan] = useState<TyPlanId>("standard");
  const [selectedSize, setSelectedSize] = useState<TySizeUsd>(100000);

  const plan = TY_PLANS[selectedPlan];
  const fee = plan.fees[selectedSize];
  const targetUsd = Math.round((selectedSize * plan.targetPct) / 100);
  const maxDdUsd = Math.round((selectedSize * plan.eodDdPct) / 100);
  const initialFloorUsd = selectedSize - maxDdUsd;
  const maxMinis = plan.maxMinis[selectedSize];
  const maxMicros = plan.maxMicros[selectedSize];
  const capPre = plan.capPreSplit[selectedSize];
  const capPost = plan.capPostSplit[selectedSize];
  const costPer1kRisk = (fee / (maxDdUsd / 1000)).toFixed(1);
  const targetToDd = (plan.targetPct / plan.eodDdPct).toFixed(2);
  const liveCapContribution = Math.round(maxDdUsd * 0.5);

  return (
    <ArticleCard variant="emerald" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            Mô phỏng thông số, tradersyard.com/rules (2026)
          </div>
          <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
            {plan.name}: Tài khoản {formatUsd(selectedSize)}
          </h4>
        </div>
        <Badge variant="success" size="sm" className="font-mono">
          {plan.tagline}
        </Badge>
      </div>

      <div className="space-y-3">
        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          1. Chọn lộ trình 1-Step
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TY_PLANS) as TyPlanId[]).map((id) => (
            <Button
              key={id}
              size="xs"
              variant={selectedPlan === id ? "default" : "outline"}
              onClick={() => setSelectedPlan(id)}
            >
              {TY_PLANS[id].name}
            </Button>
          ))}
        </div>

        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
          2. Chọn quy mô vốn danh nghĩa
        </div>
        <div className="flex flex-wrap gap-2">
          {TY_SIZES.map((size) => (
            <Button
              key={size}
              size="xs"
              variant={selectedSize === size ? "default" : "outline"}
              onClick={() => setSelectedSize(size)}
            >
              <span className="font-mono">{formatUsd(size)}</span>
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Phí 1 lần</div>
          <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
            {formatUsd(fee)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Target Step 1</div>
          <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
            +{formatUsd(targetUsd)} ({plan.targetPct}%)
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">EoD Max DD</div>
          <div className="font-mono text-base sm:text-lg font-bold text-bear mt-1 tabular-nums">
            -{formatUsd(maxDdUsd)} ({plan.eodDdPct}%)
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Sàn ban đầu</div>
          <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
            {formatUsd(initialFloorUsd)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Max Contracts</div>
          <div className="font-mono text-sm sm:text-base font-bold text-primary mt-1 tabular-nums">
            {maxMinis} Mini / {maxMicros} Micro
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Trần rút / chu kỳ</div>
          <div className="font-mono text-sm sm:text-base font-bold text-warn mt-1 tabular-nums">
            {formatUsd(capPost)} net ({formatUsd(capPre)})
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-muted/25 p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs sm:text-sm">
        <div>
          <span className="font-mono text-muted-foreground">Consistency (Eval / Funded): </span>
          <span className="font-semibold text-foreground">{plan.step1Consistency}</span>
          <span className="text-muted-foreground">, {plan.fundedConsistency}</span>
        </div>
        <div className="md:text-right">
          <span className="font-mono text-muted-foreground">Chi phí / $1K rủi ro: </span>
          <span className="font-semibold text-primary">${costPer1kRisk}</span>
          <span className="text-muted-foreground">
            , Target/DD: {targetToDd}x, Góp Live tối đa: {formatUsd(liveCapContribution)}
          </span>
        </div>
      </div>
    </ArticleCard>
  );
}

export function TradersyardEodExamplesGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
      <ArticleCard variant="emerald" className="p-4 space-y-2">
        <div className="font-serif font-semibold text-foreground">
          Ví dụ khóa sàn 0% ($100K Standard)
        </div>
        <ArticleList spacing="tight" className="text-xs sm:text-sm text-muted-foreground">
          <li>Khởi tạo $100.000: sàn $97.000 (-3%).</li>
          <li>Ngày 1 đóng 17:00 EST $101.000: sàn $98.000.</li>
          <li>Ngày 2 đóng $100.200: giữ nguyên $98.000.</li>
          <li>Ngày 3 đóng $103.000: khóa cứng $100.000 vĩnh viễn.</li>
        </ArticleList>
      </ArticleCard>

      <ArticleCard variant="amber" className="p-4 space-y-2">
        <div className="font-serif font-semibold text-foreground">
          Lưu ý đệm bị co sau lần rút đầu
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Giả sử đỉnh đóng phiên của bạn là $102.500 (sàn ở $99.500) và bạn rút $1.250 để số dư về $101.250. Sang chu kỳ sau, sàn tự động <strong>khóa cứng tại $100.000</strong>.
        </p>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Đệm lỗ lúc này chỉ còn đúng $1.250. Ngay sau payout, bạn nên hạ về Micro để tránh cháy vì hai lệnh thua liên tiếp.
        </p>
      </ArticleCard>
    </div>
  );
}

export function TradersyardSymbolsGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
      {FUTURES_SYMBOLS_GROUPS.map((item) => (
        <ArticleCard key={item.group} className="p-3.5 space-y-1.5">
          <div className="text-xs font-mono uppercase tracking-wider text-primary font-semibold">
            {item.group}
          </div>
          <div className="font-mono text-xs leading-relaxed text-muted-foreground">
            {item.symbols}
          </div>
        </ArticleCard>
      ))}
    </div>
  );
}

export function TradersyardChecklistCard() {
  return (
    <ArticleCard className="p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
        <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
        <span>Checklist 5 bước trước khi mua thử thách</span>
      </div>
      <ArticleList ordered spacing="tight" className="text-xs sm:text-sm text-muted-foreground">
        <li>Tắt VPN/VPS trên mọi thiết bị trước khi đăng ký và mở WebTrader.</li>
        <li>Đánh Micros với rủi ro ≤5%–10% Max EoD DD ($150–$300 trên $100K Standard).</li>
        <li>Đứng ngoài khung tin mạnh -10/+5 phút và đóng hết lệnh trước 16:55 EST.</li>
        <li>Giữ lệnh trên 10 giây để phần lãi scalping nằm dưới trần 30%.</li>
        <li>Hoàn tất KYC Veriff/Riseworks sớm; sau payout hãy nhớ đệm co về số dư trừ vốn gốc.</li>
      </ArticleList>
    </ArticleCard>
  );
}
