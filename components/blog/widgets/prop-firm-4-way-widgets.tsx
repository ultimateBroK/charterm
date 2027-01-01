"use client";

import { useState } from "react";
import { ArticleCard } from "../blog-article-shell";
import { Button } from "@/components/panelui/button";

type SimFirmKey = "gft" | "ftmo" | "the5ers_std" | "the5ers_big" | "e8";
type SimScenarioKey = "day0" | "floating" | "profit" | "drawdown";

const SIM_FIRMS: Record<
  SimFirmKey,
  {
    label: string;
    modelName: string;
    dailyPct: number;
    maxPct: number;
    formulaType: "max_bal_eq" | "fixed_dollar";
    breachMode: string;
    resetVnWinter: string;
    resetVnSummer: string;
    note: string;
  }
> = {
  gft: {
    label: "GFT 2-Step Std (5%)",
    modelName: "Goat Funded Trader, 2-Step Standard",
    dailyPct: 0.05,
    maxPct: 0.1,
    formulaType: "max_bal_eq",
    breachMode: "Hard breach ngay khi Equity hoặc Balance chạm sàn (riêng Goat Guard giảm split ở 2% floating)",
    resetVnWinter: "05:00 sáng (17:00 EST / UTC+2)",
    resetVnSummer: "04:00 sáng (từ 14/03/2027)",
    note: "Dùng max(Balance, Equity) lúc 17:00 NY. Nếu mua 1-Step từ 01/08/2026 hoặc Blitz/Instant, daily chỉ còn 3%.",
  },
  ftmo: {
    label: "FTMO 2-Step (5%)",
    modelName: "FTMO Challenge, 2-Step Standard/Swing",
    dailyPct: 0.05,
    maxPct: 0.1,
    formulaType: "fixed_dollar",
    breachMode: "Hard breach ngay khi Equity (gồm lãi/lỗ thả nổi) chạm sàn ngày",
    resetVnWinter: "06:00 sáng (00:00 CET / UTC+1)",
    resetVnSummer: "05:00 sáng (từ 28/03/2027)",
    note: "Khoản trừ cố định = 5% vốn gốc mãi mãi. Lãi thả nổi qua đêm không kéo sàn ngày lên.",
  },
  the5ers_std: {
    label: "The5ers HS ≤25K (5%)",
    modelName: "The5ers, High Stakes (2,5K–25K)",
    dailyPct: 0.05,
    maxPct: 0.1,
    formulaType: "max_bal_eq",
    breachMode: "Hard breach ngay khi chạm trên equity (riêng Hyper Growth/Bootcamp funded là Soft Daily Pause 3%)",
    resetVnWinter: "05:00 sáng (00:00 EET / UTC+2)",
    resetVnSummer: "04:00 sáng (từ 28/03/2027)",
    note: "Mốc đầu ngày lấy max(Balance, Equity) lúc 00:00 EET. Nếu lên size 50K–100K, giới hạn tụt xuống 4% / 8%.",
  },
  the5ers_big: {
    label: "The5ers HS 50K–100K (4%)",
    modelName: "The5ers, High Stakes (50K / 100K)",
    dailyPct: 0.04,
    maxPct: 0.08,
    formulaType: "max_bal_eq",
    breachMode: "Hard breach ngay khi Equity chạm ngưỡng ngày 4% hoặc sàn tổng static 8%",
    resetVnWinter: "05:00 sáng (00:00 EET / UTC+2)",
    resetVnSummer: "04:00 sáng (từ 28/03/2027)",
    note: "Ở 50K và 100K, The5ers siết Daily xuống 4% và Max Loss xuống 8% static thay vì 5%/10%.",
  },
  e8: {
    label: "E8 One Preset (4%)",
    modelName: "E8 Markets, E8 One (Preset 9% / 4% / 6%)",
    dailyPct: 0.04,
    maxPct: 0.06,
    formulaType: "fixed_dollar",
    breachMode: "Hard breach trên equity hoặc balance (riêng E8 Signature Performance dùng 2% Daily Pause soft)",
    resetVnWinter: "05:00 sáng (00:00 server UTC+2)",
    resetVnSummer: "04:00 sáng (từ 14/03/2027)",
    note: "Khoản trừ cố định = 4% vốn gốc trừ vào số dư đầu ngày. Sàn tổng 6% dynamic khóa cứng khi chạm vốn gốc.",
  },
};

const SIM_SCENARIOS: Record<
  SimScenarioKey,
  {
    label: string;
    balMult: number;
    eqMult: number;
    desc: string;
  }
