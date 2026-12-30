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
    label: "S/R, Price Action và SMC dưới góc nhìn sổ lệnh",
    icon: LayersIcon,
    cat: "Phần 1, Vi mô sổ lệnh",
  },
  {
    id: "bang-chung-hoc-thuat-osler-kavajecz-lo",
    label: "Bằng chứng học thuật: Osler (2003), Kavajecz–Odders-White (2004) & Lo–Mamaysky–Wang",
    icon: BookOpenIcon,
    cat: "Phần 2, Bằng chứng học thuật",
  },
  {
    id: "so-sanh-giai-phau-ba-truong-phai",
    label: "So sánh 3 trường phái: Ma trận 8 trục và cơ chế tạo lợi thế",
    icon: ScaleIcon,
    cat: "Phần 3, So sánh 3 trường phái",
  },
  {
    id: "kiem-chung-thuc-nghiem-bon-tai-san",
    label: "Kiểm chứng thực nghiệm trên XAUUSD, EURUSD, GBPUSD & BTCUSD (M15/H1)",
    icon: ActivityIcon,
    cat: "Phần 4, Dữ liệu Backtest",
  },
  {
    id: "nam-diem-mu-chet-nguoi-va-bay-giao-thoa",
    label: "5 điểm mù khiến trader thua lỗ ở cả 3 trường phái",
    icon: AlertTriangleIcon,
    cat: "Phần 5, Điểm mù & Bẫy giá",
  },
  {
    id: "phong-thi-nghiem-hop-nhat-sr-pa-smc",
    label: "Phòng thí nghiệm tương tác: Chẩn đoán chiến thuật theo Regime & Tài sản",
    icon: SlidersIcon,
    cat: "Phần 6, Phòng thí nghiệm",
  },
  {
    id: "khung-hop-nhat-bon-tang-va-quy-tac-thuc-thi",
    label: "Khung hợp nhất 4 tầng: Biến S/R × SMC × Price Action thành 1 phễu quyết định",
    icon: ShieldCheckIcon,
    cat: "Phần 7, Khung hợp nhất",
  },
];

const KPI_CARDS = [
  {
    value: "3 độ phân giải",
    label: "S/R chỉ ra Ở ĐÂU có lệnh chờ; SMC giải thích AI QUÉT AI; PA xác nhận PHẢN ỨNG NGAY TẠI BỜ",
  },
  {
    value: "+0,45R, PF 1,82",
    label: "Breakout Retest trên XAUUSD (M15/H1) khi khớp Limit CE trong Killzone (33 lệnh, WR 48,5%)",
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
    sr: "Thấp (2–3 vùng ngang), dễ giữ dưới ngưỡng 4 khối trí nhớ",
    pa: "Trung bình, cần đo tương quan thân/bóng nến so với ATR14",
    smc: "Cao nhất, dễ quá tải 8–10 lớp nếu không khóa trần thời gian & độ tươi POI",
  },
];

const EMPIRICAL_CROSS_ASSET = [
  {
    asset: "XAUUSD",
    breakoutRetest: "+0,28R (PF 1,44, WR 40,9%, 22 lệnh)",
    trendPullback: "-0,07R (PF 0,90, WR 30,3%, 109 lệnh)",
    sweepOnly: "-0,52R (PF 0,41, WR 14,3%, 21 lệnh)",
    smcSequence: "+0,19R (PF 1,29, WR 41,0%, 39 lệnh)",
  },
  {
    asset: "EURUSD",
    breakoutRetest: "+0,04R (PF 1,04, WR 40,9%, 22 lệnh)",
    trendPullback: "-0,09R (PF 0,86, WR 34,8%, 92 lệnh)",
    sweepOnly: "+0,05R (PF 1,06, WR 42,9%, 21 lệnh)",
    smcSequence: "-0,13R (PF 0,81, WR 33,3%, 33 lệnh)",
  },
  {
    asset: "GBPUSD",
    breakoutRetest: "+0,15R (PF 1,22, WR 40,0%, 15 lệnh)",
    trendPullback: "-0,18R (PF 0,76, WR 30,0%, 80 lệnh)",
    sweepOnly: "-0,48R (PF 0,46, WR 27,3%, 11 lệnh)",
    smcSequence: "+0,14R (PF 1,18, WR 38,1%, 21 lệnh)",
  },
  {
    asset: "BTCUSD",
    breakoutRetest: "-0,19R (PF 0,74, WR 26,9%, 26 lệnh)",
    trendPullback: "-0,09R (PF 0,84, WR 30,9%, 68 lệnh)",
    sweepOnly: "-0,48R (PF 0,44, WR 15,4%, 26 lệnh)",
    smcSequence: "+0,13R (PF 1,18, WR 36,4%, 22 lệnh)",
  },
];

