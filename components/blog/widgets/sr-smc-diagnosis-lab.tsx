"use client";

import { useMemo, useState } from "react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { cn } from "@/lib/utils";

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

export function SrSmcDiagnosisLab() {
  const [regime, setRegime] = useState<MarketRegime>("trending");
  const [asset, setAsset] = useState<ResearchAsset>("XAUUSD");
  const [lens, setLens] = useState<SchoolLens>("unified_4layer");

  const prescription = useMemo(() => diagnoseStrategy(regime, asset, lens), [regime, asset, lens]);
  return (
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
  );
}
