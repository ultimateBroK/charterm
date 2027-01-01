"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  MapPinIcon,
  PlayIcon,
  RotateCcwIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersIcon,
  TargetIcon,
  TrendingDownIcon,
  TrendingUpIcon,
} from "lucide-react";
import { ArticleParagraph } from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { CandlestickChart, type CandlestickChartDatum } from "@/components/panelui/candlestick-chart";
import { Frame } from "@/components/panelui/frame";
import { Slider } from "@/components/panelui/slider";
import { Tabs } from "@/components/panelui/tabs";
import { cn } from "@/lib/utils";

const BOS_CANDLES: CandlestickChartDatum[] = [
  { label: "Nến 1", open: 100.2, high: 101.0, low: 99.8, close: 100.8 },
  { label: "Nến 2", open: 100.8, high: 102.0, low: 100.6, close: 101.8 },
  { label: "Nến 3", open: 101.8, high: 102.0, low: 100.9, close: 101.1 },
  { label: "Nến 4", open: 101.1, high: 101.6, low: 100.7, close: 101.4 },
  { label: "Nến 5 (BOS)", open: 101.4, high: 103.6, low: 101.3, close: 103.2 },
];

const CHOCH_CANDLES: CandlestickChartDatum[] = [
  { label: "Nến 1", open: 100.6, high: 101.6, low: 100.4, close: 101.4 },
  { label: "Nến 2", open: 101.4, high: 102.2, low: 101.2, close: 102.0 },
  { label: "Nến 3", open: 102.0, high: 103.5, low: 101.9, close: 103.1 },
  { label: "Nến 4", open: 103.1, high: 103.3, low: 101.6, close: 101.9 },
  { label: "Nến 5 (CHoCH)", open: 101.9, high: 102.1, low: 99.8, close: 100.2 },
];

const SWEEP_CANDLES: CandlestickChartDatum[] = [
  { label: "Nến 1", open: 100.2, high: 101.4, low: 100.0, close: 101.2 },
  { label: "Nến 2", open: 101.2, high: 102.0, low: 100.8, close: 101.7 },
  { label: "Nến 3", open: 101.7, high: 102.0, low: 101.0, close: 101.2 },
  { label: "Nến 4", open: 101.2, high: 101.8, low: 100.9, close: 101.5 },
  { label: "Nến 5 (Sweep)", open: 101.5, high: 103.5, low: 100.3, close: 100.5 },
];

const FVG_CANDLES: CandlestickChartDatum[] = [
  { label: "Nến 1", open: 102.0, high: 102.3, low: 100.9, close: 101.2 },
  { label: "Nến 2 (Đẩy)", open: 101.2, high: 105.0, low: 101.0, close: 104.7 },
  { label: "Nến 3", open: 104.7, high: 105.5, low: 104.2, close: 105.3 },
];

const SMC_CHECKLIST = [
  {
    id: "sweep",
    title: "Quét Thanh khoản (Liquidity Sweep)",
    desc: "Giá đã quét sạch vùng BSL/SSL hoặc quét Inducement (IDM) trước khi chạm POI chưa?",
    tag: "Bắt buộc",
  },
  {
    id: "zone",
    title: "Vùng Giá Premium / Discount",
    desc: "Vị thế SELL có nằm trong vùng Premium (>50% Fib) hoặc BUY trong Discount (<50% Fib)?",
    tag: "Định giá",
  },
  {
    id: "fvg",
    title: "Động lực Fair Value Gap (FVG)",
    desc: "Có khoảng trống FVG chưa lấp đóng vai trò làm nam châm hút giá hoặc bảo vệ Entry không?",
    tag: "Imbalance",
  },
  {
    id: "choch",
    title: "Tín hiệu Xác nhận Khung nhỏ (LTF CHoCH)",
    desc: "Khung thời gian nhỏ (M1/M5/M15) đã đóng nến dứt khoát xác nhận đảo chiều cấu trúc chưa?",
    tag: "Xác nhận",
  },
  {
    id: "killzone",
    title: "Khung giờ Giao dịch Tổ chức (Killzones)",
    desc: "Lệnh có rơi vào phiên London (14:00 - 17:00 VN) hoặc New York (19:30 - 22:30 VN)?",
    tag: "Thời gian",
  },
  {
    id: "rr",
    title: "Tỷ lệ R:R Tối thiểu (Risk : Reward)",
    desc: "Tỷ lệ Lợi nhuận / Rủi ro có đạt tối thiểu từ 1:3 trở lên với điểm dừng lỗ đặt an toàn?",
    tag: "Quản trị",
  },
];

