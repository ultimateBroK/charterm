"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BrainIcon,
  CheckCircle2Icon,
  CompassIcon,
  EyeIcon,
  FilterIcon,
  LayersIcon,
  SlidersIcon,
  TargetIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleEpigraph,
  ArticleImage,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { SimplifyIndicatorOverloadChart } from "../diagrams/charts/simplify-indicator-overload-chart";
import { LatexMath } from "../diagrams/latex-math";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "giai-phau-con-te-liet-nao-bo",
    label: "Vì sao biểu đồ hiện tại làm não bị đứng hình",
    icon: BrainIcon,
    cat: "Phần 1, Chẩn đoán quá tải",
  },
  {
    id: "khoa-hoc-nhan-thuc-va-tai-chinh-hanh-vi",
    label: "Giới hạn 4 khối thông tin, Hick–Hyman và Barber–Odean",
    icon: ActivityIcon,
    cat: "Phần 2, Khoa học nhận thức",
  },
  {
    id: "nguyen-ly-ba-cau-hoi-doc-lap",
    label: "Một câu hỏi, một lớp dữ liệu",
    icon: CompassIcon,
    cat: "Phần 3, Nguyên lý tinh giản",
  },
  {
    id: "bang-phan-quyet-9-chi-bao",
    label: "Rà soát 9 chỉ báo: giữ gì, gộp gì, bỏ gì?",
    icon: FilterIcon,
    cat: "Phần 4, Kiểm toán 9 chỉ báo",
  },
  {
    id: "phong-thuc-hanh-do-tai-nhan-thuc",
    label: "Bộ đo tải nhận thức khi bật/tắt 9 chỉ báo",
    icon: SlidersIcon,
    cat: "Phần 5, Mô phỏng tương tác",
  },
  {
    id: "lo-trinh-3-tuan-va-vong-lap-60-giay",
    label: "Lộ trình 3 tuần bỏ bớt chỉ báo và quy trình đọc giá 60 giây",
    icon: TargetIcon,
    cat: "Phần 6, Lộ trình thực hành",
  },
  {
    id: "huong-cai-tien-ux-cho-charterm",
    label: "Gợi ý sắp xếp giao diện biểu đồ gọn hơn (Progressive Disclosure)",
    icon: EyeIcon,
    cat: "Phần 7, Kiến trúc UX",
  },
];

const KPI_CARDS = [
  {
    value: "6–8 / 9 lớp",
    label: "Số chỉ báo bật sẵn ở preset mặc định (trend_pullback 6/9) và smc_pro (8/9)",
  },
  {
    value: "≤ 4 khối",
    label: "Số khối thông tin trí nhớ làm việc xử lý tốt cùng lúc (Cowan, 2001)",
  },
  {
    value: "0–2 lớp",
    label: "Mục tiêu giữ lại trên biểu đồ chính: cấu trúc giá và vùng thanh khoản",
  },
  {
    value: "60 giây",
    label: "Thời gian đọc bối cảnh, tìm vùng thanh khoản, chọn 1 điểm chờ và đặt cảnh báo",
  },
];

const CURRENT_INDICATORS_AUDIT = [
  {
    key: "htf",
    name: "HTF Key Levels (PDH/PDL, 2D, PWH/PWL)",
    defaultState: "Tắt (Mặc định), Bật (smc_pro)",
    verdict: "Giữ, ưu tiên số 1",
    reason:
      "Mốc rõ ràng nhất vì không qua công thức làm mượt. Nên bỏ bớt 2D High/Low, chỉ giữ PDH/PDL và PWH/PWL.",
  },
  {
    key: "liq",
    name: "Liquidity Pools & Sweeps (BSL/SSL)",
    defaultState: "Tắt (Mặc định), Bật (smc_pro)",
    verdict: "Gộp với HTF hoặc chọn 1 trong 2",
    reason:
      "Tia BSL PDH / SSL PDL trùng trực tiếp với HTF. Chỉ cần giữ EQH/EQL, Asia H/L gần giá và cảnh báo Sweep; ẩn bớt Swing vặt.",
  },
  {
    key: "ob",
    name: "SMC Order Blocks (+OB/-OB, +BB/-BB, FVG)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "Rút gọn, tắt mặc định",
    reason:
      "Một công tắc nhưng vẽ liền 3 loại vùng (OB, Breaker, FVG) kèm đường 50% MT/CE. Nên tự kẻ tay hoặc chỉ hiện 1 vùng tươi gần giá.",
  },
  {
    key: "ema",
    name: "EMA 89 (Xu hướng dài hạn)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "Tùy chọn, dùng làm phanh tâm lý",
    reason:
      "Giúp tránh bắt dao rơi khi bạn mới tập đọc sóng. Khi đã quen nhìn HH/HL hoặc khi giá đi ngang thì tắt.",
  },
  {
    key: "pp",
    name: "Fibonacci Pivot Points (P, R1–R5, S1–S5)",
    defaultState: "Tắt (Mặc định), Bật (smc_pro)",
    verdict: "Bỏ khỏi biểu đồ chính",
    reason:
      "Vẽ tới 11 mức mỗi kỳ kèm vùng màu cũ nên đâu cũng trông như cản. Trader dễ sợ vào lệnh hoặc chốt non liên tục.",
  },
  {
    key: "vwap",
    name: "Anchored VWAP & Dải ±1.5σ",
    defaultState: "Bật (Mặc định)",
    verdict: "Bỏ trên FX và Vàng CFD",
    reason:
      "FX và Vàng CFD chỉ có tick volume của từng sàn. Dải mây ±1.5σ chiếm chỗ và hay báo ngược với EMA 89.",
  },
  {
    key: "mtf_dash",
    name: "Bảng Đồng Thuận MTF (m1–h4)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "Tách ra ngoài biểu đồ",
    reason:
      "Tiện để lọc cặp đầu phiên. Để nổi ngay trên biểu đồ lúc canh lệnh sẽ làm bạn đổi ý theo từng tick giá.",
  },
  {
    key: "kz",
    name: "ICT Killzones (Asia, London, NY AM/PM)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "Đổi cách vẽ, không phủ hộp lên nến",
    reason:
      "Giờ phiên rất quan trọng, nhưng hộp màu cao bằng biên độ phiên che thân nến và làm khó đọc râu. Chuyển xuống trục thời gian sẽ gọn hơn.",
  },
  {
    key: "breaks",
    name: "Market Breaks (Cuối tuần / Lễ ≥ 12h)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "Giữ mờ hoặc tắt giữa tuần",
    reason:
      "Hữu ích vào Thứ Hai để thấy khoảng trống cuối tuần. Giữa tuần nên tắt để mạch đọc nến không bị ngắt.",
  },
];

