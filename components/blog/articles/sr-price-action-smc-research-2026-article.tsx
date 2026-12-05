"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BookOpenIcon,
  LayersIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleDivider,
  ArticleEpigraph,
  ArticleImage,
  ArticleList,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { ExecutionModelKillzoneChart } from "../diagrams/charts/execution-model-killzone-chart";
import { OrderBookSrSmcMechanicsChart } from "../diagrams/charts/order-book-sr-smc-mechanics-chart";
import { StrategyFamilyExpectancyChart } from "../diagrams/charts/strategy-family-expectancy-chart";
import { LatexMath } from "../diagrams/latex-math";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "giai-ma-bat-dong-ngon-ngu-vi-mo-so-lenh",
    label: "Giải mã bất đồng ngôn ngữ: S/R, Price Action và SMC dưới góc nhìn sổ lệnh",
    icon: LayersIcon,
    cat: "Phần 1 · Vi mô sổ lệnh",
  },
  {
    id: "bang-chung-hoc-thuat-osler-kavajecz-lo",
    label: "Bằng chứng học thuật: Osler (2003), Kavajecz–Odders-White (2004) & Lo–Mamaysky–Wang",
    icon: BookOpenIcon,
    cat: "Phần 2 · Bằng chứng học thuật",
  },
  {
    id: "so-sanh-giai-phau-ba-truong-phai",
    label: "Giải phẫu 3 trường phái: Ma trận 8 trục & Cơ chế tạo lợi thế thực sự",
    icon: ScaleIcon,
    cat: "Phần 3 · So sánh giải phẫu",
  },
  {
    id: "kiem-chung-thuc-nghiem-bon-tai-san",
    label: "Kiểm chứng thực nghiệm trên XAUUSD, EURUSD, GBPUSD & BTCUSD (M15/H1)",
    icon: ActivityIcon,
    cat: "Phần 4 · Dữ liệu Backtest",
  },
  {
    id: "nam-diem-mu-chet-nguoi-va-bay-giao-thoa",
    label: "5 điểm mù chết người khiến trader thua lỗ ở cả 3 trường phái",
    icon: AlertTriangleIcon,
    cat: "Phần 5 · Điểm mù & Bẫy giá",
  },
  {
    id: "phong-thi-nghiem-hop-nhat-sr-pa-smc",
    label: "Phòng thí nghiệm tương tác: Chẩn đoán chiến thuật theo Regime & Tài sản",
    icon: SlidersIcon,
    cat: "Phần 6 · Phòng thí nghiệm",
  },
  {
    id: "khung-hop-nhat-bon-tang-va-quy-tac-thuc-thi",
    label: "Khung hợp nhất 4 tầng: Biến S/R × SMC × Price Action thành 1 phễu quyết định",
    icon: ShieldCheckIcon,
    cat: "Phần 7 · Khung hợp nhất",
  },
];

const KPI_CARDS = [
  {
    value: "3 độ phân giải",
    label: "S/R chỉ ra Ở ĐÂU có lệnh chờ; SMC giải thích AI QUÉT AI; PA xác nhận PHẢN ỨNG NGAY TẠI BỜ",
  },
  {
    value: "+0,45R · PF 1,82",
    label: "Breakout Retest trên XAUUSD (M15/H1) khi khớp Limit CE trong Killzone (33 lệnh · WR 48,5%)",
  },
  {
    value: "-0,52R vs +0,19R",
    label: "Chênh lệch giữa Sweep đơn lẻ thiếu POI (-0,52R) và chuỗi SMC 'A' đầy đủ (+0,19R) trên XAUUSD",
  },
  {
    value: "13,13% → 5,58%",
    label: "Mức sụt giảm Max Drawdown trên XAUUSD khi chuyển từ Confirmation (24h) sang Limit CE + Killzone",
  },
];

const ANATOMY_COMPARISON = [
  {
    axis: "Đơn vị cơ bản",
    sr: "Vùng giá ngang (Swing High/Low, PDH/PDL, số tròn .00/.50)",
    pa: "Cây nến chuẩn hóa theo ATR (Pinbar, Engulfing, Inside Bar, Displacement)",
    smc: "Cấu trúc thanh khoản & mất cân bằng (BSL/SSL, Sweep, MSS, OB, FVG CE 50%)",
  },
  {
    axis: "Câu hỏi trả lời",
    sr: "Ở ĐÂU đám đông tập trung lệnh giới hạn (Limit Orders)?",
    pa: "TẠI ĐÂY phe nào đang hấp thụ hay áp đảo phe kia ngay lúc đóng nến?",
    smc: "AI ĐANG DẪN DỤ thanh khoản và vùng giá nào còn dư lệnh chưa khớp?",
  },
  {
    axis: "Cơ chế lợi thế",
    sr: "Độ sâu sổ lệnh (Kavajecz & Odders-White) & chuyển đổi cực (Polarity Flip)",
    pa: "Đọc xung lực thực thời không trễ (Lo, Mamaysky & Wang) kết hợp lọc ATR",
    smc: "Khai thác cụm Stop-Loss sau S/R (Osler) và tái định giá về vùng Equilibrium/OTE",
  },
  {
    axis: "Điểm vào lệnh",
    sr: "Chạm biên vùng (Range Fade) hoặc Retest sau phá vỡ (Breakout Retest)",
    pa: "Đóng nến xác nhận (Confirmation) sau khi hồi về cấu trúc thuận sóng",
    smc: "Limit tại FVG CE 50% / OB Mean Threshold sau Sweep + Displacement MSS",
  },
  {
    axis: "Vị trí Stop Loss",
    sr: "Hay bị đặt sát mép S/R (+0,10 ATR) nên dễ dính quét râu nến",
    pa: "Sau đuôi nến tín hiệu hoặc đỉnh/đáy swing gần nhất + đệm ATR",
    smc: "Ngoài đỉnh/đáy Sweep hoặc mép ngoài OB + đệm ATR và spread Bid/Ask",
  },
  {
    axis: "Regime tỏa sáng",
    sr: "Breakout có xung lực > 1,2× ATR hoặc biên đi ngang ổn định",
    pa: "Thị trường có xu hướng rõ ràng đồng pha đa khung (HTF + LTF)",
    smc: "Phiên London/NY Killzone trên XAUUSD & FX có thanh khoản tập trung",
  },
  {
    axis: "Điểm gãy điển hình",
    sr: "Vẽ đường kẻ 1px, bắt đỉnh/đáy ngược sóng mạnh, mua đuổi Breakout rỗng",
    pa: "Giao dịch nến đẹp giữa vùng 'đồng không mông quạnh' (109 lệnh lỗ -0,07R)",
    smc: "Vẽ quá nhiều FVG/OB cũ > 20 nến; bắt đáy ngay khi thấy Sweep mà thiếu MSS",
  },
  {
    axis: "Chi phí nhận thức",
    sr: "Thấp (2–3 vùng ngang) — dễ giữ dưới ngưỡng 4 khối trí nhớ",
    pa: "Trung bình — cần đo tương quan thân/bóng nến so với ATR14",
    smc: "Cao nhất — dễ quá tải 8–10 lớp nếu không khóa trần thời gian & độ tươi POI",
  },
];

