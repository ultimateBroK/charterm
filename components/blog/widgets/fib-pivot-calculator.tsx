"use client";

import { useMemo, useState } from "react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Input } from "@/components/panelui/input";
import { Button } from "@/components/panelui/button";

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

export function FibPivotCalculator() {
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
  );
}