const THREE_LEAN_PROFILES = [
  {
    name: "Cấu hình A, Nến Trơn (0/9)",
    badge: "Kỷ luật tối đa",
    variant: "emerald" as const,
    onList: "Tắt toàn bộ 9 chỉ báo (clean)",
    drawings: "Tự tay kẻ tối đa 2 đường ngang (PDH/PDL) và 1 hộp vùng chờ (POI).",
    forWho: "Trader muốn luyện mắt đọc HH/HL và thôi phụ thuộc vào hộp máy vẽ sẵn.",
  },
  {
    name: "Cấu hình B, Bản Đồ Thanh Khoản (2/9)",
    badge: "Khuyên dùng 80% thời gian",
    variant: "blue" as const,
    onList: "Chỉ bật HTF + Liquidity (Auto-Focus)",
    drawings: "Không cần vẽ thêm. Màn hình chỉ còn nến sạch và 2–3 tia thanh khoản gần giá.",
    forWho: "Trader đánh đảo chiều quét thanh khoản, breakout–retest hoặc SMC gọn mà không muốn hộp màu che nến.",
  },
  {
    name: "Cấu hình C, Thuận Sóng Tối Giản (2/9)",
    badge: "Người mới giữ nhịp",
    variant: "amber" as const,
    onList: "Chỉ bật EMA 89 + HTF (PDH/PDL)",
    drawings: "Quy tắc cứng: H1 trên EMA 89 chỉ canh Mua khi giá phản ứng tại vùng cầu/PDL. Không bật thêm Pivot hay VWAP.",
    forWho: "Người hay đánh ngược sóng, cần 1 đường tham chiếu để phanh lại các lệnh bắt đỉnh/đáy sớm.",
  },
];

const SIMPLIFICATION_FLOWCHART = `flowchart LR
  Q1["1. Hướng (20 giây)\\nCấu trúc H4/H1 tăng, giảm hay range?\\n(Hoặc 1 đường EMA 89)"] --> Q2["2. Vị trí (15 giây)\\nĐích thanh khoản PDH/PDL hay EQH/EQL ở đâu?"]
  Q2 --> Q3["3. Hành vi tại vùng (25 giây)\\nNến có quét râu hoặc đóng cửa MSS tại vùng chờ?"]
  Q3 -- "Chưa chạm vùng" --> W["Đặt Price Alert, Đóng chart"]
  Q3 -- "Đã chạm + Xác nhận" --> E["Tính Lot theo SL, Vào 1 lệnh duy nhất"]`;

type SimIndicatorKey = "htf" | "liq" | "ob" | "ema" | "pp" | "vwap" | "mtf_dash" | "kz" | "breaks";

interface SimIndicatorMeta {
  key: SimIndicatorKey;
  label: string;
  role: "Hướng" | "Vị trí" | "Hình học POI" | "Thời gian";
  chunks: number;
  fillsScreenWithBoxes: boolean;
}

