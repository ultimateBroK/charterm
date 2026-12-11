"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  BarChart3Icon,
  CalculatorIcon,
  CheckCircle2Icon,
  CompassIcon,
  HelpCircleIcon,
  ShieldAlertIcon,
  TargetIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleDivider,
  ArticleEpigraph,
  ArticleList,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { LatexMath } from "../diagrams/latex-math";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { FibonacciPivotRegimeTouchChart } from "../diagrams/charts/fibonacci-pivot-regime-touch-chart";
import { FibonacciPivotPlaceboAndBacktestChart } from "../diagrams/charts/fibonacci-pivot-placebo-and-backtest-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Input } from "@/components/panelui/input";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "giai-ma-nghich-ly-nen-phan-ung-dung-nhung-khong-thay-logic",
    label: "Giải mã nghịch lý: Vì sao nến phản ứng rất đúng nhưng bạn không nhìn ra logic?",
    icon: HelpCircleIcon,
    cat: "Phần 1 · Giải mã nghịch lý",
  },
  {
    id: "giai-phau-toan-hoc-va-dia-ly-pdh-pdl",
    label: "Giải phẫu công thức Fibonacci Pivot, so sánh Classic Floor & Địa lý PDH/PDL",
    icon: CompassIcon,
    cat: "Phần 2 · Giải phẫu toán học",
  },
  {
    id: "thuc-nghiem-10791-ngay-va-bi-mat-regime-bien-dong",
    label: "Thực nghiệm 10.791 ngày trên 4 tài sản & Bí mật Regime Biến động (Nén vs Giãn)",
    icon: BarChart3Icon,
    cat: "Phần 3 · Thực nghiệm định lượng",
  },
  {
    id: "ba-chien-thuat-thuc-chien-voi-fibonacci-pivot",
    label: "3 Chiến thuật thực chiến: Dùng Fibonacci Pivot như bản đồ bối cảnh, không phải tường bê tông",
    icon: TargetIcon,
    cat: "Phần 4 · 3 Chiến thuật cốt lõi",
  },
  {
    id: "bo-tinh-fibonacci-pivot-va-chan-doan-regime",
    label: "Bộ tính Fibonacci Pivot Point & Chẩn đoán Regime Biến động trực tiếp",
    icon: CalculatorIcon,
    cat: "Phần 5 · Bộ tính tương tác",
  },
  {
    id: "nam-loi-chi-tu-va-checklist-truoc-phien",
    label: "5 lỗi chí tử khi giao dịch Pivot và Checklist 60 giây trước mỗi phiên",
    icon: ShieldAlertIcon,
    cat: "Phần 6 · Rủi ro & Checklist",
  },
];

const PILLAR_CARDS = [
  {
    value: "PP = Cân bằng",
    label: "Điểm (H + L + C) / 3 là trung điểm phiên trước dịch 1/3 về phía giá đóng cửa, xấp xỉ thô của VPOC/VWAP ngày hôm qua.",
  },
  {
    value: "83,1% · 87,3%",
    label: "Trên 3.106 ngày XAUUSD: R1 nằm trong PDH ở 83,1% phiên (biên Value Area), còn R2 nhô ngoài PDH ở 87,3% phiên (vùng quét thanh khoản).",
  },
  {
    value: "Nén vs Giãn",
    label: "Sau ngày Nén (< 0,70 ADR), 90,9% phá R2/S2 và 67,4% tới R3/S3. Sau ngày Giãn (> 1,30 ADR), 59,4% bị nhốt gọn trong [S2, R2].",
  },
  {
    value: "Placebo Test",
    label: "Lưới số bịa 0,273 / 0,517 / 0,834 vẫn cho tỷ lệ rút râu 50,9%–54,3%: sức mạnh thực nằm ở biến động và vị trí, không nằm ở phép màu 0,618.",
  },
];

const PLACEBO_ROWS = [
  {
    scheme: "Fibonacci Pivot (0,382 / 0,618 / 1,000)",
    tier1: "52,7% đóng ngược · 58,3% đảo 0,2R",
    tier2: "50,0% đóng ngược · 61,0% đảo 0,2R",
    tier3: "50,2% đóng ngược · 59,9% đảo 0,2R",
    gridHit10: "51,5% đỉnh/đáy ngày rơi trong ±10% Range",
  },
  {
    scheme: "Lưới Placebo bịa đặt (0,273 / 0,517 / 0,834)",
    tier1: "54,3% đóng ngược · 61,6% đảo 0,2R",
    tier2: "50,9% đóng ngược · 60,5% đảo 0,2R",
    tier3: "53,3% đóng ngược · 65,7% đảo 0,2R",
    gridHit10: "59,1% đỉnh/đáy ngày rơi trong ±10% Range",
  },
  {
    scheme: "Classic Floor Pivot (2P−L / P+R / H+2(P−L))",
    tier1: "51,2% đóng ngược · 61,6% đảo 0,2R",
    tier2: "50,2% đóng ngược · 59,9% đảo 0,2R",
    tier3: "54,2% đóng ngược · 60,0% đảo 0,2R",
    gridHit10: "Biên ngoài giãn quá rộng sau ngày tin lớn",
  },
  {
    scheme: "Đỉnh/Đáy hôm qua (PDH / PDL độc lập)",
    tier1: "51,1% đóng ngược · 56,4% đảo 0,2R",
    tier2: "Không có tầng 2",
    tier3: "Không có tầng 3",
    gridHit10: "Mốc thanh khoản thật (Stop Pool) rõ nhất",
  },
];

const FORMULA_COMPARE_ROWS = [
  {
    tier: "Tâm cân bằng (PP)",
    fibFormula: "(H + L + C) / 3",
    classicFormula: "(H + L + C) / 3",
    fibAdr: "0,00 ADR",
    classicAdr: "0,00 ADR",
    meaning: "Điểm cân bằng có trọng số giá đóng cửa; 74,5% phiên XAUUSD chạm lại mốc này.",
  },
  {
    tier: "Tầng 1 (R1 / S1)",
    fibFormula: "PP ± 0,382 × (H − L)",
    classicFormula: "2×PP − L  /  2×PP − H",
    fibAdr: "0,39 ADR",
    classicAdr: "0,51 ADR",
    meaning: "Khoảng [S1, R1] rộng 76,4% biên độ cũ, tương đương Value Area (~70%). Quá hẹp để chặn giá.",
  },
  {
    tier: "Tầng 2 (R2 / S2)",
    fibFormula: "PP ± 0,618 × (H − L)",
    classicFormula: "PP ± (H − L)",
    fibAdr: "0,62 ADR",
    classicAdr: "1,01 ADR",
    meaning: "87,3% số ngày nằm nhô nhẹ ra ngoài PDH/PDL: rơi đúng vùng quét thanh khoản dừng lỗ.",
  },
  {
    tier: "Tầng 3 (R3 / S3)",
    fibFormula: "PP ± 1,000 × (H − L)",
    classicFormula: "H + 2(PP − L) / L − 2(H − PP)",
    fibAdr: "1,01 ADR",
    classicAdr: "1,52 ADR",
    meaning: "Trần mở rộng đúng 100% biên độ phiên trước. Classic R3 giãn tới 1,52 ADR nên thường vô dụng.",
  },
];

