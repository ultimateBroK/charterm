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
    label: "Vì sao nến hay phản ứng sát Fibonacci Pivot dù nhìn qua không thấy logic?",
    icon: HelpCircleIcon,
    cat: "Phần 1, Phản ứng và logic",
  },
  {
    id: "giai-phau-toan-hoc-va-dia-ly-pdh-pdl",
    label: "Công thức Fibonacci Pivot, so sánh Classic Floor và vị trí PDH/PDL",
    icon: CompassIcon,
    cat: "Phần 2, Công thức và PDH/PDL",
  },
  {
    id: "thuc-nghiem-10791-ngay-va-bi-mat-regime-bien-dong",
    label: "Kiểm chứng 10.791 ngày trên 4 tài sản theo biên độ Nén và Giãn",
    icon: BarChart3Icon,
    cat: "Phần 3, Dữ liệu 4 tài sản",
  },
  {
    id: "ba-chien-thuat-thuc-chien-voi-fibonacci-pivot",
    label: "3 cách dùng Fibonacci Pivot như bản đồ bối cảnh thay vì tường bê tông",
    icon: TargetIcon,
    cat: "Phần 4, 3 cách giao dịch",
  },
  {
    id: "bo-tinh-fibonacci-pivot-va-chan-doan-regime",
    label: "Bộ tính Fibonacci Pivot Point và nhận diện trạng thái biến động",
    icon: CalculatorIcon,
    cat: "Phần 5, Bộ tính tương tác",
  },
  {
    id: "nam-loi-chi-tu-va-checklist-truoc-phien",
    label: "5 lỗi thường gặp khi dùng Pivot và checklist 60 giây trước phiên",
    icon: ShieldAlertIcon,
    cat: "Phần 6, Lỗi thường gặp & Checklist",
  },
];

const PILLAR_CARDS = [
  {
    value: "PP = Cân bằng",
    label: "Điểm (H + L + C) / 3 là trung điểm phiên trước dịch 1/3 về phía giá đóng cửa, xấp xỉ thô của VPOC/VWAP ngày hôm qua.",
  },
  {
    value: "83,1%, 87,3%",
    label: "Trên 3.106 ngày XAUUSD: R1 nằm trong PDH ở 83,1% phiên (biên Value Area), còn R2 nhô ngoài PDH ở 87,3% phiên (vùng quét thanh khoản).",
  },
  {
    value: "Nén vs Giãn",
    label: "Sau ngày Nén (< 0,70 ADR), 90,9% phá R2/S2 và 67,4% tới R3/S3. Sau ngày Giãn (> 1,30 ADR), 59,4% bị nhốt gọn trong [S2, R2].",
  },
  {
    value: "Placebo Test",
    label: "Lưới số bịa 0,273 / 0,517 / 0,834 vẫn cho tỷ lệ rút râu 50,9%–54,3%. Kết quả đến từ biên độ và vị trí đường kẻ, không phải tỷ lệ 0,618.",
  },
];

const PLACEBO_ROWS = [
  {
    scheme: "Fibonacci Pivot (0,382 / 0,618 / 1,000)",
    tier1: "52,7% đóng ngược, 58,3% đảo 0,2R",
    tier2: "50,0% đóng ngược, 61,0% đảo 0,2R",
    tier3: "50,2% đóng ngược, 59,9% đảo 0,2R",
    gridHit10: "51,5% đỉnh/đáy ngày rơi trong ±10% Range",
  },
  {
    scheme: "Lưới Placebo bịa đặt (0,273 / 0,517 / 0,834)",
    tier1: "54,3% đóng ngược, 61,6% đảo 0,2R",
    tier2: "50,9% đóng ngược, 60,5% đảo 0,2R",
    tier3: "53,3% đóng ngược, 65,7% đảo 0,2R",
    gridHit10: "59,1% đỉnh/đáy ngày rơi trong ±10% Range",
  },
  {
    scheme: "Classic Floor Pivot (2P−L / P+R / H+2(P−L))",
    tier1: "51,2% đóng ngược, 61,6% đảo 0,2R",
    tier2: "50,2% đóng ngược, 59,9% đảo 0,2R",
    tier3: "54,2% đóng ngược, 60,0% đảo 0,2R",
    gridHit10: "Biên ngoài giãn quá rộng sau ngày tin lớn",
  },
  {
    scheme: "Đỉnh/Đáy hôm qua (PDH / PDL độc lập)",
    tier1: "51,1% đóng ngược, 56,4% đảo 0,2R",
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
    meaning: "87,3% số ngày nằm nhô nhẹ ngoài PDH/PDL, đúng vùng quét dừng lỗ.",
  },
  {
    tier: "Tầng 3 (R3 / S3)",
    fibFormula: "PP ± 1,000 × (H − L)",
    classicFormula: "H + 2(PP − L) / L − 2(H − PP)",
    fibAdr: "1,01 ADR",
    classicAdr: "1,52 ADR",
    meaning: "Trần mở rộng đúng 100% biên độ phiên trước. Classic R3 giãn tới 1,52 ADR nên thường nằm ngoài tầm giá.",
  },
];