const EMPIRICAL_CROSS_ASSET = [
  {
    asset: "XAUUSD",
    breakoutRetest: "+0,28R (PF 1,44 · WR 40,9% · 22 lệnh)",
    trendPullback: "-0,07R (PF 0,90 · WR 30,3% · 109 lệnh)",
    sweepOnly: "-0,52R (PF 0,41 · WR 14,3% · 21 lệnh)",
    smcSequence: "+0,19R (PF 1,29 · WR 41,0% · 39 lệnh)",
  },
  {
    asset: "EURUSD",
    breakoutRetest: "+0,04R (PF 1,04 · WR 40,9% · 22 lệnh)",
    trendPullback: "-0,09R (PF 0,86 · WR 34,8% · 92 lệnh)",
    sweepOnly: "+0,05R (PF 1,06 · WR 42,9% · 21 lệnh)",
    smcSequence: "-0,13R (PF 0,81 · WR 33,3% · 33 lệnh)",
  },
  {
    asset: "GBPUSD",
    breakoutRetest: "+0,15R (PF 1,22 · WR 40,0% · 15 lệnh)",
    trendPullback: "-0,18R (PF 0,76 · WR 30,0% · 80 lệnh)",
    sweepOnly: "-0,48R (PF 0,46 · WR 27,3% · 11 lệnh)",
    smcSequence: "+0,14R (PF 1,18 · WR 38,1% · 21 lệnh)",
  },
  {
    asset: "BTCUSD",
    breakoutRetest: "-0,19R (PF 0,74 · WR 26,9% · 26 lệnh)",
    trendPullback: "-0,09R (PF 0,84 · WR 30,9% · 68 lệnh)",
    sweepOnly: "-0,48R (PF 0,44 · WR 15,4% · 26 lệnh)",
    smcSequence: "+0,13R (PF 1,18 · WR 36,4% · 22 lệnh)",
  },
];

const MICROSTRUCTURE_FLOW_DIAGRAM = `flowchart LR
  A["Vùng S/R & Số tròn<br/>(Limit Orders dày đặc)"] --> B{"Kiểm tra Áp lực<br/>tại +0,25 đến +0,50 ATR"}
  B -- "Hấp thụ cụm Stop-Loss<br/>& Rút chân đóng ngược vào trong" --> C["SMC Sweep + MSS<br/>(Để lại FVG / OB tươi)"]
  B -- "Nến đóng dứt khoát ngoài biên<br/>Range > 1,2× ATR" --> D["S/R Breakout + Polarity Flip<br/>(Kháng cự hóa Hỗ trợ)"]
  C --> E["Price Action Trigger<br/>Pinbar / Reclaim tại CE 50%"]
  D --> F["Price Action Trigger<br/>Retest / Limit CE tại biên vừa phá"]
  E --> G["Thực thi có số<br/>R:R ≥ 2,0 · Risk ≤ 0,5%"]
  F --> G`;

type MarketRegime = "trending" | "ranging" | "sweep_reversal";
type ResearchAsset = "XAUUSD" | "FX_MAJORS" | "BTCUSD";
type SchoolLens = "sr_only" | "pa_only" | "smc_only" | "unified_4layer";

interface LabPrescription {
  primarySetup: string;
  executionModel: string;
  killzoneRule: string;
  slPlacement: string;
  expectancyNote: string;
  failureWarning: string;
  tone: "positive" | "warning" | "destructive";
}