const CANDLE_GEOMETRY_ROWS = [
  {
    prevDayType: "Ngày Cân bằng (Doji / Range, C ≈ Mid)",
    ppPosition: "PP ≈ 50% biên độ hôm qua",
    r1s1Position: "R1 = L + 88,2% R · S1 = L + 11,8% R (nằm trong PDH/PDL)",
    r2s2Position: "R2 = H + 11,8% R · S2 = L − 11,8% R (quét nhẹ ngoài PDH/PDL)",
    tradingRead: "Mô hình đối xứng hoàn hảo: R2/S2 là điểm quét thanh khoản lý tưởng nếu phiên trước đã giãn rộng.",
  },
  {
    prevDayType: "Ngày Tăng mạnh (Trend Bull, C ≈ H)",
    ppPosition: "PP ≈ L + 66,7% R (vùng hồi 1/3 từ đỉnh)",
    r1s1Position: "R1 ≈ H + 4,9% R (sát đỉnh cũ) · S1 ≈ L + 28,5% R (vùng Discount)",
    r2s2Position: "R2 ≈ H + 28,5% R · S2 ≈ L + 4,9% R (sát đáy cũ PDL)",
    tradingRead: "Toàn bộ lưới dịch lên theo xu hướng: PP trở thành bệ đỡ hồi quy nông, còn S1 rơi đúng vùng Discount/OTE (~71,5% sóng tăng).",
  },
  {
    prevDayType: "Ngày Giảm mạnh (Trend Bear, C ≈ L)",
    ppPosition: "PP ≈ L + 33,3% R (vùng hồi 1/3 từ đáy)",
    r1s1Position: "S1 ≈ L − 4,9% R (sát đáy cũ) · R1 ≈ L + 71,5% R (vùng Premium)",
    r2s2Position: "S2 ≈ L − 28,5% R · R2 ≈ H − 4,9% R (sát đỉnh cũ PDH)",
    tradingRead: "Lưới dịch xuống theo lực bán: nhịp hồi chạm PP hoặc R1 (Premium) mới là điểm tìm bán tiếp diễn, không mua bắt đáy ở S1.",
  },
];

const MULTI_ASSET_ROWS = [
  {
    asset: "XAUUSD (3.106 ngày · 2015–2026)",
    touchPP: "74,5%",
    touch1: "88,8%",
    touch2: "66,2%",
    touch3: "36,1%",
    openBias: "Open > PP: 64,8% đóng > PP",
    regimeFlip: "Nén: 67,4% tới R3/S3 · Giãn: 59,4% kẹt [S2, R2]",
  },
  {
    asset: "EURUSD (1.378 ngày · 2021–2026)",
    touchPP: "74,8%",
    touch1: "86,3%",
    touch2: "65,4%",
    touch3: "34,7%",
    openBias: "Open < PP: 64,9% đóng < PP",
    regimeFlip: "Nén: 68,6% tới R3/S3 · Giãn: 58,7% kẹt [S2, R2]",
  },
  {
    asset: "NAS100 (1.359 ngày · 2022–2026)",
    touchPP: "68,7%",
    touch1: "87,5%",
    touch2: "66,7%",
    touch3: "39,4%",
    openBias: "Open > PP: 68,5% đóng > PP",
    regimeFlip: "Nén: 74,1% tới R3/S3 · Giãn: 60,3% kẹt [S2, R2]",
  },
  {
    asset: "BTCUSD (4.948 ngày · 2013–2026)",
    touchPP: "78,5%",
    touch1: "85,7%",
    touch2: "62,4%",
    touch3: "37,1%",
    openBias: "Open > PP: 64,0% đóng > PP",
    regimeFlip: "Nén: 59,4% tới R3/S3 · Giãn: 60,3% kẹt [S2, R2]",
  },
];

const DECISION_FLOW_MERMAID = `flowchart TD
  A["Mở phiên mới: Tính PrevRange = H − L và tỷ lệ PrevRange / ADR(20)"] --> B{"Tỷ lệ biến động phiên trước?"}
  B -->|"< 0,70 (Ngày Nén / Inside Day)"| C["CHẾ ĐỘ BREAKOUT & EXPANSION"]
  B -->|"0,70 – 1,30 (Ngày Chuẩn)"| D["CHẾ ĐỘ CHỌN LỌC HỢP LƯU"]
  B -->|"> 1,30 (Ngày Giãn mạnh / Sau tin)"| E["CHẾ ĐỘ MEAN REVERSION (FADE)"]

  C --> C1["Cấm đánh ngược ở R1/S1 (97,7% bị xuyên)"]
  C1 --> C2["Đợi phá dứt khoát R1/S1 theo hướng Open vs PP"]
  C2 --> C3["Vào lệnh khi Retest R1/S1 hoặc FVG · Mục tiêu R2 → R3"]

  D --> D1["Chỉ đánh khi PP hoặc R2/S2 trùng Weekly Pivot / PDH-PDL / OB"]
  D1 --> D2["Bắt buộc chờ xác nhận phá cấu trúc M15 (MSS/CHOCH)"]

  E --> E1["59,4% bị nhốt gọn trong [S2, R2] · R3 chỉ 12,1%"]
  E1 --> E2["Chờ quét thanh khoản qua PDH/PDL chạm R2/S2 vào Killzone London/NY"]
  E2 --> E3["Nến đóng ngược vào trong biên → SL sau râu + đệm · TP về PP"]`;

type PresetId = "xau_compressed" | "xau_normal" | "xau_expanded" | "nas_bull";

type CalcPreset = {
  label: string;
  symbol: string;
  high: string;
  low: string;
  close: string;
  adr: string;
  decimals: number;
};

const CALC_PRESETS: Record<PresetId, CalcPreset> = {
  xau_compressed: {
    label: "XAUUSD · Ngày Nén",
    symbol: "XAUUSD",
    high: "2662.00",
    low: "2642.00",
    close: "2653.50",
    adr: "36.00",
    decimals: 2,
  },
  xau_normal: {
    label: "XAUUSD · Ngày Chuẩn",
    symbol: "XAUUSD",
    high: "2674.50",
    low: "2638.50",
    close: "2658.00",
    adr: "36.00",
    decimals: 2,
  },
  xau_expanded: {
    label: "XAUUSD · Ngày Giãn",
    symbol: "XAUUSD",
    high: "2698.00",
    low: "2640.00",
    close: "2666.00",
    adr: "36.00",
    decimals: 2,
  },
  nas_bull: {
    label: "NAS100 · Trend Tăng",
    symbol: "NAS100",
    high: "21480.0",
    low: "21200.0",
    close: "21455.0",
    adr: "310.0",
    decimals: 1,
  },
};

