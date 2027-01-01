"use client";

import { useMemo, useState } from "react";
import { AlertTriangleIcon, ClockIcon, FlameIcon } from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleParagraph,
} from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Progress } from "@/components/panelui/progress";
import { Slider } from "@/components/panelui/slider";
import { cn } from "@/lib/utils";

type RegimeKey = "trending" | "sweep" | "range";

const REGIME_ADVISOR: Record<
  RegimeKey,
  {
    title: string;
    templateId: string;
    templateName: string;
    setupName: string;
    signals: string[];
    avoid: string;
    riskRule: string;
  }
> = {
  trending: {
    title: "Xu hướng H4/H1 rõ ràng (>= 75% đồng thuận), giá nằm hẳn 1 phía EMA 89",
    templateId: "trend_pullback",
    templateName: "Combo 1, Thuận Sóng",
    setupName: "Setup #1 (Chờ hồi về EMA 89 + VWAP + 50% MT +OB)",
    signals: [
      "Không mua đỉnh / bán đáy ngay cây breakout đầu tiên (tránh lặp lại bẫy 13:30 VN ngày 03/12).",
      "Kiên nhẫn đợi cú rũ London hoặc NY đưa giá về vùng +OB / EMA 89 rồi mới vào khi có nến xác nhận đóng thuận chiều.",
      "Đặt SL dưới đáy vùng +OB cộng thêm đệm $1–$2 (tối thiểu $12–$15 trên Vàng hiện tại).",
    ],
    avoid: "Đừng bán ngược sóng chỉ vì thấy giá tăng nhiều hoặc chạm số tròn.",
    riskRule: "Rủi ro 0,50% vốn, Mục tiêu TP1 >= 2,0R, TP2 >= 3,0R–4,0R.",
  },
  sweep: {
    title: "Giá vừa đâm thủng PDH/PDL hoặc Đỉnh/Đáy Á rồi rút râu Reclaim mạnh",
    templateId: "sweep_reversal",
    templateName: "Combo 2, Săn Sweep",
    setupName: "Setup #2 (Đợi đóng nến Reclaim + CHoCH rồi retest vào lệnh)",
    signals: [
      "Chỉ công nhận là Sweep sau khi nến đóng cửa quay lại vào trong vùng cũ (như cây 10:30 VN ngày 02/12 đòi lại PDL 3587.41).",
      "Đặt lệnh ở nhịp kiểm tra lại vùng Discount / +OB (như vùng 3593–3606), không bắt dao rơi ngay khi râu đang đâm xuống.",
      "Nhắm mục tiêu vào trục Pivot P, R1 và R2 đối diện.",
    ],
    avoid: "Không vào trước khi nến rút chân đóng cửa; nếu giá đóng thân đặc ngoài vùng HTF, đó là phá vỡ thật.",
    riskRule: "Rủi ro 0,35%–0,50% vốn, SL ngoài mũi râu quét hoặc dưới đáy chân hồi +OB.",
  },
  range: {
    title: "Bảng MTF báo Xung đột (hasConflict), H1 đi ngang quấn quanh EMA 89",
    templateId: "range_reversion",
    templateName: "Combo 3, Biên VWAP",
    setupName: "Setup #3 (Đánh hồi quy từ ±1,5σ VWAP về trục giữa)",
    signals: [
      "Chờ giá rướn vượt dải +1,5σ hoặc -1,5σ VWAP trùng với PDH/PDL hoặc Fib R1/S1 (như 12:30 và 17:30 ngày 26/11).",
      "Chờ 1 nến M15/M30 nhấn chìm đóng ngược vào trong dải trước khi vào lệnh.",
      "Chốt lời dứt khoát tại trục giữa VWAP / Pivot P hoặc mép đối diện, không mơ gồng 5R trong ngày đi ngang.",
    ],
    avoid: "Cấm đánh Breakout hoặc kỳ vọng xu hướng dài khi biên độ sáng hôm đó nén chặt dưới $60.",
    riskRule: "Giảm nửa rủi ro còn 0,25% vốn, Giới hạn tối đa 2 lệnh biên trong ngày.",
  },
};