const CANDLE_GEOMETRY_ROWS = [
  {
    prevDayType: "Ngày Cân bằng (Doji / Range, C ≈ Mid)",
    ppPosition: "PP ≈ 50% biên độ hôm qua",
    r1s1Position: "R1 = L + 88,2% R, S1 = L + 11,8% R (nằm trong PDH/PDL)",
    r2s2Position: "R2 = H + 11,8% R, S2 = L − 11,8% R (quét nhẹ ngoài PDH/PDL)",
    tradingRead: "Lưới đối xứng hai bên. Nếu phiên trước đã giãn rộng, R2/S2 dễ là vùng quét thanh khoản.",
  },
  {
    prevDayType: "Ngày Tăng mạnh (Trend Bull, C ≈ H)",
    ppPosition: "PP ≈ L + 66,7% R (vùng hồi 1/3 từ đỉnh)",
    r1s1Position: "R1 ≈ H + 4,9% R (sát đỉnh cũ), S1 ≈ L + 28,5% R (vùng Discount)",
    r2s2Position: "R2 ≈ H + 28,5% R, S2 ≈ L + 4,9% R (sát đáy cũ PDL)",
    tradingRead: "Cả lưới dịch lên theo xu hướng. PP đỡ nhịp hồi nông, còn S1 rơi vào vùng Discount/OTE (~71,5% sóng tăng).",
  },
  {
    prevDayType: "Ngày Giảm mạnh (Trend Bear, C ≈ L)",
    ppPosition: "PP ≈ L + 33,3% R (vùng hồi 1/3 từ đáy)",
    r1s1Position: "S1 ≈ L − 4,9% R (sát đáy cũ), R1 ≈ L + 71,5% R (vùng Premium)",
    r2s2Position: "S2 ≈ L − 28,5% R, R2 ≈ H − 4,9% R (sát đỉnh cũ PDH)",
    tradingRead: "Cả lưới dịch xuống theo lực bán. Nhịp hồi về PP hoặc R1 (Premium) mới hợp để canh bán tiếp diễn, thay vì bắt đáy ở S1.",
  },
];

const MULTI_ASSET_ROWS = [
  {
    asset: "XAUUSD (3.106 ngày, 2015–2026)",
    touchPP: "74,5%",
    touch1: "88,8%",
    touch2: "66,2%",
    touch3: "36,1%",
    openBias: "Open > PP: 64,8% đóng > PP",
    regimeFlip: "Nén: 67,4% tới R3/S3, Giãn: 59,4% kẹt [S2, R2]",
  },
  {
    asset: "EURUSD (1.378 ngày, 2021–2026)",
    touchPP: "74,8%",
    touch1: "86,3%",
    touch2: "65,4%",
    touch3: "34,7%",
    openBias: "Open < PP: 64,9% đóng < PP",
    regimeFlip: "Nén: 68,6% tới R3/S3, Giãn: 58,7% kẹt [S2, R2]",
  },
  {
    asset: "NAS100 (1.359 ngày, 2022–2026)",
    touchPP: "68,7%",
    touch1: "87,5%",
    touch2: "66,7%",
    touch3: "39,4%",
    openBias: "Open > PP: 68,5% đóng > PP",
    regimeFlip: "Nén: 74,1% tới R3/S3, Giãn: 60,3% kẹt [S2, R2]",
  },
  {
    asset: "BTCUSD (4.948 ngày, 2013–2026)",
    touchPP: "78,5%",
    touch1: "85,7%",
    touch2: "62,4%",
    touch3: "37,1%",
    openBias: "Open > PP: 64,0% đóng > PP",
    regimeFlip: "Nén: 59,4% tới R3/S3, Giãn: 60,3% kẹt [S2, R2]",
  },
];

