"use client";

import { useState } from "react";
import { ScaleIcon, ShieldCheckIcon, TargetIcon } from "lucide-react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import { cn } from "@/lib/utils";

type ScenarioId = "actual" | "shadow" | "cap4" | "sell_only" | "no_blackhole";

const WHAT_IF_SCENARIOS: Record<
  ScenarioId,
  {
    id: ScenarioId;
    label: string;
    shortTitle: string;
    trades: number;
    netPnl: number;
    finalBalance: number;
    targetPct: number;
    passed: boolean;
    badge: string;
    summary: string;
    detail: string;
  }
> = {
  actual: {
    id: "actual",
    label: "1. Thực tế MT5",
    shortTitle: "Kết quả thực tế (114 lệnh)",
    trades: 114,
    netPnl: 312.82,
    finalBalance: 10312.82,
    targetPct: 39.1,
    passed: false,
    badge: "39,1% MỤC TIÊU",
    summary: "Lãi ròng +$312,82. Từ đỉnh $10.747,02 (20/11), tài khoản tụt về $10.312,82 sau chuỗi 10 lệnh thua liên tiếp.",
    detail: "Hệ thống gốc vẫn giữ mức sinh lời gộp +$3.240,09, nhưng bị bào mòn bởi 53 lệnh trong 9 ngày overtrading (-$685,79), 10 lần đóng tay sớm (-$1.036,04) và 4 lệnh bán chặn tàu ngày 02/12 (-$163,28).",
  },
  shadow: {
    id: "shadow",
    label: "2. Giữ SL/TP gốc",
    shortTitle: "Shadow Set & Forget (114 lệnh)",
    trades: 114,
    netPnl: 753.86,
    finalBalance: 10753.86,
    targetPct: 94.2,
    passed: true,
    badge: "ĐẬU LỆNH #74 (18/11)",
    summary: "Vượt mốc $10.800 ngay ngày 18/11 tại $10.915,50 (lập đỉnh $11.162,90 ngày 30/11; cuối kỳ $10.753,86).",
    detail: "Không thay đổi bất kỳ điểm vào lệnh nào, chỉ cần ngừng can thiệp tay sau khi bấm lệnh là tài khoản đã đậu Phase 1 từ ngày 18/11/2026 (nếu tiếp tục đánh đến lệnh #114 vẫn giữ gấp 2,41 lần lợi nhuận thực tế).",
  },
  cap4: {
    id: "cap4",
    label: "3. Trần <= 4 lệnh/ngày",
    shortTitle: "Khóa trần tối đa 4 lệnh/ngày (61 lệnh)",
    trades: 61,
    netPnl: 998.61,
    finalBalance: 10998.61,
    targetPct: 124.8,
    passed: true,
    badge: "124,8% MỤC TIÊU",
    summary: "Lãi ròng +$998,61. Bỏ 9 ngày bắn >=5 lệnh giúp giữ lại trọn vẹn +$685,79.",
    detail: "Chỉ đánh 26 ngày có kỷ luật (1–4 lệnh/ngày), tổng số lệnh giảm gần một nửa từ 114 xuống 61 lệnh nhưng lợi nhuận thực tế tăng gấp 3,19 lần và vượt xa chuẩn Phase 1.",
  },
  sell_only: {
    id: "sell_only",
    label: "4. Thuận sóng SELL",
    shortTitle: "Loại bỏ 29 lệnh BUY bắt đáy (85 lệnh SELL)",
    trades: 85,
    netPnl: 553.93,
    finalBalance: 10553.93,
    targetPct: 69.2,
    passed: false,
    badge: "+$1.097,29 SHADOW",
    summary: "Lãi thực tế +$553,93 (Shadow +$1.097,29), Profit Factor tăng từ 1,11 lên 1,26.",
    detail: "Ngay cả khi tính thêm 4 lệnh SELL thua ngày 02/12 (-$163,28), riêng 85 lệnh SELL vẫn mang về +$553,93 thực tế hoặc +$1.097,29 nếu giữ nguyên SL/TP gốc.",
  },
  no_blackhole: {
    id: "no_blackhole",
    label: "5. Cắt 2 khung tử thần",
    shortTitle: "Cấm giao dịch H06–07 & H15–16 (83 lệnh)",
    trades: 83,
    netPnl: 1042.41,
    finalBalance: 11042.41,
    targetPct: 130.3,
    passed: true,
    badge: "130,3% MỤC TIÊU",
    summary: "Lãi ròng +$1.042,41. Bỏ 31 lệnh trong 2 khung này tránh được -$729,59 (gồm cả 2 cú quét 43s và 76s ngày 02/12).",
    detail: "Loại bỏ 11 lệnh H06–07 (-$254,95) và 20 lệnh H15–16 (-$474,64), hai khung giờ có tỷ lệ thắng chỉ 9,1% và 15,0%, đẩy lợi nhuận ròng lên $11.042,41.",
  },
};

const SCENARIO_ORDER: ScenarioId[] = ["actual", "shadow", "cap4", "sell_only", "no_blackhole"];