export function IpdaDualEngineCards() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
      <Card className="p-5 sm:p-6 border-amber-200 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-500/5 gap-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="size-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <TargetIcon className="size-5" />
          </div>
          <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-500/10 dark:text-amber-400 border-amber-300 dark:border-amber-500/30 font-mono text-xs px-2 py-0.5">
            Mục tiêu 1
          </Badge>
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-bold text-foreground">Thu Gom &amp; Kích Hoạt Thanh Khoản</h3>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mt-1.5">
            Quét sạch các cụm lệnh Stop Loss và Buy/Sell Stop của Retail Traders tại các vùng đỉnh/đáy lộ liễu để hấp thụ khối lượng hợp đồng khổng lồ.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-center justify-between text-xs sm:text-sm font-mono text-amber-600 dark:text-amber-400">
          <span>Pool Target:</span>
          <span className="font-bold">BSL &amp; SSL Clusters</span>
        </div>
      </Card>

      <Card className="p-5 sm:p-6 border-blue-200 dark:border-blue-500/30 bg-blue-50/40 dark:bg-blue-500/5 gap-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="size-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <ScaleIcon className="size-5" />
          </div>
          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-500/10 dark:text-blue-400 border-blue-300 dark:border-blue-500/30 font-mono text-xs px-2 py-0.5">
            Mục tiêu 2
          </Badge>
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-bold text-foreground">Tái Cân Bằng Thị Trường (Rebalance)</h3>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mt-1.5">
            Lấp đầy các khoảng trống giá mất cân bằng (Fair Value Gap - FVG / Inefficiency) trước khi tiếp tục hành trình phân phối giá sang giai đoạn tiếp theo.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-center justify-between text-xs sm:text-sm font-mono text-blue-600 dark:text-blue-400">
          <span>Rebalance Metric:</span>
          <span className="font-bold">50% CE Level</span>
        </div>
      </Card>
    </div>
  );
}

