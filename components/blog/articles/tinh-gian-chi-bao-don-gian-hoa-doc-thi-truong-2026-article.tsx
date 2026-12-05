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
  SparklesIcon,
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
    label: "Giải phẫu cơn 'tê liệt não bộ' trên biểu đồ hiện tại",
    icon: BrainIcon,
    cat: "Phần 1 · Chẩn đoán quá tải",
  },
  {
    id: "khoa-hoc-nhan-thuc-va-tai-chinh-hanh-vi",
    label: "Cơ sở khoa học: Giới hạn 4 khối thông tin, Hick–Hyman & Barber–Odean",
    icon: ActivityIcon,
    cat: "Phần 2 · Khoa học nhận thức",
  },
  {
    id: "nguyen-ly-ba-cau-hoi-doc-lap",
    label: "Nguyên lý tái thiết: 1 Câu hỏi — 1 Lớp dữ liệu (Tính trực giao)",
    icon: CompassIcon,
    cat: "Phần 3 · Nguyên lý tinh giản",
  },
  {
    id: "bang-phan-quyet-9-chi-bao",
    label: "Bảng phán quyết cho 9 chỉ báo hiện tại: Giữ gì, gộp gì, bỏ gì?",
    icon: FilterIcon,
    cat: "Phần 4 · Kiểm toán 9 chỉ báo",
  },
  {
    id: "phong-thuc-hanh-do-tai-nhan-thuc",
    label: "Phòng thực hành: Bộ đo tải nhận thức & Tinh giản cấu hình chỉ báo",
    icon: SlidersIcon,
    cat: "Phần 5 · Mô phỏng tương tác",
  },
  {
    id: "lo-trinh-3-tuan-va-vong-lap-60-giay",
    label: "Lộ trình 3 tuần 'cai nghiện chỉ báo' & Quy trình đọc thị trường 60 giây",
    icon: TargetIcon,
    cat: "Phần 6 · Lộ trình thực hành",
  },
  {
    id: "huong-cai-tien-ux-cho-charterm",
    label: "Lời khuyên thiết kế hiển thị tương lai (Progressive Disclosure)",
    icon: SparklesIcon,
    cat: "Phần 7 · Kiến trúc UX",
  },
];

const KPI_CARDS = [
  {
    value: "6–8 / 9 lớp",
    label: "Số chỉ báo đang bật sẵn ở preset mặc định (trend_pullback 6/9) và smc_pro (8/9)",
  },
  {
    value: "≤ 4 khối",
    label: "Ngưỡng dung lượng trí nhớ làm việc (Cowan, 2001) trước khi não tràn và tê liệt",
  },
  {
    value: "0–2 lớp",
    label: "Mục tiêu tinh giản trên biểu đồ nến chính: chỉ giữ cấu trúc giá và vùng thanh khoản",
  },
  {
    value: "60 giây",
    label: "Thời gian tối đa để đọc Bối cảnh → Thanh khoản → Chọn 1 điểm chờ và đặt Alert",
  },
];