const DECISION_FLOW_MERMAID = `flowchart TD
  A["Mở phiên mới: Tính PrevRange = H − L và tỷ lệ PrevRange / ADR(20)"] --> B{"Tỷ lệ biến động phiên trước?"}
  B -->|"< 0,70 (Ngày Nén / Inside Day)"| C["CHẾ ĐỘ BREAKOUT & EXPANSION"]
  B -->|"0,70 – 1,30 (Ngày Chuẩn)"| D["CHẾ ĐỘ CHỌN LỌC HỢP LƯU"]
  B -->|"> 1,30 (Ngày Giãn mạnh / Sau tin)"| E["CHẾ ĐỘ MEAN REVERSION (FADE)"]

  C --> C1["Cấm đánh ngược ở R1/S1 (97,7% bị xuyên)"]
  C1 --> C2["Đợi phá dứt khoát R1/S1 theo hướng Open vs PP"]
  C2 --> C3["Vào lệnh khi Retest R1/S1 hoặc FVG, Mục tiêu R2 → R3"]

  D --> D1["Chỉ đánh khi PP hoặc R2/S2 trùng Weekly Pivot / PDH-PDL / OB"]
  D1 --> D2["Bắt buộc chờ xác nhận phá cấu trúc M15 (MSS/CHOCH)"]

  E --> E1["59,4% bị nhốt gọn trong [S2, R2], R3 chỉ 12,1%"]
  E1 --> E2["Chờ quét thanh khoản qua PDH/PDL chạm R2/S2 vào Killzone London/NY"]
  E2 --> E3["Nến đóng ngược vào trong biên → SL sau râu + đệm, TP về PP"]`;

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
    label: "XAUUSD, Ngày Nén",
    symbol: "XAUUSD",
    high: "2662.00",
    low: "2642.00",
    close: "2653.50",
    adr: "36.00",
    decimals: 2,
  },
  xau_normal: {
    label: "XAUUSD, Ngày Chuẩn",
    symbol: "XAUUSD",
    high: "2674.50",
    low: "2638.50",
    close: "2658.00",
    adr: "36.00",
    decimals: 2,
  },
  xau_expanded: {
    label: "XAUUSD, Ngày Giãn",
    symbol: "XAUUSD",
    high: "2698.00",
    low: "2640.00",
    close: "2666.00",
    adr: "36.00",
    decimals: 2,
  },
  nas_bull: {
    label: "NAS100, Trend Tăng",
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
      "Các mức giá đang cách nhau ở mức trung bình. Tránh đặt lệnh chạm mù tại R1/S1. Chỉ chú ý PP hoặc R2/S2 khi trùng Weekly Pivot, PDH/PDL hoặc Order Block và nến M15 đã xác nhận phá cấu trúc.";
    let trapWarning =
      "Đừng vào lệnh lửng giữa PP và R1/S1. Tỷ lệ R:R bị nén xấu, trong khi giá vẫn chạm R1/S1 khoảng 88% số phiên.";

    if (ratio < 0.7) {
      regimeTitle = "Regime Nén (< 0,70 ADR): Ưu tiên Breakout & Expansion";
      regimeBadge = "BREAKOUT / EXPANSION";
      regimeTone = "destructive";
      playbook =
        "Phiên trước nén hẹp nên các mức Fibonacci Pivot hôm nay nằm sát nhau. Dữ liệu 3.106 ngày cho thấy 90,9% phiên kiểu này phá qua R2/S2 và 67,4% chạm R3/S3. Đợi giá đóng cửa vượt R1/S1 theo chiều Open so với PP, rồi bắt nhịp Retest hướng tới R2 → R3 (hoặc S2 → S3).";
      trapWarning =
        "Đừng đánh ngược xu hướng (Fade) tại R1/S1 hoặc R2/S2 trong ngày Nén. Thói quen này làm tài khoản tụt dần theo thời gian.";
    } else if (ratio > 1.3) {
      regimeTitle = "Regime Giãn mạnh (> 1,30 ADR): Ưu tiên Mean Reversion (Fade)";
      regimeBadge = "MEAN REVERSION / FADE";
      regimeTone = "emerald";
      playbook =
        "Phiên trước vừa bung biến động lớn nên R2/S2 hôm nay giãn rất rộng. Trong bối cảnh này, 59,4% phiên bị giữ trong [S2, R2] và chỉ 12,1% chạm R3/S3. Canh nhịp quét thanh khoản qua PDH/PDL chạm R2/S2 vào Killzone London/NY, rồi đợi nến rút râu đóng ngược vào trong biên để đánh hồi về PP.";
      trapWarning =
        "Đợi nến H1 hoặc M15 đóng cửa xác nhận từ chối thay vì rải Limit mù. Ngày có tin CPI, FOMC hoặc NFP thì nên đứng ngoài.";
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
      topicLabel="Nghiên cứu Định lượng, Fibonacci Pivot Point"
      readTime="15 phút đọc"
    >
      <ArticleEpigraph
        kicker="Ghi chú Nghiên cứu Vi cấu trúc"
        quote="Khi một chỉ báo hay đúng nhưng bạn không giải thích được lý do, phần lớn nguyên nhân nằm ở hình học của biên độ phiên trước và cách mắt bạn tự nhớ lại những lần trúng."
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
        badge="Phần 1, Phản ứng và logic"
        title="Vì sao nến hay phản ứng sát Fibonacci Pivot dù nhìn qua không thấy logic?"
        subtitle="Tách phần ảo giác thị giác khỏi hình học biên độ và cụm lệnh đứng sau Fibonacci Pivot Point"
        icon={HelpCircleIcon}
      >
        <ArticleParagraph>
          Nhiều trader bật Fibonacci Pivot Point lên chart XAUUSD hay EURUSD rồi thấy cùng một chuyện khó chịu: nến cứ rút râu sát <code>R1</code>, bật lại ở <code>PP</code>, hoặc chững nhịp ngay <code>S2</code>. Thế nhưng khi tự hỏi vì sao phép nhân máy móc với <code>0,382</code> và <code>0,618</code> lại chặn được dòng tiền toàn cầu, bạn không tìm ra câu trả lời thuyết phục.
        </ArticleParagraph>

        <ArticleParagraph>
          Cảm giác ngờ vực đó hoàn toàn lành mạnh. Thị trường không chạy theo tỷ lệ vàng. Hiện tượng nến phản ứng sát các đường Pivot đến từ ba nguyên nhân cụ thể: bẫy nhận thức do lưới đường kẻ dày, hình học biên độ của phiên trước, và cụm lệnh chờ tụ quanh những mốc ai cũng thấy giống nhau.
        </ArticleParagraph>

        <ArticleSubheading badge="1.1" title="Ảo giác lưới 7 đường và bài kiểm tra Placebo" />
        <ArticleParagraph>
          Một bộ Fibonacci Pivot ngày vẽ sẵn 7 đường ngang từ <code>S3</code> đến <code>R3</code>, phủ 200% biên độ phiên trước quanh tâm <code>PP</code>. Hai đường liền kề chỉ cách nhau từ <code>0,236 × Range</code> đến <code>0,382 × Range</code>. Lưới dày như vậy nên đỉnh hay đáy trong ngày rất dễ rơi gần một đường nào đó.
        </ArticleParagraph>

        <ArticleParagraph>
          Để kiểm tra xem các hệ số Fibonacci có tác dụng riêng nào không, chúng tôi chạy một bài đối chứng (Placebo Test) trên <strong>46.239 nến H1 (2.050 ngày giao dịch từ 11/2018 đến 12/2026)</strong> của XAUUSD trong dữ liệu lịch sử Charterm. Chúng tôi đặt bộ tỷ lệ chuẩn <code>0,382 / 0,618 / 1,000</code> cạnh bộ số bịa <code>0,273 / 0,517 / 0,834</code> mà không phần mềm hay trader nào dùng:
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

        <ArticleCallout variant="warning" icon={ShieldAlertIcon} title="Kết luận từ bài kiểm tra Placebo">
          Trên 2.050 ngày H1 của Vàng, bộ số bịa <code>0,273 / 0,517 / 0,834</code> vẫn cho tỷ lệ rút râu đóng ngược (<code>50,9%–54,3%</code>) và tỷ lệ đỉnh/đáy ngày rơi trong vùng <code>±10% Range</code> (<code>59,1%</code>) ngang ngửa bộ Fibonacci thật (<code>50,0%–52,7%</code> và <code>51,5%</code>). Cứ kéo giá đi xa khỏi điểm cân bằng rồi đo xác suất giật ngược <code>0,2 × Range</code>, đường nào cũng tạo phản ứng khoảng 58%–62% nhờ nhịp hồi ngắn hạn.
        </ArticleCallout>

        <ArticleSubheading badge="1.2" title="Hình học biên độ ẩn trong công thức Pivot" />
        <ArticleParagraph>
          Nếu các con số bịa cũng cho phản ứng tương tự, vậy Fibonacci Pivot Point có còn giá trị gì không? <strong>Có.</strong> Bộ ba hệ số <code>0,382</code>, <code>0,618</code> và <code>1,000</code> đặt quanh điểm <code>PP</code> vô tình dựng lên một bản đồ khá sát với cấu trúc giá của phiên hôm trước:
        </ArticleParagraph>

        <ArticleList>
          <li>
            Tâm <code>PP</code> ước lượng nhanh vùng giá cân bằng (Value/VWAP). Viết lại <code>PP = (H + L + C) / 3</code> ta có <code>PP = Mid + (C − Mid) / 3</code>, tức trung điểm hôm qua dịch 1/3 về phía giá đóng cửa. Khi bạn thiếu Volume Profile hoặc sổ lệnh CME, <code>PP</code> là thước đo nhanh nhất cho vùng giá công bằng (Fair Value) phiên trước.
          </li>
          <li>
            Hành lang <code>[S1, R1]</code> có độ rộng gần sát Value Area. Khoảng cách từ <code>S1</code> lên <code>R1</code> là <code>0,382 × 2 = 76,4%</code> biên độ cũ, xấp xỉ mức chuẩn <code>68%–70%</code> của VAH/VAL. Trong 3.106 ngày XAUUSD, <code>R1</code> nằm gọn trong đỉnh hôm qua (<code>PDH</code>) ở <strong>83,1%</strong> số phiên.
          </li>
          <li>
            Biên <code>R2 / S2</code> rơi vào đúng vùng quét dừng lỗ ngoài đỉnh đáy cũ. Trên một phiên cân bằng (<code>PP ≈ Mid</code>), <code>PDH</code> cách <code>PP</code> <code>0,500 × Range</code>, còn <code>R2</code> cách <code>0,618 × Range</code>, nhô ngoài <code>PDH</code> đúng <code>11,8%</code> biên độ hôm qua. Thực nghiệm cho thấy <strong>87,3%</strong> ngày XAUUSD có <code>R2 &gt; PDH</code>. Khi giá xuyên đỉnh đáy hôm qua để quét stop của phe đánh biên rồi hụt lực, điểm quay đầu thường nằm quanh <code>R2/S2</code>.
          </li>
          <li>
            Biên <code>R3 / S3</code> đo đúng 1 lần biên độ ngày trước. Do <code>R3 = PP + 1,000 × Range</code>, khoảng cách từ tâm ra biên ngoài trung bình bằng <code>1,01 × ADR20</code> trên XAUUSD. Bạn dùng mốc này để biết giá đang chạy bình thường hay đã giãn quá đà.
          </li>
        </ArticleList>

        <ArticleSubheading badge="1.3" title="Điểm hội tụ chung (Schelling Point) trên sổ lệnh" />
        <ArticleParagraph>
          Trong lý thuyết trò chơi, khi nhiều người cần chọn cùng một mốc giá mà không bàn trước với nhau, họ thường chọn mốc ai cũng nhìn thấy giống hệt nhau (gọi là <em>Schelling Point</em>). Khác với Fibonacci Retracement vẽ tay (mỗi trader kéo một đỉnh đáy khác nhau nên ra 10 mức giá), Fibonacci Pivot Point chỉ tính từ đúng 3 con số <code>H</code>, <code>L</code>, <code>C</code> của nến ngày đã đóng.
        </ArticleParagraph>

        <ArticleParagraph>
          Chính vì giống nhau trên mọi phần mềm, nhiều bot hồi quy (mean-reversion algo) và trader trên TradingView/MT5 đều kê lệnh Limit hoặc chốt lời quanh <code>PP</code> và <code>R2/S2</code>. Khi cụm lệnh chờ dày đúng ở vùng quét thanh khoản ngoài <code>PDH/PDL</code>, lệnh thị trường va vào tường lệnh Limit tạo ra những cây nến rút râu sắc nét bạn hay gặp trên biểu đồ.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="giai-phau-toan-hoc-va-dia-ly-pdh-pdl"
        badge="Phần 2, Công thức và PDH/PDL"
        title="Công thức Fibonacci Pivot, so sánh Classic Floor và vị trí PDH/PDL"
        subtitle="Cách từng phép tính hoạt động và lý do Fibonacci Pivot hợp hơn với tài sản biên độ rộng như Vàng hay Nasdaq"
        icon={CompassIcon}
      >
        <ArticleSubheading badge="2.1" title="Công thức chuẩn và từng tầng giá" />
        <ArticleParagraph>
          Fibonacci Pivot Point lấy dữ liệu cố định của phiên đã đóng (Ngày cho đánh Intraday, Tuần cho Swing), gồm Giá cao nhất (<code>H</code>), Giá thấp nhất (<code>L</code>) và Giá đóng cửa (<code>C</code>). Sau khi tính biên độ <code>Range = H − L</code>, cả 7 đường giữ nguyên suốt phiên kế tiếp và không đổi (không repaint):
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

        <ArticleSubheading badge="2.2" title="Fibonacci Pivot khác Classic Floor thế nào khi đo theo ADR?" />
        <ArticleParagraph>
          Classic Pivot (Floor Trader Pivot) xuất phát từ sàn hô giá vật lý tại Chicago, dùng phép phản chiếu <code>R1 = 2×PP − L</code> và cộng nguyên biên độ <code>R2 = PP + (H − L)</code>. Trên các mã chạy mạnh như XAUUSD hay NAS100, sau một ngày ra tin CPI/FOMC biên độ lớn, các mức <code>R2</code> và <code>R3</code> của Classic bị đẩy ra quá xa so với tầm chạy bình thường.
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
          Trên 3.106 ngày XAUUSD, ba tầng <code>R1 / R2 / R3</code> của Fibonacci nằm gọn ở <code>0,39 / 0,62 / 1,01 ADR(20)</code>, còn Classic giãn tới <code>0,51 / 1,01 / 1,52 ADR(20)</code>. Nhờ có mốc trung gian <code>0,618</code>, Fibonacci Pivot lấp đúng khoảng trống ngay ngoài <code>PDH/PDL</code>, nơi Classic bỏ trống một quãng dài từ <code>R1</code> tới <code>R2</code>.
        </ArticleParagraph>

        <ArticleSubheading badge="2.3" title="Hình dạng nến hôm qua kéo lệch bản đồ hôm nay ra sao?" />
        <ArticleParagraph>
          Nhiều trader đọc <code>R1/S1</code> ngày nào cũng như nhau. Thực tế, vì công thức <code>PP</code> cộng thêm giá đóng cửa <code>C</code>, cả lưới 7 đường sẽ nghiêng về phía phe thắng phiên trước:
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
          quote="Sau một ngày tăng đóng sát đỉnh, Fibonacci Pivot không gợi ý bạn bán ở R1. Công thức kéo PP lên vùng hồi 1/3 và đặt S1 đúng vùng Discount sâu (~71,5% sóng tăng hôm qua) để bạn chờ mua khi giá hồi."
          context="Quy tắc dịch chuyển trọng tâm theo giá đóng cửa"
        />
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="thuc-nghiem-10791-ngay-va-bi-mat-regime-bien-dong"
        badge="Phần 3, Dữ liệu 4 tài sản"
        title="Kiểm chứng 10.791 ngày trên 4 tài sản theo biên độ Nén và Giãn"
        subtitle="Dùng một cách đánh cho mọi ngày rất dễ thua; bộ lọc biên độ phiên trước đảo ngược hẳn xác suất chạm mức"
        icon={BarChart3Icon}
      >
        <ArticleSubheading badge="3.1" title="Xác suất chạm mức trên Vàng, Forex, chỉ số Mỹ và Bitcoin" />
        <ArticleParagraph>
          Chúng tôi quét dữ liệu nến ngày (D1) trong Charterm SQLite gồm <strong>10.791 ngày giao dịch</strong> trên bốn thị trường: XAUUSD (3.106 ngày), EURUSD (1.378 ngày), NAS100 (1.359 ngày) và BTCUSD (4.948 ngày). Kết quả khá đồng đều giữa bốn tài sản khác nhau:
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
            Giá quay về chạm lại <code>PP</code> ở <code>68,7%</code> (NAS100) đến <code>78,5%</code> (BTCUSD) số phiên. Khi phiên sáng đẩy giá rời xa <code>PP</code> mà chưa chạm, <code>PP</code> là mục tiêu chốt lời dễ đạt cho lệnh đánh hồi.
          </li>
          <li>
            Có tới 86%–89% số ngày giá xuyên qua <code>R1</code> hoặc <code>S1</code>. Cố bán chặn đầu hay mua bắt đáy ở hai mốc này là cách mất tiền phổ biến nhất với Pivot.
          </li>
          <li>
            Vị trí mở cửa so với <code>PP</code> cho thiên hướng khá rõ. Trên NAS100, ngày mở cửa trên <code>PP</code> có <code>68,5%</code> đóng cửa vẫn nằm trên <code>PP</code> (XAUUSD đạt <code>64,8%</code>; EURUSD chiều giảm <code>Open &lt; PP → Close &lt; PP</code> đạt <code>64,9%</code>).
          </li>
        </ArticleList>

        <ArticleSubheading badge="3.2" title="Biên độ phiên trước quyết định nên đánh Fade hay Breakout" />
        <ArticleParagraph>
          Nhiều bài hướng dẫn Pivot bỏ qua đúng chi tiết quan trọng này. Công thức nhân trực tiếp với biên độ hôm qua (<code>H − L</code>), nên lưới Pivot hôm nay rộng hay hẹp tùy thuộc vào việc hôm qua yên ắng hay bung tin. Biến động lại thường quay về mức trung bình: ngày nén hẹp hay dẫn sang ngày bùng nổ, còn ngày bung quá mạnh hay dẫn sang ngày co hẹp tích lũy.
        </ArticleParagraph>

        <div className="my-5">
          <FibonacciPivotRegimeTouchChart />
        </div>

        <ArticleParagraph>
          Trên biểu đồ 3.106 ngày XAUUSD phía trên, hai nhóm ngày tách nhau rất rõ:
        </ArticleParagraph>
        <ArticleList>
          <li>
            Sau phiên Nén (<code>PrevRange &lt; 0,70 × ADR20</code>), các mức Pivot hôm nay dính sát quanh giá mở cửa. Có <strong>97,7%</strong> ngày chạm <code>R1/S1</code>, <strong>90,9%</strong> xuyên qua <code>R2/S2</code> và <strong>67,4%</strong> đi thẳng tới <code>R3/S3</code> (NAS100 đạt <strong>74,1%</strong>). Chỉ <code>9,1%</code> số ngày nằm yên trong <code>[S2, R2]</code>.
          </li>
          <li>
            Sau phiên Giãn mạnh (<code>PrevRange &gt; 1,30 × ADR20</code>), các mức Pivot giãn rộng hẳn. Khi đó <strong>59,4%</strong> số ngày nằm gọn trong <code>[S2, R2]</code> (NAS100 và BTCUSD đều <code>60,3%</code>), và tỷ lệ giá chạy tới <code>R3/S3</code> tụt xuống còn <strong>10,0%–12,1%</strong>.
          </li>
        </ArticleList>

        <ArticleSubheading badge="3.3" title="Kiểm chứng 46.239 nến H1 XAUUSD: chạm mù lỗ bao nhiêu?" />
        <ArticleParagraph>
          Chúng tôi chạy thử 4 quy tắc cơ học trên 2.050 ngày H1 của XAUUSD (2018–2026) và đóng toàn bộ lệnh vào cuối ngày nếu chưa chạm SL hoặc TP:
        </ArticleParagraph>

        <div className="my-5">
          <FibonacciPivotPlaceboAndBacktestChart />
        </div>

        <ArticleCallout variant="info" icon={ActivityIcon} title="Bài học từ 8 năm dữ liệu H1 XAUUSD">
          Đặt Limit chặn đầu mù tại <code>R1/S1</code> (<code>-74,9R</code>, PF <code>0,93</code>) hay <code>R2/S2</code> (<code>-37,7R</code>, PF <code>0,94</code>) đều cho kỳ vọng âm về dài hạn. Đánh ngược ở <code>R3/S3</code> còn tệ hơn (<code>-12,9R</code>, PF <code>0,66</code>) vì giá chạy tới đó thường rơi vào Trend Day mạnh. Khi thêm đúng 3 điều kiện: (1) <code>PrevRange ≥ 1,0 × ADR20</code>, (2) vào giờ London/NY (<code>07:00–17:00 UTC</code>), và (3) đợi nến H1 quét qua <code>R2/S2</code> rồi đóng rút ngược vào trong, kết quả đổi từ âm sang dương (<strong>109 lệnh, PF 1,24, kỳ vọng +0,108R/lệnh, tổng +11,8R</strong>) ngay cả khi chưa tinh chỉnh điểm vào trên M15 hay ghép cấu trúc SMC.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="ba-chien-thuat-thuc-chien-voi-fibonacci-pivot"
        badge="Phần 4, 3 cách giao dịch"
        title="3 cách dùng Fibonacci Pivot như bản đồ bối cảnh"
        subtitle="Gắn các mức Pivot với biên độ Nén/Giãn, Killzone và hành động giá thay vì coi đường kẻ là tường bê tông"
        icon={TargetIcon}
      >
        <ArticleParagraph>
          Bạn nên dùng Fibonacci Pivot để đọc bối cảnh và đo khoảng cách biến động. Đừng bấm lệnh chỉ vì giá vừa chạm một đường kẻ. Trước khi mở lệnh, hãy đi qua cây quyết định 3 nhánh dưới đây:
        </ArticleParagraph>

        <div className="my-5">
          <MermaidDiagram
            chart={DECISION_FLOW_MERMAID}
            title="Cây quyết định 3 chế độ giao dịch với Fibonacci Pivot Point"
          />
        </div>

        <ArticleSubheading badge="4.1" title="Setup 1: Fade tại R2/S2 sau phiên Giãn rộng (≥ 1,0 ADR)" />
        <ArticleParagraph>
          Setup này gom cùng lúc ba lợi thế: biến động có xu hướng thu hẹp sau ngày giãn rộng, vị trí quét dừng lỗ nằm ngay ngoài <code>PDH/PDL</code> (<code>87,3%</code> số ngày <code>R2 &gt; PDH</code>) và giá hay quay về <code>PP</code>.
        </ArticleParagraph>
        <ArticleList ordered>
          <li>
            Kiểm tra bối cảnh trước tiên. Biên độ ngày hôm qua phải đạt ít nhất <code>1,0 × ADR(20)</code> (đẹp nhất trên <code>1,3 × ADR(20)</code>) và trong ngày không có tin đỏ như CPI, NFP hay FOMC.
          </li>
          <li>
            Đợi giá vào phiên London hoặc đầu phiên New York quét qua <code>PDH</code> chạm vùng <code>R2</code> (canh bán), hoặc quét qua <code>PDL</code> chạm <code>S2</code> (canh mua).
          </li>
          <li>
            Bỏ thói quen đặt Limit mù. Chờ nến M15 hoặc H1 rút râu đóng lại bên trong biên <code>R2/S2</code>; đẹp hơn nữa là có nhịp phá cấu trúc nhỏ (MSS/CHOCH) trên M5–M15.
          </li>
          <li>
            Đặt SL sau đỉnh hoặc đáy râu quét, cộng thêm đệm <code>0,05–0,10 × PrevRange</code> để tránh bị quét sát vạch <code>R2</code>. Chốt 50% tại <code>R1/S1</code> rồi dời hòa vốn, phần còn lại hướng về <code>PP</code>. Chỉ vào khi R:R đạt ít nhất <code>2,0 : 1</code>.
          </li>
        </ArticleList>

        <ArticleSubheading badge="4.2" title="Setup 2: Breakout và Retest R1/S1 sau phiên Nén (< 0,70 ADR)" />
        <ArticleParagraph>
          Ở những ngày sau phiên Nén (Inside Day, biên độ hôm qua dưới <code>0,70 × ADR20</code>), dữ liệu H1 ở Phần 3 vẫn cho thấy mua đuổi ngay khi nến H1 đóng vượt <code>R1/S1</code> có kỳ vọng hơi âm (<code>-0,036R</code>). Nguyên nhân là bạn phải đặt SL khá xa về tận <code>PP</code>, trong khi giá hay hồi lại kiểm định mốc vừa phá trước khi đi tiếp.
        </ArticleParagraph>
        <ArticleList ordered>
          <li>
            Chọn hướng theo vị trí mở cửa so với <code>PP</code> (<code>Open &gt; PP</code> ưu tiên mua; <code>Open &lt; PP</code> ưu tiên bán) và đồng pha với xu hướng H4.
          </li>
          <li>
            Chờ một nến M15/H1 thân đặc (đóng gần cực trị, ít râu cản) phá dứt khoát qua <code>R1</code> hoặc <code>S1</code> và để lại khoảng trống giá (FVG).
          </li>
          <li>
            Đừng đuổi theo cây nến phá vỡ. Bạn canh vào khi giá hồi về kiểm định lại đúng đường <code>R1/S1</code> vừa phá (giờ đổi vai trò hỗ trợ/kháng cự) hoặc vùng FVG nằm ngay sau mốc đó.
          </li>
          <li>
            Do xác suất chạm <code>R2/S2</code> là <code>90,9%</code> và tới <code>R3/S3</code> lên tới <code>67,4%–74,1%</code>, đặt TP1 tại <code>R2/S2</code> và giữ phần còn lại nhắm tới <code>R3/S3</code> thay vì chốt sớm.
          </li>
        </ArticleList>

        <ArticleSubheading badge="4.3" title="Setup 3: Lọc vùng hợp lưu đa khung (Weekly + Daily + cấu trúc giá)" />
        <ArticleParagraph>
          Để không bị rối bởi lưới 7 đường, hãy loại bớt các đường đứng lẻ loi và chỉ giữ lại <strong>2 vùng giao cắt mạnh nhất trong ngày</strong>:
        </ArticleParagraph>
        <ArticleList>
          <li>
            Chú ý nơi <code>Daily R2</code> trùng sát <code>Weekly PP</code> hoặc <code>Weekly R1</code>. Lúc đó cả trader trong ngày lẫn trader swing đều theo dõi chung một vùng giá, nên xác suất phản ứng cao hơn đường Daily đứng một mình.
          </li>
          <li>
            Sau một ngày tăng đóng sát đỉnh (<code>Close</code> nằm trong 25% trên cùng của biên độ), đường <code>Daily PP</code> nằm ngay vùng hồi 1/3. Nếu mốc <code>PP</code> trùng thêm Order Block hoặc FVG trên H1/M15, bạn có điểm tiếp diễn xu hướng với tỷ lệ R:R đẹp.
          </li>
          <li>
            Luôn coi mỗi mức Fibonacci Pivot là một vùng rộng <code>±0,05 × PrevRange</code> (khoảng 1,5 đến 3 USD trên Vàng), đừng kẻ một vạch mảnh. Như vậy bạn sẽ không bỏ lỡ lệnh đẹp chỉ vì thiếu 0,5 USD, cũng không cắt non khi râu nến chọc lố 1–2 USD rồi rút về.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="bo-tinh-fibonacci-pivot-va-chan-doan-regime"
        badge="Phần 5, Bộ tính tương tác"
        title="Bộ tính Fibonacci Pivot Point và nhận diện trạng thái biến động"
        subtitle="Nhập High, Low, Close phiên vừa đóng cùng ADR(20) để ra 7 mức giá và chế độ đánh trong 5 giây"
        icon={CalculatorIcon}
      >
        <ArticleSubheading badge="5.1" title="Tính tọa độ và phân loại trạng thái phiên" />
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
                    {calc.regimeBadge}, {calc.ratio.toFixed(2)}× ADR
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">{calc.playbook}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-border/60">
                  <div className="rounded-lg border border-border/60 bg-background/60 p-2.5">
                    <div className="text-[11px] font-mono uppercase text-muted-foreground">
                      Địa lý so với PDH / PDL
                    </div>
                    <div className="mt-1 text-xs leading-relaxed font-medium">
                      PrevRange = {fmt(calc.range)}, R1 {calc.r1InsidePdh ? "nằm trong" : "vượt trên"} PDH, R2{" "}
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
                    <div className="text-micro font-mono uppercase text-muted-foreground">{lvl.label}</div>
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
        badge="Phần 6, Lỗi thường gặp & Checklist"
        title="5 lỗi thường gặp khi dùng Pivot và checklist 60 giây trước phiên"
        subtitle="Tránh sai múi giờ đóng nến, vẽ quá nhiều đường và thói quen chặn đầu xu hướng"
        icon={ShieldAlertIcon}
      >
        <ArticleSubheading badge="6.1" title="5 lỗi khiến trader dùng Fibonacci Pivot vẫn thua đều" />
        <ArticleList ordered>
          <li>
            Đừng đặt Limit mù tại <code>R1</code> hoặc <code>S1</code>. Trên cả 4 tài sản (Vàng, EURUSD, NAS100, BTCUSD), giá chạm và xuyên <code>R1/S1</code> ở <code>85,7%–88,8%</code> số ngày. Backtest 8 năm XAUUSD H1 cho thấy Fade mù ở <code>R1/S1</code> lỗ nặng nhất (<code>-74,9R</code>). Dùng <code>R1/S1</code> để xác nhận phá vỡ hoặc chốt lời một phần, đừng chặn đầu.
          </li>
          <li>
            Tránh bắt đỉnh hay đáy tại <code>R3/S3</code> vì nghĩ giá đã đi xa. Dữ liệu cho thấy cản tàu ở <code>R3/S3</code> có Profit Factor tệ nhất (<code>0,66</code>, winrate <code>35,7%</code>). Khi giá đủ lực tới <code>R3/S3</code>, phần lớn đó là ngày tin vĩ mô hoặc Trend Day.
          </li>
          <li>
            Kiểm tra múi giờ đóng nến D1 giữa sàn Forex/CFD và chuẩn New York. Fibonacci Pivot phụ thuộc vào <code>H, L, C</code> lúc chốt ngày. Thị trường liên ngân hàng Forex và Vàng chốt nến lúc <strong>17:00 giờ New York (04:00 sáng VN mùa hè / 05:00 sáng VN mùa đông)</strong>, khớp máy chủ GMT+2/+3. Nếu dùng sàn chốt theo UTC 00:00 (07:00 sáng VN), cả bộ <code>PP, R1–R3, S1–S3</code> sẽ lệch khỏi bản đồ đa số đang xem. Riêng Crypto 24/7 luôn tính theo UTC 00:00.
          </li>
          <li>
            Không bật cùng lúc Daily, Weekly và Monthly Pivot. Nhét 21 đường ngang lên chart M15 khiến giá đi đâu cũng vướng cản, dễ tê liệt phân tích hoặc viện cớ cho lệnh thua. Chỉ bật <strong>Daily Pivot</strong> và đánh dấu tay tối đa 1–2 đường <strong>Weekly Pivot</strong> gần giá nhất.
          </li>
          <li>
            Đừng ép dùng Pivot thứ Sáu khi thứ Hai mở Gap lớn. Nếu Gap đầu tuần vượt <code>0,5 × ADR</code> do tin cuối tuần, bộ Pivot từ nến thứ Sáu bị bỏ xa và mất liên kết với phiên hiện tại. Ngày đó hãy đọc Opening Range trong phiên thay vì dựa vào Pivot cũ.
          </li>
        </ArticleList>

        <ArticleSubheading badge="6.2" title="Checklist 60 giây trước phiên giao dịch" />
        <ArticleCallout variant="success" icon={CheckCircle2Icon} title="5 bước kiểm tra nhanh trước khi bấm lệnh với Fibonacci Pivot">
          <ArticleList ordered>
            <li>
              Tính <code>PrevRange / ADR(20)</code> để chọn chế độ phiên. Dưới <code>0,70</code> chỉ canh Breakout + Retest; trên <code>1,30</code> canh Fade <code>R2/S2</code> về <code>PP</code>; ở giữa chỉ đánh khi hợp lưu rõ.
            </li>
            <li>
              Xem giá mở cửa đang ở trên hay dưới <code>PP</code>, đồng thời kiểm tra <code>R1/S1</code> và <code>R2/S2</code> nằm trong hay ngoài <code>PDH/PDL</code>.
            </li>
            <li>
              Gạch bớt 5 đường nhiễu, giữ đúng 2 vùng trọng tâm. Khoanh vùng rộng <code>±0,05 × PrevRange</code> quanh mốc hợp lưu cao nhất (ví dụ <code>R2</code> ngoài <code>PDH</code> hoặc <code>PP</code> trùng FVG/Weekly Pivot).
            </li>
            <li>
              Chờ đúng giờ London hoặc New York và đợi nến đóng xác nhận (rút râu đóng ngược vào biên cho lệnh Fade, hoặc nến đặc kèm Retest cho lệnh Breakout).
            </li>
            <li>
              Giữ khối lượng cố định <code>0,25%–0,50%</code> tài khoản. Đặt SL sau râu quét kèm đệm biến động và chỉ vào lệnh khi mục tiêu (<code>PP</code> hoặc <code>R2/R3</code>) cho R:R tối thiểu <code>2,0 : 1</code>.
            </li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