export function MtfStructureNavigator() {
  const [activeStructureTab, setActiveStructureTab] = useState<"macro" | "swing" | "internal">("swing");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-muted/60 border border-border/40 text-xs sm:text-sm font-bold font-mono">
        <button
          type="button"
          onClick={() => setActiveStructureTab("macro")}
          className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
            activeStructureTab === "macro"
              ? "bg-card text-purple-600 dark:text-purple-400 shadow-xs border border-purple-500/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>1. Macro (HTF)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveStructureTab("swing")}
          className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
            activeStructureTab === "swing"
              ? "bg-card text-amber-600 dark:text-amber-400 shadow-xs border border-amber-500/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>2. Swing (MTF)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveStructureTab("internal")}
          className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
            activeStructureTab === "internal"
              ? "bg-card text-emerald-600 dark:text-emerald-400 shadow-xs border border-emerald-500/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>3. Internal (LTF)</span>
        </button>
      </div>

      <Card className="p-5 sm:p-6 gap-3.5">
        {activeStructureTab === "macro" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="size-8 rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-400 font-bold flex items-center justify-center font-mono text-xs">HTF</span>
                <h4 className="text-base sm:text-lg font-bold text-foreground">Macro Structure (D1, W1, MN): Định Hướng Vĩ Mô</h4>
              </div>
              <Badge className="bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30 text-xs px-2.5 py-0.5">Order Flow Bias</Badge>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Xác định xu hướng lớn của tổ chức. Giúp trader không bao giờ đánh ngược hướng dòng tiền định chế liên ngân hàng.
            </p>
            <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/20 font-mono text-xs sm:text-sm text-purple-300 flex items-center justify-between">
              <span>Nhiệm vụ: Tìm Liquidity Pool mục tiêu vĩ mô</span>
              <span className="font-bold">Độ tin cậy: Rất cao</span>
            </div>
          </div>
        )}
        {activeStructureTab === "swing" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="size-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold flex items-center justify-center font-mono text-xs">MTF</span>
                <h4 className="text-base sm:text-lg font-bold text-foreground">Swing Structure (H4, H1): Điểm Vào Tiềm Năng (POI)</h4>
              </div>
              <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 text-xs px-2.5 py-0.5">Point of Interest</Badge>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Xác định các đỉnh/đáy Swing quan trọng, các khối Order Block chưa bị khai thác và đo lường khoảng giá Premium/Discount.
            </p>
            <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/20 font-mono text-xs sm:text-sm text-amber-300 flex items-center justify-between">
              <span>Nhiệm vụ: Khoanh vùng Unmitigated OB / FVG</span>
              <span className="font-bold">Mục tiêu: Đợi giá hồi</span>
            </div>
          </div>
        )}
        {activeStructureTab === "internal" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="size-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center font-mono text-xs">LTF</span>
                <h4 className="text-base sm:text-lg font-bold text-foreground">Internal Structure (M15, M5, M1): Tinh chỉnh điểm vào</h4>
              </div>
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-xs px-2.5 py-0.5">Entry Refinement</Badge>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Chờ tín hiệu đảo chiều (CHoCH) và quét bẫy Inducement ở khung nhỏ để thu gọn Stop Loss và nâng tỷ lệ R:R.
            </p>
            <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20 font-mono text-xs sm:text-sm text-emerald-300 flex items-center justify-between">
              <span>Nhiệm vụ: Tìm Confirmation CHoCH + FVG M1/M5</span>
              <span className="font-bold">Mục tiêu: R:R &gt; 1:3</span>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

export function BosChochSweepTabs() {
  const [activeBreakType, setActiveBreakType] = useState<"bos" | "choch" | "sweep">("bos");

  return (
    <Frame variant="band" className="my-4">
      <Frame.Header>
        <Frame.Title className="flex items-center gap-2 text-xs sm:text-sm font-mono font-semibold">
          <TrendingUpIcon className="size-3.5 text-primary shrink-0" />
          <span>Mô Phỏng Cấu Trúc Nến: BOS vs CHoCH vs Wick Sweep</span>
        </Frame.Title>
        <Frame.Description className="text-xs font-mono">
          PanelUI Candlestick: Chọn kịch bản để đối chiếu thân nến và đường thanh khoản
        </Frame.Description>
      </Frame.Header>

      <Frame.Panel className="p-3.5 sm:p-4 space-y-3.5">
        <Tabs
          variant="segmented"
          value={activeBreakType}
          onValueChange={(next) => {
            if (next) setActiveBreakType(next as "bos" | "choch" | "sweep");
          }}
        >
          <Tabs.List aria-label="Loại phá vỡ cấu trúc">
            <Tabs.Trigger value="bos" className="text-xs font-mono"><span>1. BOS (Body Close)</span></Tabs.Trigger>
            <Tabs.Trigger value="choch" className="text-xs font-mono"><span>2. CHoCH (Đảo Chiều)</span></Tabs.Trigger>
            <Tabs.Trigger value="sweep" className="text-xs font-mono"><span>3. Wick Sweep (Bẫy Nến)</span></Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="bos" className="space-y-3 pt-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm font-semibold text-success font-mono flex items-center gap-2">
                <TrendingUpIcon className="size-4" />
                <span>BOS (Break of Structure): Tiếp Diễn Xu Hướng</span>
              </span>
              <Badge variant="success" size="sm" className="font-mono">Nến Đóng Body Vượt Đỉnh</Badge>
            </div>
            <CandlestickChart data={BOS_CANDLES} xDataKey="label" height={210} fitOverlays label="Minh họa BOS đóng thân nến vượt Swing High">
              <CandlestickChart.Grid />
              <CandlestickChart.Candles />
              <CandlestickChart.XAxis />
              <CandlestickChart.YAxis format={(v) => Number(v).toFixed(1)} />
              <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(1)} />
              <CandlestickChart.ReferenceLine y={102.0} color="warning" dashArray="4 3" label="Swing High (102.0)" />
              <CandlestickChart.ReferenceLine y={103.2} color="success" dashArray="4 3" label="BOS Confirmed (Body Close 103.2)" />
            </CandlestickChart>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Thân nến xanh <strong>đóng cửa dứt khoát</strong> bên trên đường Swing High. Xác nhận lực mua áp đảo tiếp tục đẩy cấu trúc tăng tiến diễn.
            </p>
          </Tabs.Content>

          <Tabs.Content value="choch" className="space-y-3 pt-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm font-semibold text-warning font-mono flex items-center gap-2">
                <RotateCcwIcon className="size-4" />
                <span>CHoCH (Change of Character): Đảo Chiều Sớm</span>
              </span>
              <Badge variant="warning" size="sm" className="font-mono">Phá Vỡ Đáy Xoay Chiều</Badge>
            </div>
            <CandlestickChart data={CHOCH_CANDLES} xDataKey="label" height={210} fitOverlays label="Minh họa CHoCH phá vỡ Structural Higher Low">
              <CandlestickChart.Grid />
              <CandlestickChart.Candles />
              <CandlestickChart.XAxis />
              <CandlestickChart.YAxis format={(v) => Number(v).toFixed(1)} />
              <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(1)} />
              <CandlestickChart.ReferenceLine y={101.2} color="warning" dashArray="4 3" label="Structural Higher Low (101.2)" />
              <CandlestickChart.ReferenceLine y={100.2} color="destructive" dashArray="4 3" label="CHoCH Detected (100.2)" />
            </CandlestickChart>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Nến giảm đóng cửa <strong>xuyên thủng đáy Higher Low gần nhất</strong> tạo ra đỉnh cao nhất. Báo hiệu dòng tiền thông minh đã bắt đầu đổi hướng từ Mua sang Bán.
            </p>
          </Tabs.Content>

          <Tabs.Content value="sweep" className="space-y-3 pt-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm font-semibold text-destructive font-mono flex items-center gap-2">
                <AlertTriangleIcon className="size-4" />
                <span>Wick Sweep: Bẫy Quét Thanh Khoản Của Thuật Toán</span>
              </span>
              <Badge variant="destructive" size="sm" className="font-mono">Chỉ Có Râu Nến Vượt Qua</Badge>
            </div>
            <CandlestickChart data={SWEEP_CANDLES} xDataKey="label" height={210} fitOverlays label="Minh họa Wick Sweep rút chân dưới mức thanh khoản BSL">
              <CandlestickChart.Grid />
              <CandlestickChart.Candles />
              <CandlestickChart.XAxis />
              <CandlestickChart.YAxis format={(v) => Number(v).toFixed(1)} />
              <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(1)} />
              <CandlestickChart.ReferenceLine y={102.0} color="destructive" dashArray="4 3" label="Liquidity Level BSL (102.0)" />
              <CandlestickChart.ReferenceLine y={103.5} color="warning" dashArray="3 3" label="Wick Sweep Only (Trap 103.5)" />
            </CandlestickChart>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <strong className="text-destructive">Dễ dính bẫy:</strong> Râu nến đâm xuyên đỉnh để kích hoạt phe mua Breakout và quét Stop Loss phe bán, nhưng thân nến rút chân đóng lại bên dưới. <span className="text-foreground font-semibold">Đây là tín hiệu đảo chiều giảm, không phải BOS.</span>
            </p>
          </Tabs.Content>
        </Tabs>
      </Frame.Panel>
    </Frame>
  );
}