const MICROSTRUCTURE_FLOW_DIAGRAM = `flowchart LR
  A["Vùng S/R & Số tròn<br/>(Limit Orders dày đặc)"] --> B{"Kiểm tra Áp lực<br/>tại +0,25 đến +0,50 ATR"}
  B -- "Hấp thụ cụm Stop-Loss<br/>& Rút chân đóng ngược vào trong" --> C["SMC Sweep + MSS<br/>(Để lại FVG / OB tươi)"]
  B -- "Nến đóng dứt khoát ngoài biên<br/>Range > 1,2× ATR" --> D["S/R Breakout + Polarity Flip<br/>(Kháng cự hóa Hỗ trợ)"]
  C --> E["Price Action Trigger<br/>Pinbar / Reclaim tại CE 50%"]
  D --> F["Price Action Trigger<br/>Retest / Limit CE tại biên vừa phá"]
  E --> G["Thực thi có số<br/>R:R ≥ 2,0, Risk ≤ 0,5%"]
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
        expectancyNote: "Trên XAUUSD M15/H1, Breakout Retest + Limit CE + Killzone đạt +0,45R (PF 1,82, WR 48,5%).",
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
        primarySetup: "SMC Chuỗi 'A' (Sweep → MSS → FVG/OB CE 50%), CẤM vào Sweep đơn lẻ",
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
      "Kết hợp 3 trường phái loại 109 lệnh nhiễu của PA đơn lẻ và chặn cú bắt dao -0,52R của Sweep thiếu MSS, giữ R:R ≥ 2,0 và MDD quanh 5,58%.",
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
      topicLabel="Nghiên cứu S/R, Price Action, SMC"
      readTime="24 phút đọc"
      autoNumber
    >
      <ArticleEpigraph
        kicker="Nghiên cứu Vi cấu trúc & Thực nghiệm, S/R, Price Action, SMC"
        quote="Trên các diễn đàn giao dịch, phe Support & Resistance chê SMC là bình mới rượu cũ; phe SMC xem S/R chỉ là vùng thanh khoản để săn dừng lỗ; phe Price Action tin đọc cây nến là đủ. Khi đối chiếu cả ba trên sổ lệnh và backtest hàng nghìn cây nến thực tế, mỗi bên đều đúng một nửa và sập ở nửa còn lại nếu dùng đơn lẻ."
        author="Charterm Research Desk, Kiểm chứng trên dữ liệu XAUUSD, EURUSD, GBPUSD & BTCUSD"
        date="06/12/2026"
        icon={BookOpenIcon}
      />

      {/* PHẦN 1 */}
      <ArticleSection
        id="giai-ma-bat-dong-ngon-ngu-vi-mo-so-lenh"
        badge="Phần 1, Vi mô sổ lệnh"
        title="S/R, Price Action và SMC dưới góc nhìn sổ lệnh"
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
          Mọi biến động giá trên biểu đồ nến đều sinh ra từ hai loại lệnh duy nhất trong cuốn sổ lệnh (Limit Order Book): <strong>lệnh giới hạn chờ sẵn (Limit Orders: cung cấp thanh khoản, thụ động)</strong> và <strong>lệnh thị trường khớp ngay (Market Orders &amp; Stop Orders kích hoạt: tiêu thụ thanh khoản, chủ động)</strong>. Khi nhìn biểu đồ dưới lăng kính này, sự chia rẽ giữa S/R, Price Action và SMC biến mất ngay lập tức.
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
            kicker="Lớp 1, Bản đồ tĩnh"
            title="Support & Resistance: Ở ĐÂU có tường lệnh chờ?"
            badgeColor="blue"
          >
            Vùng S/R (Swing High/Low, PDH/PDL, số tròn <code>.00</code>/<code>.50</code>) đánh dấu nơi đám đông và thuật toán tạo lập đặt dày đặc lệnh Limit Buy/Sell. Đây là lớp xác định <strong>tọa độ thanh khoản thụ động</strong>.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Lớp 2, Động lực bẫy"
            title="SMC / ICT: AI đang khai thác cụm Stop-Loss?"
            badgeColor="indigo"
          >
            Ngay phía sau đường S/R là nơi tập trung dày đặc lệnh Stop-Loss của phe giữ vị thế và Stop-Entry của phe đánh phá vỡ. SMC mô tả cơ chế <strong>quét thanh khoản (Sweep)</strong> cụm lệnh này, tạo <strong>MSS</strong> và để lại dấu vết mất cân bằng <strong>FVG / Order Block</strong>.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={3}
            kicker="Lớp 3, Khớp lệnh thực thời"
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
        badge="Phần 2, Bằng chứng học thuật"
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
            Lệnh Take-Profit tích tụ trước số tròn và S/R (hiệu ứng Bouncing). Các lệnh chốt lời thường nằm ngay trước ngưỡng số tròn (<code>.00</code>, <code>.50</code>) hoặc mức S/R. Khi giá áp sát, dòng lệnh đối ứng hấp thụ đà đi và đẩy giá bật ngược; đó là nền tảng vật lý của chiến thuật <strong>S/R cổ điển</strong>.
          </li>
          <li>
            Lệnh Stop-Loss tích tụ ngay sau S/R (hiệu ứng Cascading Stop-Run). Các lệnh cắt lỗ dồn dày ngay bên kia ranh giới S/R. Khi giá chạm nhẹ qua ngưỡng này, chuỗi lệnh thị trường cưỡng bức đẩy giá phóng vọt rồi hụt lực; đó là cơ chế của <strong>Liquidity Sweep &amp; False Breakout</strong> trong SMC.
          </li>
        </ArticleList>

        <ArticleSubheading
          badge="2.2"
          title="Kavajecz & Odders-White (2004): S/R là dấu vết của độ sâu sổ lệnh"
        />

        <ArticleParagraph>
          Trong nghiên cứu đăng trên <em>The Review of Financial Studies</em> (2004), Kenneth Kavajecz và Elizabeth Odders-White chứng minh các ngưỡng Support &amp; Resistance không do tâm lý tự kỷ ám thị. Chúng trùng khớp có ý nghĩa thống kê với các <strong>đỉnh thanh khoản (liquidity peaks)</strong> trên sổ lệnh giới hạn (limit order book). Vẽ đúng S/R là đang dựng lại bản đồ cung cầu ẩn từ biểu đồ giá.
        </ArticleParagraph>

        <ArticleSubheading
          badge="2.3"
          title="Lo, Mamaysky & Wang (2000) và Kyle (1985): Tín hiệu có điều kiện và Adverse Selection"
        />

        <ArticleParagraph>
          Andrew Lo, Harry Mamaysky và Jiang Wang (<em>The Journal of Finance</em>, 2000) dùng hồi quy hạt nhân phi tham số để chứng minh cấu trúc S/R và mẫu hình giá mang lại thông tin gia tăng thật. Tuy vậy, hiệu lực thay đổi mạnh theo <strong>chế độ thị trường (market regime)</strong>.
        </ArticleParagraph>

        <ArticleParagraph>
          Kết hợp với mô hình của Albert Kyle (<em>Econometrica</em>, 1985) về <em>Informed Order Flow</em> (dòng lệnh có thông tin), hệ quả thực tế rất rõ: nếu bạn đặt Limit Buy mù tại vùng S/R mà không chờ giá phản ứng, bạn trở thành thanh khoản đối ứng cho dòng tiền lớn đang đè giá xuyên thủng vùng đó (<em>adverse selection</em>).
        </ArticleParagraph>

        <ArticleQuote
          quote="Support và Resistance hoạt động vì thanh khoản giới hạn neo tại đó; và chúng bị quét thủng cũng vì chính cụm Stop-Loss bám ngay phía sau ranh giới đó. SMC không phủ định S/R, mà chỉ mô tả giai đoạn thứ hai của cùng một cấu trúc sổ lệnh."
          context="Tổng hợp từ Osler (2003) & Kavajecz–Odders-White (2004)"
        />
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 3 */}
      <ArticleSection
        id="so-sanh-giai-phau-ba-truong-phai"
        badge="Phần 3, So sánh 3 trường phái"
        title="So sánh 3 trường phái: Ma trận 8 trục và cơ chế tạo lợi thế"
        subtitle="Đối chiếu thẳng thắn cấu trúc, điểm mạnh, điểm gãy và tải nhận thức của Support & Resistance, Price Action và SMC"
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Thay vì tranh cãi trường phái nào hay hơn, ta đặt cả ba lên cùng bảng so sánh gồm 8 trục vận hành thực tế:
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
            Điểm yếu của trường phái này lại là phần bù của hai trường phái kia. S/R chỉ đúng <strong>vị trí</strong> nhưng dễ dính quét stop vì thiếu bộ đọc thanh khoản; PA đọc được <strong>thời điểm va chạm</strong> nhưng dễ giao dịch quá tay khi thiếu bản đồ S/R; SMC hiểu <strong>bẫy thanh khoản</strong> nhưng dễ rối nếu vẽ quá nhiều khối FVG/OB mà bỏ kỷ luật nến xác nhận.
          </ArticleParagraph>
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 4 */}
      <ArticleSection
        id="kiem-chung-thuc-nghiem-bon-tai-san"
        badge="Phần 4, Dữ liệu Backtest"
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
          Đối chiếu cả hai thí nghiệm cho thấy 4 kết quả đi ngược lại lời khuyên phổ biến trên mạng xã hội:
        </ArticleParagraph>

        <ArticleList ordered={true}>
          <li>
            Price Action đơn lẻ dính nhiễu nặng nhất. <code>trend_pullback</code> tạo số lệnh gấp 3–5 lần các chiến thuật khác (<code>109</code> lệnh trên XAUUSD, <code>92</code> trên EURUSD, <code>80</code> trên GBPUSD, <code>68</code> trên BTCUSD) nhưng âm từ <code>-0,07R</code> đến <code>-0,18R</code> trên cả 4 tài sản. Thiếu bộ lọc S/R hoặc Sweep, mẫu hình nến hồi chỉ dẫn tới giao dịch quá nhiều.
          </li>
          <li>
            SMC nửa vời tệ hơn không dùng SMC. Bắt đảo chiều ngay khi thấy râu quét <code>liquidity_sweep_reversal</code> mà thiếu MSS + FVG/OB gây kỳ vọng <code>-0,52R</code> (WR <code>14,3%</code>) trên XAUUSD và <code>-0,48R</code> trên GBPUSD lẫn BTCUSD. Chỉ khi đủ chuỗi <code>smc_a_sequence</code>, kỳ vọng mới dương đồng loạt trên XAUUSD (<code>+0,19R</code>), GBPUSD (<code>+0,14R</code>) và BTCUSD (<code>+0,13R</code>).
          </li>
          <li>
            S/R Polarity Flip ghép Limit CE và Killzone cho hiệu suất cao nhất trên Vàng. Trên XAUUSD (5.500 nến), chuyển sang <code>limit_ce</code> + <code>Killzone = true</code> giúp <code>breakout_retest</code> đạt <code>33</code> lệnh, WR <code>48,5%</code>, Expectancy <code>+0,45R</code>, Profit Factor <code>1,82</code> và tổng lãi <code>+14,86R</code> (Avg MAE <code>0,70R</code>, MFE <code>1,58R</code>). Ở cấp danh mục XAUUSD, Max Drawdown giảm từ <code>13,13%</code> xuống <code>5,58%</code> dù tỷ lệ khớp lệnh giảm còn <code>43,3%</code>, do lọc bỏ hơn nửa kèo đuổi giá kém.
          </li>
          <li>
            Đừng bê nguyên Killzone FX sang Crypto 24/7. Trên <code>BTCUSD</code>, bật bộ lọc Killzone London/NY trong model <code>limit_ce</code> kéo kỳ vọng từ <code>-0,13R</code> xuống <code>-0,21R</code> (WR tụt từ <code>27,1%</code> xuống <code>24,2%</code>). Dòng tiền Crypto chạy 24/7 theo nhịp phái sinh toàn cầu, không neo theo giờ mở cửa London hay COMEX như Vàng và FX.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 5 */}
      <ArticleSection
        id="nam-diem-mu-chet-nguoi-va-bay-giao-thoa"
        badge="Phần 5, Điểm mù & Bẫy giá"
        title="5 điểm mù khiến trader thua lỗ ở cả 3 trường phái"
        subtitle="Hiểu đúng lý thuyết vẫn cháy tài khoản nếu vướng một trong năm sai lầm thực thi vi mô dưới đây"
        icon={AlertTriangleIcon}
      >
        <ArticleParagraph>
          Dữ liệu backtest và nhật ký giao dịch thực tế chỉ ra rằng phần lớn thua lỗ không đến từ việc chọn nhầm tên trường phái, mà đến từ 5 lỗi cơ học lặp đi lặp lại:
        </ArticleParagraph>

        <ArticleList ordered={true}>
          <li>
            Vẽ S/R thành đường kẻ 1px và đặt Stop-Loss sát mép. Theo dữ liệu Osler (2003), vùng từ <code>+0,10</code> đến <code>+0,35 ATR</code> phía sau S/R gom mật độ stop dày nhất. Vùng S/R phải có độ dày theo <code>ATR</code>, và SL cần nằm ngoài vùng nhiễu này cộng thêm đệm <code>Bid/Ask</code>.
          </li>
          <li>
            Bắt dao ngay ở cú Sweep đầu tiên khi chưa có MSS hoặc Displacement. Nhiều người học SMC thấy râu chọc đỉnh/đáy cũ là vào ngược chiều ngay. Khi lực đẩy chủ động chưa bị bẻ gãy (thiếu CHoCH/MSS kèm thân nến vượt <code>ATR</code>), cú Sweep đó chỉ mở đầu cho một pha Breakout thật, lý giải mức lỗ <code>-0,52R</code> trong backtest.
          </li>
          <li>
            Giữ lại hàng chục hộp OB / FVG quá cũ trên biểu đồ. Trong bộ lọc kiểm định của Charterm, mọi POI quá <code>20</code> nến hoặc hẹp hơn <code>0,20–0,25 ATR</code> đều bị loại. Order Block tạo từ 80 nến trước thường đã cạn thanh khoản; giữ lại chỉ làm quá tải 4 khối trí nhớ làm việc và khiến bạn vào lệnh thiếu căn cứ.
          </li>
          <li>
            Đánh nến Pinbar hay Engulfing giữa vùng trống (Location Blindness). Một cây Pinbar đẹp nhưng không có tường lệnh Limit hay vùng mất cân bằng nào đỡ phía sau chỉ là nhiễu ngẫu nhiên. Price Action chỉ dùng làm tín hiệu kích hoạt (trigger), không thay thế được vị trí (location).
          </li>
          <li>
            Ép một Execution Model cho mọi setup. Dùng <code>limit_ce</code> cho tất cả kèo làm bạn lỡ sóng sau chuỗi <code>smc_a_sequence</code> (giá đã xác nhận Sweep + MSS thường đi thẳng, khiến Expectancy ở <code>limit_ce</code> rơi từ <code>+0,19R</code> về <code>0,00R</code>). Ngược lại, dùng <code>confirmation</code> cho <code>breakout_retest</code> đẩy bạn vào mua đỉnh, bán đáy ngay trước nhịp giá hồi về retest.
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
        badge="Phần 6, Phòng thí nghiệm"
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
                  ? "Khả thi, Lợi thế rõ"
                  : prescription.tone === "warning"
                    ? "Thận trọng, Cần bộ lọc"
                    : "Cảnh báo, Kỳ vọng âm"}
              </Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div className="rounded-md border border-border/70 bg-background p-3">
                <div className="text-xs text-muted-foreground mb-1">Setup ưu tiên</div>
                <div className="font-medium text-foreground">{prescription.primarySetup}</div>
              </div>
              <div className="rounded-md border border-border/70 bg-background p-3">
                <div className="text-xs text-muted-foreground mb-1">Execution Model phù hợp</div>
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
        badge="Phần 7, Khung hợp nhất"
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
            kicker="Tầng 1, Support & Resistance (Ở đâu)"
            title="Vẽ tối đa 2–3 vùng S/R HTF dạng dải ATR"
            badgeColor="blue"
          >
            Chỉ đánh dấu vùng thanh khoản cấp cao trên D1/H4/H1 (PDH/PDL, đỉnh/đáy phiên trước, biên tích lũy lớn). Không kẻ dày đặc đường ngang trên M5 làm rối mắt.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Tầng 2, SMC (Bẫy & Mất cân bằng)"
            title="Đợi Sweep + Displacement MSS tạo POI tươi"
            badgeColor="indigo"
          >
            Khi giá chạm tầng 1, quan sát xem liệu cụm stop-loss sau S/R vừa bị quét hay biên vùng vừa bị phá dứt khoát (Range &gt; <code>1,2× ATR</code>). Chỉ giữ lại FVG hoặc Order Block mới hình thành trong vòng <code>≤ 20</code> nến.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={3}
            kicker="Tầng 3, Price Action (Thời điểm)"
            title="Xác nhận từ chối giá hoặc khớp Limit đúng Model"
            badgeColor="amber"
          >
            Với <code>breakout_retest</code> trên Vàng/FX, ưu tiên chờ <code>retest</code> hoặc <code>limit_ce</code> tại biên vùng vừa phá trong Killzone. Với chuỗi <code>smc_a_sequence</code> sau Sweep + MSS, ưu tiên nến từ chối hoặc đóng cửa reclaim xác nhận (<code>confirmation</code>).
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={4}
            kicker="Tầng 4, Toán học & Thực thi"
            title="R:R ≥ 2,0, Rủi ro 0,25%–0,50%, Đệm Bid/Ask"
            badgeColor="emerald"
          >
            Đặt Stop-Loss ngoài cụm thanh khoản (vượt vùng <code>+0,25 ATR</code> hoặc sau mép ngoài POI + đệm spread). Khóa khối lượng theo công thức chuẩn trước khi bấm lệnh; không nhồi thêm vị thế ngược chiều dưới mọi lý do.
          </ArticlePillarCard>
        </div>

        <ArticleCallout variant="success" title="Kết luận mang ra khỏi bài nghiên cứu">
          <ArticleParagraph>
            <strong>Support &amp; Resistance</strong> cho biết tọa độ lệnh chờ, <strong>SMC</strong> chỉ ra chỗ bẫy thanh khoản và vùng mất cân bằng còn tươi, còn <strong>Price Action</strong> xác nhận phản ứng ngay lúc giá chạm vùng. Trader đi đường dài không bám vào tên trường phái, mà bám vào cơ chế khớp lệnh đằng sau cây nến và con số Expectancy đã kiểm chứng.
          </ArticleParagraph>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