const CURRENT_INDICATORS_AUDIT = [
  {
    key: "htf",
    name: "HTF Key Levels (PDH/PDL, 2D, PWH/PWL)",
    defaultState: "Tắt (Mặc định) · Bật (smc_pro)",
    verdict: "GIỮ · Ưu tiên số 1",
    reason:
      "Mốc khách quan nhất, không qua công thức làm mượt. Tuy nhiên nên bỏ bớt 2D High/Low và chỉ giữ PDH/PDL + PWH/PWL.",
  },
  {
    key: "liq",
    name: "Liquidity Pools & Sweeps (BSL/SSL)",
    defaultState: "Tắt (Mặc định) · Bật (smc_pro)",
    verdict: "GỘP với HTF (hoặc chọn 1 trong 2)",
    reason:
      "Tia BSL PDH / SSL PDL trùng trực tiếp với HTF. Chỉ cần giữ EQH/EQL, Asia H/L gần giá và cảnh báo Sweep; ẩn bớt Swing vặt.",
  },
  {
    key: "ob",
    name: "SMC Order Blocks (+OB/-OB, +BB/-BB, FVG)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "TINH GIẢN MẠNH · Tắt mặc định",
    reason:
      "Một công tắc nhưng vẽ tới 3 loại hình học (OB, Breaker, FVG) kèm đường 50% MT/CE. Chỉ nên tự vẽ hoặc hiện duy nhất 1 POI tươi gần giá.",
  },
  {
    key: "ema",
    name: "EMA 89 (Xu hướng dài hạn)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "TÙY CHỌN · Dùng như phanh tâm lý",
    reason:
      "Chỉ hữu ích để tránh bắt dao rơi ở giai đoạn đầu; khi đã đọc được HH/HL hoặc khi thị trường đi ngang thì nên tắt.",
  },
  {
    key: "pp",
    name: "Fibonacci Pivot Points (P, R1–R5, S1–S5)",
    defaultState: "Tắt (Mặc định) · Bật (smc_pro)",
    verdict: "NÊN BỎ khỏi biểu đồ chính",
    reason:
      "Tối đa 11 mức mỗi kỳ cộng thêm vùng phát sáng lịch sử khiến đâu cũng thành cản, tạo tâm lý sợ vào lệnh hoặc chốt non liên tục.",
  },
  {
    key: "vwap",
    name: "Anchored VWAP & Dải ±1.5σ",
    defaultState: "Bật (Mặc định)",
    verdict: "NÊN BỎ trên FX / Vàng CFD",
    reason:
      "Thị trường CFD/FX phi tập trung chỉ có tick volume cục bộ; nền mây ±1.5σ chiếm diện tích lớn và dễ mâu thuẫn với EMA 89.",
  },
  {
    key: "mtf_dash",
    name: "Bảng Đồng Thuận MTF (m1–h4)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "CHUYỂN RA KHỎI CHART",
    reason:
      "Hữu ích khi lọc danh sách cặp đầu phiên, nhưng để nổi thường trực trên chart canh lệnh dễ làm lung lay kế hoạch theo từng tick.",
  },
  {
    key: "kz",
    name: "ICT Killzones (Asia, London, NY AM/PM)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "ĐỔI HÌNH THỨC · Không phủ hộp lên nến",
    reason:
      "Giờ phiên cực kỳ quan trọng, nhưng khối hộp cao bằng biên độ phiên đè lên thân nến làm mất độ tương phản đọc nến. Nên chuyển xuống trục thời gian.",
  },
  {
    key: "breaks",
    name: "Market Breaks (Cuối tuần / Lễ ≥ 12h)",
    defaultState: "Bật (Mặc định & smc_pro)",
    verdict: "GIỮ NHẸ hoặc TẮT giữa tuần",
    reason:
      "Hữu ích vào Thứ Hai để thấy Weekend Gap; khi vào giữa tuần có thể tắt để giữ mạch đọc cấu trúc liên tục.",
  },
];

const THREE_LEAN_PROFILES = [
  {
    name: "Cấu hình A · Nến Trơn (0/9)",
    badge: "Kỷ luật tối đa",
    variant: "emerald" as const,
    onList: "Tắt toàn bộ 9 chỉ báo (clean)",
    drawings: "Tự tay kẻ tối đa 2 đường ngang (PDH/PDL) + 1 hộp vùng chờ (POI).",
    forWho: "Người muốn rèn mắt đọc cấu trúc HH/HL và chấm dứt hoàn toàn việc ỷ lại hộp máy vẽ sẵn.",
  },
  {
    name: "Cấu hình B · Bản Đồ Thanh Khoản (2/9)",
    badge: "Khuyên dùng 80% thời gian",
    variant: "blue" as const,
    onList: "Chỉ bật HTF + Liquidity (Auto-Focus)",
    drawings: "Không cần vẽ thêm; giữ màn hình chỉ còn nến sạch và 2–3 tia thanh khoản gần giá.",
    forWho: "Đánh đảo chiều quét thanh khoản, breakout–retest và SMC tinh gọn mà không bị hộp màu che nến.",
  },
  {
    name: "Cấu hình C · Thuận Sóng Tối Giản (2/9)",
    badge: "Người mới giữ nhịp",
    variant: "amber" as const,
    onList: "Chỉ bật EMA 89 + HTF (PDH/PDL)",
    drawings: "Quy tắc cứng: H1 trên EMA 89 chỉ canh Mua khi giá phản ứng tại vùng cầu/PDL; cấm bật thêm Pivot hay VWAP.",
    forWho: "Người hay đánh ngược sóng, cần 1 đường tham chiếu duy nhất để phanh lại các lệnh bắt đỉnh/đáy sớm.",
  },
];