export function LiquidityBslSslCards() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Card className="p-5 sm:p-6 border-rose-500/30 bg-gradient-to-br from-rose-500/5 via-card to-card gap-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-base font-bold text-rose-600 dark:text-rose-400 font-mono flex items-center gap-2">
            <TrendingUpIcon className="size-4" /> BSL (Buy Side Liquidity)
          </span>
          <Badge variant="outline" className="text-xs text-rose-600 dark:text-rose-400 border-rose-500/30 px-2 py-0.5">Vùng Phía Trên</Badge>
        </div>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          Tập trung các lệnh <strong>Stop Loss của phe Short</strong> và lệnh <strong>Buy Stop</strong> của Retail Breakout Traders.
        </p>
        <div className="p-3.5 rounded-xl bg-card border border-border/60 text-xs sm:text-sm font-mono text-muted-foreground space-y-1.5">
          <span className="text-foreground font-bold flex items-center gap-1.5">
            <MapPinIcon className="size-3.5 text-bear shrink-0" /><span>Vị trí thường gặp:</span>
          </span>
          <ul className="list-disc pl-4 space-y-1">
            <li>Đỉnh cũ (Old Highs)</li>
            <li>Đỉnh bằng nhau (Equal Highs - EQH)</li>
            <li>Đỉnh ngày/tuần/tháng trước (PDH / PWH / PMH)</li>
          </ul>
        </div>
      </Card>

      <Card className="p-5 sm:p-6 border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 via-card to-card gap-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono flex items-center gap-2">
            <TrendingDownIcon className="size-4" /> SSL (Sell Side Liquidity)
          </span>
          <Badge variant="outline" className="text-xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30 px-2 py-0.5">Vùng Phía Dưới</Badge>
        </div>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          Tập trung các lệnh <strong>Stop Loss của phe Long</strong> và lệnh <strong>Sell Stop</strong> của Retail Breakout Traders.
        </p>
        <div className="p-3.5 rounded-xl bg-card border border-border/60 text-xs sm:text-sm font-mono text-muted-foreground space-y-1.5">
          <span className="text-foreground font-bold flex items-center gap-1.5">
            <MapPinIcon className="size-3.5 text-bull shrink-0" /><span>Vị trí thường gặp:</span>
          </span>
          <ul className="list-disc pl-4 space-y-1">
            <li>Đáy cũ (Old Lows)</li>
            <li>Đáy bằng nhau (Equal Lows - EQL)</li>
            <li>Đáy ngày/tuần/tháng trước (PDL / PWL / PML)</li>
          </ul>
        </div>
      </Card>
    </div>
  );
}

export function IdmSimulatorCard() {
  const [isSimulatingIdm, setIsSimulatingIdm] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ArticleParagraph className="flex-1 min-w-[260px]">
          <strong>Inducement (IDM)</strong> là các cấu trúc giá giả (Minor High / Low) được thuật toán tạo ra nhằm kích hoạt tâm lý FOMO của Retail Traders trước khi chạm vào vùng POI thực sự của Tổ chức:
        </ArticleParagraph>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsSimulatingIdm(!isSimulatingIdm)}
          className="h-8 text-xs sm:text-sm font-bold gap-1.5 rounded-full px-3.5 border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer shadow-2xs shrink-0"
        >
          {isSimulatingIdm ? (
            <><RotateCcwIcon className="size-3.5" /> Dừng Mô Phỏng</>
          ) : (
            <><PlayIcon className="size-3.5" /> Chạy Mô Phỏng Quét IDM</>
          )}
        </Button>
      </div>

      <Card className="p-5 sm:p-6 gap-3.5 overflow-hidden relative">
        <div className="relative h-60 rounded-2xl bg-gradient-to-b from-muted/40 via-card to-card border border-border/50 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm font-mono text-emerald-600 dark:text-emerald-400">
            <span className="font-bold flex items-center gap-2">
              <ShieldCheckIcon className="size-4" /> VÙNG KHỐI LỆNH TỔ CHỨC (High Probability OB)
            </span>
            <Badge variant="success" className="font-mono text-xs">Chưa Mitigate</Badge>
          </div>
          <div className="relative my-auto">
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-dashed border-amber-500/40 text-xs sm:text-sm font-mono flex items-center justify-between">
              <span className="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-2">
                <AlertTriangleIcon className="size-4" /> [ IDM ] Retail nhảy vào SELL sớm tại đây
              </span>
              <span className="text-rose-600 dark:text-rose-400 font-bold">Stop Loss của Retail ($$$)</span>
            </div>
            <motion.div
              animate={isSimulatingIdm ? { y: [-15, -55, 30], opacity: [1, 1, 1] } : { y: 0, opacity: 0.5 }}
              transition={{ duration: 3, repeat: isSimulatingIdm ? Infinity : 0, ease: "easeInOut" }}
              className="absolute right-12 top-2 size-6 rounded-full bg-amber-500 text-primary-foreground flex items-center justify-center font-mono text-xs font-extrabold shadow-lg shadow-amber-500/50"
            >
              $
            </motion.div>
          </div>
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs sm:text-sm font-mono text-blue-600 dark:text-blue-400">
            <span className="font-bold">MỤC TIÊU PHÂN PHỐI DÒNG TIỀN (Target SSL / Old Low)</span>
            <span className="text-xs font-semibold">Take Profit Khổng Lồ</span>
          </div>
        </div>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          Khi trader cá nhân đặt lệnh sớm tại IDM, họ tạo sẵn một cụm Stop Loss ngay phía sau. Smart Money dùng chính cụm lệnh này để khớp đủ khối lượng ở giá tốt rồi mới đẩy giá đi theo hướng thật.
        </p>
      </Card>
    </div>
  );
}