const SIM_INDICATORS: SimIndicatorMeta[] = [
  { key: "htf", label: "HTF Key Levels (PDH/PDL/PWH/PWL)", role: "Vị trí", chunks: 2, fillsScreenWithBoxes: false },
  { key: "liq", label: "Liquidity Pools & Sweeps (BSL/SSL)", role: "Vị trí", chunks: 2, fillsScreenWithBoxes: false },
  { key: "ob", label: "SMC OB + Breaker + FVG + 50% MT/CE", role: "Hình học POI", chunks: 3, fillsScreenWithBoxes: true },
  { key: "ema", label: "EMA 89 Xu hướng", role: "Hướng", chunks: 1, fillsScreenWithBoxes: false },
  { key: "vwap", label: "Anchored VWAP ±1.5σ Cloud", role: "Hướng", chunks: 2, fillsScreenWithBoxes: true },
  { key: "mtf_dash", label: "Bảng Đồng Thuận MTF", role: "Hướng", chunks: 2, fillsScreenWithBoxes: false },
  { key: "pp", label: "Fibonacci Pivots (R1–R5 / S1–S5)", role: "Vị trí", chunks: 3, fillsScreenWithBoxes: true },
  { key: "kz", label: "ICT Killzones (Hộp phủ nến)", role: "Thời gian", chunks: 1, fillsScreenWithBoxes: true },
  { key: "breaks", label: "Market Breaks (Nghỉ phiên)", role: "Thời gian", chunks: 1, fillsScreenWithBoxes: true },
];

const SIM_PRESETS: Record<
  "smc_pro" | "trend_pullback" | "liquidity_map" | "clean",
  { label: string; active: Record<SimIndicatorKey, boolean> }
> = {
  smc_pro: {
    label: "smc_pro (8/9)",
    active: {
      htf: true,
      liq: true,
      ob: true,
      ema: true,
      vwap: false,
      mtf_dash: true,
      pp: true,
      kz: true,
      breaks: true,
    },
  },
  trend_pullback: {
    label: "Mặc định, trend_pullback (6/9)",
    active: {
      htf: false,
      liq: false,
      ob: true,
      ema: true,
      vwap: true,
      mtf_dash: true,
      pp: false,
      kz: true,
      breaks: true,
    },
  },
  liquidity_map: {
    label: "Đề xuất, Bản đồ Thanh khoản (2/9)",
    active: {
      htf: true,
      liq: true,
      ob: false,
      ema: false,
      vwap: false,
      mtf_dash: false,
      pp: false,
      kz: false,
      breaks: false,
    },
  },
  clean: {
    label: "Nến Trơn, Clean (0/9)",
    active: {
      htf: false,
      liq: false,
      ob: false,
      ema: false,
      vwap: false,
      mtf_dash: false,
      pp: false,
      kz: false,
      breaks: false,
    },
  },
};