const FIVE_STEP_CHECKLIST = [
  {
    step: "Bước 1, Đo nhịp thở ngày (2 phút)",
    preset: "trend_mtf",
    action: "Mở H4 và H1 bằng Template Quét Xu Hướng. Xác định rõ hôm nay MTF đồng thuận >= 75% hay đang xung đột, giá nằm trên hay dưới EMA 89.",
  },
  {
    step: "Bước 2, Đánh dấu 2 bể thanh khoản lớn (2 phút)",
    preset: "sweep_reversal",
    action: "Ghi ra giấy giá PDH (đỉnh hôm qua), PDL (đáy hôm qua) và Đỉnh/Đáy phiên Á. Đừng đặt TP xuyên qua hoặc SL sát ngay các mốc này.",
  },
  {
    step: "Bước 3, Chọn đúng 1 Combo cho cửa sổ giờ VN (3 phút)",
    preset: "trend_pullback / range_reversion",
    action: "Thuận sóng -> Combo 1, Thuận Sóng; mới quét PDH/PDL -> Combo 2, Săn Sweep; MTF xung đột -> Combo 3, Biên VWAP.",
  },
  {
    step: "Bước 4, Rà Cổng A+ & Tính Lot trước khi bấm (3 phút)",
    preset: "smc_pro",
    action: "Kiểm tra nhanh SL >= $10–$15, R:R >= 2,0:1 (trừ Setup biên đi ngang >= 1,2:1) và nhập SL vào công thức giữ rủi ro 0,25%–0,50% vốn.",
  },
  {
    step: "Bước 5, Set & Forget trên Nến Trơn (Còn lại trong phiên)",
    preset: "clean",
    action: "Khớp lệnh xong lập tức chuyển biểu đồ về Nến Trơn (0/9), cài cảnh báo giá tại TP1 để dời BE rồi rời màn hình; cấm nhìn nến M1 nhảy nhót.",
  },
];

export function XauusdFourPillarsGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <ArticleCard variant="amber">
        <h4 className="font-serif text-base font-semibold text-foreground">
          1. Cấu trúc sóng: BOS (Tiếp diễn) &amp; CHoCH (Đổi chiều)
        </h4>
        <ArticleParagraph>
          Xu hướng tăng chỉ tồn tại khi giá liên tục tạo đỉnh sau cao hơn đỉnh trước và đáy sau cao hơn đáy trước. Khi giá đóng thân nến vượt đỉnh cũ, đó là <strong>BOS</strong> (xác nhận xu hướng tiếp tục). Khi một nhịp giảm phá thủng đáy dẫn tới đỉnh cao nhất trước đó (hoặc ngược lại), đó là <strong>CHoCH</strong> (tín hiệu chuyển pha). Đừng bao giờ bán chặn đầu khi chưa có CHoCH.
        </ArticleParagraph>
      </ArticleCard>

      <ArticleCard variant="red">
        <h4 className="font-serif text-base font-semibold text-foreground">
          2. Thanh khoản (Liquidity Sweep): Đỉnh/Đáy hôm qua là nam châm
        </h4>
        <ArticleParagraph>
          Thị trường Vàng luôn cần một lượng lệnh lớn để khớp cho dòng tiền tổ chức. Nơi tập trung nhiều Stop Loss nhất chính là ngay trên đỉnh hôm qua (<strong>PDH</strong>), dưới đáy hôm qua (<strong>PDL</strong>), đỉnh/đáy phiên Á và các vùng hai đỉnh/hai đáy bằng nhau (<code>EQH/EQL</code>). Cú chọc râu xuyên qua các mốc này rồi đóng quay lại vào trong gọi là <strong>Liquidity Sweep</strong>; đó mới là lúc đội tạo lập gom đủ hàng.
        </ArticleParagraph>
      </ArticleCard>

      <ArticleCard variant="emerald">
        <h4 className="font-serif text-base font-semibold text-foreground">
          3. Order Block (+OB/-OB), 50% Mean Threshold &amp; FVG
        </h4>
        <ArticleParagraph>
          <strong>Order Block (+OB)</strong> là cây nến giảm cuối cùng ngay trước một cú đẩy tăng mạnh phá cấu trúc (<em>Displacement</em>) có để lại khoảng trống giá mất cân bằng (<strong>FVG</strong>). Thay vì vào ngay mép trên của khối OB làm SL bị rộng, trader kỷ luật ưu tiên canh mốc <strong>50% Mean Threshold (MT)</strong> (điểm giữa khối OB) để vào giá tốt hơn và giữ Tỷ lệ Lợi nhuận / Rủi ro (<code>R:R &gt;= 2,0:1</code>).
        </ArticleParagraph>
      </ArticleCard>

      <ArticleCard variant="blue">
        <h4 className="font-serif text-base font-semibold text-foreground">
          4. Đồng hồ 4 Phiên giờ Việt Nam: Chọn đúng giờ Vàng chạy thật
        </h4>
        <ArticleParagraph>
          Cùng một mô hình nến nhưng xuất hiện lúc 12:30 trưa giờ VN và lúc 15:30 mở phiên London có xác suất hoàn toàn khác nhau. Trên XAUUSD, phần lớn cú bẫy xảy ra ở cuối phiên Á / đầu phiên London (13:30–15:30 VN), còn nhịp mở rộng mang lại R:R cao nhất diễn ra vào thân phiên London (15:30–17:30 VN) và đầu phiên NY AM (20:30–22:30 VN).
        </ArticleParagraph>
      </ArticleCard>
    </div>
  );
}