export function ObFourCriteriaGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
      <div className="p-4 rounded-xl sm:rounded-2xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/5 space-y-1.5 text-sm sm:text-base shadow-2xs">
        <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2 font-mono text-sm sm:text-base">
          <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" /> 1. Tạo ra FVG rõ ràng
        </span>
        <p className="text-muted-foreground leading-relaxed text-sm">
          Phải xuất hiện một Fair Value Gap mất cân bằng ngay liền sau cây nến OB để chứng minh có lực đẩy của tổ chức.
        </p>
      </div>
      <div className="p-4 rounded-xl sm:rounded-2xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/5 space-y-1.5 text-sm sm:text-base shadow-2xs">
        <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2 font-mono text-sm sm:text-base">
          <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" /> 2. Quét Thanh Khoản (Sweep)
        </span>
        <p className="text-muted-foreground leading-relaxed text-sm">
          Bản thân cây nến OB phải trực tiếp quét sạch đỉnh/đáy của cây nến trước đó (Liquidity Sweep).
        </p>
      </div>
      <div className="p-4 rounded-xl sm:rounded-2xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/5 space-y-1.5 text-sm sm:text-base shadow-2xs">
        <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2 font-mono text-sm sm:text-base">
          <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" /> 3. Dẫn đến Phá Vỡ Cấu Trúc
        </span>
        <p className="text-muted-foreground leading-relaxed text-sm">
          Cú bung giá từ OB phải tạo ra một đợt BOS (Break of Structure) hoặc CHoCH hợp lệ trên biểu đồ.
        </p>
      </div>
      <div className="p-4 rounded-xl sm:rounded-2xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/5 space-y-1.5 text-sm sm:text-base shadow-2xs">
        <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2 font-mono text-sm sm:text-base">
          <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" /> 4. Chưa Bị Khai Thác (Unmitigated)
        </span>
        <p className="text-muted-foreground leading-relaxed text-sm">
          Giá chưa từng quay lại chạm vào vùng OB này. Một khi OB đã bị chạm vào (Mitigated), giá trị của nó sẽ giảm mạnh.
        </p>
      </div>
    </div>
  );
}

export function FvgRebalanceSimulator() {
  const [fvgFillSlider, setFvgFillSlider] = useState(50);

  return (
    <Frame variant="band" className="my-4">
      <Frame.Header>
        <Frame.Title className="flex items-center gap-2 text-xs sm:text-sm font-mono font-semibold">
          <SlidersIcon className="size-3.5 text-warning shrink-0" />
          <span>Mô Phỏng Lấp Đầy Khoảng Trống FVG &amp; Ngưỡng 50% CE</span>
        </Frame.Title>
        <Frame.Action>
          <Badge variant={fvgFillSlider >= 50 ? "success" : "warning"} size="sm" className="font-mono">
            {fvgFillSlider >= 50 ? (
              <><CheckIcon className="size-3" /><span>Đã Chạm Mức 50% CE</span></>
            ) : (
              <span>Chưa Đủ Rebalance (&lt; 50%)</span>
            )}
          </Badge>
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="p-3.5 sm:p-4 space-y-3.5">
        <Slider
          variant="fill"
          color={fvgFillSlider >= 50 ? "success" : "warning"}
          size="sm"
          label="Mức Độ Hồi Quy Lấp FVG (Fill Ratio)"
          min={0}
          max={100}
          value={fvgFillSlider}
          onValueChange={(v) => setFvgFillSlider(v)}
          format={(v) => `${v}%`}
        />
        <CandlestickChart data={FVG_CANDLES} xDataKey="label" height={210} fitOverlays label="Minh họa vùng mất cân bằng FVG 3 nến và mức hồi quy 50% CE">
          <CandlestickChart.Grid />
          <CandlestickChart.Candles />
          <CandlestickChart.XAxis />
          <CandlestickChart.YAxis format={(v) => Number(v).toFixed(1)} />
          <CandlestickChart.Tooltip formatValue={(v) => Number(v).toFixed(1)} />
          <CandlestickChart.ReferenceLine y={104.2} color="warning" dashArray="4 3" label="FVG Top (Râu Nến 3: 104.2)" />
          <CandlestickChart.ReferenceLine y={103.25} color="success" dashArray="" label="50% CE Level (103.25)" />
          <CandlestickChart.ReferenceLine
            y={Number((104.2 - (fvgFillSlider / 100) * (104.2 - 102.3)).toFixed(2))}
            color={fvgFillSlider >= 50 ? "info" : "destructive"}
            dashArray="2 2"
            label={`Giá hồi: ${fvgFillSlider}% (${(104.2 - (fvgFillSlider / 100) * (104.2 - 102.3)).toFixed(2)})`}
          />
        </CandlestickChart>
      </Frame.Panel>
    </Frame>
  );
}

export function BreakerMitigationCards() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm sm:text-base">
      <Card className="p-5 sm:p-6 gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-foreground font-mono text-base">Breaker Block (BB)</span>
          <Badge variant="outline" className="text-xs text-amber-600 dark:text-amber-400 border-amber-500/30 px-2 py-0.5">Có Quét Liquidity</Badge>
        </div>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          Là một Order Block bị thất bại do cú quét thanh khoản mạnh mẽ. Khi một OB bị đâm thủng hoàn toàn, vai trò của nó bị đảo ngược (Hỗ trợ → Kháng cự hoặc ngược lại). Smart Money quay lại Breaker Block để hòa vốn (Mitigate) các vị thế ngược chiều.
        </p>
      </Card>
      <Card className="p-5 sm:p-6 gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-foreground font-mono text-base">Mitigation Block (MB)</span>
          <Badge variant="outline" className="text-xs text-blue-600 dark:text-blue-400 border-blue-500/30 px-2 py-0.5">Không Quét Liquidity</Badge>
        </div>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          Tương tự Breaker Block nhưng cây nến tạo vùng không quét đỉnh/đáy trước đó (không có Liquidity Sweep). Độ uy tín và xác suất phản ứng của Mitigation Block thường thấp hơn Breaker Block.
        </p>
      </Card>
    </div>
  );
}

