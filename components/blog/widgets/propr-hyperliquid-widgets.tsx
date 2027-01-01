"use client";

import { useState } from "react";
import { ArticleCard, ArticleMetricBars } from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";

type ChallengePlanId =
  | "classic-1"
  | "turbo-1"
  | "pro-1"
  | "classic-2"
  | "max-1"
  | "max-1-ndl";

interface ChallengePlanConfig {
  id: ChallengePlanId;
  name: string;
  badge: string;
  targetPct: number;
  step1Pct?: number;
  dailyPct: number;
  drawdownPct: number;
  drawdownMode: "static" | "trailing";
  passRate: string;
  marketsNote: string;
  sizes: number[];
  fees: Record<number, number>;
  mathRatio: string;
}

const CHALLENGE_PLANS: Record<ChallengePlanId, ChallengePlanConfig> = {
  "classic-1": {
    id: "classic-1",
    name: "Classic 1-Step",
    badge: "Hạ phí ~20% (v1.0.14)",
    targetPct: 10,
    dailyPct: 3,
    drawdownPct: 6,
    drawdownMode: "static",
    passRate: "15,30 % (2.549 / 16.656)",
    marketsNote: "160+ thị trường, đòn bẩy chuẩn (10x BTC/Index, 25x FX)",
    sizes: [5000, 10000, 25000, 50000, 100000],
    fees: { 5000: 48, 10000: 88, 25000: 220, 50000: 420, 100000: 800 },
    mathRatio: "1,67x (Target 10 % / DD 6 %)",
  },
  "turbo-1": {
    id: "turbo-1",
    name: "Turbo 1-Step",
    badge: "Hạ phí 20%, từ $20",
    targetPct: 9,
    dailyPct: 3,
    drawdownPct: 3,
    drawdownMode: "static",
    passRate: "15,53 % (4.637 / 29.854)",
    marketsNote: "160+ thị trường, Max DD bằng đúng 1 ngày Daily Loss (3 %)",
    sizes: [5000, 10000, 25000, 50000, 100000],
    fees: { 5000: 20, 10000: 40, 25000: 100, 50000: 196, 100000: 360 },
    mathRatio: "3,00x (Target 9 % / DD 3 %)",
  },
  "pro-1": {
    id: "pro-1",
    name: "Pro 1-Step (Ngừng bán)",
    badge: "Ngừng bán 30/12",
    targetPct: 12,
    dailyPct: 3,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "10,35 % (365 / 3.525)",
    marketsNote: "Chỉ còn hiệu lực với tài khoản đã mua trước v1.0.14",
    sizes: [5000, 10000, 25000, 50000, 100000, 200000],
    fees: {
      5000: 45,
      10000: 85,
      25000: 185,
      50000: 355,
      100000: 699,
      200000: 1399,
    },
    mathRatio: "2,40x (Target 12 % / DD 5 %)",
  },
  "classic-2": {
    id: "classic-2",
    name: "Classic 2-Step (Ngừng bán)",
    badge: "Ngừng bán 30/12",
    targetPct: 10,
    step1Pct: 5,
    dailyPct: 5,
    drawdownPct: 8,
    drawdownMode: "trailing",
    passRate: "7,30 % (166 / 2.274)",
    marketsNote: "Step 2 reset về vốn gốc; payout reset HWM về gốc (v1.0.10)",
    sizes: [5000, 10000, 25000, 50000, 100000, 200000],
    fees: {
      5000: 50,
      10000: 100,
      25000: 250,
      50000: 450,
      100000: 749,
      200000: 1499,
    },
    mathRatio: "1,88x (Tổng 15 % / Trailing DD 8 %)",
  },
  "max-1": {
    id: "max-1",
    name: "1-Step Max (3% DLL)",
    badge: "Index 40x, 160+ cặp",
    targetPct: 10,
    dailyPct: 3,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "15,84 % (247 / 1.559)",
    marketsNote:
      "S&P 500 & Nasdaq 40x, Gold 20x, Oil 10x (0,001 %/fill) + 160+ cặp chuẩn",
    sizes: [5000, 10000, 25000, 50000],
    fees: { 5000: 49, 10000: 95, 25000: 249, 50000: 495 },
    mathRatio: "2,00x (Target 10 % / DD 5 %)",
  },
  "max-1-ndl": {
    id: "max-1-ndl",
    name: "1-Step Max (No-DLL)",
    badge: "Không lỗ ngày (v1.0.7)",
    targetPct: 10,
    dailyPct: 0,
    drawdownPct: 5,
    drawdownMode: "static",
    passRate: "11,34 % (11 / 97)",
    marketsNote: "Tắt Daily Loss Limit khi mua. Chỉ giữ sàn 5 % static, 160+ cặp",
    sizes: [5000, 10000, 25000, 50000],
    fees: { 5000: 91, 10000: 177, 25000: 438, 50000: 872 },
    mathRatio: "2,00x (Target 10 % / DD 5 %, Không Daily Loss)",
  },
};