export function XauusdSetup1CompareGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <ArticleCard variant="red">
        <h4 className="font-serif text-base font-semibold text-foreground">
          Cách đánh làm bạn mất tiền: Mua đuổi cú phá PDH lúc 13:30–13:45 VN
        </h4>
        <ArticleParagraph>
          Bấm nút <strong>Bẫy FOMO 13:30</strong> ở biểu đồ trên để thấy cú bẫy: lúc <code>13:30 VN</code>, một cây nến xanh lớn vượt đỉnh ngày hôm trước <code>PDH = 3679.84</code> và chạm <code>3690.47</code> lúc <code>13:45</code>. Nhiều trader sợ lỡ tàu nên mua ngay đỉnh. Đúng 14:00 mở cửa London, giá xả thẳng <strong>-42,65 USD</strong> về <code>3647.82</code> lúc <code>15:30 VN</code>, quét sạch lệnh mua đuổi.
        </ArticleParagraph>
      </ArticleCard>

      <ArticleCard variant="emerald">
        <h4 className="font-serif text-base font-semibold text-foreground">
          Cách đánh của Setup #1 (Combo 1, Thuận Sóng): Chờ hồi về +OB &amp; EMA 89
        </h4>
        <ArticleParagraph>
          Bấm nút <strong>Combo 1, Thuận Sóng</strong>: vùng nến gốc trước khi đẩy sóng là <strong>Bullish +OB (3645.46–3655.43)</strong>, hợp lưu ngay sát đường <strong>EMA 89 M15 (3651.03)</strong>. Đúng <code>15:30 VN</code>, râu nến chọc xuống <code>3647.82</code> rồi rút chân đóng <code>3655.96</code>. Cây nến <code>16:00 VN</code> đóng xanh xác nhận tại <strong>3658.55</strong>, tiếp theo <code>16:15</code> chiếm lại <strong>VWAP (3660.96)</strong>.
        </ArticleParagraph>
      </ArticleCard>
    </div>
  );
}

export function XauusdSetup2StepsGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      <ArticleCard variant="default">
        <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
          1. Quét bể thanh khoản (10:00 VN)
        </h4>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Giá chọc râu xuống tận <strong>3570.78</strong> (cách Fib S2 <code>3568.14</code> chưa tới $3) nhưng không thể đóng nến phá vỡ sâu hơn, lập tức bật ngược lên đóng cửa tại <code>3578.55</code>.
        </p>
      </ArticleCard>

      <ArticleCard variant="amber">
        <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
          2. Đòi lại mốc PDL &amp; Xác nhận CHoCH (10:30–11:00 VN)
        </h4>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Cây nến <code>10:30</code> đóng sát mép <code>3587.64</code> (đòi lại PDL <code>3587.41</code>), rồi cây <code>11:00</code> phóng lên <code>3599.49</code> xác nhận đổi cấu trúc tăng <strong>CHoCH</strong>. Lúc này lệnh SELL bị loại bỏ hoàn toàn.
        </p>
      </ArticleCard>

      <ArticleCard variant="blue">
        <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
          3. Nhịp hồi kiểm tra +OB (12:30–13:00 VN)
        </h4>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Sau nhịp tăng lên <code>3615.14</code>, giá lùi về quét nhẹ vùng <strong>Discount +OB (3593.23–3604.12)</strong> lúc <code>12:30 VN</code> rồi đóng xanh xác nhận tại <strong>3606.37</strong> lúc <code>13:00 VN</code>. Đây là điểm vào <code>BUY 3606.00</code>, <code>SL 3591.00</code> (rủi ro <strong>$15,00</strong>).
        </p>
      </ArticleCard>

      <ArticleCard variant="emerald">
        <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
          4. Leo qua Pivot P tới Fib R2 (15:00 → 20:30 VN)
        </h4>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Mở phiên London <code>15:00</code> giá vượt trục <strong>Pivot P (3623.79)</strong>, chạm <strong>TP1 3636.00 (2,0R)</strong> lúc <code>18:30</code> và bùng nổ trong Killzone NY AM lúc <code>20:30</code> chạm <strong>TP2 3666.00 (4,0R)</strong> trước khi dừng ở <code>3679.84</code>, gần như trùng khít với <strong>Fib R2 (3679.44)</strong>.
        </p>
      </ArticleCard>
    </div>
  );
}