export function Mt5ScenarioSimulator() {
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>("shadow");
  const activeScenario = WHAT_IF_SCENARIOS[selectedScenario];
  return (
        <ArticleCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Bộ lọc đối chứng trên 114 lệnh MT5, Mục tiêu Phase 1: +$800,00 ($10.800)
            </div>
            <Badge variant={activeScenario.passed ? "success" : "warning"} size="sm" className="font-mono">
              {activeScenario.badge}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-2">
            {SCENARIO_ORDER.map((id) => {
              const item = WHAT_IF_SCENARIOS[id];
              return (
                <Button
                  key={id}
                  size="xs"
                  variant={selectedScenario === id ? "default" : "outline"}
                  onClick={() => setSelectedScenario(id)}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>

          <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
                {activeScenario.shortTitle}
              </h4>
              <span
                className={cn(
                  "font-mono text-lg sm:text-xl font-bold tabular-nums",
                  activeScenario.passed ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400",
                )}
              >
                +${activeScenario.netPnl.toFixed(2).replace(".", ",")} (${activeScenario.finalBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
              </span>
            </div>

            <Progress
              value={Math.min(100, activeScenario.targetPct)}
              color={activeScenario.passed ? "success" : "warning"}
              size="md"
              label={`Tiến độ hoàn thành mục tiêu +$800,00 (${activeScenario.trades} lệnh)`}
              valueLabel={`${activeScenario.targetPct.toFixed(1).replace(".", ",")}%`}
            />

            <p className="text-sm font-medium text-foreground">{activeScenario.summary}</p>
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">{activeScenario.detail}</p>
          </div>
        </ArticleCard>
  );
}

export function Mt5ThreePhasesGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <ArticleCard variant="emerald" className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-serif text-sm font-semibold text-foreground">
              <ShieldCheckIcon className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>1. Khối lượng nhất quán</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              <strong>113 / 114 lệnh</strong> giữ đúng <strong>0,04 lot</strong> với dừng lỗ quanh ~10 USD trên Vàng, tương đương rủi ro trung bình <strong>$39,62/lệnh (0,40% vốn gốc)</strong>. Kể cả khi thua 10 lệnh liên tiếp, trader vẫn không nhồi lot gấp thếp (martingale).
            </p>
          </ArticleCard>

          <ArticleCard variant="blue" className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-serif text-sm font-semibold text-foreground">
              <TargetIcon className="size-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>2. Thiết lập tỷ lệ R:R bất đối xứng</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              <strong>92 / 114 lệnh</strong> được cài sẵn TP từ <strong>2,5R đến 3,5R</strong> (chuẩn 1:3, với SL 10 USD / TP 30 USD). Tỷ lệ thắng thực tế chỉ <strong>32,46%</strong> nhưng vẫn dương tiền nhờ payoff đạt <strong>2,30:1</strong> (+$87,57 vs -$38,02).
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-serif text-sm font-semibold text-foreground">
              <ScaleIcon className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>3. Không bao giờ vi phạm sàn quỹ</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Max Drawdown toàn chu kỳ đạt đỉnh mới là <strong>4,04% ($434,20)</strong> so với giới hạn tĩnh 10% ($1.000), và ngày tệ nhất (-$245,76 / 2,46%) vẫn nằm dưới ngưỡng Daily Loss 4% ($400). Tài khoản vẫn còn dư địa hồi phục rất lớn.
            </p>
          </ArticleCard>
        </div>
  );
}

export function Mt5DisciplineCompareGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard variant="amber" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif text-base font-semibold text-foreground">Lần trượt #1, Thứ Sáu 20/11/2026</span>
              <Badge variant="warning" size="sm" className="font-mono">$10.747,02 (-$52,98)</Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Lúc <strong>19:21:04 MT5</strong>, sau lệnh SELL <code>#53108975</code> (+$123,00), số dư chạm đỉnh <strong>$10.747,02</strong>, tức chỉ còn thiếu <strong>$52,98 (1,3R)</strong> là đậu Phase 1. Thay vì đóng máy nghỉ cuối tuần khi đã mở 6 lệnh trong ngày, trader tiếp tục nhồi thêm <strong>3 lệnh cuối phiên tối thứ Sáu</strong> (<code>#53149736</code> lúc 20:55, <code>#53151662</code> lúc 21:03, <code>#53153782</code> lúc 21:18). Cả 3 lệnh đều thua (<strong>-$116,92</strong>) và kích hoạt chuỗi 8 lệnh thua kéo dài tới 23/11 (-$320,96).
            </p>
          </ArticleCard>

          <ArticleCard variant="red" className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif text-base font-semibold text-foreground">Lần trượt #2, 30/11 → 02/12/2026</span>
              <Badge variant="destructive" size="sm" className="font-mono">10 thua liên tiếp (-$409,04)</Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tối <strong>30/11</strong>, trước khi đóng lệnh SELL <code>#54652417</code> (entry 3.644,33, TP 3.609,33), số dư đang là <strong>$10.660,58</strong>. Nếu giữ đến TP gốc (<strong>+$139,72</strong>), tài khoản đã đạt chính xác <strong>$10.800,30 (ĐẬU PHASE 1 DƯ ĐÚNG 30 CENTS!)</strong>. Lệnh bị đóng tay sớm lúc 22:42 (+$61,28 → <strong>$10.721,86</strong>). Sự tiếc nuối khi giá chạy đúng TP kích hoạt ngày <strong>01/12</strong> bắn 6 lệnh <strong>0W/6L (-$245,76)</strong>, rồi nối tiếp bằng <strong>4 lệnh thua ngày 02/12 (-$163,28)</strong>, kéo tài khoản rơi thẳng xuống <strong>$10.312,82</strong>.
            </p>
          </ArticleCard>
        </div>
  );
}
