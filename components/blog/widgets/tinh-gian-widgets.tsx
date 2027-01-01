"use client";

import { useMemo, useState } from "react";
import { AlertTriangleIcon, CheckCircle2Icon } from "lucide-react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import { cn } from "@/lib/utils";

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


export { IndicatorDetoxSimulator };

export function TinhGianThreeLayersGrid() {
  return (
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
  );
}

export function TinhGianProfilesGrid() {
  return (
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
  );
}

export function TinhGianStepsList() {
  return (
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
  );
}

export function TinhGianRulesGrid() {
  return (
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
  );
}