export function XauusdSetup3TradesGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <ArticleCard variant="red">
        <h4 className="font-serif text-base font-semibold text-foreground">
          Kèo 3A (Short biên trên, 12:30 VN)
        </h4>
        <ArticleParagraph>
          Giá rướn lên vượt đỉnh hôm trước <code>PDH 3589.62</code> và xuyên hẳn dải <strong>+1,5σ VWAP (3596.53)</strong> đạt đỉnh <code>3605.14</code> lúc <code>12:30 VN</code>, nhưng ngay trong cây nến M30 đó bị bán ngược đóng nhấn chìm giảm về <code>3580.43</code>. Vào <strong>SELL 3583.50</strong> khi nhịp hồi đầu nến <code>13:00</code> test lại <code>3583.85</code>, <strong>SL 3606.50</strong> ($23,00 trên đỉnh sweep), <strong>TP 3561.50</strong> (~1,0R tại mép -1,5σ), khớp ngay trong cây <code>13:00 VN</code> (đáy <code>3561.37</code>).
        </ArticleParagraph>
      </ArticleCard>

      <ArticleCard variant="emerald">
        <h4 className="font-serif text-base font-semibold text-foreground">
          Kèo 3B (Long biên dưới, 18:00 VN)
        </h4>
        <ArticleParagraph>
          Đến <code>17:30 VN</code>, giá trượt thủng dải <strong>-1,5σ VWAP (3559.81)</strong> và chọc râu xuống tận <strong>Fib S1 (3553.62)</strong> tạo đáy <code>3552.13</code>. Ngay cây <code>18:00 VN</code>, lực cầu kéo nến đóng xanh đặc trở lại trong biên tại <strong>3566.59</strong>. Vào <strong>BUY 3566.59</strong>, <strong>SL 3550.50</strong> ($16,09 dưới mũi râu 3552.13), <strong>TP 3586.00</strong> (<strong>1,21R</strong> sát dải +1,5σ phía trên), khớp gọn gàng lúc <code>21:30 VN</code> (<code>3586.42</code>).
        </ArticleParagraph>
      </ArticleCard>
    </div>
  );
}