const SIMPLIFICATION_FLOWCHART = `flowchart LR
  Q1["1. Hướng (20 giây)\\nCấu trúc H4/H1 tăng, giảm hay range?\\n(Hoặc 1 đường EMA 89)"] --> Q2["2. Vị trí (15 giây)\\nĐích thanh khoản PDH/PDL hay EQH/EQL ở đâu?"]
  Q2 --> Q3["3. Hành vi tại vùng (25 giây)\\nNến có quét râu hoặc đóng cửa MSS tại vùng chờ?"]
  Q3 -- "Chưa chạm vùng" --> W["Đặt Price Alert · Đóng chart"]
  Q3 -- "Đã chạm + Xác nhận" --> E["Tính Lot theo SL · Vào 1 lệnh duy nhất"]`;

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
    label: "Mặc định · trend_pullback (6/9)",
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
    label: "Đề xuất · Bản đồ Thanh khoản (2/9)",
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
    label: "Nến Trơn · Clean (0/9)",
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
        `Trùng lặp câu hỏi Hướng (${biasCount} lớp: ${enabled
          .filter((i) => i.role === "Hướng")
          .map((i) => i.key)
          .join(" + ")}) — dễ sinh mâu thuẫn khi giá sideway.`,
      );
    }
    if (active.htf && active.pp) {
      warnings.push(
        "Trùng dữ liệu phiên trước: HTF (PDH/PDL) và Fibonacci Pivot đều tính từ High/Low ngày trước nhưng vẽ 2 bộ nhãn khác nhau.",
      );
    }
    if (active.htf && active.liq) {
      warnings.push(
        "Lưu ý giao thoa HTF + Liquidity: bật chế độ Auto-Focus để gộp PDH/PDL với tia BSL/SSL, tránh nhân đôi nhãn ở cạnh phải.",
      );
    }
    if (boxLayers >= 2) {
      warnings.push(
        `Nhiễu thị giác nặng (${boxLayers} lớp hộp/mây phủ lên nến): thân nến và bóng rút chân bị giảm độ tương phản.`,
      );
    }

    const hickFactor = (1 + Math.log2(Math.max(1, totalChunks))).toFixed(2);
    const loadPct = Math.min(100, Math.round((totalChunks / 12) * 100));

    let verdict = "TỐI ƯU · DƯỚI NGƯỠNG TRÍ NHỚ LÀM VIỆC";
    let badgeVariant: "success" | "info" | "warning" | "destructive" = "success";
    let progressColor: "success" | "info" | "warning" | "destructive" = "success";
    let advice =
      "Biểu đồ thông thoáng: mắt nhìn thấy ngay cấu trúc nến và mốc thanh khoản cốt lõi trong dưới 60 giây.";

    if (totalChunks >= 9) {
      verdict = "QUÁ TẢI NẶNG · NGUY CƠ TÊ LIỆT QUYẾT ĐỊNH";
      badgeVariant = "destructive";
      progressColor = "destructive";
      advice =
        "Số khối thông tin vượt xa ngưỡng 4 chunk của Cowan. Hãy chuyển về Bản đồ Thanh khoản (2/9) hoặc Nến Trơn (0/9) để giải phóng nhận thức.";
    } else if (totalChunks >= 6) {
      verdict = "HƠI DÀY · CẬN NGƯỠNG NHIỄU";
      badgeVariant = "warning";
      progressColor = "warning";
      advice =
        "Đã nhẹ hơn preset mặc định nhưng vẫn còn dư lớp trùng lặp. Thử tắt bớt hộp OB/KZ hoặc chỉ giữ tối đa 2 công tắc.";
    } else if (totalChunks >= 4 && warnings.length > 0) {
      verdict = "GỌN · CẦN BẬT AUTO-FOCUS";
      badgeVariant = "info";
      progressColor = "info";
      advice =
        "Cấu hình gọn gàng, chỉ cần bật Auto-Focus (clarityMode = focus) để tránh lặp nhãn PDH/PDL.";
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
            Interactive Cognitive Load Audit · Charterm 9-Indicator Suite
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
            <strong className="text-foreground">{analysis.totalChunks} khối</strong> · Hệ số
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
                <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  {item.role} · +{item.chunks} khối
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
        kicker="Nghiên cứu tinh giản chỉ báo · Charterm Research Desk"
        quote="Thứ tưởng như 'càng nhiều dữ kiện càng chắc ăn' rốt cuộc lại tạo ra trạng thái tê liệt não bộ: nhìn màn hình 15 phút mà không ra nổi quyết định rõ ràng, hoặc bấm lệnh trong mệt mỏi chỉ để thoát khỏi cảm giác lưỡng lự."
        author="Charterm Research Desk · Kiểm toán từ 9 công tắc biểu đồ & Tài liệu Price Action 2026"
        date="05/12/2026"
        icon={EyeIcon}
      />

      {/* ------------------------------------------------------------ */}
      {/* PHẦN 1: GIẢI PHẪU CƠN TÊ LIỆT NÃO BỘ                        */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="giai-phau-con-te-liet-nao-bo"
        title="Giải phẫu cơn 'tê liệt não bộ' trên biểu đồ hiện tại"
        subtitle="Khi nhìn biểu đồ thấy rối ren, vấn đề không nằm ở việc bạn thiếu kiến thức — mà nằm ở việc màn hình đang ép não xử lý quá nhiều tín hiệu trùng lặp cùng lúc"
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
          Mở một biểu đồ giao dịch đầy đủ tính năng, người ta dễ có cảm giác mình đang ngồi trong
          buồng lái máy bay: trên giá có đường EMA 89, dọc theo nến là Anchored VWAP kèm 2 dải độ
          lệch chuẩn ±1,5σ, chồng lên thân nến là hộp Order Block, Breaker Block, Fair Value Gap,
          hộp phiên Killzones, hộp nghỉ cuối tuần, còn vắt ngang cạnh phải là các tia PDH/PDL,
          BSL/SSL và hàng loạt mức Fibonacci Pivot R1–R5, S1–S5.
        </ArticleParagraph>

        <ArticleParagraph>
          Kiểm tra trực tiếp cấu hình trong mã nguồn terminal (<code>lib/desk/indicator-profiles.ts</code>{" "}
          và <code>lib/desk/chart-cleaner.ts</code>), preset mặc định khi mở máy là{" "}
          <code>trend_pullback</code> đã bật sẵn <strong>6 trên 9 công tắc</strong> (<code>mtf_dash</code>,{" "}
          <code>ema</code>, <code>vwap</code>, <code>ob</code>, <code>kz</code>, <code>breaks</code>).
          Nếu chuyển sang gói <code>smc_pro</code>, con số tăng lên <strong>8 trên 9 công tắc</strong> —
          chưa tính lớp Playbook overlay và các đường lệnh đang mở. Dù hệ thống đã có chế độ{" "}
          <em>Auto-Focus</em> (<code>clarityMode = "focus"</code>), gộp tia trùng và giới hạn 2–3
          tia mỗi phía giá, não người dùng vẫn rơi vào quá tải vì ba lỗi cấu trúc dưới đây:
        </ArticleParagraph>

        <ArticleSubheading
          badge="1.1"
          title="Trùng lặp ngữ nghĩa (Semantic Redundancy)"
          subtitle="Nhiều chỉ báo khác nhau thực chất cùng mô tả một sự thật, nhưng dùng 3 tên gọi và 3 màu sắc khác nhau"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-3">
          <ArticlePillarCard
            pillarNumber={1}
            kicker="Lỗi lặp #1"
            title="Ba cái tên cho cùng mốc hôm qua"
            badgeColor="amber"
          >
            HTF vẽ tia PDH/PDL; Liquidity cũng gắn nhãn BSL PDH / SSL PDL; còn Fibonacci Pivot lại
            lấy chính High/Low/Close hôm qua để tính R1–R5, S1–S5. Mắt thấy 3 nhãn nên não tưởng có
            3 bằng chứng độc lập.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Lỗi lặp #2"
            title="Ba công cụ hỏi cùng câu 'Hướng nào?'"
            badgeColor="blue"
          >
            EMA 89, Anchored VWAP ngày và bảng MTF Confluence đều đang trả lời cùng một câu hỏi về
            xu hướng. Khi chúng đồng thuận thì thừa; khi lệch pha nhau, não lập tức đứng hình.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={3}
            kicker="Lỗi lặp #3"
            title="Một công tắc thả 3 lớp hình học"
            badgeColor="red"
          >
            Bật công tắc ob sẽ vẽ đồng thời Order Block (+OB/-OB), Breaker Block (+BB/-BB), đường
            50% Mean Threshold và FVG kèm 50% CE — phủ dày các hình chữ nhật quanh giá.
          </ArticlePillarCard>
        </div>

        <ArticleSubheading
          badge="1.2"
          title="Bão hòa kênh thị giác (Visual Channel Saturation)"
          subtitle="Khi hộp màu bán trong suốt đè lên thân nến, dữ liệu sơ cấp bị đẩy xuống hàng thứ yếu"
        />

        <ArticleParagraph>
          Trên biểu đồ nến, bản thân cây nến (thân nến, râu từ chối, vị trí đóng cửa) là dữ liệu gốc
          quan trọng nhất. Nhưng khi các hộp <code>kz</code> (Killzone), hộp <code>breaks</code>, hộp{" "}
          <code>ob/bb/fvg</code>, mây <code>vwap</code> và vùng <code>pp-zone</code> phát sáng cùng
          nằm trên một mặt phẳng 2D, độ tương phản của nến bị giảm sút nghiêm trọng. Thay vì nhìn thấy
          ngay một cú rút râu quét thanh khoản, mắt bạn bị phân tán vào các đường viền hộp và nhãn
          chữ.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026/nhieu-thi-giac-vs-nen-tron.jpg"
          alt="So sánh trực quan giữa biểu đồ bị che kín bởi các lớp hộp chỉ báo và biểu đồ nến trơn chỉ giữ một đường thanh khoản"
          caption="Bên trái: bão hòa kênh thị giác khi hộp phiên, mây độ lệch và khối OB/FVG chồng lên thân nến. Bên phải: nến sạch kết hợp duy nhất một mốc giá trọng yếu."
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* PHẦN 2: KHOA HỌC NHẬN THỨC & TÀI CHÍNH HÀNH VI                */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="khoa-hoc-nhan-thuc-va-tai-chinh-hanh-vi"
        title="Cơ sở khoa học: Giới hạn 4 khối thông tin, Hick–Hyman & Barber–Odean"
        subtitle="Tê liệt phân tích không phải do yếu tâm lý cá nhân — nó là hệ quả tất yếu của giới hạn sinh học trong trí nhớ làm việc"
        icon={ActivityIcon}
      >
        <ArticleParagraph>
          Khi cố ép bản thân theo dõi 6 đến 8 chỉ báo cùng một giây, bạn đang đi ngược lại ba phát
          hiện nền tảng của tâm lý học nhận thức và tài chính hành vi:
        </ArticleParagraph>

        <ArticleSubheading
          badge="2.1"
          title="Giới hạn 4 khối thông tin của Cowan (2001) & Định luật Hick–Hyman"
        />

        <ArticleParagraph>
          Trong tâm lý học nhận thức, nghiên cứu tổng hợp kinh điển của Nelson Cowan (2001,{" "}
          <em>Behavioral and Brain Sciences</em>) chỉ ra rằng trí nhớ làm việc (working memory) của
          con người chỉ giữ và xử lý trơn tru tối đa khoảng <strong>4 khối thông tin độc lập</strong>{" "}
          cùng một lúc. Khi biểu đồ hiển thị đồng thời xu hướng EMA, dải VWAP, 4 hộp OB/FVG, 6 tia
          HTF/BSL và 4 mức Pivot gần giá, tổng số biến cần đối chiếu tăng lên 10–14 khối — vượt xa
          ngưỡng sinh học.
        </ArticleParagraph>

        <LatexMath
          title="Định luật Hick–Hyman (Hick, 1952)"
          math="RT = a + b \log_2(n)"
          description="Thời gian ra quyết định (RT) tăng theo logarit của số lượng kích thích cạnh tranh (n). Khi n tăng và các chỉ báo cho tín hiệu trái chiều, não chuyển từ phân tích mạch lạc sang đóng băng hoặc quyết định bốc đồng do mệt mỏi nhận thức."
        />

        <SimplifyIndicatorOverloadChart />

        <ArticleSubheading
          badge="2.2"
          title="Nghịch lý hoạt động quá mức của Barber & Odean (2000, 2008)"
        />

        <ArticleParagraph>
          Trong bài nghiên cứu kinh điển <em>"Trading Is Hazardous to Your Wealth"</em> (<em>The
          Journal of Finance</em>, 2000) phân tích dữ liệu giao dịch của <strong>66.465 hộ gia
          đình</strong> giai đoạn 1991–1996, Brad Barber và Terrance Odean cho thấy nhóm giao dịch
          năng động nhất chỉ đạt lợi suất ròng trung bình <strong>11,4%/năm</strong>, tụt hậu nặng
          so với mức <strong>17,9%/năm</strong> của thị trường. Nghiên cứu tiếp nối{" "}
          <em>"All That Glitters"</em> (2008) giải thích thêm: nhà đầu tư cá nhân bị dẫn dắt bởi
          những tín hiệu gây chú ý (attention-grabbing stimuli). Một màn hình đầy chỉ báo nhấp nháy
          chính là "mồi chú ý" khiến bạn soi nhiễu ở khung nhỏ và vào lệnh nhiều hơn mức cần thiết.
        </ArticleParagraph>

        <ArticleQuote
          quote="Bằng chứng tài chính hành vi chỉ rõ: vượt qua một ngưỡng tối thiểu, thêm thông tin không làm tăng độ chính xác — nó chỉ làm tăng ảo giác tự tin hoặc kéo dài sự do dự."
          context="Tổng hợp từ Barber & Odean (2000, 2008) & Tâm lý học Nhận thức"
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* PHẦN 3: NGUYÊN LÝ 3 CÂU HỎI ĐỘC LẬP                          */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="nguyen-ly-ba-cau-hoi-doc-lap"
        title="Nguyên lý tái thiết: 1 Câu hỏi — 1 Lớp dữ liệu (Tính trực giao)"
        subtitle="Trong Price Action Playbook 2026, mọi quyết định chỉ xoay quanh đúng ba câu hỏi; hai chỉ báo trả lời cùng một câu hỏi thì phải xóa một"
        icon={CompassIcon}
      >
        <ArticleParagraph>
          Lý do cốt lõi khiến biểu đồ gây ngợp là <strong>đổ dữ liệu song song</strong> (bật tất cả
          mọi thứ lên màn hình từ giây đầu tiên) thay vì <strong>hỏi tuần tự</strong>. Một quy trình
          đọc thị trường lành mạnh chỉ cần trả lời lần lượt đúng 3 câu hỏi không trùng lặp:
        </ArticleParagraph>

        <MermaidDiagram
          title="Luồng đọc thị trường tuần tự 3 câu hỏi"
          chart={SIMPLIFICATION_FLOWCHART}
          description="Mỗi câu hỏi chỉ tương ứng tối đa 1 lớp dữ liệu trên biểu đồ, thay thế hoàn toàn ma trận 6–8 chỉ báo song song"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="emerald" className="p-4 space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Câu hỏi 1 · Hướng (Bias)
            </div>
            <h4 className="font-serif text-base font-semibold text-foreground">
              Thị trường đi hướng nào?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Chỉ nhìn chuỗi đỉnh/đáy (HH–HL hay LH–LL) trên khung H4/H1. Nếu cần phanh tâm lý, giữ
              tối đa 1 đường <code>ema</code> 89 — tuyệt đối không bật thêm <code>vwap</code> hay{" "}
              <code>mtf_dash</code> lên chart canh lệnh.
            </p>
          </ArticleCard>

          <ArticleCard variant="blue" className="p-4 space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Câu hỏi 2 · Vị trí (Location)
            </div>
            <h4 className="font-serif text-base font-semibold text-foreground">
              Chờ giá phản ứng ở đâu?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Chọn <strong>1 trong 2</strong>: <code>htf</code> (PDH/PDL, PWH/PWL) hoặc{" "}
              <code>liq</code> (bể thanh khoản EQH/EQL). Tắt hoàn toàn Pivot R1–R5/S1–S5 để tránh
              ảo giác "đâu cũng là cản".
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="p-4 space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Câu hỏi 3 · Hành vi (Trigger)
            </div>
            <h4 className="font-serif text-base font-semibold text-foreground">
              Ngay tại đó nến làm gì?
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Đọc nến thô: râu quét thanh khoản quay đầu đóng trong vùng, hoặc nến thân dài phá cấu
              trúc nhỏ (MSS). Đây là lý do bắt buộc phải giữ mặt nến sạch, không bị hộp màu che phủ.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* PHẦN 4: BẢNG PHÁN QUYẾT 9 CHỈ BÁO                            */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="bang-phan-quyet-9-chi-bao"
        title="Bảng phán quyết cho 9 chỉ báo hiện tại: Giữ gì, gộp gì, bỏ gì?"
        subtitle="Đánh giá trực diện từng công tắc trong bộ chỉ báo Charterm để giảm từ 6–8 lớp mặc định xuống còn 0–2 lớp tinh gọn"
        icon={FilterIcon}
      >
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.Head>Chỉ báo</Table.Head>
              <Table.Head>Mặc định hiện tại</Table.Head>
              <Table.Head>Phán quyết</Table.Head>
              <Table.Head>Lý do kỹ thuật &amp; cách tinh giản</Table.Head>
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
          title="3 cấu hình gọn nhẹ thay cho 6 preset phức tạp"
          className="mt-4"
        >
          Thay vì phải nhớ 6 preset và đổi qua lại liên tục, 80% thời gian giao dịch hàng ngày chỉ
          cần một trong ba chế độ dưới đây.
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
                <strong>Vẽ tay bổ sung:</strong> {profile.drawings}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                <strong>Phù hợp:</strong> {profile.forWho}
              </p>
            </ArticleCard>
          ))}
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* PHẦN 5: PHÒNG THỰC HÀNH TƯƠNG TÁC                            */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="phong-thuc-hanh-do-tai-nhan-thuc"
        title="Phòng thực hành: Bộ đo tải nhận thức & Tinh giản cấu hình chỉ báo"
        subtitle="Thử bật/tắt 9 công tắc thực tế trên Charterm để thấy ngay điểm gãy của trí nhớ làm việc và những cặp chỉ báo đang tự dẫm chân nhau"
        icon={SlidersIcon}
      >
        <ArticleParagraph>
          Hãy bấm thử giữa preset <code>smc_pro (8/9)</code>, preset mặc định{" "}
          <code>trend_pullback (6/9)</code> và cấu hình đề xuất{" "}
          <code>Bản đồ Thanh khoản (2/9)</code> bên dưới. Bạn sẽ thấy lý do vì sao chỉ cần tắt 4
          công tắc gây nhiễu là áp lực xử lý thông tin lập tức rơi xuống dưới ngưỡng 4 khối.
        </ArticleParagraph>

        <IndicatorDetoxSimulator />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* PHẦN 6: LỘ TRÌNH 3 TUẦN & VÒNG LẶP 60 GIÂY                   */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="lo-trinh-3-tuan-va-vong-lap-60-giay"
        title="Lộ trình 3 tuần 'cai nghiện chỉ báo' & Quy trình đọc thị trường 60 giây"
        subtitle="Không tắt đột ngột trong một buổi chiều rồi lại bật lên vì trống trải — hãy rút từng lớp theo kỷ luật 3 tuần"
        icon={TargetIcon}
      >
        <ArticleSubheading
          badge="6.1"
          title="Lộ trình 3 tuần chuyển từ 'máy vẽ hộ' sang 'tự đọc cấu trúc'"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-3">
          <ArticlePillarCard
            pillarNumber={1}
            kicker="Tuần 1"
            title="Cắt từ 6–8 lớp xuống còn 2 lớp"
            badgeColor="blue"
          >
            Thoát khỏi trend_pullback và smc_pro. Chỉ bật HTF + Liquidity (Auto-Focus) hoặc EMA 89 +
            HTF. Cấm tuyệt đối mở thêm Pivot, VWAP hay hộp Killzone trong cả tuần để não quen không
            gian sạch.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Tuần 2"
            title="Chuyển sang tự vẽ tay 1–2 vùng"
            badgeColor="amber"
          >
            Chuyển về chế độ clean (0/9). Trước phiên, tự kẻ bằng công cụ horizontal cho PDH/PDL và 1
            hộp fvg_box duy nhất cho điểm chờ đẹp nhất. Tự vẽ ép não phải chọn lọc, không nhảy từ
            hộp này sang hộp khác.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={3}
            kicker="Tuần 3+"
            title="Giữ Nến Trơn & Nhật ký đối chiếu"
            badgeColor="emerald"
          >
            Đọc H4/H1 trong 60 giây, vào lệnh theo đúng Bảng điểm A+ trên /playbook rồi giữ màn hình
            trống suốt thời gian lệnh chạy (Set &amp; Forget) để chống bệnh cắt lãi non.
          </ArticlePillarCard>
        </div>

        <ArticleSubheading
          badge="6.2"
          title="Vòng lặp đọc thị trường 60 giây (Thay thế việc ngồi dán mắt vào chart)"
        />

        <ArticleImage
          src="/images/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026/vong-lap-doc-gia-60-giay.jpg"
          alt="Minh họa vòng lặp 3 bước đọc thị trường trong 60 giây: bối cảnh sóng lớn, nam châm thanh khoản và nến từ chối tại mốc giá"
          caption="Quy trình 60 giây tách biệt hoàn toàn pha đọc bản đồ (H4/H1) khỏi pha canh nến phản ứng, loại bỏ việc nhìn nhiễu M1/M5."
        />

        <div className="space-y-2.5 my-3">
          <ArticleCard className="p-3.5">
            <div className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Bước 1 · 20 giây đầu — Chốt 1 câu Bối cảnh (H4/H1)
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
              Nhìn chuỗi swing: xu hướng tăng, giảm hay đi ngang? Giá đang ở nửa đắt (Premium) hay
              nửa rẻ (Discount)? Nếu sau 20 giây bạn không tóm tắt được thành một câu đơn giản,
              cặp tiền đó đang nhiễu — bỏ qua ngay.
            </p>
          </ArticleCard>

          <ArticleCard className="p-3.5">
            <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
              Bước 2 · 15 giây tiếp — Xác định Nam châm Thanh khoản
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
              Tìm mốc <code>PDH/PDL</code> hoặc <code>EQH/EQL</code> gần nhất còn nguyên vẹn. Xác
              định xem giá vừa quét xong thanh khoản để đảo chiều, hay đang bị hút về phía bể thanh
              khoản đó.
            </p>
          </ArticleCard>

          <ArticleCard className="p-3.5">
            <div className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
              Bước 3 · 25 giây cuối — Chọn 1 Điểm Chờ &amp; Rời Màn Hình
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
              Đánh dấu duy nhất 1 vùng giá nơi bạn cần thấy phản ứng (Sweep + đóng nến MSS hoặc
              Rejection). Đặt cảnh báo giá (Price Alert) ngay sát vùng đó rồi đóng chart. Chỉ quay
              lại khi chuông kêu.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* PHẦN 7: HƯỚNG CẢI TIẾN UX CHO CHARTERM                       */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="huong-cai-tien-ux-cho-charterm"
        title="Lời khuyên thiết kế hiển thị tương lai (Progressive Disclosure)"
        subtitle="Nếu tinh chỉnh lại chính trải nghiệm hiển thị trên terminal, bốn thay đổi nhỏ dưới đây sẽ giải quyết tận gốc sự rối ren"
        icon={SparklesIcon}
      >
        <ArticleParagraph>
          Một công cụ phân tích hiện đại thường mắc bẫy "phô diễn hết mọi thứ tính được" ngay khi
          người dùng mới mở trang. Để biểu đồ phục vụ sự bình tĩnh thay vì gây tê liệt, kiến trúc
          hiển thị nên đi theo nguyên tắc <strong>Progressive Disclosure</strong> (chỉ hiện lớp
          tiếp theo khi ngữ cảnh cần tới):
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-3">
          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-mono text-xs font-semibold text-foreground">
              1. Đổi preset mặc định về 2 lớp hoặc Nến Trơn
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Thay vì đặt mặc định là <code>trend_pullback</code> (6/9 công tắc bật sẵn), hãy để mặc
              định là <code>clean</code> hoặc preset tối giản 2 lớp (<code>htf</code> +{" "}
              <code>liq</code> chế độ <code>focus</code> giới hạn 2 tia mỗi bên).
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-mono text-xs font-semibold text-foreground">
              2. Hợp nhất HTF và Liquidity thành một lớp duy nhất
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Gộp <code>PDH/PDL/PWH/PWL</code> với các bể <code>EQH/EQL</code> vào cùng một nguồn
              nhãn thống nhất, xóa hoàn toàn tình trạng hai chỉ báo cùng gắn nhãn cho một mức giá
              ngày hôm qua.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-mono text-xs font-semibold text-foreground">
              3. Đẩy Killzone xuống trục thời gian, tách MTF khỏi chart
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Chuyển giờ mở phiên London/NY thành vạch màu mảnh dọc theo trục đáy (giống
              TimelineMark) thay vì vẽ hộp chữ nhật đè lên nến; giữ bảng MTF và Scorecard ở bước lọc
              trước lệnh trên <code>/playbook</code>.
            </p>
          </ArticleCard>

          <ArticleCard className="p-4 space-y-1.5">
            <div className="font-mono text-xs font-semibold text-foreground">
              4. Hiện POI theo bán kính kích hoạt (Proximity Trigger)
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Chỉ hiển thị tối đa 1 vùng Order Block hoặc FVG gần nhất khi giá tiến vào vùng cảnh
              báo (ví dụ trong bán kính {"≤ 1,5 × ATR"}), thay vì bày sẵn hàng loạt hộp quá khứ
              trên toàn màn hình.
            </p>
          </ArticleCard>
        </div>

        <ArticleCallout
          variant="success"
          title="Kết luận thực hành: Chart sạch trả lại cho bạn quyền nhìn thấy giá"
        >
          Chỉ báo tốt nhất không phải là chỉ báo dự đoán tương lai, mà là bộ lọc giúp bạn nói
          "KHÔNG" nhanh hơn với 90% chuyển động nhiễu. Khi màn hình chỉ còn nến sạch và 1–2 mốc
          thanh khoản rõ ràng, cảm giác trống trải vài ngày đầu chính là lúc sự tỉnh táo quay trở
          lại.
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