const TRAILING_HWM_STEPS = [
  {
    step: "Bước 1, Khởi tạo",
    hwm: "$100.000",
    equity: "$100.000",
    floor: "$92.000",
    detail:
      "Classic 2-Step $100.000 mới mở có HWM = $100.000. Với đệm tối đa 8 % ($8.000), sàn thanh lý đặt tại $92.000.",
  },
  {
    step: "Bước 2, Lãi nổi $105K",
    hwm: "$105.000",
    equity: "$105.000",
    floor: "$97.000",
    detail:
      "Lệnh chưa chốt đẩy Equity lên $105.000. HWM tính cả lãi thả nổi nên sàn Trailing kéo lên $105.000 − $8.000 = $97.000.",
  },
  {
    step: "Bước 3, Chạm trần $108K → $115K",
    hwm: "$115.000",
    equity: "$103.000",
    floor: "$100.000 (Khóa trần)",
    detail:
      "Khi Equity chạm $108.000, sàn chạm vốn gốc $100.000 và dừng vĩnh viễn. Dù Equity lên $115.000 rồi tụt về $103.000, sàn vẫn giữ ở $100.000.",
  },
  {
    step: "Bước 4, Sau Payout",
    hwm: "$100.000 (Reset)",
    equity: "$100.000",
    floor: "$92.000 (Reset)",
    detail:
      "Khi gửi lệnh rút tiền, Full Profit Sweep quét sạch phần lãi trên $100.000. Số dư và HWM về $100.000, sàn Drawdown quay về $92.000.",
  },
];

const PASS_RATE_BARS = [
  { label: "1-Step Max (Index 40x, Target 10 %, DD 5 %)", rate: 15.84, passed: "247 / 1.559" },
  { label: "Turbo 1-Step (Target 9 %, DD 3 %)", rate: 15.53, passed: "4.637 / 29.854" },
  { label: "Classic 1-Step (Target 10 %, DD 6 %)", rate: 15.3, passed: "2.549 / 16.656" },
  { label: "All Perps Paid (Tổng Perps trả phí)", rate: 14.78, passed: "7.997 / 54.114" },
  { label: "BTC 100x (Target 18 %, DD 6 %)", rate: 14.77, passed: "22 / 149" },
  { label: "1-Step Max No-DLL (Tắt lỗ ngày, v1.0.7)", rate: 11.34, passed: "11 / 97" },
  { label: "Pro 1-Step (Ngừng bán 30/12)", rate: 10.35, passed: "365 / 3.525" },
  { label: "Classic 2-Step (Ngừng bán 30/12)", rate: 7.3, passed: "166 / 2.274" },
  { label: "Free Trial Perps (Dùng thử miễn phí)", rate: 7.39, passed: "1.378 / 18.653" },
  { label: "Predictions Paid (Polymarket, mới 19/12)", rate: 3.42, passed: "11 / 322" },
];

const LIFESPAN_BUCKETS = [
  { bucket: "1–3 ngày", count: "37.869 tài khoản", pct: 63, note: "Turbo $25K có trung vị chỉ 0,52 ngày" },
  { bucket: "4–7 ngày", count: "8.003 tài khoản", pct: 13, note: "Swing ngắn qua tuần đầu" },
  { bucket: "8–14 ngày", count: "5.439 tài khoản", pct: 9, note: "Đi vốn 0,5 %–1 %/lệnh" },
  { bucket: "15–21 ngày", count: "2.432 tài khoản", pct: 4, note: "Giữ nhịp ổn định" },
  { bucket: "22–30 ngày", count: "1.628 tài khoản", pct: 3, note: "Chờ thiết lập rõ ràng" },
  { bucket: "30+ ngày", count: "4.552 tài khoản", pct: 8, note: "Tài khoản sống lâu & Funded" },
];