export function TemplateAndLotPracticeLab() {
  const [regime, setRegime] = useState<RegimeKey>("trending");
  const [equity, setEquity] = useState<number>(5000);
  const [riskPct, setRiskPct] = useState<number>(0.5);
  const [slUsd, setSlUsd] = useState<number>(15);

  const advice = REGIME_ADVISOR[regime];

  const sizing = useMemo(() => {
    const riskMoney = (equity * riskPct) / 100;
    const rawLot = riskMoney / (slUsd * 100);
    const safeLot = Math.max(0.01, Math.floor(rawLot * 100) / 100);
    const actualRiskMoney = safeLot * slUsd * 100;
    const actualRiskPct = (actualRiskMoney / equity) * 100;
    const mgcContracts = Math.max(1, Math.floor(riskMoney / (slUsd * 10)));
    const lossesToFivePct = Math.max(1, Math.floor(5 / Math.max(actualRiskPct, 0.01)));
    const isSlTooTight = slUsd < 10;
    const isOverRisked = actualRiskPct > riskPct + 0.15;

    return {
      riskMoney,
      safeLot,
      actualRiskMoney,
      actualRiskPct,
      mgcContracts,
      lossesToFivePct,
      isSlTooTight,
      isOverRisked,
    };
  }, [equity, riskPct, slUsd]);

  return (
    <div className="space-y-6">
      <ArticleCard variant="default" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
          <div>
            <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
              Bài tập 1, Chẩn đoán bối cảnh &amp; Chọn đúng Template Charterm
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Chọn trạng thái biểu đồ XAUUSD H1/M15 hiện tại để xem Template và quy tắc hành động tương ứng.
            </p>
          </div>
          <ButtonGroup aria-label="Chọn bối cảnh thị trường XAUUSD">
            <Button
              variant={regime === "trending" ? "default" : "outline"}
              size="xs"
              aria-pressed={regime === "trending"}
              onClick={() => setRegime("trending")}
              className="font-mono"
            >
              Có xu hướng
            </Button>
            <Button
              variant={regime === "sweep" ? "default" : "outline"}
              size="xs"
              aria-pressed={regime === "sweep"}
              onClick={() => setRegime("sweep")}
              className="font-mono"
            >
              Vừa quét PDH/PDL
            </Button>
            <Button
              variant={regime === "range" ? "default" : "outline"}
              size="xs"
              aria-pressed={regime === "range"}
              onClick={() => setRegime("range")}
              className="font-mono"
            >
              Đi ngang / Xung đột
            </Button>
          </ButtonGroup>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="p-3.5 rounded-xl bg-muted/40 border border-border-subtle space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
              Template đề xuất
            </div>
            <div className="text-base font-semibold text-foreground">{advice.templateName}</div>
            <Badge variant="warning" size="sm" className="font-mono">
              {advice.templateId}
            </Badge>
            <p className="text-xs text-muted-foreground leading-relaxed pt-1">{advice.title}</p>
          </div>

          <div className="lg:col-span-2 p-3.5 rounded-xl bg-muted/25 border border-border-subtle space-y-2.5">
            <div className="text-xs font-mono font-semibold text-primary">{advice.setupName}</div>
            <ul className="list-disc ps-4 space-y-1 text-xs sm:text-sm text-foreground leading-relaxed">
              {advice.signals.map((sig, i) => (
                <li key={i}>{sig}</li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle text-xs">
              <span className="text-destructive font-medium">Tránh: {advice.avoid}</span>
              <span className="font-mono text-success font-semibold">{advice.riskRule}</span>
            </div>
          </div>
        </div>
      </ArticleCard>

      <ArticleCard variant="amber" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border-subtle">
          <div>
            <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
              Bài tập 2, Máy tính Lot sống còn cho Vàng (XAUUSD CFD &amp; CME MGC)
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Kéo các thanh trượt để tính cỡ Lot chính xác: SL rộng hay hẹp đều chỉ mất đúng số tiền bạn cho phép.
            </p>
          </div>
          <Badge
            variant={sizing.isSlTooTight ? "destructive" : "success"}
            size="sm"
            className="font-mono self-start sm:self-center"
          >
            {sizing.isSlTooTight ? "Cảnh báo: SL < $10 dễ bị nhiễu quét" : "Đệm SL đạt chuẩn Vàng 2026"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Slider
              label="Vốn tài khoản"
              min={1000}
              max={50000}
              step={500}
              value={equity}
              onValueChange={(v) => setEquity(Array.isArray(v) ? v[0] : v)}
              format={(v) => `$${v.toLocaleString("en-US")}`}
              color="primary"
            />
            <p className="text-[11px] font-mono text-muted-foreground">
              Vốn nhỏ $1.000–$3.000 cần đặc biệt kiểm tra sàn cho đi 0,01 lot.
            </p>
          </div>

          <div className="space-y-1.5">
            <Slider
              label="Rủi ro / lệnh"
              min={0.25}
              max={2.0}
              step={0.25}
              value={riskPct}
              onValueChange={(v) => setRiskPct(Array.isArray(v) ? v[0] : v)}
              format={(v) => `${v.toFixed(2)}%`}
              color={riskPct > 1 ? "destructive" : "success"}
            />
            <p className="text-[11px] font-mono text-muted-foreground">
              Chuẩn cấp cứu tâm lý &amp; thi quỹ: 0,25% – 0,50% mỗi lệnh.
            </p>
          </div>

          <div className="space-y-1.5">
            <Slider
              label="Khoảng SL (USD/oz)"
              min={3}
              max={30}
              step={1}
              value={slUsd}
              onValueChange={(v) => setSlUsd(Array.isArray(v) ? v[0] : v)}
              format={(v) => `$${v.toFixed(0)} (${(v * 10).toFixed(0)} pips)`}
              color={slUsd < 10 ? "destructive" : "warning"}
            />
            <p className="text-[11px] font-mono text-muted-foreground">
              Nến M15 TB $9,13, H1 TB $21,25: tránh đặt SL dưới $10.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-card border border-border-subtle">
            <span className="text-[11px] text-muted-foreground block">Lot XAUUSD (CFD)</span>
            <strong className="text-lg sm:text-xl text-foreground">{sizing.safeLot.toFixed(2)} lot</strong>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              1,00 lot = $100 / $1 biến động
            </span>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border-subtle">
            <span className="text-[11px] text-muted-foreground block">Rủi ro thực tế</span>
            <strong
              className={cn(
                "text-lg sm:text-xl",
                sizing.isOverRisked ? "text-destructive" : "text-warning",
              )}
            >
              -${sizing.actualRiskMoney.toFixed(2)} ({sizing.actualRiskPct.toFixed(2)}%)
            </strong>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              Mục tiêu: ${sizing.riskMoney.toFixed(2)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border-subtle">
            <span className="text-[11px] text-muted-foreground block">Nếu đánh Futures (MGC)</span>
            <strong className="text-lg sm:text-xl text-info">{sizing.mgcContracts} MGC</strong>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              1 MGC = 0,10 lot ($10 / $1)
            </span>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border-subtle">
            <span className="text-[11px] text-muted-foreground block">Đệm sống sót trước -5%</span>
            <strong className="text-lg sm:text-xl text-success">{sizing.lossesToFivePct} lệnh thua</strong>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              Liên tiếp mới chạm ngưỡng -5%
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-muted-foreground">Mức độ an toàn của khoảng SL so với nhiễu M15 ($9,13) &amp; H1 ($21,25)</span>
            <span className={sizing.isSlTooTight ? "text-destructive font-semibold" : "text-success font-semibold"}>
              {Math.min(100, Math.round((slUsd / 20) * 100))}%
            </span>
          </div>
          <Progress value={Math.min(100, Math.round((slUsd / 20) * 100))} />
        </div>

        {sizing.isSlTooTight && (
          <ArticleCallout variant="danger" title="SL quá hẹp (< $10 trên Vàng)" icon={AlertTriangleIcon}>
            Với SL <strong>${slUsd}/oz</strong>, khoảng dừng lỗ của bạn nhỏ hơn độ rộng trung bình của một cây nến M15 gần đây (<strong>$9,13</strong>). Thay vì ép SL nhỏ để tăng Lot, hãy nới SL ra <strong>$12–$15</strong> bên ngoài khối +OB/-OB hoặc mũi râu Sweep và hạ Lot theo công thức trên.
          </ArticleCallout>
        )}

        {sizing.isOverRisked && (
          <ArticleCallout variant="warning" title="Cảnh báo làm tròn Lot tối thiểu 0,01 trên vốn nhỏ" icon={FlameIcon}>
            Với vốn <strong>${equity.toLocaleString("en-US")}</strong> và SL <strong>${slUsd}</strong>, cỡ Lot tối thiểu <code>0,01 lot</code> đã tạo rủi ro thực <strong>${sizing.actualRiskMoney.toFixed(2)} ({sizing.actualRiskPct.toFixed(2)}%)</strong>, cao hơn mức {riskPct.toFixed(2)}% bạn chọn. Đây là lý do nhiều tài khoản nhỏ bị cháy nhanh khi đánh Vàng nếu không giới hạn lại khoảng SL hoặc tăng vốn đệm.
          </ArticleCallout>
        )}
      </ArticleCard>
    </div>
  );
}

export function XauusdFiveStepChecklistCard() {
  return (
    <ArticleCard variant="default" className="space-y-3">
      {FIVE_STEP_CHECKLIST.map((item) => (
        <div
          key={item.step}
          className="flex flex-col sm:flex-row sm:items-start gap-2.5 pb-3 last:pb-0 border-b last:border-b-0 border-border-subtle"
        >
          <div className="sm:w-72 shrink-0 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <ClockIcon className="size-3.5 text-warning shrink-0" />
              <span>{item.step}</span>
            </div>
            <Badge variant="outline" size="sm" className="font-mono text-[11px]">
              Template: {item.preset}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.action}</p>
        </div>
      ))}
    </ArticleCard>
  );
}