function diagnoseStrategy(
  regime: MarketRegime,
  asset: ResearchAsset,
  lens: SchoolLens,
): LabPrescription {
  if (lens === "pa_only") {
    return {
      primarySetup: regime === "trending" ? "Trend Pullback (cảnh báo tần suất cao)" : "Thiếu bộ lọc vị trí S/R",
      executionModel: "Confirmation (đóng nến)",
      killzoneRule: asset === "BTCUSD" ? "Chạy 24/7, tránh tin CPI/FOMC Mỹ" : "Bắt buộc lọc London/NY Killzone để giảm nhiễu phiên Á",
      slPlacement: "Sau đuôi nến tín hiệu + 0,30 ATR (rất dễ dính quét nếu nến nằm giữa vùng trống)",
      expectancyNote: "Thực nghiệm Charterm: Trend Pullback đơn lẻ tạo 68–109 lệnh/5.000 nến nhưng âm từ -0,07R đến -0,18R trên cả 4 tài sản.",
      failureWarning: "Bẫy lớn nhất: Giao dịch mẫu hình nến đẹp (Pinbar/Engulfing) khi không tựa vào vùng S/R HTF hay thanh khoản bị quét.",
      tone: "destructive",
    };
  }

  if (lens === "sr_only") {
    if (regime === "trending") {
      return {
        primarySetup: "Breakout & Retest (Polarity Flip)",
        executionModel: asset === "XAUUSD" ? "Limit CE / Retest tại biên vừa phá" : "Retest biên vừa phá",
        killzoneRule: asset === "BTCUSD" ? "Cẩn trọng: Breakout Retest trên BTCUSD (-0,19R) hay bị quét hai đầu" : "Ưu tiên Killzone London/NY khi nến phá vỡ có Range > 1,2× ATR",
        slPlacement: "Sau mép trong vùng S/R vừa phá + 1,10 ATR (tránh đặt sát 1px ngay mép vùng)",
        expectancyNote: "Trên XAUUSD M15/H1, Breakout Retest + Limit CE + Killzone đạt +0,45R (PF 1,82 · WR 48,5%).",
        failureWarning: "Bẫy lớn nhất: Mua/bán đuổi ngay cây nến phá vỡ đầu tiên hoặc đặt SL ngay sau đường kẻ 1px bị stop-run +0,25 ATR quét sạch.",
        tone: asset === "BTCUSD" ? "warning" : "positive",
      };
    }
    return {
      primarySetup: regime === "ranging" ? "Range Fade (khi HTF đi ngang rõ)" : "False Breakout (nếu đã phá vỡ thất bại)",
      executionModel: "Confirmation tại biên sau khi xác nhận từ chối giá",
      killzoneRule: asset === "BTCUSD" ? "Theo dõi Funding/OI; tránh giờ giao mùa phiên Mỹ" : "Tránh fade ngược biên ngay trước giờ mở cửa London/NY Killzone",
      slPlacement: "Ngoài biên range + tối thiểu 0,50 ATR để vượt qua cụm Stop-Loss (Osler, 2003)",
      expectancyNote: "Range Fade có tỷ lệ kích hoạt rất thấp trên động cơ máy vì thị trường thực tế thường phá biên hoặc quét thanh khoản trước khi đảo chiều.",
      failureWarning: "Bẫy lớn nhất: Cố gồng lệnh ngược xu hướng khi vùng S/R đang chịu áp lực informed displacement.",
      tone: "warning",
    };
  }

  if (lens === "smc_only") {
    if (regime === "sweep_reversal") {
      return {
        primarySetup: "SMC Chuỗi 'A' (Sweep → MSS → FVG/OB CE 50%) — CẤM vào Sweep đơn lẻ",
        executionModel: asset === "BTCUSD" ? "Confirmation sau MSS + Displacement" : "Confirmation sau MSS hoặc Limit CE có chọn lọc",
        killzoneRule: asset === "BTCUSD" ? "Không ép Killzone FX lên BTCUSD (KZ=true làm Exp giảm từ -0,13R xuống -0,21R)" : "Bật Killzone để loại bỏ Sweep giả giờ thanh khoản mỏng",
        slPlacement: "Ngoài đáy/đỉnh cây nến Sweep hoặc mép ngoài OB + đệm ATR và spread Bid/Ask",
        expectancyNote: "Sweep đơn lẻ thiếu FVG/OB lỗ -0,52R (XAUUSD) và -0,48R (GBPUSD/BTCUSD); chuỗi SMC 'A' đầy đủ đạt +0,19R (XAUUSD) và +0,13R (BTCUSD).",
        failureWarning: "Bẫy lớn nhất: Thấy râu quét đỉnh/đáy liền bắt ngược xu hướng khi chưa có MSS xác nhận dịch chuyển cấu trúc.",
        tone: "warning",
      };
    }
    return {
      primarySetup: "SMC Chuỗi 'A' thuận cấu trúc HTF (Discount/Premium OTE 0,62–0,79)",
      executionModel: "Confirmation hoặc Limit CE tại POI tươi (tuổi ≤ 20 nến)",
      killzoneRule: asset === "BTCUSD" ? "Bỏ bộ lọc giờ FX, tập trung vào độ tươi POI và biên độ ATR" : "Ưu tiên phiên London/NY để có khối lượng hấp thụ thực",
      slPlacement: "Ngoài biên OB/FVG gốc + đệm ATR (không bóp SL quá chặt dưới 0,5 ATR trên Vàng)",
      expectancyNote: "Chuỗi SMC 'A' là chiến thuật duy nhất giữ Expectancy dương trên cả XAUUSD (+0,19R), GBPUSD (+0,14R) và BTCUSD (+0,13R) ở chế độ Confirmation.",
      failureWarning: "Bẫy lớn nhất: Vẽ quá nhiều OB/FVG cũ quá 20 nến gây quá tải nhận thức và chặn nhầm đường đi của giá.",
      tone: "positive",
    };
  }

  return {
    primarySetup:
      regime === "trending"
        ? "Hợp nhất: HTF S/R Polarity Flip + SMC FVG/OB + PA Rejection (Breakout Retest / SMC 'A')"
        : regime === "sweep_reversal"
          ? "Hợp nhất: Quét cụm Stop S/R (PDH/PDL) + MSS tạo FVG + PA Reclaim"
          : "Hợp nhất: Quét biên Range HTF + PA Reclaim quay về Equilibrium 50%",
    executionModel:
      regime === "trending" && asset === "XAUUSD"
        ? "Limit CE 50% (Breakout Retest +0,45R) hoặc Confirmation cho SMC 'A' (+0,19R)"
        : asset === "BTCUSD"
          ? "Confirmation sau khi hoàn tất Sweep → MSS → POI tươi"
          : "Retest hoặc Limit CE trong Killzone (giảm MaxDD > 50%)",
    killzoneRule:
      asset === "BTCUSD"
        ? "Không dùng giờ Killzone FX; khóa chặt theo độ tươi POI ≤ 20 nến và R:R ≥ 2,0"
        : "Khóa giao dịch trong London/NY Killzone; loại bỏ giờ thanh khoản mỏng ngoài phiên",
    slPlacement: "Vượt ra ngoài cụm stop-cluster (+0,25 đến +0,50 ATR sau S/R) hoặc ngoài đáy Sweep + đệm Bid/Ask",
    expectancyNote:
      "Kết hợp 3 trường phái triệt tiêu 109 lệnh nhiễu của PA đơn lẻ và loại bỏ cú bắt dao -0,52R của Sweep thiếu MSS, giữ R:R ≥ 2,0 và MDD quanh 5,58%.",
    failureWarning: "Kỷ luật duy nhất còn lại: Nếu thiếu 1 trong 4 tầng (Vùng HTF / Thanh khoản / Phản ứng nến / R:R ≥ 2,0), đứng ngoài là quyết định có lãi.",
    tone: "positive",
  };
}