function IndicatorDetoxSimulator() {
  const [active, setActive] = useState<Record<SimIndicatorKey, boolean>>(
    () => ({ ...SIM_PRESETS.trend_pullback.active }),
  );

  const toggle = (key: SimIndicatorKey) => {
    setActive((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const applyPreset = (id: keyof typeof SIM_PRESETS) => {
    setActive({ ...SIM_PRESETS[id].active });
  };

  const analysis = useMemo(() => {
    const enabled = SIM_INDICATORS.filter((item) => active[item.key]);
    const switchCount = enabled.length;
    const rawChunks = enabled.reduce((acc, item) => acc + item.chunks, 0);
    // Add baseline raw candlestick structure (2 chunks: swing structure + current candle reaction)
    const totalChunks = Math.max(2, rawChunks + 2);
    const boxLayers = enabled.filter((item) => item.fillsScreenWithBoxes).length;

    const warnings: string[] = [];
    const biasCount = enabled.filter((i) => i.role === "Hướng").length;
    if (biasCount >= 2) {
      warnings.push(
        `Trùng câu hỏi Hướng (${biasCount} lớp: ${enabled
          .filter((i) => i.role === "Hướng")
          .map((i) => i.key)
          .join(" + ")}): dễ báo ngược nhau khi giá đi ngang.`,
      );
    }
    if (active.htf && active.pp) {
      warnings.push(
        "Trùng dữ liệu phiên trước: HTF (PDH/PDL) và Fibonacci Pivot đều tính từ High/Low ngày trước nhưng vẽ 2 bộ nhãn khác nhau.",
      );
    }
    if (active.htf && active.liq) {
      warnings.push(
        "Lưu ý giao thoa HTF + Liquidity: bật Auto-Focus để gộp PDH/PDL với tia BSL/SSL, tránh lặp nhãn ở cạnh phải.",
      );
    }
    if (boxLayers >= 2) {
      warnings.push(
        `Nhiều hộp/mây che nến (${boxLayers} lớp): thân nến và bóng rút chân khó nhìn hơn.`,
      );
    }

    const hickFactor = (1 + Math.log2(Math.max(1, totalChunks))).toFixed(2);
    const loadPct = Math.min(100, Math.round((totalChunks / 12) * 100));

    let verdict = "GỌN, DƯỚI NGƯỠNG 4 KHỐI";
    let badgeVariant: "success" | "info" | "warning" | "destructive" = "success";
    let progressColor: "success" | "info" | "warning" | "destructive" = "success";
    let advice =
      "Biểu đồ thoáng. Bạn đọc ngay được cấu trúc nến và mốc thanh khoản chính trong dưới 60 giây.";

    if (totalChunks >= 9) {
      verdict = "QUÁ TẢI, DỄ ĐỨNG HÌNH";
      badgeVariant = "destructive";
      progressColor = "destructive";
      advice =
        "Số khối thông tin đã vượt xa ngưỡng 4 khối của Cowan. Tắt bớt về Bản đồ Thanh khoản (2/9) hoặc Nến Trơn (0/9) để dễ đọc giá hơn.";
    } else if (totalChunks >= 6) {
      verdict = "HƠI DÀY, CẬN NGƯỠNG NHIỄU";
      badgeVariant = "warning";
      progressColor = "warning";
      advice =
        "Đã nhẹ hơn preset mặc định nhưng vẫn dư lớp trùng. Thử tắt bớt hộp OB/KZ hoặc chỉ giữ tối đa 2 công tắc.";
    } else if (totalChunks >= 4 && warnings.length > 0) {
      verdict = "GỌN, NÊN BẬT AUTO-FOCUS";
      badgeVariant = "info";
      progressColor = "info";
      advice =
        "Cấu hình gọn rồi. Chỉ cần bật Auto-Focus (clarityMode = focus) để tránh lặp nhãn PDH/PDL.";
    }

    return {
      switchCount,
      totalChunks,
      boxLayers,
      hickFactor,
      loadPct,
      warnings,
      verdict,
      badgeVariant,
      progressColor,
      advice,
    };
  }, [active]);

  return (
    <ArticleCard variant="emerald" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Interactive Cognitive Load Audit, Charterm 9-Indicator Suite
          </div>
          <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground mt-0.5">
            Bộ đo tải nhận thức khi bật/tắt 9 chỉ báo
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(SIM_PRESETS) as Array<keyof typeof SIM_PRESETS>).map((id) => (
            <Button
              key={id}
              size="xs"
              variant="outline"
              onClick={() => applyPreset(id)}
            >
              {SIM_PRESETS[id].label}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border-subtle bg-muted/30 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-2xl font-bold tabular-nums text-foreground">
              {analysis.switchCount} / 9
            </span>
            <Badge variant={analysis.badgeVariant} size="sm" className="font-mono">
              {analysis.verdict}
            </Badge>
          </div>
          <div className="text-xs font-mono text-muted-foreground tabular-nums">
            Tải bộ nhớ làm việc:{" "}
            <strong className="text-foreground">{analysis.totalChunks} khối</strong>, Hệ số
            Hick: <strong className="text-foreground">{analysis.hickFactor}x</strong>
          </div>
        </div>

        <Progress
          value={analysis.loadPct}
          color={analysis.progressColor}
          size="md"
          label="Mức bão hòa nhận thức (ngưỡng khỏe mạnh ≤ 4 khối)"
          valueLabel={`${analysis.totalChunks} / 4+ khối`}
        />

        <p className="text-xs sm:text-sm text-foreground leading-relaxed">{analysis.advice}</p>

        {analysis.warnings.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-border-subtle">
            {analysis.warnings.map((w) => (
              <div
                key={w}
                className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400"
              >
                <AlertTriangleIcon className="size-3.5 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {SIM_INDICATORS.map((item) => {
          const isOn = Boolean(active[item.key]);
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggle(item.key)}
              className={cn(
                "text-left rounded-xl border p-3 transition-colors space-y-1.5 cursor-pointer",
                isOn
                  ? "border-primary/45 bg-primary/8"
                  : "border-border-subtle bg-card hover:bg-muted/40",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-micro font-mono uppercase tracking-wider text-muted-foreground">
                  {item.role}, +{item.chunks} khối
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-[11px] font-mono font-semibold",
                    isOn ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
                  )}
                >
                  <CheckCircle2Icon className="size-3.5" />
                  <span>{isOn ? "Đang bật" : "Đã tắt"}</span>
                </span>
              </div>
              <div className="text-xs font-semibold text-foreground leading-snug">
                {item.label}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {item.fillsScreenWithBoxes ? "Phủ hộp/mây lên vùng nến" : "Chỉ vẽ tia mảnh hoặc nhãn"}
              </div>
            </button>
          );
        })}
      </div>
    </ArticleCard>
  );
}

export function TinhGianChiBaoDonGianHoaDocThiTruong2026Article() {
  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      topicLabel="Tâm lý & Tinh giản Biểu đồ"
      readTime="18 phút đọc"
      autoNumber
    >
      <ArticleEpigraph
        kicker="Nghiên cứu tinh giản chỉ báo, Charterm Research Desk"
        quote="Nhiều trader nghĩ thêm dữ kiện là thêm chắc chắn, nhưng thực tế lại khiến đầu óc đứng hình. Bạn nhìn màn hình 15 phút vẫn không quyết được hướng đi, rồi bấm lệnh trong mệt mỏi chỉ để hết cảm giác lưỡng lự."
        author="Charterm Research Desk, Kiểm toán từ 9 công tắc biểu đồ & Tài liệu Price Action 2026"
        date="05/12/2026"
        icon={EyeIcon}
      />

      <ArticleSection
        id="giai-phau-con-te-liet-nao-bo"
        title="Vì sao biểu đồ hiện tại làm não bị đứng hình"
        subtitle="Nhìn biểu đồ thấy rối không phải vì bạn thiếu kiến thức, mà vì màn hình bắt não xử lý quá nhiều tín hiệu trùng nhau cùng lúc"
        icon={BrainIcon}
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
          Mở một biểu đồ đầy đủ tính năng, bạn dễ thấy nó giống buồng lái máy bay. Trên giá có EMA
          89, dọc theo nến là Anchored VWAP kèm hai dải ±1,5σ. Chồng lên thân nến là hộp Order Block,
          Breaker Block, Fair Value Gap, hộp phiên Killzones và hộp nghỉ cuối tuần. Bên cạnh phải
          còn vắt ngang các tia PDH/PDL, BSL/SSL cùng hàng loạt mức Fibonacci Pivot R1–R5, S1–S5.
        </ArticleParagraph>

        <ArticleParagraph>
          Kiểm tra trực tiếp mã nguồn terminal (<code>lib/desk/indicator-profiles.ts</code> và{" "}
          <code>lib/desk/chart-cleaner.ts</code>) cho thấy preset mặc định{" "}
          <code>trend_pullback</code> đã bật sẵn <strong>6 trên 9 công tắc</strong> (
          <code>mtf_dash</code>, <code>ema</code>, <code>vwap</code>, <code>ob</code>,{" "}
          <code>kz</code>, <code>breaks</code>). Chuyển sang <code>smc_pro</code> thì con số lên
          tới <strong>8 trên 9 công tắc</strong>, chưa kể các đường lệnh đang mở.
        </ArticleParagraph>

        <ArticleParagraph>
          Hệ thống đã có chế độ <em>Auto-Focus</em> (<code>clarityMode = "focus"</code>) để gộp tia
          trùng và giữ 2–3 tia mỗi phía giá. Dù vậy, trader vẫn dễ bị ngợp vì ba lỗi chồng chéo dưới
          đây.
        </ArticleParagraph>

        <ArticleSubheading
          badge="1.1"
          title="Trùng lặp ý nghĩa (Semantic Redundancy)"
          subtitle="Nhiều chỉ báo khác nhau thực chất chỉ mô tả một thông tin nhưng dùng tên gọi và màu khác nhau"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-3">
          <ArticlePillarCard
            pillarNumber={1}
            kicker="Lỗi lặp #1"
            title="Ba tên gọi cho cùng mốc hôm qua"
            badgeColor="amber"
          >
            HTF vẽ tia PDH/PDL; Liquidity cũng gắn nhãn BSL PDH / SSL PDL; còn Fibonacci Pivot lại
            lấy chính High/Low/Close hôm qua để tính R1–R5, S1–S5. Mắt thấy 3 nhãn nên não tưởng có
            3 bằng chứng độc lập.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Lỗi lặp #2"
            title="Ba công cụ cùng hỏi giá đi hướng nào"
            badgeColor="blue"
          >
            EMA 89, Anchored VWAP ngày và bảng MTF Confluence đều trả lời một câu hỏi về xu hướng.
            Lúc chúng chỉ cùng chiều thì thừa. Lúc chúng lệch nhau, bạn khựng lại ngay.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={3}
            kicker="Lỗi lặp #3"
            title="Một công tắc vẽ 3 lớp hộp"
            badgeColor="red"
          >
            Bật ob là máy vẽ cùng lúc Order Block (+OB/-OB), Breaker Block (+BB/-BB), đường 50% Mean
            Threshold và FVG kèm 50% CE. Khu vực quanh giá nhanh chóng đầy hình chữ nhật.
          </ArticlePillarCard>
        </div>

        <ArticleSubheading
          badge="1.2"
          title="Mất độ tương phản của nến vì quá nhiều hộp màu"
          subtitle="Khi hộp màu bán trong suốt đè lên thân nến, dữ liệu gốc bị đẩy ra phía sau"
        />

        <ArticleParagraph>
          Trên biểu đồ nến, thân nến, râu từ chối và giá đóng cửa là dữ liệu gốc quan trọng nhất.
          Nhưng khi hộp <code>kz</code> (Killzone), hộp <code>breaks</code>, hộp{" "}
          <code>ob/bb/fvg</code>, mây <code>vwap</code> và vùng <code>pp-zone</code> cùng nằm đè
          lên nhau, cây nến mất hẳn độ tương phản. Thay vì thấy ngay cú rút râu quét thanh khoản,
          mắt bạn lại bị hút vào viền hộp và nhãn chữ.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026/nhieu-thi-giac-vs-nen-tron.jpg"
          alt="So sánh trực quan giữa biểu đồ bị che kín bởi các lớp hộp chỉ báo và biểu đồ nến trơn chỉ giữ một đường thanh khoản"
          caption="Bên trái: bão hòa kênh thị giác khi hộp phiên, mây độ lệch và khối OB/FVG chồng lên thân nến. Bên phải: nến sạch kết hợp duy nhất một mốc giá trọng yếu."
        />
      </ArticleSection>

      <ArticleSection
        id="khoa-hoc-nhan-thuc-va-tai-chinh-hanh-vi"
        title="Giới hạn 4 khối thông tin, Hick–Hyman và Barber–Odean"
        subtitle="Đứng hình khi phân tích không phải do yếu tâm lý, mà do trí nhớ làm việc có giới hạn sinh học"
        icon={ActivityIcon}
      >
        <ArticleParagraph>
          Khi cố theo dõi 6 đến 8 chỉ báo trong cùng một giây, bạn đang làm ngược lại ba kết quả
          quen thuộc của tâm lý học nhận thức và tài chính hành vi.
        </ArticleParagraph>

        <ArticleSubheading
          badge="2.1"
          title="Giới hạn 4 khối thông tin của Cowan (2001) và Định luật Hick–Hyman"
        />

        <ArticleParagraph>
          Tổng hợp nghiên cứu của Nelson Cowan (2001, <em>Behavioral and Brain Sciences</em>) cho
          thấy trí nhớ làm việc chỉ giữ và xử lý trơn tru tối đa khoảng{" "}
          <strong>4 khối thông tin độc lập</strong> cùng lúc. Nếu biểu đồ hiện đồng thời EMA, dải
          VWAP, 4 hộp OB/FVG, 6 tia HTF/BSL và 4 mức Pivot gần giá, bạn phải đối chiếu 10–14 khối,
          vượt xa sức chứa của não.
        </ArticleParagraph>

        <LatexMath
          title="Định luật Hick–Hyman (Hick, 1952)"
          math="RT = a + b \log_2(n)"
          description="Thời gian ra quyết định (RT) tăng theo logarit của số tín hiệu cạnh tranh (n). Khi n tăng và các chỉ báo báo trái chiều, bạn dễ đứng hình hoặc bấm bừa do mệt."
        />

        <SimplifyIndicatorOverloadChart />

        <ArticleSubheading
          badge="2.2"
          title="Giao dịch càng nhiều càng hụt lợi suất: Barber & Odean (2000, 2008)"
        />

        <ArticleParagraph>
          Trong bài nghiên cứu <em>Trading Is Hazardous to Your Wealth</em> (
          <em>The Journal of Finance</em>, 2000), Brad Barber và Terrance Odean phân tích dữ liệu
          của <strong>66.465 hộ gia đình</strong> giai đoạn 1991–1996. Nhóm giao dịch năng động
          nhất chỉ đạt lợi suất ròng trung bình <strong>11,4%/năm</strong>, thua xa mức{" "}
          <strong>17,9%/năm</strong> của thị trường.
        </ArticleParagraph>

        <ArticleParagraph>
          Nghiên cứu tiếp theo <em>All That Glitters</em> (2008) giải thích thêm: nhà đầu tư cá nhân
          dễ bị kéo theo những tín hiệu gây chú ý mạnh. Một màn hình đầy chỉ báo nhấp nháy hoạt động
          như mồi nhử, khiến bạn soi nhiễu ở khung nhỏ và bấm lệnh nhiều hơn cần thiết.
        </ArticleParagraph>

        <ArticleQuote
          quote="Qua một ngưỡng tối thiểu, thêm thông tin không làm bạn đoán đúng hơn. Nó chỉ khiến bạn tự tin ảo hơn hoặc chần chừ lâu hơn."
          context="Tổng hợp từ Barber & Odean (2000, 2008) & Tâm lý học Nhận thức"
        />
      </ArticleSection>

      <ArticleSection
        id="nguyen-ly-ba-cau-hoi-doc-lap"
        title="Một câu hỏi, một lớp dữ liệu"
        subtitle="Trong Pure Price Action 2026, quyết định vào lệnh chỉ xoay quanh ba câu hỏi. Hai chỉ báo trả lời cùng một câu thì bỏ bớt một."
        icon={CompassIcon}
      >
        <ArticleParagraph>
          Biểu đồ gây ngợp vì bạn <strong>bật mọi thứ lên cùng lúc</strong> thay vì{" "}
          <strong>hỏi lần lượt từng câu</strong>. Một cách đọc thị trường gọn gàng chỉ cần trả lời
          đúng ba câu hỏi không chồng lên nhau.
        </ArticleParagraph>

        <MermaidDiagram
          title="Luồng đọc thị trường tuần tự 3 câu hỏi"
          chart={SIMPLIFICATION_FLOWCHART}
          description="Mỗi câu hỏi chỉ đi kèm tối đa 1 lớp dữ liệu trên biểu đồ, thay cho 6–8 chỉ báo bật cùng lúc"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Câu hỏi 1, Hướng (Bias)
            </div>
            <h4 className="font-serif text-base font-semibold text-foreground">
              Thị trường đi hướng nào?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Chỉ nhìn chuỗi đỉnh/đáy (HH–HL hay LH–LL) trên H4/H1. Nếu cần phanh tâm lý, giữ tối đa
              1 đường <code>ema</code> 89. Đừng bật thêm <code>vwap</code> hay{" "}
              <code>mtf_dash</code> lên biểu đồ canh lệnh.
            </p>
          </ArticleCard>

          <ArticleCard variant="blue" className="p-4 space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Câu hỏi 2, Vị trí (Location)
            </div>
            <h4 className="font-serif text-base font-semibold text-foreground">
              Chờ giá phản ứng ở đâu?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Chọn <strong>1 trong 2</strong>: <code>htf</code> (PDH/PDL, PWH/PWL) hoặc{" "}
              <code>liq</code> (bể thanh khoản EQH/EQL). Tắt Pivot R1–R5/S1–S5 để tránh ảo giác chỗ
              nào cũng là cản.
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Câu hỏi 3, Hành vi (Trigger)
            </div>
            <h4 className="font-serif text-base font-semibold text-foreground">
              Ngay tại đó nến làm gì?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Đọc nến thô: râu quét thanh khoản quay đầu đóng trong vùng, hoặc nến thân dài phá cấu
              trúc nhỏ (MSS). Bạn phải giữ mặt nến sạch để nhìn rõ từng cây nến.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      <ArticleSection
        id="bang-phan-quyet-9-chi-bao"
        title="Rà soát 9 chỉ báo: giữ gì, gộp gì, bỏ gì?"
        subtitle="Đánh giá từng công tắc trong Charterm để giảm từ 6–8 lớp mặc định xuống 0–2 lớp gọn hơn"
        icon={FilterIcon}
      >
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.Head>Chỉ báo</Table.Head>
              <Table.Head>Mặc định hiện tại</Table.Head>
              <Table.Head>Đề xuất</Table.Head>
              <Table.Head>Lý do và cách rút gọn</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {CURRENT_INDICATORS_AUDIT.map((row) => (
              <Table.Row key={row.key}>
                <Table.Cell className="font-medium text-foreground">
                  <div className="font-mono text-[11px] text-muted-foreground">{row.key}</div>
                  <div>{row.name}</div>
                </Table.Cell>
                <Table.Cell className="text-xs text-muted-foreground whitespace-nowrap">
                  {row.defaultState}
                </Table.Cell>
                <Table.Cell className="font-mono text-xs font-semibold whitespace-nowrap">
                  {row.verdict}
                </Table.Cell>
                <Table.Cell className="text-xs text-muted-foreground leading-relaxed">
                  {row.reason}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>

        <ArticleCallout
          variant="info"
          title="3 cấu hình gọn thay cho 6 preset phức tạp"
          className="mt-4"
        >
          Thay vì nhớ 6 preset rồi đổi qua lại liên tục, 80% thời gian giao dịch chỉ cần một trong
          ba cấu hình dưới đây.
        </ArticleCallout>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-3">
          {THREE_LEAN_PROFILES.map((profile) => (
            <ArticleCard key={profile.name} variant={profile.variant} className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary" size="sm" className="font-mono">
                  {profile.badge}
                </Badge>
              </div>
              <h4 className="font-serif text-base font-semibold text-foreground">{profile.name}</h4>
              <div className="text-xs font-mono text-foreground">{profile.onList}</div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Kẻ tay bổ sung: {profile.drawings}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Hợp với: {profile.forWho}
              </p>
            </ArticleCard>
          ))}
        </div>
      </ArticleSection>

      <ArticleSection
        id="phong-thuc-hanh-do-tai-nhan-thuc"
        title="Bộ đo tải nhận thức khi bật/tắt 9 chỉ báo"
        subtitle="Thử bật/tắt 9 công tắc thực tế trên Charterm để thấy lúc nào trí nhớ làm việc bắt đầu quá tải và cặp chỉ báo nào đang trùng nhau"
        icon={SlidersIcon}
      >
        <ArticleParagraph>
          Chuyển thử giữa <code>smc_pro (8/9)</code>, preset mặc định{" "}
          <code>trend_pullback (6/9)</code> và <code>Bản đồ Thanh khoản (2/9)</code> bên dưới. Khi
          tắt 4 công tắc gây nhiễu, số khối cần xử lý giảm ngay về dưới ngưỡng 4 khối.
        </ArticleParagraph>

        <IndicatorDetoxSimulator />
      </ArticleSection>

      <ArticleSection
        id="lo-trinh-3-tuan-va-vong-lap-60-giay"
        title="Lộ trình 3 tuần bỏ bớt chỉ báo và quy trình đọc giá 60 giây"
        subtitle="Đừng tắt hết trong một buổi chiều rồi lại bật lên vì thấy trống. Bỏ dần từng lớp trong 3 tuần sẽ dễ giữ kỷ luật hơn."
        icon={TargetIcon}
      >
        <ArticleSubheading
          badge="6.1"
          title="Lộ trình 3 tuần chuyển từ máy vẽ sẵn sang tự đọc cấu trúc"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-3">
          <ArticlePillarCard
            pillarNumber={1}
            kicker="Tuần 1"
            title="Cắt từ 6–8 lớp xuống còn 2 lớp"
            badgeColor="blue"
          >
            Rời khỏi trend_pullback và smc_pro. Chỉ bật HTF + Liquidity (Auto-Focus) hoặc EMA 89 +
            HTF. Không mở thêm Pivot, VWAP hay hộp Killzone trong cả tuần để mắt quen với biểu đồ
            thoáng.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Tuần 2"
            title="Tự kẻ tay 1–2 vùng"
            badgeColor="amber"
          >
            Chuyển về clean (0/9). Trước phiên, tự kẻ công cụ horizontal cho PDH/PDL và 1 hộp
            fvg_box cho điểm chờ rõ nhất. Tự vẽ buộc bạn phải chọn lọc, không nhảy qua lại giữa hàng
            loạt hộp.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={3}
            kicker="Tuần 3+"
            title="Giữ Nến Trơn và ghi nhật ký đối chiếu"
            badgeColor="emerald"
          >
            Đọc H4/H1 trong 60 giây, vào lệnh theo Bảng điểm A+ rồi giữ màn hình trống suốt lúc
            lệnh chạy (Set &amp; Forget) để bớt cắt lãi non.
          </ArticlePillarCard>
        </div>

        <ArticleSubheading
          badge="6.2"
          title="Quy trình đọc thị trường 60 giây thay cho việc ngồi dán mắt vào chart"
        />

        <ArticleImage
          src="/images/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026/vong-lap-doc-gia-60-giay.jpg"
          alt="Minh họa vòng lặp 3 bước đọc thị trường trong 60 giây: bối cảnh sóng lớn, nam châm thanh khoản và nến từ chối tại mốc giá"
          caption="Quy trình 60 giây tách hẳn bước đọc bối cảnh (H4/H1) khỏi bước canh nến phản ứng, tránh nhìn nhiễu M1/M5."
        />

        <div className="space-y-2.5 my-3">
          <ArticleCard className="p-3.5">
            <div className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Bước 1 (20 giây đầu): Chốt 1 câu bối cảnh trên H4/H1
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
              Nhìn chuỗi swing: giá đang tăng, giảm hay đi ngang? Giá nằm ở nửa đắt (Premium) hay
              nửa rẻ (Discount)? Nếu 20 giây trôi qua mà vẫn chưa tóm được thành một câu rõ ràng,
              cặp này đang nhiễu. Bỏ qua luôn.
            </p>
          </ArticleCard>

          <ArticleCard className="p-3.5">
            <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
              Bước 2 (15 giây tiếp): Tìm mốc thanh khoản gần nhất
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
              Tìm mốc <code>PDH/PDL</code> hoặc <code>EQH/EQL</code> gần nhất chưa bị quét. Xem giá
              vừa quét xong để quay đầu, hay đang bị hút về phía đó.
            </p>
          </ArticleCard>

          <ArticleCard className="p-3.5">
            <div className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
              Bước 3 (25 giây cuối): Chọn 1 điểm chờ và rời màn hình
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
              Đánh dấu duy nhất 1 vùng cần thấy phản ứng (Sweep kèm nến đóng MSS hoặc Rejection).
              Đặt cảnh báo giá (Price Alert) ngay sát vùng đó rồi đóng biểu đồ. Chuông kêu mới quay
              lại.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      <ArticleSection
        id="huong-cai-tien-ux-cho-charterm"
        title="Gợi ý sắp xếp giao diện biểu đồ gọn hơn (Progressive Disclosure)"
        subtitle="Bốn thay đổi nhỏ dưới đây giúp giao diện hiển thị ít nhiễu hơn ngay từ lúc mới mở trang"
        icon={EyeIcon}
      >
        <ArticleParagraph>
          Nhiều công cụ phân tích bày hết mọi thứ tính được ngay khi bạn mở trang. Để biểu đồ giữ
          được sự tỉnh táo, giao diện nên áp dụng <strong>Progressive Disclosure</strong>: chỉ hiện
          lớp tiếp theo khi bạn thật sự cần đến nó.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-3">
          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-mono text-xs font-semibold text-foreground">
              1. Đổi preset mặc định về 2 lớp hoặc Nến Trơn
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Thay vì đặt mặc định <code>trend_pullback</code> (6/9 công tắc bật sẵn), hãy để mặc
              định là <code>clean</code> hoặc preset gọn 2 lớp (<code>htf</code> +{" "}
              <code>liq</code> chế độ <code>focus</code>, tối đa 2 tia mỗi bên).
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-mono text-xs font-semibold text-foreground">
              2. Gộp HTF và Liquidity thành một lớp
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Đưa <code>PDH/PDL/PWH/PWL</code> và các bể <code>EQH/EQL</code> về chung một nguồn
              nhãn, để không còn cảnh hai chỉ báo cùng gắn nhãn cho một mức giá ngày hôm qua.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-mono text-xs font-semibold text-foreground">
              3. Đẩy Killzone xuống trục thời gian, tách MTF khỏi biểu đồ
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Chuyển giờ mở phiên London/NY thành vạch màu mảnh dọc theo trục đáy (giống
              TimelineMark) thay vì hộp chữ nhật đè lên nến. Bảng MTF và Scorecard để ở bước lọc
              trước lệnh ngoài biểu đồ chính.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-mono text-xs font-semibold text-foreground">
              4. Hiện POI theo bán kính gần giá (Proximity Trigger)
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Chỉ hiện tối đa 1 vùng Order Block hoặc FVG gần nhất khi giá tiến vào vùng cảnh báo
              (ví dụ bán kính {"≤ 1,5 × ATR"}), thay vì bày sẵn hàng loạt hộp cũ trên toàn màn
              hình.
            </p>
          </ArticleCard>
        </div>

        <ArticleCallout
          variant="success"
          title="Chart sạch giúp bạn nhìn rõ giá trở lại"
        >
          Chỉ báo đáng giữ không phải công cụ đoán tương lai, mà là bộ lọc giúp bạn từ chối nhanh
          90% nhịp nhiễu. Vài ngày đầu màn hình trống sẽ hơi lạ mắt, nhưng chính khoảng trống đó
          giúp bạn nhìn rõ cây nến trở lại.
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