> = {
  day0: {
    label: "Mở tài khoản (0%)",
    balMult: 1,
    eqMult: 1,
    desc: "Balance và Equity đều ở mức 100% vốn khởi tạo.",
  },
  floating: {
    label: "Lãi nổi +2% (Bal +5%, Eq +7%)",
    balMult: 1.05,
    eqMult: 1.07,
    desc: "Đã chốt lãi +5% trước đó và đang gồng thêm +2% lãi thả nổi qua thời điểm reset ngày.",
  },
  profit: {
    label: "Đã chốt +15% (Bal +15%, Eq +15%)",
    balMult: 1.15,
    eqMult: 1.15,
    desc: "Tài khoản đã tăng trưởng +15% sạch lệnh qua giờ reset.",
  },
  drawdown: {
    label: "Đang âm -4% (Bal -4%, Eq -4%)",
    balMult: 0.96,
    eqMult: 0.96,
    desc: "Tài khoản vừa trải qua nhịp lỗ -4% và bước vào ngày giao dịch mới.",
  },
};

export function DailyFloorSimulator() {
  const [firmKey, setFirmKey] = useState<SimFirmKey>("gft");
  const [size, setSize] = useState<number>(100000);
  const [scenarioKey, setScenarioKey] = useState<SimScenarioKey>("floating");

  const firm = SIM_FIRMS[firmKey];
  const scenario = SIM_SCENARIOS[scenarioKey];

  const balance = Math.round(size * scenario.balMult);
  const equity = Math.round(size * scenario.eqMult);
  const reference = firm.formulaType === "max_bal_eq" ? Math.max(balance, equity) : balance;
  const dailyAllowance = Math.round(reference * firm.dailyPct);
  const fixedSubtract = Math.round(size * firm.dailyPct);
  const dailyFloor =
    firm.formulaType === "max_bal_eq" ? reference - dailyAllowance : balance - fixedSubtract;
  const cushionFromBalance = balance - dailyFloor;
  const cushionFromEquity = equity - dailyFloor;
  const staticMaxFloor = Math.round(size * (1 - firm.maxPct));

  const fmtUsd = (n: number) => `$${n.toLocaleString("en-US")}`;

  return (
    <ArticleCard className="p-4 sm:p-6 space-y-5 border-border/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <p className="font-sans text-xs text-muted-foreground">
            Công cụ kiểm tra sàn ngày &amp; giờ Reset
          </p>
          <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
            Tính sàn ngày thực tế ($) và đệm an toàn qua giờ Reset
          </h4>
        </div>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          Chuẩn hóa 05/12/2026
        </span>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            1. Chọn Quỹ &amp; Gói luật
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(SIM_FIRMS) as SimFirmKey[]).map((key) => (
              <Button
                key={key}
                size="xs"
                variant={firmKey === key ? "default" : "outline"}
                onClick={() => setFirmKey(key)}
              >
                {SIM_FIRMS[key].label}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              2. Cỡ tài khoản danh nghĩa
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[10000, 25000, 50000, 100000].map((val) => (
                <Button
                  key={val}
                  size="xs"
                  variant={size === val ? "default" : "outline"}
                  onClick={() => setSize(val)}
                >
                  ${(val / 1000).toFixed(0)}K
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              3. Trạng thái lúc Reset ngày
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(SIM_SCENARIOS) as SimScenarioKey[]).map((key) => (
                <Button
                  key={key}
                  size="xs"
                  variant={scenarioKey === key ? "default" : "outline"}
                  onClick={() => setScenarioKey(key)}
                >
                  {SIM_SCENARIOS[key].label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Mốc tham chiếu
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-foreground">
            {fmtUsd(reference)}
          </div>
          <div className="text-xs text-muted-foreground">
            {firm.formulaType === "max_bal_eq" ? "max(Balance, Equity)" : "Balance đầu ngày"}
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Sàn ngày phải giữ
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {fmtUsd(dailyFloor)}
          </div>
          <div className="text-xs text-muted-foreground">
            Max loss nền: {fmtUsd(staticMaxFloor)} ({(firm.maxPct * 100).toFixed(0)}%)
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Đệm thực từ Balance
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {fmtUsd(cushionFromBalance)}
          </div>
          <div className="text-xs text-muted-foreground">
            Từ Equity đang nổi: {fmtUsd(cushionFromEquity)}
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Reset giờ VN (đông)
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-foreground">
            {firm.resetVnWinter.split(" ")[0]}
          </div>
          <div className="text-xs text-muted-foreground">Hè: {firm.resetVnSummer}</div>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 bg-card/60 p-3.5 text-xs sm:text-sm space-y-1.5">
        <div className="font-semibold text-foreground">{firm.modelName}</div>
        <p className="text-muted-foreground leading-relaxed">{scenario.desc}</p>
        <p className="text-muted-foreground leading-relaxed">
          <strong className="text-foreground">Hậu quả chạm ngưỡng:</strong> {firm.breachMode}.
        </p>
        <p className="text-muted-foreground leading-relaxed">
          <strong className="text-foreground">Lưu ý cấu hình:</strong> {firm.note}
        </p>
      </div>
    </ArticleCard>
  );
}