export function SrPriceActionSmcResearch2026Article() {
  const [regime, setRegime] = useState<MarketRegime>("trending");
  const [asset, setAsset] = useState<ResearchAsset>("XAUUSD");
  const [lens, setLens] = useState<SchoolLens>("unified_4layer");

  const prescription = useMemo(() => diagnoseStrategy(regime, asset, lens), [regime, asset, lens]);

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="indigo"
      topicLabel="Nghiên cứu S/R · Price Action · SMC"
      readTime="24 phút đọc"
      autoNumber
    >
      <ArticleEpigraph
        kicker="Nghiên cứu Vi cấu trúc & Thực nghiệm · S/R · Price Action · SMC"
        quote="Trên các diễn đàn giao dịch, phe Support & Resistance cho rằng SMC chỉ là bình mới rượu cũ; phe SMC khẳng định S/R là thanh khoản để săn dừng lỗ; còn phe Price Action tin rằng chỉ cần đọc cây nến là đủ. Khi đặt cả ba lên bàn mổ sổ lệnh và chạy kiểm chứng định lượng trên hàng nghìn cây nến thực tế, câu trả lời hóa ra rất rõ: cả ba đều đúng một nửa — và chết ở nửa còn lại nếu đứng một mình."
        author="Charterm Research Desk · Kiểm chứng trên dữ liệu XAUUSD, EURUSD, GBPUSD & BTCUSD"
        date="06/12/2026"
        icon={BookOpenIcon}
      />

      {/* PHẦN 1 */}
      <ArticleSection
        id="giai-ma-bat-dong-ngon-ngu-vi-mo-so-lenh"
        badge="Phần 1 · Vi mô sổ lệnh"
        title="Giải mã bất đồng ngôn ngữ: S/R, Price Action và SMC dưới góc nhìn sổ lệnh"
        subtitle="Ba hệ thuật ngữ khác nhau đang mô tả ba lớp dữ liệu khác nhau của cùng một cuốn sổ lệnh (Limit Order Book)"
        icon={LayersIcon}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-4">
          {KPI_CARDS.map((card) => (
            <ArticleCard key={card.value} className="p-3.5 space-y-1.5">
              <div className="font-mono text-base sm:text-lg font-semibold text-foreground tabular-nums">
                {card.value}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{card.label}</p>
            </ArticleCard>
          ))}
        </div>

        <ArticleParagraph>
          Mọi biến động giá trên biểu đồ nến đều sinh ra từ hai loại lệnh duy nhất trong cuốn sổ lệnh (Limit Order Book): <strong>lệnh giới hạn chờ sẵn (Limit Orders — cung cấp thanh khoản, thụ động)</strong> và <strong>lệnh thị trường khớp ngay (Market Orders &amp; Stop Orders kích hoạt — tiêu thụ thanh khoản, chủ động)</strong>. Khi nhìn biểu đồ dưới lăng kính này, sự chia rẽ giữa S/R, Price Action và SMC biến mất ngay lập tức.
        </ArticleParagraph>

        <ArticleSubheading
          badge="1.1"
          title="Ba trường phái tương ứng với ba lớp độ phân giải của dòng lệnh"
        />

        <ArticleParagraph>
          Mỗi trường phái thực chất chỉ trả lời một câu hỏi riêng biệt trong chuỗi nhân quả khớp lệnh:
        </ArticleParagraph>

        <div className="my-5 grid gap-4 md:grid-cols-3">
          <ArticlePillarCard
            pillarNumber={1}
            kicker="Lớp 1 · Bản đồ tĩnh"
            title="Support & Resistance: Ở ĐÂU có tường lệnh chờ?"
            badgeColor="blue"
          >
            Vùng S/R (Swing High/Low, PDH/PDL, số tròn <code>.00</code>/<code>.50</code>) đánh dấu nơi đám đông và thuật toán tạo lập đặt dày đặc lệnh Limit Buy/Sell. Đây là lớp xác định <strong>tọa độ thanh khoản thụ động</strong>.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Lớp 2 · Động lực bẫy"
            title="SMC / ICT: AI đang khai thác cụm Stop-Loss?"
            badgeColor="indigo"
          >
            Ngay phía sau đường S/R là nơi tập trung dày đặc lệnh Stop-Loss của phe giữ vị thế và Stop-Entry của phe đánh phá vỡ. SMC mô tả cơ chế <strong>quét thanh khoản (Sweep)</strong> cụm lệnh này, tạo <strong>MSS</strong> và để lại dấu vết mất cân bằng <strong>FVG / Order Block</strong>.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={3}
            kicker="Lớp 3 · Khớp lệnh thực thời"
            title="Price Action: Phe nào thắng ngay lúc va chạm?"
            badgeColor="amber"
          >
            Cây nến đóng cửa tại ranh giới vùng giá phản ánh kết quả cuối cùng của cuộc đụng độ giữa lệnh chủ động và lệnh chờ: bóng nến từ chối (Rejection) cho thấy sự hấp thụ, còn thân nến rộng vượt <code>ATR</code> cho thấy áp lực <strong>Displacement</strong> áp đảo.
          </ArticlePillarCard>
        </div>

        <OrderBookSrSmcMechanicsChart />

        <ArticleImage
          src="/images/blog/nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026/ba-lop-vi-mo-so-lenh.jpg"
          alt="Minh họa vi mô sổ lệnh kết nối Support & Resistance, cụm Stop-Loss bị SMC quét thanh khoản và xung lực Price Action"
          caption="Mối liên hệ vi mô: Limit Orders neo tại tâm vùng S/R (0,0 ATR), cụm Stop-Loss tích tụ ngay sau biên (+0,25 ATR) tạo nhiên liệu Sweep cho SMC, và phản ứng đóng nến Price Action quyết định kịch bản Breakout hay Reclaim."
        />

        <MermaidDiagram
          title="Sơ đồ phân nhánh dòng lệnh tại một vùng Kháng cự / Hỗ trợ"
          description="Cùng một vùng giá S/R, phản ứng hấp thụ tại vùng +0,25 đến +0,50 ATR sẽ rẽ sang kịch bản SMC Sweep–MSS hoặc kịch bản S/R Breakout–Polarity Flip."
          chart={MICROSTRUCTURE_FLOW_DIAGRAM}
        />
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 2 */}
      <ArticleSection
        id="bang-chung-hoc-thuat-osler-kavajecz-lo"
        badge="Phần 2 · Bằng chứng học thuật"
        title="Bằng chứng học thuật: Osler (2003), Kavajecz–Odders-White (2004) & Lo–Mamaysky–Wang"
        subtitle="Những gì giới tài chính định lượng chứng minh về S/R, cụm Stop-Loss và mẫu hình giá trước khi thuật ngữ SMC ra đời"
        icon={BookOpenIcon}
      >
        <ArticleParagraph>
          Một ngộ nhận phổ biến là các khái niệm như &ldquo;quét thanh khoản&rdquo; hay &ldquo;vùng hỗ trợ kháng cự&rdquo; chỉ là truyền miệng của trader cá nhân. Thực tế, các tạp chí tài chính hàng đầu thế giới đã công bố dữ liệu sổ lệnh thực nghiệm giải thích chính xác hai hiện tượng này từ hơn hai thập kỷ trước.
        </ArticleParagraph>

        <ArticleSubheading
          badge="2.1"
          title="Carol Osler (2000, 2003): Dữ liệu Stop-Loss chứng minh cơ chế Liquidity Sweep"
        />

        <ArticleParagraph>
          Trong hai công trình kinh điển tại Ngân hàng Dự trữ Liên bang New York (FRBNY, 2000) và tạp chí <em>The Journal of Finance</em> (2003), giáo sư Carol L. Osler phân tích tập dữ liệu lệnh Take-Profit và Stop-Loss thực tế của một ngân hàng tạo lập thị trường ngoại hối lớn. Kết quả cho thấy hai quy luật đối xứng nhau:
        </ArticleParagraph>

        <ArticleList ordered={false}>
          <li>
            <strong>Lệnh Take-Profit tích tụ trước số tròn và S/R (hiệu ứng Bouncing):</strong> Các lệnh chốt lời thường được đặt ngay phía trước ngưỡng số tròn (<code>.00</code>, <code>.50</code>) hoặc mức S/R. Khi giá tiến sát vùng này, dòng lệnh đối ứng hấp thụ đà đi và khiến giá bật ngược — đây chính là nền tảng vật lý của chiến thuật <strong>S/R cổ điển</strong>.
          </li>
          <li>
            <strong>Lệnh Stop-Loss tích tụ ngay sau S/R (hiệu ứng Cascading Stop-Run):</strong> Ngược lại, các lệnh cắt lỗ tập trung dày đặc ở phía bên kia ranh giới S/R. Khi giá chỉ cần chạm nhẹ qua ngưỡng S/R, hiệu ứng domino kích hoạt chuỗi lệnh thị trường cưỡng bức khiến giá phóng vọt qua rất nhanh rồi kiệt lực — đây chính là bản chất cơ học của <strong>Liquidity Sweep &amp; False Breakout</strong> trong SMC.
          </li>
        </ArticleList>

        <ArticleSubheading
          badge="2.2"
          title="Kavajecz & Odders-White (2004): S/R là dấu vết của độ sâu sổ lệnh"
        />

        <ArticleParagraph>
          Trong nghiên cứu đăng trên <em>The Review of Financial Studies</em> (2004), Kenneth Kavajecz và Elizabeth Odders-White chứng minh các ngưỡng Support &amp; Resistance không hề mang tính &ldquo;ma thuật tâm lý&rdquo; mà trùng khớp có ý nghĩa thống kê với các <strong>đỉnh thanh khoản (liquidity peaks)</strong> trên sổ lệnh giới hạn (limit order book). Nói cách khác, vẽ đúng S/R là đang nội suy bản đồ cung cầu ẩn từ biểu đồ giá.
        </ArticleParagraph>

        <ArticleSubheading
          badge="2.3"
          title="Lo, Mamaysky & Wang (2000) và Kyle (1985): Tín hiệu có điều kiện và Adverse Selection"
        />

        <ArticleParagraph>
          Andrew Lo, Harry Mamaysky và Jiang Wang (<em>The Journal of Finance</em>, 2000) sử dụng hồi quy hạt nhân phi tham số chứng minh rằng các cấu trúc S/R và mẫu hình giá mang lại thông tin gia tăng thực sự, nhưng hiệu lực thay đổi mạnh theo <strong>chế độ thị trường (market regime)</strong>. Kết hợp với mô hình của Albert Kyle (<em>Econometrica</em>, 1985) về <em>Informed Order Flow</em> (dòng lệnh có thông tin), một bài học sống còn xuất hiện: nếu bạn đặt Limit Buy mù tại một vùng S/R mà không chờ xác nhận phản ứng, bạn trở thành đối ứng thanh khoản miễn phí cho dòng lệnh thông minh đang đè giá xuyên thủng vùng đó (<em>adverse selection</em>).
        </ArticleParagraph>

        <ArticleQuote
          quote="Support và Resistance hoạt động vì thanh khoản giới hạn neo tại đó; và chúng bị quét thủng cũng vì chính cụm Stop-Loss bám ngay phía sau ranh giới đó. SMC không phủ định S/R — SMC chỉ mô tả giai đoạn thứ hai của cùng một cấu trúc sổ lệnh."
          context="Tổng hợp từ Osler (2003) & Kavajecz–Odders-White (2004)"
        />
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 3 */}
      <ArticleSection
        id="so-sanh-giai-phau-ba-truong-phai"
        badge="Phần 3 · So sánh giải phẫu"
        title="Giải phẫu 3 trường phái: Ma trận 8 trục & Cơ chế tạo lợi thế thực sự"
        subtitle="Đối chiếu thẳng thắn cấu trúc, điểm mạnh, điểm gãy và tải nhận thức của Support & Resistance, Price Action và SMC"
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Để không rơi vào ngụy biện &ldquo;trường phái nào hay hơn&rdquo;, ta cần đặt cả ba hệ thống lên cùng một bảng giải phẫu gồm 8 trục vận hành thực tế:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-6">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head className="min-w-[140px]">Trục phân tích</Table.Head>
                <Table.Head className="min-w-[210px]">Support &amp; Resistance (S/R)</Table.Head>
                <Table.Head className="min-w-[210px]">Price Action thuần túy (PA)</Table.Head>
                <Table.Head className="min-w-[220px]">Smart Money Concepts (SMC)</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {ANATOMY_COMPARISON.map((row) => (
                <Table.Row key={row.axis}>
                  <Table.Cell className="font-semibold text-foreground">{row.axis}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.sr}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.pa}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.smc}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="info" title="Kết luận cấu trúc từ ma trận 8 trục">
          <ArticleParagraph>
            Điểm yếu chí tử của từng trường phái lại chính là điểm mạnh bù đắp của hai trường phái còn lại: S/R biết <strong>vị trí</strong> nhưng dễ dính stop-hunt vì thiếu bộ đọc thanh khoản; PA biết <strong>thời điểm va chạm</strong> nhưng dễ overtrade nếu thiếu bản đồ S/R; còn SMC hiểu <strong>bẫy thanh khoản</strong> nhưng dễ rơi vào tê liệt phân tích nếu vẽ quá nhiều khối FVG/OB mà thiếu kỷ luật nến xác nhận.
          </ArticleParagraph>
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 4 */}
      <ArticleSection
        id="kiem-chung-thuc-nghiem-bon-tai-san"
        badge="Phần 4 · Dữ liệu Backtest"
        title="Kiểm chứng thực nghiệm trên XAUUSD, EURUSD, GBPUSD & BTCUSD (M15/H1)"
        subtitle="Chạy rolling window no-lookahead trên dữ liệu lịch sử thực tế để đo Expectancy, Profit Factor, Fill Rate và Max Drawdown của từng họ chiến thuật"
        icon={ActivityIcon}
      >
        <ArticleParagraph>
          Thay vì minh họa bằng vài ảnh chụp màn hình chọn lọc (cherry-picking), chúng tôi sử dụng động cơ backtest no-lookahead của Charterm (<code>runPriceActionBacktest</code>, đã tính spread và trượt giá mặc định theo từng hợp đồng) quét qua <strong>5.000 đến 5.500 nến M15 kết hợp bối cảnh H1</strong> trên 4 tài sản đại diện: Vàng (<code>XAUUSD</code>), hai cặp FX chính (<code>EURUSD</code>, <code>GBPUSD</code>) và Crypto 24/7 (<code>BTCUSD</code>).
        </ArticleParagraph>

        <ArticleSubheading
          badge="4.1"
          title="Hiệu suất theo từng họ chiến thuật (Model Confirmation, 5.000 nến)"
        />

        <ArticleParagraph>
          Trong bộ 6 chiến thuật chuẩn hóa của hệ thống, các lệnh được kích hoạt tự nhiên từ dữ liệu tập trung vào 4 đại diện tiêu biểu cho 3 trường phái: <code>breakout_retest</code> (S/R Polarity Flip), <code>trend_pullback</code> (Price Action hồi thuận sóng), <code>liquidity_sweep_reversal</code> (SMC Sweep đơn lẻ chưa có POI FVG/OB) và <code>smc_a_sequence</code> (chuỗi SMC đầy đủ Sweep → MSS → FVG/OB tươi ≤ 20 nến).
        </ArticleParagraph>

        <StrategyFamilyExpectancyChart />

        <ArticleCard className="p-0 overflow-hidden my-6">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tài sản</Table.Head>
                <Table.Head>S/R: Breakout Retest</Table.Head>
                <Table.Head>PA: Trend Pullback đơn lẻ</Table.Head>
                <Table.Head>SMC thiếu POI: Sweep Reversal</Table.Head>
                <Table.Head>SMC đầy đủ: Chuỗi &lsquo;A&rsquo;</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {EMPIRICAL_CROSS_ASSET.map((row) => (
                <Table.Row key={row.asset}>
                  <Table.Cell className="font-semibold text-foreground">{row.asset}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">{row.breakoutRetest}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-destructive">{row.trendPullback}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-destructive">{row.sweepOnly}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm">{row.smcSequence}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="4.2"
          title="Tác động của Execution Model & Bộ lọc Killzone trên XAUUSD"
        />

        <ArticleParagraph>
          Khi giữ nguyên logic nhận diện cấu trúc trên 5.500 nến M15/H1 của <code>XAUUSD</code> nhưng thay đổi cách bóp cò giữa <code>confirmation</code> (vào ngay khi đóng nến), <code>retest</code> (chờ chạm lại biên vùng) và <code>limit_ce</code> (đặt lệnh chờ tại trung điểm 50% CE), kết hợp bật/tắt bộ lọc <strong>London/NY Killzone</strong>, một sự dịch chuyển cấu trúc rủi ro rất rõ rệt hiện ra:
        </ArticleParagraph>

        <ExecutionModelKillzoneChart />

        <ArticleSubheading
          badge="4.3"
          title="4 phát hiện định lượng quan trọng từ dữ liệu thực tế"
        />

        <ArticleParagraph>
          Đối chiếu đồng thời cả hai thí nghiệm trên cho thấy 4 quy luật trái ngược hoàn toàn với lời khuyên đại trà trên mạng xã hội:
        </ArticleParagraph>

        <ArticleList ordered={true}>
          <li>
            <strong>Price Action đơn lẻ bị &ldquo;thuế nhiễu&rdquo; nặng nhất:</strong> <code>trend_pullback</code> phát sinh số lệnh nhiều gấp 3–5 lần các chiến thuật khác (<code>109</code> lệnh trên XAUUSD, <code>92</code> trên EURUSD, <code>80</code> trên GBPUSD, <code>68</code> trên BTCUSD) nhưng âm từ <code>-0,07R</code> đến <code>-0,18R</code> trên cả 4 tài sản. Không có S/R hoặc Sweep lọc trước, mẫu hình nến hồi chỉ tạo ra overtrading.
          </li>
          <li>
            <strong>SMC nửa vời còn nguy hiểm hơn không dùng SMC:</strong> Bắt đảo chiều ngay khi mới thấy quét râu <code>liquidity_sweep_reversal</code> mà thiếu cấu trúc MSS + FVG/OB dẫn tới kỳ vọng <code>-0,52R</code> (WR <code>14,3%</code>) trên XAUUSD và <code>-0,48R</code> trên GBPUSD lẫn BTCUSD. Chỉ khi hoàn tất chuỗi <code>smc_a_sequence</code>, kỳ vọng mới lật dương đồng loạt trên XAUUSD (<code>+0,19R</code>), GBPUSD (<code>+0,14R</code>) và BTCUSD (<code>+0,13R</code>).
          </li>
          <li>
            <strong>S/R Polarity Flip kết hợp Limit CE + Killzone đạt hiệu suất cao nhất trên Vàng:</strong> Khi chuyển sang <code>limit_ce</code> + <code>Killzone = true</code> trên XAUUSD (5.500 nến), <code>breakout_retest</code> đạt <code>33</code> lệnh với Win Rate <code>48,5%</code>, Expectancy <code>+0,45R</code>, Profit Factor <code>1,82</code> và tổng lãi <code>+14,86R</code> (Avg MAE chỉ <code>0,70R</code> so với MFE <code>1,58R</code>). Ở cấp độ toàn danh mục XAUUSD, Max Drawdown giảm từ <code>13,13%</code> xuống còn <code>5,58%</code> dù tỉ lệ khớp lệnh chỉ còn <code>43,3%</code> — nhờ bỏ qua hơn một nửa số kèo đuổi giá kém chất lượng.
          </li>
          <li>
            <strong>Không được sao chép mù quáng Killzone FX sang Crypto 24/7:</strong> Trên <code>BTCUSD</code>, việc ép bộ lọc Killzone London/NY vào model <code>limit_ce</code> làm kỳ vọng xấu đi từ <code>-0,13R</code> xuống <code>-0,21R</code> (WR giảm từ <code>27,1%</code> xuống <code>24,2%</code>), bởi dòng tiền Crypto vận hành 24/7 theo nhịp thanh khoản phái sinh toàn cầu chứ không neo vào giờ mở cửa London/COMEX như XAUUSD hay FX.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 5 */}
      <ArticleSection
        id="nam-diem-mu-chet-nguoi-va-bay-giao-thoa"
        badge="Phần 5 · Điểm mù & Bẫy giá"
        title="5 điểm mù chết người khiến trader thua lỗ ở cả 3 trường phái"
        subtitle="Hiểu đúng lý thuyết vẫn cháy tài khoản nếu vướng một trong năm sai lầm thực thi vi mô dưới đây"
        icon={AlertTriangleIcon}
      >
        <ArticleParagraph>
          Dữ liệu backtest và nhật ký giao dịch thực tế chỉ ra rằng phần lớn thua lỗ không đến từ việc chọn nhầm tên trường phái, mà đến từ 5 lỗi cơ học lặp đi lặp lại:
        </ArticleParagraph>

        <ArticleList ordered={true}>
          <li>
            <strong>Vẽ S/R thành đường kẻ 1px và đặt Stop-Loss sát mép:</strong> Dựa trên cơ chế Osler (2003), vùng từ <code>+0,10</code> đến <code>+0,35 ATR</code> phía sau S/R là mật độ stop dày nhất. Mọi vùng S/R bắt buộc phải có độ dày tối thiểu theo <code>ATR</code>, và SL phải đặt vượt ra ngoài vùng nhiễu này cộng thêm đệm <code>Bid/Ask</code>.
          </li>
          <li>
            <strong>Bắt dao ngay tại cú Sweep đầu tiên (Chưa có MSS / Displacement):</strong> Rất nhiều trader học SMC chỉ nhớ hình ảnh râu nến chọc qua đỉnh/đáy cũ rồi vào lệnh ngược chiều ngay lập tức. Khi lực mua/bán chủ động chưa bị bẻ gãy (thiếu CHoCH/MSS kèm thân nến vượt <code>ATR</code>), cú Sweep đó chỉ là nhịp mở đầu cho một đợt Breakout thật sự — giải thích mức lỗ <code>-0,52R</code> trong thực nghiệm.
          </li>
          <li>
            <strong>Thần thánh hóa quá khứ với hàng chục hộp OB / FVG cổ đại:</strong> Trong mã nguồn kiểm định của Charterm, mọi POI quá <code>20</code> nến hoặc độ rộng nhỏ hơn <code>0,20–0,25 ATR</code> đều bị loại bỏ. Một Order Block hình thành cách đây 80 cây nến thường đã bị thị trường tiêu hóa thanh khoản từ lâu; giữ nó trên màn hình chỉ làm tràn giới hạn 4 khối trí nhớ làm việc và tạo cớ vào lệnh bừa bãi.
          </li>
          <li>
            <strong>Đánh nến Pinbar / Engulfing ngoài vùng giá (Location Blindness):</strong> Một cây Pinbar đẹp ở giữa khoảng trống biến động không có bất kỳ tường lệnh Limit hay vùng mất cân bằng nào đỡ lưng chỉ là nhiễu thống kê ngẫu nhiên. Price Action chỉ có giá trị xác nhận (trigger), tuyệt đối không thay thế được bối cảnh vị trí (location).
          </li>
          <li>
            <strong>Ép cùng một Execution Model cho mọi setup:</strong> Dùng <code>limit_ce</code> cho mọi kèo khiến bạn lỡ phần lớn sóng sau chuỗi <code>smc_a_sequence</code> (nơi cấu trúc đã xác nhận bằng Sweep + MSS và thường chạy thẳng theo momentum, nên Expectancy ở <code>limit_ce</code> rơi từ <code>+0,19R</code> về <code>0,00R</code>). Ngược lại, dùng <code>confirmation</code> cho <code>breakout_retest</code> lại đẩy bạn vào thế mua đỉnh/bán đáy đúng lúc giá sắp hồi về retest.
          </li>
        </ArticleList>

        <LatexMath
          title="Công thức kỳ vọng toán học kết hợp chi phí khớp lệnh"
          math="E = (P_{\text{win}} \times R_{\text{win}}) - \big((1 - P_{\text{win}}) \times 1\big) - \frac{\text{Spread} + \text{Slippage}}{\text{Stop Distance}}"
          description="Khi bạn đặt Stop-Loss quá sát mép S/R (mẫu số Stop Distance nhỏ) hoặc giao dịch ngoài Killzone thanh khoản mỏng (Spread giãn), tỷ số chi phí ở vế cuối phình to và bào mòn toàn bộ lợi thế lý thuyết."
        />
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 6 */}
      <ArticleSection
        id="phong-thi-nghiem-hop-nhat-sr-pa-smc"
        badge="Phần 6 · Phòng thí nghiệm"
        title="Phòng thí nghiệm tương tác: Chẩn đoán chiến thuật theo Regime & Tài sản"
        subtitle="Chọn trạng thái thị trường, tài sản và lăng kính phân tích để xem setup phù hợp, model khớp lệnh và bẫy cần tránh"
        icon={SlidersIcon}
      >
        <ArticleParagraph>
          Thay vì áp một công thức cứng nhắc cho mọi hoàn cảnh, hãy thử thay đổi 3 tham số dưới đây để kiểm tra cách bộ khung S/R, Price Action và SMC phản ứng trên từng kịch bản thực tế:
        </ArticleParagraph>

        <ArticleCard className="my-6 space-y-5 p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                1. Chế độ thị trường (Regime)
              </div>
              <ButtonGroup className="flex flex-wrap">
                <Button
                  size="sm"
                  variant={regime === "trending" ? "default" : "outline"}
                  onClick={() => setRegime("trending")}
                >
                  Có xu hướng
                </Button>
                <Button
                  size="sm"
                  variant={regime === "sweep_reversal" ? "default" : "outline"}
                  onClick={() => setRegime("sweep_reversal")}
                >
                  Hậu Sweep
                </Button>
                <Button
                  size="sm"
                  variant={regime === "ranging" ? "default" : "outline"}
                  onClick={() => setRegime("ranging")}
                >
                  Đi ngang
                </Button>
              </ButtonGroup>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                2. Tài sản giao dịch
              </div>
              <ButtonGroup className="flex flex-wrap">
                <Button
                  size="sm"
                  variant={asset === "XAUUSD" ? "default" : "outline"}
                  onClick={() => setAsset("XAUUSD")}
                >
                  XAUUSD
                </Button>
                <Button
                  size="sm"
                  variant={asset === "FX_MAJORS" ? "default" : "outline"}
                  onClick={() => setAsset("FX_MAJORS")}
                >
                  EUR / GBP
                </Button>
                <Button
                  size="sm"
                  variant={asset === "BTCUSD" ? "default" : "outline"}
                  onClick={() => setAsset("BTCUSD")}
                >
                  BTCUSD
                </Button>
              </ButtonGroup>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                3. Lăng kính áp dụng
              </div>
              <ButtonGroup className="flex flex-wrap">
                <Button
                  size="sm"
                  variant={lens === "sr_only" ? "default" : "outline"}
                  onClick={() => setLens("sr_only")}
                >
                  Chỉ S/R
                </Button>
                <Button
                  size="sm"
                  variant={lens === "pa_only" ? "default" : "outline"}
                  onClick={() => setLens("pa_only")}
                >
                  Chỉ PA
                </Button>
                <Button
                  size="sm"
                  variant={lens === "smc_only" ? "default" : "outline"}
                  onClick={() => setLens("smc_only")}
                >
                  Chỉ SMC
                </Button>
                <Button
                  size="sm"
                  variant={lens === "unified_4layer" ? "default" : "outline"}
                  onClick={() => setLens("unified_4layer")}
                >
                  Hợp nhất 4 tầng
                </Button>
              </ButtonGroup>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-foreground">
                Chẩn đoán chiến thuật khuyến nghị
              </div>
              <Badge
                variant={
                  prescription.tone === "positive"
                    ? "success"
                    : prescription.tone === "warning"
                      ? "warning"
                      : "destructive"
                }
              >
                {prescription.tone === "positive"
                  ? "Khả thi · Lợi thế rõ"
                  : prescription.tone === "warning"
                    ? "Thận trọng · Cần bộ lọc"
                    : "Cảnh báo · Kỳ vọng âm"}
              </Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div className="rounded-md border border-border/70 bg-background p-3">
                <div className="text-xs text-muted-foreground mb-1">Setup ưu tiên</div>
                <div className="font-medium text-foreground">{prescription.primarySetup}</div>
              </div>
              <div className="rounded-md border border-border/70 bg-background p-3">
                <div className="text-xs text-muted-foreground mb-1">Execution Model tối ưu</div>
                <div className="font-medium text-foreground">{prescription.executionModel}</div>
              </div>
              <div className="rounded-md border border-border/70 bg-background p-3">
                <div className="text-xs text-muted-foreground mb-1">Quy tắc Phiên / Killzone</div>
                <div className="text-foreground">{prescription.killzoneRule}</div>
              </div>
              <div className="rounded-md border border-border/70 bg-background p-3">
                <div className="text-xs text-muted-foreground mb-1">Vị trí Stop-Loss an toàn</div>
                <div className="text-foreground">{prescription.slPlacement}</div>
              </div>
            </div>

            <div className="space-y-2 pt-1 text-sm">
              <p className="text-foreground">
                <strong>Cơ sở thực nghiệm:</strong> {prescription.expectancyNote}
              </p>
              <p className={cn(prescription.tone === "destructive" ? "text-destructive font-medium" : "text-muted-foreground")}>
                <strong>Rủi ro cần tránh:</strong> {prescription.failureWarning}
              </p>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 7 */}
      <ArticleSection
        id="khung-hop-nhat-bon-tang-va-quy-tac-thuc-thi"
        badge="Phần 7 · Khung hợp nhất"
        title="Khung hợp nhất 4 tầng: Biến S/R × SMC × Price Action thành 1 phễu quyết định"
        subtitle="Quy trình tuần tự từ bản đồ vĩ mô đến điểm bóp cò, giữ tải nhận thức dưới 4 khối thông tin và loại bỏ xung đột tín hiệu"
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Thay vì mở 8 lớp chỉ báo chồng chéo hoặc tranh luận xem mình thuộc trường phái nào, trader thực chiến có thể hợp nhất cả ba vào một <strong>phễu quyết định 4 tầng</strong> tuần tự. Mỗi tầng chỉ trả lời đúng một câu hỏi và có quyền phủ quyết (Hard Veto) đối với tầng sau:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026/khung-hop-nhat-bon-tang.jpg"
          alt="Sơ đồ kiến trúc Phễu Hợp Nhất 4 Tầng kết nối S/R, SMC, Price Action và Toán học Quản trị Rủi ro"
          caption="Phễu Hợp Nhất 4 Tầng: Tầng 1 S/R HTF định vị tọa độ → Tầng 2 SMC kiểm tra Sweep & POI tươi → Tầng 3 Price Action xác nhận từ chối giá → Tầng 4 Quản trị rủi ro khóa R:R ≥ 2,0."
        />

        <div className="my-5 grid gap-4 sm:grid-cols-2">
          <ArticlePillarCard
            pillarNumber={1}
            kicker="Tầng 1 · Support & Resistance (Ở đâu)"
            title="Vẽ tối đa 2–3 vùng S/R HTF dạng dải ATR"
            badgeColor="blue"
          >
            Chỉ đánh dấu các vùng thanh khoản cấp cao trên D1/H4/H1 (PDH/PDL, đỉnh/đáy phiên trước, biên tích lũy lớn). Tuyệt đối không vẽ dày đặc đường kẻ ngang trên M5 gây nhiễu thị giác.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Tầng 2 · SMC (Bẫy & Mất cân bằng)"
            title="Đợi Sweep + Displacement MSS tạo POI tươi"
            badgeColor="indigo"
          >
            Khi giá chạm tầng 1, quan sát xem liệu cụm stop-loss sau S/R vừa bị quét hay biên vùng vừa bị phá dứt khoát (Range &gt; <code>1,2× ATR</code>). Chỉ giữ lại FVG hoặc Order Block mới hình thành trong vòng <code>≤ 20</code> nến.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={3}
            kicker="Tầng 3 · Price Action (Thời điểm)"
            title="Xác nhận từ chối giá hoặc khớp Limit đúng Model"
            badgeColor="amber"
          >
            Với <code>breakout_retest</code> trên Vàng/FX, ưu tiên chờ <code>retest</code> hoặc <code>limit_ce</code> tại biên vùng vừa phá trong Killzone. Với chuỗi <code>smc_a_sequence</code> sau Sweep + MSS, ưu tiên nến từ chối hoặc đóng cửa reclaim xác nhận (<code>confirmation</code>).
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={4}
            kicker="Tầng 4 · Toán học & Thực thi"
            title="R:R ≥ 2,0 · Rủi ro 0,25%–0,50% · Đệm Bid/Ask"
            badgeColor="emerald"
          >
            Đặt Stop-Loss ngoài cụm thanh khoản (vượt vùng <code>+0,25 ATR</code> hoặc sau mép ngoài POI + đệm spread). Khóa khối lượng theo công thức chuẩn trước khi bấm lệnh; không nhồi thêm vị thế ngược chiều dưới mọi lý do.
          </ArticlePillarCard>
        </div>

        <ArticleCallout variant="success" title="Thông điệp cốt lõi để mang ra khỏi bài nghiên cứu">
          <ArticleParagraph>
            <strong>Support &amp; Resistance</strong> là bản đồ địa hình, <strong>SMC</strong> là radar phát hiện bẫy phục kích và dấu chân dòng tiền, còn <strong>Price Action</strong> là tín hiệu nổ súng thực thời ngay trên mặt trận. Một nhà giao dịch trưởng thành không trung thành với nhãn dán trường phái — họ trung thành với cơ chế khớp lệnh đằng sau cây nến và con số Expectancy đã được kiểm chứng.
          </ArticleParagraph>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