export function FibonacciPivotPointLogic2026Article() {
  const [preset, setPreset] = useState<PresetId>("xau_expanded");
  const [highInput, setHighInput] = useState(CALC_PRESETS.xau_expanded.high);
  const [lowInput, setLowInput] = useState(CALC_PRESETS.xau_expanded.low);
  const [closeInput, setCloseInput] = useState(CALC_PRESETS.xau_expanded.close);
  const [adrInput, setAdrInput] = useState(CALC_PRESETS.xau_expanded.adr);

  const decimals = CALC_PRESETS[preset].decimals;

  const applyPreset = (id: PresetId) => {
    setPreset(id);
    setHighInput(CALC_PRESETS[id].high);
    setLowInput(CALC_PRESETS[id].low);
    setCloseInput(CALC_PRESETS[id].close);
    setAdrInput(CALC_PRESETS[id].adr);
  };

  const calc = useMemo(() => {
    const h = Number.parseFloat(highInput);
    const l = Number.parseFloat(lowInput);
    const c = Number.parseFloat(closeInput);
    const adr = Number.parseFloat(adrInput);

    if (!Number.isFinite(h) || !Number.isFinite(l) || !Number.isFinite(c) || h <= l) {
      return null;
    }

    const range = h - l;
    const pp = (h + l + c) / 3;
    const r1 = pp + 0.382 * range;
    const r2 = pp + 0.618 * range;
    const r3 = pp + 1.0 * range;
    const s1 = pp - 0.382 * range;
    const s2 = pp - 0.618 * range;
    const s3 = pp - 1.0 * range;

    const ratio = Number.isFinite(adr) && adr > 0 ? range / adr : 1;
    const closePos = (c - l) / range;

    let regimeTitle = "Regime Chuẩn (0,70–1,30 ADR): Chọn lọc theo Hợp lưu";
    let regimeBadge = "SELECTIVE CONFLUENCE";
    let regimeTone: "emerald" | "amber" | "destructive" = "amber";
    let playbook =
      "Khoảng cách các mức đang ở mức trung bình. Không giao dịch chạm mù tại R1/S1. Chỉ ưu tiên phản ứng tại PP hoặc R2/S2 khi trùng thêm Weekly Pivot, PDH/PDL hoặc Order Block và có nến M15 xác nhận phá cấu trúc.";
    let trapWarning =
      "Đừng vào lệnh ở khoảng giữa PP và R1/S1 vì R:R bị nén xấu trong khi xác suất chạm R1/S1 lên tới ~88%.";

    if (ratio < 0.7) {
      regimeTitle = "Regime Nén (< 0,70 ADR): Ưu tiên Breakout & Expansion";
      regimeBadge = "BREAKOUT / EXPANSION";
      regimeTone = "destructive";
      playbook =
        "Phiên trước bị nén hẹp khiến lưới Fibonacci Pivot hôm nay dính sát nhau. Dữ liệu 3.106 ngày cho thấy 90,9% phiên kiểu này phá qua R2/S2 và 67,4% chạm tới R3/S3. Hãy đợi giá đóng cửa vượt R1/S1 theo chiều Open vs PP rồi bắt nhịp Retest hướng tới R2 → R3 (hoặc S2 → S3).";
      trapWarning =
        "Tuyệt đối cấm đánh ngược xu hướng (Fade) tại R1/S1 hoặc R2/S2 trong ngày Nén. Đây là nguyên nhân lớn nhất khiến tài khoản cháy chậm.";
    } else if (ratio > 1.3) {
      regimeTitle = "Regime Giãn mạnh (> 1,30 ADR): Ưu tiên Mean Reversion (Fade)";
      regimeBadge = "MEAN REVERSION / FADE";
      regimeTone = "emerald";
      playbook =
        "Phiên trước vừa bung biến động lớn khiến các mức R2/S2 hôm nay giãn rất rộng. Trong bối cảnh này, 59,4% phiên bị nhốt gọn trong [S2, R2] và chỉ 12,1% chạm R3/S3. Canh nhịp quét thanh khoản qua PDH/PDL chạm R2/S2 vào Killzone London/NY, đợi nến rút râu đóng ngược vào trong biên để đánh hồi về PP.";
      trapWarning =
        "Chờ nến H1 hoặc M15 đóng cửa xác nhận từ chối thay vì rải Limit mù. Nếu có tin CPI/FOMC/NFP trong ngày, đứng ngoài hoàn toàn.";
    }

    const biasNote =
      closePos >= 0.7
        ? "Phiên trước đóng sát đỉnh (Bullish Strong Close): PP bị kéo lên vùng 1/3 trên, R1 nằm sát PDH còn S1 rơi đúng vùng Discount sâu."
        : closePos <= 0.3
          ? "Phiên trước đóng sát đáy (Bearish Strong Close): PP bị kéo xuống vùng 1/3 dưới, S1 nằm sát PDL còn R1 rơi đúng vùng Premium."
          : "Phiên trước đóng cân bằng quanh giữa biên độ: [S1, R1] ôm gọn ~76,4% vùng giá cũ và R2/S2 nằm ngay ngoài PDH/PDL đúng tầm quét dừng lỗ.";

    return {
      range,
      pp,
      r1,
      r2,
      r3,
      s1,
      s2,
      s3,
      ratio,
      closePos,
      r1InsidePdh: r1 <= h,
      r2BeyondPdh: r2 > h,
      regimeTitle,
      regimeBadge,
      regimeTone,
      playbook,
      trapWarning,
      biasNote,
    };
  }, [highInput, lowInput, closeInput, adrInput]);

  const fmt = (n: number) => n.toFixed(decimals);

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Nghiên cứu Định lượng · Fibonacci Pivot Point"
      readTime="15 phút đọc"
    >
      <ArticleEpigraph
        kicker="Ghi chú Nghiên cứu Vi cấu trúc"
        quote="Khi một chỉ báo có vẻ chính xác một cách kỳ lạ nhưng bạn không giải thích được vì sao nó đúng, phần lớn bí ẩn nằm ở hai chỗ: hình học của biên độ ngày hôm trước và cách mắt người tự lọc ký ức."
        author="Charterm Research Desk"
      />

      <div className="my-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {PILLAR_CARDS.map((card, idx) => (
          <ArticlePillarCard
            key={card.value}
            pillarNumber={idx + 1}
            kicker={card.value}
            title={card.value}
          >
            {card.label}
          </ArticlePillarCard>
        ))}
      </div>

      <ArticleSection
        id="giai-ma-nghich-ly-nen-phan-ung-dung-nhung-khong-thay-logic"
        badge="Phần 1 · Giải mã nghịch lý"
        title="Vì sao nến phản ứng rất đúng nhưng bạn không nhìn ra logic?"
        subtitle="Tách bạch phần ảo giác thị giác khỏi phần logic toán học và sổ lệnh thật sự đứng sau Fibonacci Pivot Point"
        icon={HelpCircleIcon}
      >
        <ArticleParagraph>
          Nhiều trader bật chỉ báo Fibonacci Pivot Point lên biểu đồ XAUUSD hay EURUSD và rơi vào cùng một cảm giác khó chịu: nến liên tục rút râu sát đường <code>R1</code>, bật lại ở <code>PP</code> hoặc chững nhịp ngay <code>S2</code>, nhưng khi hỏi tại sao một phép nhân máy móc với <code>0,382</code> và <code>0,618</code> lại chặn được dòng tiền toàn cầu thì không tìm ra câu trả lời thuyết phục.
        </ArticleParagraph>

        <ArticleParagraph>
          Cảm giác mơ hồ đó là dấu hiệu của tư duy phản biện tốt. Bạn không nhìn ra "phép màu tỷ lệ vàng" đơn giản vì <strong>thị trường tài chính không vận hành theo phép màu tỷ lệ vàng</strong>. Để giải thích trọn vẹn hiện tượng nến phản ứng chuẩn với Fibonacci Pivot Point, cần tách nó thành ba cơ chế cụ thể: một phần là bẫy nhận thức, hai phần còn lại là hình học biến động và sự hội tụ thanh khoản có thật.
        </ArticleParagraph>

        <ArticleSubheading badge="1.1" title="Sự thật đầu tiên: Ảo giác lưới 7 đường và bài kiểm tra Placebo" />
        <ArticleParagraph>
          Một bộ Fibonacci Pivot ngày vẽ sẵn 7 đường ngang trải đều từ <code>S3</code> đến <code>R3</code>, phủ kín 200% biên độ phiên trước quanh tâm <code>PP</code>. Khoảng cách giữa hai đường liền kề chỉ từ <code>0,236 × Range</code> đến <code>0,382 × Range</code>. Khi lưới đường kẻ dày như vậy, bất kỳ đỉnh hay đáy nào hình thành trong ngày cũng dễ rơi sát một đường nào đó.
        </ArticleParagraph>

        <ArticleParagraph>
          Để kiểm chứng xem các con số Fibonacci có thực sự chứa sức mạnh huyền bí hay không, chúng tôi chạy một bài kiểm tra đối chứng (Placebo Test) trên toàn bộ <strong>46.239 nến H1 (2.050 ngày giao dịch từ 11/2018 đến 12/2026)</strong> của XAUUSD trong cơ sở dữ liệu lịch sử Charterm. Chúng tôi đặt bộ tỷ lệ chuẩn <code>0,382 / 0,618 / 1,000</code> cạnh một bộ tỷ lệ hoàn toàn bịa đặt <code>0,273 / 0,517 / 0,834</code> mà không một phần mềm hay trader nào trên thế giới sử dụng:
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hệ thống đường kẻ (2.050 ngày H1 XAUUSD)</Table.Head>
                <Table.Head>Tầng 1 (R1 / S1)</Table.Head>
                <Table.Head>Tầng 2 (R2 / S2)</Table.Head>
                <Table.Head>Tầng 3 (R3 / S3)</Table.Head>
                <Table.Head>Độ phủ đỉnh/đáy ngày</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {PLACEBO_ROWS.map((row) => (
                <Table.Row key={row.scheme}>
                  <Table.Cell className="font-semibold text-xs">{row.scheme}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.tier1}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.tier2}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.tier3}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.gridHit10}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleCallout variant="warning" icon={ShieldAlertIcon} title="Kết luận lạnh lùng từ bài kiểm tra Placebo">
          Trên 2.050 ngày dữ liệu H1 của Vàng, bộ đường kẻ bịa đặt <code>0,273 / 0,517 / 0,834</code> thậm chí cho tỷ lệ rút râu đóng ngược (<code>50,9%–54,3%</code>) và tỷ lệ đỉnh/đáy ngày nằm trong vùng <code>±10% Range</code> (<code>59,1%</code>) không hề thua kém bộ Fibonacci thật (<code>50,0%–52,7%</code> và <code>51,5%</code>). Lý do rất đơn giản: trong phân phối biến động trong ngày, cứ kéo giá đi xa khỏi điểm cân bằng rồi đo xác suất giật ngược <code>0,2 × Range</code> thì đường nào cũng tạo phản ứng khoảng 58%–62% nhờ tính hồi quy ngắn hạn.
        </ArticleCallout>

        <ArticleSubheading badge="1.2" title="Sự thật thứ hai: Logic hình học ẩn bên trong công thức" />
        <ArticleParagraph>
          Nếu các con số bịa cũng có phản ứng tương tự, vậy Fibonacci Pivot Point có phải là thứ vô nghĩa không? <strong>Không.</strong> Điểm đáng tiền của Fibonacci Pivot Point không nằm ở sự huyền bí của dãy số Fibonacci, mà nằm ở chỗ bộ ba hệ số <code>0,382</code>, <code>0,618</code>, <code>1,000</code> đặt quanh điểm <code>PP</code> vô tình tạo ra một bản đồ chuẩn hóa rất sát với <strong>cấu trúc giá thực của phiên hôm trước</strong>:
        </ArticleParagraph>

        <ArticleList>
          <li>
            <strong>Tâm PP là phép xấp xỉ của giá cân bằng (Value/VWAP):</strong> Viết lại công thức <code>PP = (H + L + C) / 3</code> ta được <code>PP = Mid + (C − Mid) / 3</code>. Nó chính là trung điểm ngày hôm qua được kéo dịch 1/3 về phía giá đóng cửa. Khi không có dữ liệu Volume Profile hoặc sổ lệnh CME, <code>PP</code> là ước lượng nhanh nhất cho vùng giá công bằng (Fair Value) của phiên trước.
          </li>
          <li>
            <strong>Hành lang [S1, R1] trùng khớp với Value Area:</strong> Tổng độ rộng từ <code>S1</code> lên <code>R1</code> là <code>0,382 × 2 = 76,4%</code> biên độ hôm qua, cực gần với chuẩn <code>68%–70%</code> của Value Area (VAH/VAL). Trong 3.106 ngày XAUUSD, <code>R1</code> nằm gọn bên trong đỉnh hôm qua (<code>PDH</code>) ở <strong>83,1%</strong> số phiên.
          </li>
          <li>
            <strong>Biên R2 / S2 rơi trúng vùng quét thanh khoản (Liquidity Sweep):</strong> Trên một phiên cân bằng (<code>PP ≈ Mid</code>), <code>PDH</code> nằm cách <code>PP</code> đúng <code>0,500 × Range</code>, còn <code>R2</code> nằm cách <code>PP</code> <code>0,618 × Range</code>. Tức là <code>R2</code> nhô ra ngoài <code>PDH</code> đúng <code>11,8%</code> biên độ hôm qua. Thực nghiệm xác nhận <strong>87,3%</strong> số ngày XAUUSD có <code>R2 &gt; PDH</code>. Khi giá chọc qua đỉnh/đáy hôm qua để quét dừng lỗ của phe đánh biên rồi kiệt sức, điểm kiệt sức đó rơi trúng khu vực <code>R2/S2</code>.
          </li>
          <li>
            <strong>Biên R3 / S3 là thước đo biến động 1× Range:</strong> Vì <code>R3 = PP + 1,000 × Range</code>, khoảng cách từ tâm ra biên ngoài bằng đúng 100% biên độ ngày trước (trung bình bằng <code>1,01 × ADR20</code> trên XAUUSD). Đây là trần thống kê giúp nhận diện thị trường đang chạy vượt ngưỡng bình thường hay đã giãn hết biên độ ngày.
          </li>
        </ArticleList>

        <ArticleSubheading badge="1.3" title="Sự thật thứ ba: Điểm hội tụ Schelling trong sổ lệnh điện tử" />
        <ArticleParagraph>
          Trong lý thuyết trò chơi, khi hàng triệu người chơi không thể bàn bạc trước với nhau nhưng cần tìm một mốc giá chung để đặt lệnh chốt lời hoặc chờ mua, họ chọn những mốc ai cũng nhìn thấy giống hệt nhau (gọi là <em>Schelling Point</em>). Khác với công cụ Fibonacci Retracement vẽ tay (mỗi trader kéo một đỉnh đáy khác nhau nên ra 10 mức giá khác nhau), Fibonacci Pivot Point hoàn toàn tất định từ đúng 3 con số <code>H</code>, <code>L</code>, <code>C</code> của nến ngày đóng cửa.
        </ArticleParagraph>

        <ArticleParagraph>
          Nhờ tính tất định đó, hàng loạt hệ thống giao dịch tự động bán lẻ, bot hồi quy trung bình (mean-reversion algo) và trader thủ công trên TradingView/MT5 đều kê lệnh Limit hoặc chốt lời quanh <code>PP</code> và <code>R2/S2</code>. Khi một cụm lệnh thụ động tích tụ đủ dày đúng ngay khu vực vốn đã trùng với vùng quét thanh khoản ngoài <code>PDH/PDL</code>, cú va chạm giữa lệnh thị trường (Market Orders) và tường lệnh chờ (Limit Orders) tạo ra các cây nến rút râu sắc nét mà bạn nhìn thấy trên biểu đồ.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="giai-phau-toan-hoc-va-dia-ly-pdh-pdl"
        badge="Phần 2 · Giải phẫu toán học"
        title="Công thức Fibonacci Pivot, so sánh Classic Floor & Địa lý PDH/PDL"
        subtitle="Hiểu bản chất từng phép tính để biết vì sao Fibonacci Pivot vượt trội Classic Floor trên tài sản biến động mạnh như Vàng và Nasdaq"
        icon={CompassIcon}
      >
        <ArticleSubheading badge="2.1" title="Công thức chuẩn và ý nghĩa từng tầng giá" />
        <ArticleParagraph>
          Fibonacci Pivot Point lấy dữ liệu cố định của phiên đã đóng cửa trước đó (Ngày đối với giao dịch Intraday, Tuần đối với Swing) gồm Giá cao nhất (<code>H</code>), Giá thấp nhất (<code>L</code>) và Giá đóng cửa (<code>C</code>). Sau khi tính biên độ phiên trước <code>Range = H − L</code>, toàn bộ 7 đường được khóa cố định suốt phiên kế tiếp và tuyệt đối không repaint:
        </ArticleParagraph>

        <div className="my-4">
          <LatexMath
            title="Hệ công thức Fibonacci Pivot Point (Khóa tĩnh sau khi đóng phiên)"
            description="PP là trung điểm phiên trước dịch 1/3 về giá đóng cửa; các mức R/S mở rộng đối xứng theo tỷ lệ 38,2%, 61,8% và 100% của Range = H − L."
            math={String.raw`\begin{aligned}
\text{PP} &= \frac{H + L + C}{3} = \frac{H + L}{2} + \frac{C - \frac{H+L}{2}}{3} \\
R_1 &= \text{PP} + 0.382\,(H - L), \quad R_2 = \text{PP} + 0.618\,(H - L), \quad R_3 = \text{PP} + 1.000\,(H - L) \\
S_1 &= \text{PP} - 0.382\,(H - L), \quad S_2 = \text{PP} - 0.618\,(H - L), \quad S_3 = \text{PP} - 1.000\,(H - L)
\end{aligned}`}
          />
        </div>

        <ArticleSubheading badge="2.2" title="Fibonacci Pivot vs Classic Floor Pivot: Khác biệt cốt lõi ở phân bố ADR" />
        <ArticleParagraph>
          Classic Pivot (Floor Trader Pivot) ra đời từ sàn giao dịch hô giá vật lý tại Chicago, dùng phép phản chiếu hình học <code>R1 = 2×PP − L</code> và cộng nguyên biên độ <code>R2 = PP + (H − L)</code>. Nhược điểm lớn nhất của Classic Pivot bộc lộ rõ trên các tài sản biến động mạnh như XAUUSD hay NAS100: sau một ngày ra tin CPI/FOMC có biên độ lớn, các mức <code>R2</code> và <code>R3</code> của Classic bị bắn ra quá xa thực tế.
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tầng Pivot</Table.Head>
                <Table.Head>Công thức Fibonacci</Table.Head>
                <Table.Head>Công thức Classic</Table.Head>
                <Table.Head>Khoảng cách Fib (ADR20)</Table.Head>
                <Table.Head>Khoảng cách Classic (ADR20)</Table.Head>
                <Table.Head>Ý nghĩa thực chiến</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {FORMULA_COMPARE_ROWS.map((row) => (
                <Table.Row key={row.tier}>
                  <Table.Cell className="font-semibold text-xs">{row.tier}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.fibFormula}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.classicFormula}</Table.Cell>
                  <Table.Cell className="text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
                    {row.fibAdr}
                  </Table.Cell>
                  <Table.Cell className="text-xs font-mono text-muted-foreground">{row.classicAdr}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.meaning}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleParagraph>
          Đo trực tiếp trên 3.106 ngày XAUUSD, tầng <code>R1 / R2 / R3</code> của Fibonacci phân bố cực gọn ở mức <code>0,39 / 0,62 / 1,01 ADR(20)</code>, trong khi Classic bị kéo giãn tới <code>0,51 / 1,01 / 1,52 ADR(20)</code>. Chính việc chèn thêm một mốc trung gian ở <code>0,618</code> (nằm ngay giữa <code>0,382</code> và <code>1,000</code>) giúp Fibonacci Pivot bắt được nhịp dừng chân và quét thanh khoản ngay ngoài <code>PDH/PDL</code>, nơi Classic Pivot bị bỏ trống một khoảng rất rộng từ <code>R1</code> tới <code>R2</code>.
        </ArticleParagraph>

        <ArticleSubheading badge="2.3" title="Cách hình dạng nến hôm qua làm dịch chuyển bản đồ hôm nay" />
        <ArticleParagraph>
          Sai lầm phổ biến nhất khi đọc Pivot là coi <code>R1/S1</code> ngày nào cũng giống ngày nào. Thực tế, vì <code>PP</code> chứa giá đóng cửa <code>C</code>, toàn bộ hệ tọa độ 7 đường sẽ nghiêng hẳn về phía phe thắng thế của ngày hôm trước:
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hình thái phiên trước</Table.Head>
                <Table.Head>Vị trí tâm PP</Table.Head>
                <Table.Head>Vị trí R1 / S1</Table.Head>
                <Table.Head>Vị trí R2 / S2</Table.Head>
                <Table.Head>Cách đọc bản đồ phiên hôm nay</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {CANDLE_GEOMETRY_ROWS.map((row) => (
                <Table.Row key={row.prevDayType}>
                  <Table.Cell className="font-semibold text-xs">{row.prevDayType}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.ppPosition}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.r1s1Position}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.r2s2Position}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.tradingRead}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleQuote
          quote="Sau một ngày tăng đóng sát đỉnh, Fibonacci Pivot không bảo bạn bán ở R1. Ngược lại, nó dịch PP lên vùng hồi 33% và đặt S1 đúng vào vùng Discount sâu (~71,5% sóng tăng hôm qua) để bạn chờ mua tiếp diễn khi giá hồi sâu."
          context="Quy tắc dịch chuyển trọng tâm theo giá đóng cửa"
        />
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="thuc-nghiem-10791-ngay-va-bi-mat-regime-bien-dong"
        badge="Phần 3 · Thực nghiệm định lượng"
        title="Thực nghiệm 10.791 ngày trên 4 tài sản & Bí mật Regime Biến động"
        subtitle="Tại sao dùng một chiến thuật duy nhất cho mọi ngày chắc chắn thua lỗ, và một bộ lọc duy nhất làm đảo ngược hoàn toàn xác suất"
        icon={BarChart3Icon}
      >
        <ArticleSubheading badge="3.1" title="Xác suất chạm mức nhất quán trên Vàng, Forex, Chỉ số Mỹ và Bitcoin" />
        <ArticleParagraph>
          Chúng tôi quét toàn bộ dữ liệu nến ngày (D1) lưu trong Charterm SQLite gồm <strong>10.791 ngày giao dịch</strong> trên bốn lớp tài sản khác nhau: XAUUSD (3.106 ngày), EURUSD (1.378 ngày), NAS100 (1.359 ngày) và BTCUSD (4.948 ngày). Kết quả gây bất ngờ ở mức độ đồng nhất gần như tuyệt đối giữa bốn thị trường hoàn toàn khác nhau:
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tài sản &amp; Cỡ mẫu</Table.Head>
                <Table.Head>Chạm PP</Table.Head>
                <Table.Head>Chạm R1/S1</Table.Head>
                <Table.Head>Chạm R2/S2</Table.Head>
                <Table.Head>Chạm R3/S3</Table.Head>
                <Table.Head>Thiên hướng mở cửa</Table.Head>
                <Table.Head>Đảo chiều theo Regime</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {MULTI_ASSET_ROWS.map((row) => (
                <Table.Row key={row.asset}>
                  <Table.Cell className="font-semibold text-xs">{row.asset}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.touchPP}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.touch1}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.touch2}</Table.Cell>
                  <Table.Cell className="text-xs font-mono">{row.touch3}</Table.Cell>
                  <Table.Cell className="text-xs">{row.openBias}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.regimeFlip}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleList>
          <li>
            <strong>PP thực sự là nam châm trung tâm:</strong> Từ <code>68,7%</code> (NAS100) đến <code>78,5%</code> (BTCUSD) số ngày đều quay về chạm lại đường <code>PP</code>. Nếu phiên sáng đẩy giá đi xa khỏi <code>PP</code> mà chưa chạm, <code>PP</code> luôn là mục tiêu chốt lời (Target) có xác suất đạt cao nhất cho lệnh đánh hồi.
          </li>
          <li>
            <strong>R1 và S1 bị xuyên thủng 86%–89% số ngày:</strong> Coi <code>R1/S1</code> là kháng cự cứng để bán chặn đầu hay mua bắt đáy là lý do phổ biến nhất khiến trader mất tiền với Pivot.
          </li>
          <li>
            <strong>Vị trí giá mở cửa so với PP mang thông tin định hướng rõ rệt:</strong> Trên NAS100, khi giá mở cửa trên <code>PP</code>, có tới <code>68,5%</code> số ngày đóng cửa vẫn nằm trên <code>PP</code> (XAUUSD đạt <code>64,8%</code>; EURUSD chiều giảm <code>Open &lt; PP → Close &lt; PP</code> đạt <code>64,9%</code>).
          </li>
        </ArticleList>

        <ArticleSubheading badge="3.2" title="Bí mật lớn nhất: Biến động phiên trước quyết định đánh Fade hay Breakout" />
        <ArticleParagraph>
          Đây chính là mảnh ghép logic mà hầu hết bài hướng dẫn Pivot Point bỏ sót. Vì công thức nhân trực tiếp với biên độ ngày hôm qua (<code>H − L</code>), độ rộng của toàn bộ lưới Fibonacci Pivot hôm nay phụ thuộc 100% vào việc hôm qua là một ngày im ắng hay một ngày nổ tin. Trong khi đó, độ biến động thị trường tuân theo quy luật <strong>hồi quy về trung bình (Volatility Mean Reversion)</strong>: ngày nén hẹp thường dẫn tới ngày bùng nổ, còn ngày bung quá mạnh thường dẫn tới ngày co hẹp tích lũy.
        </ArticleParagraph>

        <div className="my-5">
          <FibonacciPivotRegimeTouchChart />
        </div>

        <ArticleParagraph>
          Nhìn vào biểu đồ 3.106 ngày XAUUSD phía trên, sự phân hóa lớn đến mức hai ngày trông như hai thị trường khác nhau:
        </ArticleParagraph>
        <ArticleList>
          <li>
            <strong>Ngày sau phiên Nén (<code>PrevRange &lt; 0,70 × ADR20</code>):</strong> Lưới Pivot hôm nay bị bó sát quanh giá mở cửa. Kết quả là <strong>97,7%</strong> chạm <code>R1/S1</code>, <strong>90,9%</strong> xuyên qua <code>R2/S2</code> và tới <strong>67,4%</strong> phóng thẳng chạm <code>R3/S3</code> (trên NAS100 còn lên tới <strong>74,1%</strong>). Chỉ vỏn vẹn <code>9,1%</code> số ngày chịu ở yên trong <code>[S2, R2]</code>.
          </li>
          <li>
            <strong>Ngày sau phiên Giãn mạnh (<code>PrevRange &gt; 1,30 × ADR20</code>):</strong> Lưới Pivot bị kéo giãn rất rộng. Kết quả đảo ngược hoàn toàn: <strong>59,4%</strong> số ngày bị nhốt gọn trong <code>[S2, R2]</code> (NAS100 và BTCUSD đều <code>60,3%</code>), và xác suất đi hết biên tới <code>R3/S3</code> rơi thẳng xuống chỉ còn <strong>10,0%–12,1%</strong>.
          </li>
        </ArticleList>

        <ArticleSubheading badge="3.3" title="Kiểm chứng thực chiến trên 46.239 nến H1 XAUUSD: Chạm mù thua ra sao?" />
        <ArticleParagraph>
          Để chứng minh lời nói bằng lợi nhuận kỳ vọng thực tế, chúng tôi mô phỏng 4 quy tắc giao dịch cơ học trên 2.050 ngày H1 của XAUUSD (2018–2026), đóng toàn bộ lệnh vào cuối ngày nếu chưa chạm SL/TP:
        </ArticleParagraph>

        <div className="my-5">
          <FibonacciPivotPlaceboAndBacktestChart />
        </div>

        <ArticleCallout variant="info" icon={ActivityIcon} title="Bài học cốt lõi từ dữ liệu backtest 8 năm XAUUSD">
          Nếu đặt lệnh Limit chờ chặn tàu mù tại <code>R1/S1</code> (<code>-74,9R</code>, PF <code>0,93</code>) hay <code>R2/S2</code> (<code>-37,7R</code>, PF <code>0,94</code>), kỳ vọng dài hạn chắc chắn âm. Tệ nhất là cố đánh đảo chiều ở <code>R3/S3</code> (<code>-12,9R</code>, PF <code>0,66</code>) vì khi giá đủ sức đi tới <code>R3/S3</code>, phần lớn đó là Trend Day cực mạnh. Ngược lại, chỉ cần áp đúng 3 điều kiện logic: (1) <code>PrevRange ≥ 1,0 × ADR20</code>, (2) nằm trong giờ thanh khoản London/NY (<code>07:00–17:00 UTC</code>), và (3) chờ nến H1 quét qua <code>R2/S2</code> rồi đóng cửa rút ngược vào trong, hiệu suất lập tức lật từ âm sang dương (<strong>109 lệnh, PF 1,24, kỳ vọng +0,108R/lệnh, tổng +11,8R</strong>) ngay cả khi chưa thêm bước tinh chỉnh điểm vào trên M15 hay hợp lưu cấu trúc SMC.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="ba-chien-thuat-thuc-chien-voi-fibonacci-pivot"
        badge="Phần 4 · 3 Chiến thuật cốt lõi"
        title="3 Chiến thuật thực chiến: Dùng Fibonacci Pivot như bản đồ bối cảnh"
        subtitle="Không coi đường kẻ là tường bê tông; gắn Fibonacci Pivot với Regime biến động, Killzone và hành động giá (Price Action)"
        icon={TargetIcon}
      >
        <ArticleParagraph>
          Sau khi thấy rõ logic toán học và thống kê, vai trò của Fibonacci Pivot Point trở nên minh bạch: nó là <strong>lớp bản đồ bối cảnh và đo khoảng cách biến động</strong>, không bao giờ là tín hiệu bấm lệnh độc lập. Trước khi mở lệnh, hãy đi qua cây quyết định 3 nhánh dưới đây:
        </ArticleParagraph>

        <div className="my-5">
          <MermaidDiagram
            chart={DECISION_FLOW_MERMAID}
            title="Cây quyết định 3 chế độ giao dịch với Fibonacci Pivot Point"
          />
        </div>

        <ArticleSubheading badge="4.1" title="Setup 1: Regime Fade tại R2/S2 (Sau phiên Giãn rộng ≥ 1,0 ADR)" />
        <ArticleParagraph>
          Đây là setup có lợi thế thống kê rõ nhất vì nó kết hợp cùng lúc ba lực: tính hồi quy biến động sau ngày giãn rộng, vị trí quét thanh khoản ngay ngoài <code>PDH/PDL</code> (<code>87,3%</code> số ngày <code>R2 &gt; PDH</code>) và nam châm hút giá về <code>PP</code>.
        </ArticleParagraph>
        <ArticleList ordered>
          <li>
            <strong>Bối cảnh bắt buộc:</strong> Biên độ ngày hôm qua đạt tối thiểu <code>1,0 × ADR(20)</code> (đẹp nhất là <code>&gt; 1,3 × ADR(20)</code>) và hôm nay không có tin đỏ cấp độ CPI, NFP hay FOMC sắp công bố.
          </li>
          <li>
            <strong>Vùng chờ phục kích:</strong> Đợi giá trong phiên London hoặc đầu phiên New York đẩy vượt qua <code>PDH</code> chạm vào vùng <code>R2</code> (đối với lệnh Bán) hoặc quét qua <code>PDL</code> chạm <code>S2</code> (đối với lệnh Mua).
          </li>
          <li>
            <strong>Cò súng xác nhận (Trigger):</strong> Không đặt Limit mù. Đợi nến M15 hoặc H1 rút râu đóng cửa trở lại bên trong biên <code>R2/S2</code>, lý tưởng nhất là kèm một nhịp phá cấu trúc nhỏ (MSS/CHOCH) trên M5–M15.
          </li>
          <li>
            <strong>Quản trị lệnh:</strong> Đặt Stop-Loss sau đỉnh/đáy râu quét cộng thêm đệm <code>0,05–0,10 × PrevRange</code> (tránh đặt sát vạch <code>R2</code>). Chốt lời 50% tại <code>R1/S1</code> và kéo dời hòa vốn, phần còn lại thả về <code>PP</code>. Chỉ vào khi tỷ lệ R:R tối thiểu đạt <code>2,0 : 1</code>.
          </li>
        </ArticleList>

        <ArticleSubheading badge="4.2" title="Setup 2: Breakout + Retest R1/S1 (Sau phiên Nén < 0,70 ADR)" />
        <ArticleParagraph>
          Trên những ngày sau phiên Nén (Inside Day, biên độ hôm qua nhỏ hơn <code>0,70 × ADR20</code>), dữ liệu backtest H1 ở Phần 3 cũng cho thấy một cảnh báo tinh tế: <strong>mua đuổi ngay khi nến H1 đóng cửa vượt R1/S1 vẫn có kỳ vọng hơi âm (-0,036R)</strong> vì bạn phải đặt SL rất xa về tận <code>PP</code> trong khi giá thường hồi lại kiểm định mốc phá vỡ trước khi chạy tiếp.
        </ArticleParagraph>
        <ArticleList ordered>
          <li>
            <strong>Điều kiện chọn hướng:</strong> Ưu tiên đánh theo chiều giá mở cửa so với <code>PP</code> (<code>Open &gt; PP</code> ưu tiên Mua; <code>Open &lt; PP</code> ưu tiên Bán) và trùng hướng xu hướng H4.
          </li>
          <li>
            <strong>Kiên nhẫn chờ phá vỡ có lực (Displacement):</strong> Đợi một nến M15/H1 thân đặc (đóng cửa gần cực trị, không để lại râu cản dài) phá dứt khoát qua <code>R1</code> hoặc <code>S1</code> và tạo khoảng trống giá (FVG).
          </li>
          <li>
            <strong>Điểm vào tối ưu (Retest):</strong> Thay vì đuổi theo cây nến phá vỡ, đặt kế hoạch vào lệnh khi giá hồi nhẹ về kiểm định lại đúng đường <code>R1/S1</code> vừa phá (lúc này chuyển vai từ kháng cự thành hỗ trợ) hoặc vùng FVG nằm ngay sau mốc đó.
          </li>
          <li>
            <strong>Mục tiêu mở rộng:</strong> Vì xác suất chạm <code>R2/S2</code> là <code>90,9%</code> và tới <code>R3/S3</code> lên tới <code>67,4%–74,1%</code>, hãy đặt TP1 tại <code>R2/S2</code> và giữ phần còn lại nhắm tới <code>R3/S3</code> thay vì chốt non.
          </li>
        </ArticleList>

        <ArticleSubheading badge="4.3" title="Setup 3: Hợp lưu đa khung (Weekly Pivot + Daily Pivot + Cấu trúc Giá)" />
        <ArticleParagraph>
          Cách hiệu quả nhất để triệt tiêu hoàn toàn "ảo giác lưới 7 đường" là lọc bỏ 80% đường kẻ vô nghĩa bằng hợp lưu đa khung thời gian. Thay vì phản ứng với mọi đường Daily Pivot, bạn chỉ đánh dấu tối đa <strong>2 vùng giao cắt mạnh nhất trong ngày</strong>:
        </ArticleParagraph>
        <ArticleList>
          <li>
            <strong>Hợp lưu Weekly PP + Daily R2/S2:</strong> Khi <code>Daily R2</code> trùng sát với <code>Weekly PP</code> hoặc <code>Weekly R1</code>, cả dòng tiền intraday lẫn dòng tiền swing đều nhìn vào cùng một vùng giá. Xác suất phản ứng mạnh tăng rõ rệt so với một đường Daily đứng lẻ loi.
          </li>
          <li>
            <strong>Hợp lưu Daily PP + Xu hướng mạnh ngày trước:</strong> Sau một ngày tăng đóng sát đỉnh (<code>Close</code> nằm trong 25% trên cùng của biên độ), đường <code>Daily PP</code> nằm đúng vùng hồi 1/3. Nếu mốc <code>PP</code> này trùng thêm một vùng Order Block hoặc FVG trên H1/M15, đó là điểm tiếp diễn xu hướng có tỷ lệ R:R cao.
          </li>
          <li>
            <strong>Quy tắc vùng đệm (Zone, không phải Line):</strong> Luôn vẽ Fibonacci Pivot thành một dải vùng rộng <code>±0,05 × PrevRange</code> (khoảng 1,5 đến 3 USD trên Vàng). Đừng bao giờ hủy bỏ một setup đẹp chỉ vì nến thiếu 0,5 USD mới chạm đúng đường kẻ, và cũng đừng hoảng loạn cắt tay khi râu nến chọc lố qua đường 1–2 USD rồi rút lại.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="bo-tinh-fibonacci-pivot-va-chan-doan-regime"
        badge="Phần 5 · Bộ tính tương tác"
        title="Bộ tính Fibonacci Pivot Point & Chẩn đoán Regime Biến động"
        subtitle="Nhập High, Low, Close của phiên vừa đóng cửa cùng ADR(20) để tự động tính 7 mức tọa độ và xác định chế độ đánh trong 5 giây"
        icon={CalculatorIcon}
      >
        <ArticleSubheading badge="5.1" title="Phòng thí nghiệm tính tọa độ và phân loại chế độ phiên" />
        <ArticleCard className="my-4 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-foreground">
                Chẩn đoán bối cảnh Fibonacci Pivot trước phiên
              </div>
              <div className="text-xs text-muted-foreground">
                Chọn mẫu kịch bản thực tế hoặc nhập trực tiếp H / L / C phiên trước và ADR(20)
              </div>
            </div>
            <ButtonGroup>
              {(Object.keys(CALC_PRESETS) as PresetId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={preset === id ? "default" : "outline"}
                  onClick={() => applyPreset(id)}
                >
                  {CALC_PRESETS[id].label}
                </Button>
              ))}
            </ButtonGroup>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-mono uppercase text-muted-foreground">High phiên trước (H)</span>
              <Input
                value={highInput}
                onChange={(e) => setHighInput(e.target.value)}
                inputMode="decimal"
                aria-label="High phiên trước"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-mono uppercase text-muted-foreground">Low phiên trước (L)</span>
              <Input
                value={lowInput}
                onChange={(e) => setLowInput(e.target.value)}
                inputMode="decimal"
                aria-label="Low phiên trước"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-mono uppercase text-muted-foreground">Close phiên trước (C)</span>
              <Input
                value={closeInput}
                onChange={(e) => setCloseInput(e.target.value)}
                inputMode="decimal"
                aria-label="Close phiên trước"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-mono uppercase text-muted-foreground">ADR(20) trung bình</span>
              <Input
                value={adrInput}
                onChange={(e) => setAdrInput(e.target.value)}
                inputMode="decimal"
                aria-label="ADR 20 ngày"
              />
            </label>
          </div>

          {calc ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-border/70 bg-muted/25 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm text-foreground">{calc.regimeTitle}</div>
                  <Badge
                    variant={calc.regimeTone === "emerald" ? "default" : "outline"}
                    size="sm"
                    className="font-mono text-[11px]"
                  >
                    {calc.regimeBadge} · {calc.ratio.toFixed(2)}× ADR
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">{calc.playbook}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-border/60">
                  <div className="rounded-lg border border-border/60 bg-background/60 p-2.5">
                    <div className="text-[11px] font-mono uppercase text-muted-foreground">
                      Địa lý so với PDH / PDL
                    </div>
                    <div className="mt-1 text-xs leading-relaxed font-medium">
                      PrevRange = {fmt(calc.range)} · R1 {calc.r1InsidePdh ? "nằm trong" : "vượt trên"} PDH · R2{" "}
                      {calc.r2BeyondPdh ? "nhô ngoài PDH (vùng sweep)" : "nằm trong PDH"}. {calc.biasNote}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-background/60 p-2.5">
                    <div className="text-[11px] font-mono uppercase text-amber-600 dark:text-amber-400">
                      Cảnh báo bẫy cần né
                    </div>
                    <div className="mt-1 text-xs leading-relaxed font-medium">{calc.trapWarning}</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {[
                  { label: "R3 (+1,000)", val: calc.r3, tone: "text-destructive" },
                  { label: "R2 (+0,618)", val: calc.r2, tone: "text-amber-600 dark:text-amber-400" },
                  { label: "R1 (+0,382)", val: calc.r1, tone: "text-foreground" },
                  { label: "PP (Cân bằng)", val: calc.pp, tone: "text-indigo-600 dark:text-indigo-400 font-bold" },
                  { label: "S1 (−0,382)", val: calc.s1, tone: "text-foreground" },
                  { label: "S2 (−0,618)", val: calc.s2, tone: "text-emerald-600 dark:text-emerald-400" },
                  { label: "S3 (−1,000)", val: calc.s3, tone: "text-emerald-700 dark:text-emerald-300" },
                ].map((lvl) => (
                  <div
                    key={lvl.label}
                    className="rounded-lg border border-border/60 bg-background/70 px-2.5 py-2 text-center"
                  >
                    <div className="text-[10px] font-mono uppercase text-muted-foreground">{lvl.label}</div>
                    <div className={`mt-1 text-xs font-mono font-semibold ${lvl.tone}`}>{fmt(lvl.val)}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
              Hãy nhập High lớn hơn Low và các giá trị hợp lệ để tính bảng tọa độ Fibonacci Pivot Point.
            </div>
          )}
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="nam-loi-chi-tu-va-checklist-truoc-phien"
        badge="Phần 6 · Rủi ro & Checklist"
        title="5 lỗi chí tử khi dùng Pivot và Checklist 60 giây trước phiên"
        subtitle="Loại bỏ các sai sót kỹ thuật về múi giờ đóng nến, mật độ đường kẻ và tâm lý chặn tàu"
        icon={ShieldAlertIcon}
      >
        <ArticleSubheading badge="6.1" title="5 lỗi khiến trader dùng Fibonacci Pivot vẫn thua đều" />
        <ArticleList ordered>
          <li>
            <strong>Đặt lệnh Limit mù ngay tại R1 hoặc S1:</strong> Trên cả 4 tài sản (Vàng, EURUSD, NAS100, BTCUSD), <code>85,7%–88,8%</code> số ngày giá chạm và xuyên qua <code>R1/S1</code>. Backtest 8 năm XAUUSD H1 cho thấy Fade mù ở <code>R1/S1</code> thua nặng nhất (<code>-74,9R</code>). Hãy dùng <code>R1/S1</code> làm mốc xác nhận phá vỡ (Breakout) hoặc điểm chốt lời một phần, không dùng để cản tàu.
          </li>
          <li>
            <strong>Bắt đỉnh/đáy tại R3/S3 với tâm lý "giá đi quá xa rồi":</strong> Backtest chứng minh ngược lại: cản tàu ở <code>R3/S3</code> có Profit Factor tệ nhất (<code>0,66</code>, winrate <code>35,7%</code>). Khi giá đủ động lượng chạm <code>R3/S3</code>, phần lớn đó là ngày tin vĩ mô hoặc xu hướng một chiều (Trend Day).
          </li>
          <li>
            <strong>Lệch múi giờ đóng nến D1 giữa sàn Forex/CFD và chuẩn New York:</strong> Chỉ báo Fibonacci Pivot phụ thuộc hoàn toàn vào thời điểm chốt nến ngày (<code>H, L, C</code>). Chuẩn thanh khoản liên ngân hàng Forex và Vàng chốt nến lúc <strong>17:00 giờ New York (04:00 sáng VN mùa hè / 05:00 sáng VN mùa đông)</strong>, khớp với máy chủ GMT+2/+3. Nếu bạn bật Pivot trên sàn chốt nến theo UTC 00:00 (07:00 sáng VN), toàn bộ đường <code>PP, R1–R3, S1–S3</code> sẽ lệch khỏi bản đồ mà đa số thị trường đang nhìn. Riêng Crypto giao dịch 24/7 luôn dùng chuẩn UTC 00:00.
          </li>
          <li>
            <strong>Bật cùng lúc Daily, Weekly và Monthly Pivot:</strong> Hiển thị đồng thời 21 đường ngang trên một biểu đồ M15 sẽ tạo ra một tấm lưới dày đặc khiến giá đi tới đâu cũng đụng cản. Bạn sẽ rơi vào trạng thái tê liệt phân tích hoặc tự biện minh cho mọi lệnh thua. Chỉ giữ <strong>Daily Pivot</strong> làm bản đồ chính và đánh dấu thủ công tối đa 1–2 đường <strong>Weekly Pivot</strong> gần giá nhất.
          </li>
          <li>
            <strong>Dùng Pivot ngày thứ Hai mà bỏ qua khoảng trống giá cuối tuần (Weekend Gap):</strong> Nếu sáng thứ Hai mở cửa tạo Gap lớn hơn <code>0,5 × ADR</code> do tin địa chính trị cuối tuần, bộ Pivot tính từ nến thứ Sáu bị bỏ lại quá xa và mất tính liên kết với phiên hiện tại. Trong những ngày Gap lớn, hãy ưu tiên đọc cấu trúc Opening Range trong ngày thay vì ép dùng Pivot thứ Sáu.
          </li>
        </ArticleList>

        <ArticleSubheading badge="6.2" title="Checklist 60 giây trước mỗi phiên giao dịch" />
        <ArticleCallout variant="success" icon={CheckCircle2Icon} title="5 bước kiểm tra nhanh trước khi bấm lệnh với Fibonacci Pivot">
          <ArticleList ordered>
            <li>
              <strong>Đo tỷ lệ biến động phiên trước:</strong> Tính <code>PrevRange / ADR(20)</code>. Dưới <code>0,70</code> khóa tư duy <em>Breakout + Retest</em>; trên <code>1,30</code> khóa tư duy <em>Fade R2/S2 về PP</em>; ở giữa chỉ đánh khi có hợp lưu mạnh.
            </li>
            <li>
              <strong>Xác nhận thiên hướng mở cửa và hình thái nến hôm qua:</strong> Kiểm tra giá đang ở trên hay dưới <code>PP</code>, đồng thời xem <code>R1/S1</code> và <code>R2/S2</code> đang nằm trong hay ngoài <code>PDH/PDL</code>.
            </li>
            <li>
              <strong>Gạch bỏ 5 đường nhiễu, giữ đúng 2 vùng trọng tâm:</strong> Khoanh vùng rộng <code>±0,05 × PrevRange</code> quanh mốc có hợp lưu cao nhất (ví dụ <code>R2</code> ngoài <code>PDH</code> hoặc <code>PP</code> trùng FVG/Weekly Pivot).
            </li>
            <li>
              <strong>Đợi đúng giờ thanh khoản và nến xác nhận:</strong> Chỉ kích hoạt lệnh trong Killzone London hoặc New York sau khi thấy nến đóng cửa xác nhận (rút râu đóng ngược vào trong biên cho lệnh Fade, hoặc đóng đặc + Retest cho lệnh Breakout).
            </li>
            <li>
              <strong>Khóa khối lượng cố định 0,25%–0,50% tài khoản:</strong> Đặt SL sau cấu trúc râu quét kèm đệm biến động và chỉ bấm lệnh khi khoảng cách về mục tiêu (<code>PP</code> hoặc <code>R2/R3</code>) đảm bảo R:R tối thiểu <code>2,0 : 1</code>.
            </li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