export function AmdPhaseSwitcher() {
  const [activeAmdPhase, setActiveAmdPhase] = useState<"accumulation" | "manipulation" | "distribution">("manipulation");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-muted/60 border border-border/40 text-xs sm:text-sm font-bold font-mono">
        <button
          type="button"
          onClick={() => setActiveAmdPhase("accumulation")}
          className={`py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeAmdPhase === "accumulation" ? "bg-card text-foreground shadow-xs border border-border/60" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>1. Accumulation (A)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveAmdPhase("manipulation")}
          className={`py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeAmdPhase === "manipulation" ? "bg-card text-rose-600 dark:text-rose-400 shadow-xs border border-border/60" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span className="text-rose-600 dark:text-rose-400">2. Manipulation (M)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveAmdPhase("distribution")}
          className={`py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeAmdPhase === "distribution" ? "bg-card text-emerald-600 dark:text-emerald-400 shadow-xs border border-border/60" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span className="text-emerald-600 dark:text-emerald-400">3. Distribution (D)</span>
        </button>
      </div>

      <Card className="p-5 sm:p-6 gap-3 text-sm sm:text-base">
        {activeAmdPhase === "accumulation" && (
          <div className="space-y-2">
            <h4 className="text-base sm:text-lg font-bold text-foreground">Giai Đoạn 1: Accumulation (Tích Lũy)</h4>
            <p className="text-muted-foreground leading-relaxed">
              Giá di chuyển trong phạm vi biên độ hẹp (Ranging), tạo ra các đỉnh bằng nhau (EQH) và đáy bằng nhau (EQL). Mục đích của thuật toán là dụ dỗ các trader đặt Stop Loss dày đặc ở hai đầu biên độ.
            </p>
          </div>
        )}
        {activeAmdPhase === "manipulation" && (
          <div className="space-y-2">
            <h4 className="text-base sm:text-lg font-bold text-rose-600 dark:text-rose-400">Giai Đoạn 2: Manipulation (Thao Túng / Bẫy Dừng Lỗ)</h4>
            <p className="text-muted-foreground leading-relaxed">
              Thuật toán tạo ra một cú đẩy giá cực mạnh vượt ra khỏi phạm vi tích lũy (Judas Swing), kích hoạt toàn bộ lệnh cắt lỗ của phe Retail và bẫy những trader đánh Breakout trước khi đảo chiều đột ngột.
            </p>
          </div>
        )}
        {activeAmdPhase === "distribution" && (
          <div className="space-y-2">
            <h4 className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">Giai Đoạn 3: Distribution / Expansion (Phân Phối &amp; Bùng Nổ)</h4>
            <p className="text-muted-foreground leading-relaxed">
              Sau khi đã thu gom đủ thanh khoản, giá bung mạnh theo hướng đi thực sự của Tổ chức và mở rộng biên độ (Expansion) về các mục tiêu POI lớn ở khung thời gian cao hơn.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

export function SweepReclaimSteps() {
  return (
    <div className="space-y-2.5 pt-1">
      <div className="p-4 rounded-xl border border-border/60 bg-card flex items-start gap-3.5 text-sm sm:text-base shadow-2xs">
        <span className="size-7 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold font-mono flex items-center justify-center shrink-0">1</span>
        <div>
          <strong className="text-foreground block font-bold">Tiếp Cận Vùng Thanh Khoản:</strong>
          <span className="text-muted-foreground">Giá tiến sát vùng đỉnh/đáy quan trọng (Key Liquidity Level: PDH/PDL, EQH/EQL).</span>
        </div>
      </div>
      <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-50/40 dark:bg-rose-500/5 flex items-start gap-3.5 text-sm sm:text-base shadow-2xs">
        <span className="size-7 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold font-mono flex items-center justify-center shrink-0">2</span>
        <div>
          <strong className="text-rose-600 dark:text-rose-400 block font-bold">Cú Quét Thanh Khoản (Sweep BSL/SSL):</strong>
          <span className="text-muted-foreground">Râu nến đâm xuyên qua vùng Liquidity nhưng <strong>nến không được đóng cửa</strong> phía trên hay phía dưới mức đó.</span>
        </div>
      </div>
      <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/5 flex items-start gap-3.5 text-sm sm:text-base shadow-2xs">
        <span className="size-7 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold font-mono flex items-center justify-center shrink-0">3</span>
        <div>
          <strong className="text-emerald-600 dark:text-emerald-400 block font-bold">Rút Chân &amp; Đóng Nến Quay Lại (Reclaim):</strong>
          <span className="text-muted-foreground">Giá rút chân dứt khoát và đóng cửa quay trở lại bên trong phạm vi cấu trúc trước đó.</span>
        </div>
      </div>
      <div className="p-4 rounded-xl border border-border/60 bg-card flex items-start gap-3.5 text-sm sm:text-base shadow-2xs">
        <span className="size-7 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold font-mono flex items-center justify-center shrink-0">4</span>
        <div>
          <strong className="text-foreground block font-bold">Xác Nhận Đảo Chiều Khung Nhỏ (LTF CHoCH):</strong>
          <span className="text-muted-foreground">Chuyển sang khung M1/M5, chờ xuất hiện một cú CHoCH dứt khoát xác nhận dòng tiền đã đảo hướng.</span>
        </div>
      </div>
      <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/5 flex items-start gap-3.5 text-sm sm:text-base shadow-2xs">
        <span className="size-7 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold font-mono flex items-center justify-center shrink-0">5</span>
        <div>
          <strong className="text-foreground block font-bold">Kích Hoạt Lệnh Tại FVG / OB Mới:</strong>
          <span className="text-muted-foreground">Đặt lệnh Limit tại vùng FVG hoặc Order Block vừa được tạo ra từ cú CHoCH đó, SL đặt ngay sau râu nến vừa Sweep.</span>
        </div>
      </div>
    </div>
  );
}

export function EquilibriumCalculator() {
  const [fibHigh, setFibHigh] = useState(100);
  const [fibLow, setFibLow] = useState(50);
  const [currentTestPrice, setCurrentTestPrice] = useState(68);

  const equilibrium = useMemo(() => (fibHigh + fibLow) / 2, [fibHigh, fibLow]);
  const priceZone = useMemo(() => {
    const span = fibHigh - fibLow || 1;
    const pct = Math.round(((currentTestPrice - fibLow) / span) * 100);
    if (currentTestPrice > equilibrium) {
      return { type: "PREMIUM", label: "Vùng Giá Đắt (Premium)", pct, action: "Ưu tiên SELL" };
    }
    return { type: "DISCOUNT", label: "Vùng Giá Rẻ (Discount)", pct, action: "Ưu tiên BUY" };
  }, [currentTestPrice, equilibrium, fibHigh, fibLow]);

  return (
    <Card className="p-5 sm:p-6 border-amber-200 dark:border-amber-500/30 bg-gradient-to-br from-amber-50/50 via-card to-card dark:from-amber-500/5 gap-4 shadow-2xs">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm font-mono">
        <div className="space-y-1.5 p-3 rounded-xl bg-card border border-border/60">
          <label className="text-muted-foreground block font-bold">Swing High (Đỉnh Range):</label>
          <input
            type="number"
            value={fibHigh}
            onChange={(e) => setFibHigh(Number(e.target.value))}
            className="w-full p-1.5 rounded-lg bg-background border border-border/70 text-foreground font-bold text-sm"
          />
        </div>
        <div className="space-y-1.5 p-3 rounded-xl bg-card border border-border/60">
          <label className="text-muted-foreground block font-bold">Swing Low (Đáy Range):</label>
          <input
            type="number"
            value={fibLow}
            onChange={(e) => setFibLow(Number(e.target.value))}
            className="w-full p-1.5 rounded-lg bg-background border border-border/70 text-foreground font-bold text-sm"
          />
        </div>
        <div className="space-y-1.5 p-3 rounded-xl bg-card border border-border/60">
          <label className="text-muted-foreground block font-bold">Giá Hiện Tại (Test Price):</label>
          <input
            type="number"
            value={currentTestPrice}
            onChange={(e) => setCurrentTestPrice(Number(e.target.value))}
            className="w-full p-1.5 rounded-lg bg-background border border-amber-500 text-amber-600 dark:text-amber-400 font-bold text-sm"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs sm:text-sm font-mono">
          <span className="text-success font-bold inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-success shrink-0" /><span>Discount ({fibLow})</span>
          </span>
          <span className="text-warning font-bold">Equilibrium 50% = {equilibrium}</span>
          <span className="text-destructive font-bold inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-destructive shrink-0" /><span>Premium ({fibHigh})</span>
          </span>
        </div>
        <div className="relative h-6 w-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 p-0.5 overflow-hidden shadow-inner">
          <div
            className="absolute top-0 bottom-0 w-2.5 bg-foreground rounded-full shadow-lg transition-all"
            style={{
              left: `${Math.max(0, Math.min(100, ((currentTestPrice - fibLow) / ((fibHigh - fibLow) || 1)) * 100))}%`,
            }}
          />
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border/60 flex items-center justify-between flex-wrap gap-2 text-sm sm:text-base">
        <div>
          <span className="text-muted-foreground block text-xs sm:text-sm">Trạng thái định giá tại mức {currentTestPrice}:</span>
          <strong className={priceZone.type === "PREMIUM" ? "text-rose-600 dark:text-rose-400 text-base sm:text-lg" : "text-emerald-600 dark:text-emerald-400 text-base sm:text-lg"}>
            {priceZone.label} ({priceZone.pct}%)
          </strong>
        </div>
        <Badge variant={priceZone.type === "PREMIUM" ? "destructive" : "success"} className="text-xs px-3 py-1 font-bold">
          {priceZone.action}
        </Badge>
      </div>
    </Card>
  );
}

export function MarketStructureTrapsList() {
  return (
    <div className="space-y-3">
      <div className="p-4 rounded-xl sm:rounded-2xl border border-rose-500/30 bg-rose-50/40 dark:bg-rose-500/5 text-sm sm:text-base space-y-1.5 shadow-2xs">
        <div className="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertTriangleIcon className="size-4" /> Rủi ro 1: Đặt Stop Loss ngay tại đỉnh/đáy quá lộ liễu
        </div>
        <p className="text-muted-foreground leading-relaxed text-sm">
          <strong className="text-foreground">Khắc phục:</strong> Luôn đặt khoảng đệm (Buffer) phù hợp với độ biến động ATR hoặc đặt Stop Loss an toàn phía sau vùng FVG/OB tiếp theo.
        </p>
      </div>
      <div className="p-4 rounded-xl sm:rounded-2xl border border-rose-500/30 bg-rose-50/40 dark:bg-rose-500/5 text-sm sm:text-base space-y-1.5 shadow-2xs">
        <div className="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertTriangleIcon className="size-4" /> Rủi ro 2: Vào lệnh tại Order Block yếu
        </div>
        <p className="text-muted-foreground leading-relaxed text-sm">
          <strong className="text-foreground">Khắc phục:</strong> Bỏ qua các OB không tạo FVG hoặc không quét thanh khoản. Chỉ giao dịch tại OB trực tiếp tham gia phá vỡ cấu trúc.
        </p>
      </div>
      <div className="p-4 rounded-xl sm:rounded-2xl border border-rose-500/30 bg-rose-50/40 dark:bg-rose-500/5 text-sm sm:text-base space-y-2 shadow-2xs">
        <div className="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <ClockIcon className="size-4" /> Rủi ro 3: Giao dịch ngoài khung giờ thuật toán (Killzones)
        </div>
        <p className="text-muted-foreground leading-relaxed text-sm">
          <strong className="text-foreground">Khắc phục:</strong> Thuật toán IPDA phân phối giá mạnh nhất vào các phiên giao dịch chính:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 font-mono text-xs sm:text-sm text-foreground">
          <div className="p-3 rounded-xl bg-card border border-border/60 flex items-center justify-between">
            <span>UK (London Killzone):</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">14:00 - 17:00 (VN)</span>
          </div>
          <div className="p-3 rounded-xl bg-card border border-border/60 flex items-center justify-between">
            <span>US (New York Killzone):</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">19:30 - 22:30 (VN)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SmcPreFlightChecklist() {
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
  const [checklistCopied, setChecklistCopied] = useState(false);

  const toggleChecklist = (id: string) => {
    setChecklistState((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const checklistCount = useMemo(
    () => Object.values(checklistState).filter(Boolean).length,
    [checklistState],
  );

  const copyChecklistMarkdown = () => {
    const md = `### SMC Institutional Pre-Flight Checklist
- [${checklistState["sweep"] ? "x" : " "}] 1. Liquidity Sweep: Giá đã quét sạch BSL/SSL hoặc Inducement (IDM).
- [${checklistState["zone"] ? "x" : " "}] 2. Pricing Zone: Vị thế SELL tại Premium (>50%) hoặc BUY tại Discount (<50%).
- [${checklistState["fvg"] ? "x" : " "}] 3. Fair Value Gap: Có FVG chưa lấp đóng vai trò nam châm / bảo vệ Entry.
- [${checklistState["choch"] ? "x" : " "}] 4. LTF Confirmation: Khung M1/M5 đã đóng nến xác nhận CHoCH dứt khoát.
- [${checklistState["killzone"] ? "x" : " "}] 5. Killzone Window: Lệnh thực thi trong phiên London / New York Killzone.
- [${checklistState["rr"] ? "x" : " "}] 6. Risk : Reward: Tỷ lệ R:R tối thiểu đạt 1:3 trở lên.`;

    navigator.clipboard.writeText(md);
    setChecklistCopied(true);
    setTimeout(() => setChecklistCopied(false), 2500);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2.5">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-mono text-muted-foreground">
          <span>Tiến độ điều kiện hợp lệ:</span>
          <span className="font-bold text-emerald-600 dark:text-emerald-400">
            {checklistCount} / {SMC_CHECKLIST.length} Tiêu chí
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={copyChecklistMarkdown}
          className="text-xs sm:text-sm h-8 gap-1.5 rounded-full px-3.5 cursor-pointer shadow-2xs"
        >
          {checklistCopied ? (
            <><CheckIcon className="size-3.5 text-emerald-500" /><span className="text-emerald-500">Đã chép Checklist MD</span></>
          ) : (
            <><CopyIcon className="size-3.5" /><span>Sao chép Checklist Markdown</span></>
          )}
        </Button>
      </div>

      <div className="space-y-2.5">
        {SMC_CHECKLIST.map((item, idx) => {
          const isChecked = !!checklistState[item.id];
          return (
            <div
              key={item.id}
              onClick={() => toggleChecklist(item.id)}
              className={cn(
                "p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3.5 text-sm sm:text-base",
                isChecked
                  ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/40 text-foreground"
                  : "bg-card border-border/70 text-muted-foreground hover:bg-muted/50",
              )}
            >
              <div
                className={cn(
                  "mt-0.5 size-5 rounded-md flex items-center justify-center border shrink-0 transition-colors",
                  isChecked ? "bg-primary border-primary text-primary-foreground" : "border-border bg-card",
                )}
              >
                {isChecked && <CheckIcon className="size-3.5" />}
              </div>
              <div className="space-y-1 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-foreground font-bold">{idx + 1}. {item.title}</strong>
                  <Badge variant="outline" className="text-xs font-mono shrink-0 px-2 py-0.5">{item.tag}</Badge>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