function formatUsd(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function ProprChallengeSimulator() {
  const [selectedPlan, setSelectedPlan] = useState<ChallengePlanId>("classic-1");
  const [selectedSize, setSelectedSize] = useState<number>(50000);

  const plan = CHALLENGE_PLANS[selectedPlan];
  const effectiveSize = plan.sizes.includes(selectedSize)
    ? selectedSize
    : plan.sizes[plan.sizes.length - 1]!;
  const fee = plan.fees[effectiveSize] ?? 0;
  const targetUsd = Math.round((effectiveSize * plan.targetPct) / 100);
  const dailyLossUsd = Math.round((effectiveSize * plan.dailyPct) / 100);
  const maxDdUsd = Math.round((effectiveSize * plan.drawdownPct) / 100);
  const initialFloorUsd = effectiveSize - maxDdUsd;

  return (
    <ArticleCard variant="emerald" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            Mô phỏng thông số, Rulebook v1.0.15 (Perps)
          </div>
          <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
            So sánh sàn Equity, Mục tiêu &amp; Hệ số Target / DD
          </h4>
        </div>
        <Badge variant="success" size="sm" className="font-mono">
          {plan.badge}
        </Badge>
      </div>

      <div className="space-y-3">
        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          1. Chọn loại thử thách
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CHALLENGE_PLANS) as ChallengePlanId[]).map((id) => {
            const item = CHALLENGE_PLANS[id];
            return (
              <Button
                key={id}
                size="xs"
                variant={selectedPlan === id ? "default" : "outline"}
                onClick={() => setSelectedPlan(id)}
              >
                {item.name}
              </Button>
            );
          })}
        </div>

        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
          2. Chọn quy mô tài khoản
        </div>
        <div className="flex flex-wrap gap-2">
          {plan.sizes.map((size) => (
            <Button
              key={size}
              size="xs"
              variant={effectiveSize === size ? "default" : "outline"}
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
          <div className="text-[11px] font-mono text-muted-foreground">Mục tiêu</div>
          <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
            {plan.step1Pct
              ? `${plan.step1Pct}% → ${plan.targetPct}%`
              : `+${formatUsd(targetUsd)} (${plan.targetPct}%)`}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Max Daily Loss</div>
          <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
            {plan.dailyPct === 0
              ? "Không giới hạn"
              : `−${formatUsd(dailyLossUsd)} (${plan.dailyPct}%)`}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Max Drawdown</div>
          <div className="font-mono text-base sm:text-lg font-bold text-bear mt-1 tabular-nums">
            −{formatUsd(maxDdUsd)} ({plan.drawdownPct}%)
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Sàn Equity đầu</div>
          <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
            {formatUsd(initialFloorUsd)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-mono text-muted-foreground">Kiểu Drawdown</div>
          <div className="font-mono text-xs sm:text-sm font-bold text-foreground mt-1.5 uppercase">
            {plan.drawdownMode === "static" ? "Static (Cố định)" : "Trailing (HWM)"}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-muted/25 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm">
        <div>
          <span className="font-mono text-muted-foreground">Hệ số Target / MaxDD: </span>
          <span className="font-semibold text-foreground">{plan.mathRatio}</span>
          <span className="text-muted-foreground">, {plan.marketsNote}</span>
        </div>
        <div className="font-mono text-xs shrink-0">
          Pass rate thực tế: <span className="font-semibold text-primary">{plan.passRate}</span>
        </div>
      </div>
    </ArticleCard>
  );
}

export function ProprTrailingHwmWidget() {
  const [hwmStep, setHwmStep] = useState<number>(0);
  const currentHwm = TRAILING_HWM_STEPS[hwmStep] ?? TRAILING_HWM_STEPS[0]!;

  return (
    <ArticleCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          Trailing HWM, 2-Step $100.000 (8 % = $8.000)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TRAILING_HWM_STEPS.map((item, idx) => (
            <Button
              key={item.step}
              size="xs"
              variant={hwmStep === idx ? "default" : "outline"}
              onClick={() => setHwmStep(idx)}
            >
              {idx + 1}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {TRAILING_HWM_STEPS.map((item, idx) => (
          <button
            key={item.step}
            type="button"
            onClick={() => setHwmStep(idx)}
            className={cn(
              "text-left rounded-lg border p-3 transition-colors cursor-pointer",
              idx === hwmStep
                ? "border-primary/50 bg-primary/8 text-foreground"
                : "border-border-subtle bg-muted/20 text-muted-foreground hover:border-border",
            )}
          >
            <div className="font-mono text-xs font-semibold">{item.step}</div>
            <div className="text-xs font-mono mt-1">Sàn: {item.floor}</div>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-serif text-base font-semibold text-foreground">{currentHwm.step}</span>
          <div className="flex flex-wrap gap-2">
            <Badge variant="info" size="sm" className="font-mono">
              HWM: {currentHwm.hwm}
            </Badge>
            <Badge variant="destructive" size="sm" className="font-mono">
              Sàn Breach: {currentHwm.floor}
            </Badge>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-foreground/90">{currentHwm.detail}</p>
      </div>
    </ArticleCard>
  );
}

export function ProprPassLifespanBars() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ArticleMetricBars
        title="Tỷ lệ vượt qua thử thách (%)"
        subtitle="Pass Rate theo gói, live 01/01/2027"
        items={PASS_RATE_BARS.map((item) => ({
          label: item.label,
          note: `(${item.passed})`,
          value: item.rate,
          max: 17,
          displayValue: `${item.rate.toFixed(2).replace(".", ",")} %`,
          color: item.label.startsWith("All Perps") ? "primary" : "muted",
        }))}
      />

      <ArticleMetricBars
        title="Tuổi thọ tài khoản trước khi kết thúc"
        subtitle="Lifespan: trung vị 1,29 ngày, trung bình 8,73 ngày"
        items={LIFESPAN_BUCKETS.map((item) => ({
          label: item.bucket,
          note: item.count,
          value: item.pct,
          max: 100,
          displayValue: `${item.pct} %`,
          color: item.pct >= 50 ? "destructive" : "muted",
        }))}
      />
    </div>
  );
}
