"use client";

import { useMemo, useState } from "react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";

type AsiaVolatilityMode = "compressed" | "normal" | "expanded";
type LondonBehaviorMode = "break_hold" | "sweep_low_fail" | "sweep_high_fail" | "both_swept";
type AssetFocus = "XAUUSD" | "FX_MAJORS" | "BTCUSD";

interface SessionDiagnosis {
  badgeTone: "success" | "warning" | "destructive" | "info";
  badgeText: string;
  strategy: string;
  entryWindow: string;
  targetAndExit: string;
  empiricalAnchor: string;
  pitfall: string;
}

function diagnoseSessionScenario(
  asia: AsiaVolatilityMode,
  london: LondonBehaviorMode,
  asset: AssetFocus,
): SessionDiagnosis {
  if (london === "both_swept") {
    return {
      badgeTone: "destructive",
      badgeText: "Cảnh báo, Thanh khoản 2 đầu đã quét",
      strategy: "Đứng ngoài hoặc chờ cấu trúc H1 mới sau mở cửa Mỹ (13:30–14:00 UTC)",
      entryWindow: "Bỏ qua nửa đầu phiên Mỹ nếu không có tin vĩ mô tạo xu hướng mới",
      targetAndExit: "Chỉ giao dịch nếu xuất hiện Break & Retest sạch trên cấu trúc H1 mới hình thành",
      empiricalAnchor:
        asset === "XAUUSD"
          ? "Trên 2.022 ngày XAUUSD, trạng thái quét cả 2 đầu range Á chiếm 13,2% và thường kéo theo biên độ Mỹ mở rộng (corr biên độ 0,473) nhưng nhiễu hướng."
          : "Trên EURUSD (22,4%) và GBPUSD (25,8%), tần suất quét 2 đầu Á trong phiên London thậm chí cao hơn vàng, dễ gây cháy SL liên tiếp.",
      pitfall: "Lỗi nặng nhất là cố dùng biên Á cũ làm điểm tựa khi cả hai cực thanh khoản của phiên Á đều đã bị tiêu thụ.",
    };
  }

  if (london === "sweep_low_fail") {
    return {
      badgeTone: "success",
      badgeText: "Lợi thế dương, Judas Sweep Đáy Á",
      strategy: "Turtle Soup / Wyckoff Spring mua lên tại nhịp kiểm định lại đáy Á vừa rút chân",
      entryWindow: "08:30–11:30 UTC (sau khi nến H1 07h hoặc 08h UTC đóng quay vào trong range Á)",
      targetAndExit: "Chốt phần lớn vị thế tại Asia High; dời SL về hòa vốn trước cửa sổ tin Mỹ 13:00 UTC",
      empiricalAnchor:
        asset === "XAUUSD"
          ? "Dữ liệu XAUUSD (n = 308 ngày quét đáy Á sớm) ghi nhận 58,1% chạm lại Asia High trong ngày; toàn phiên London kết thúc dạng OnlyLowFail (n = 323) cho phiên Mỹ tăng 54,5% (+7,25 bps)."
          : "Trên USDJPY (n = 25), OnlyLowFail dẫn tới phiên Mỹ tăng 68,0%; tuy nhiên cần kiểm tra hướng DXY trước tin Mỹ.",
      pitfall: "Đừng biến kèo quét thanh khoản trong range thành lệnh giữ dài hạn qua tin Mỹ nếu giá không phá dứt khoát được đỉnh Á.",
    };
  }

  if (london === "sweep_high_fail") {
    return {
      badgeTone: "warning",
      badgeText: "Thận trọng, Chốt ngắn tại đối biên",
      strategy: "Upthrust / Turtle Soup bán xuống, bắt buộc chốt lời theo cấu trúc ngắn hạn",
      entryWindow: "08:30–12:00 UTC trước khi dòng tiền Mỹ mở cửa đảo chiều",
      targetAndExit: "Mục tiêu tối đa là Asia Low hoặc 50% Equilibrium của phiên Á; không giữ lệnh qua 20:00 UTC",
      empiricalAnchor:
        asset === "XAUUSD"
          ? "XAUUSD quét đỉnh Á sớm rồi tụt vào trong (n = 358) chạm Asia Low 52,8% số ngày, nhưng giữ Short đến cuối phiên Mỹ lại lỗ trung bình -3,44 bps do xu hướng tăng nền của vàng."
          : asset === "FX_MAJORS"
            ? "EURUSD ở trạng thái OnlyHighFail (n = 15) có phiên Mỹ giảm 80,0% (-10,64 bps), nhưng cỡ mẫu nhỏ nên vẫn phải đặt SL chặt trên râu quét."
            : "BTCUSD OnlyHighFail (n = 50) cho phiên Mỹ giảm 56,0% (-18,98 bps), nhưng biến động mở cửa chứng khoán Mỹ 13:30–15:00 UTC rất gắt.",
      pitfall: "Giữ lệnh bán ngược xu hướng dài hạn qua giờ cao điểm New York khiến một kèo thắng ở London biến thành thua vào cuối ngày.",
    };
  }

  if (asia === "compressed") {
    return {
      badgeTone: "warning",
      badgeText: "Nhiễu cao, Á nén không bảo chứng Mỹ chạy",
      strategy: "Không đuổi Breakout biên Á đơn thuần; chờ Opening Range Breakout lúc 13:00–13:30 UTC",
      entryWindow: "Chỉ vào lệnh khi có Break & Retest rõ ràng kèm nến H1 thân dài tại mở cửa Mỹ",
      targetAndExit: "Giới hạn kỳ vọng trong phiên Âu–Mỹ đầu giờ (13:00–16:59 UTC), giảm hoạt động sau 17:00 UTC",
      empiricalAnchor:
        asset === "XAUUSD"
          ? "Trái với lời truyền miệng, trên 325 ngày XAUUSD có Á nén (<= Q25) và London phá biên, phiên Mỹ chỉ đi tiếp 49,2% (+0,60 bps)."
          : "Khi biên độ phiên Á quá nhỏ, tương quan biên độ (0,29–0,63) dự báo phiên sau cũng dễ giằng co hoặc chỉ quét thanh khoản cục bộ.",
      pitfall: "Ngộ nhận rằng 'cứ Á đi ngang hẹp thì London phá là ăn dày' khiến bạn liên tục dính false breakout.",
    };
  }

  if (asia === "expanded") {
    return {
      badgeTone: "success",
      badgeText: "Ưu thế xu hướng, Dòng tiền thực đã kích hoạt",
      strategy: "Break & Retest (S/R Flip) hoặc ORB 13:00 UTC thuận hướng London đã đóng cửa giữ ngoài biên Á",
      entryWindow: "12:30–15:30 UTC (nửa đầu giao thoa London–New York, tránh đuổi lệnh sau 17:00 UTC)",
      targetAndExit: "Đặt SL theo kích thước biên độ đang mở rộng (volatility spillover r = 0,47–0,61); nhắm R:R >= 2,0",
      empiricalAnchor:
        asset === "XAUUSD"
          ? "Trên 237 ngày XAUUSD có Á rộng (>= Q75) và London giữ được hướng phá vỡ, phiên Mỹ đi tiếp tới 56,5% với lợi suất trung bình +13,76 bps."
          : asset === "BTCUSD"
            ? "BTCUSD có tương quan biên độ Á→Âu 0,631 và Âu→Mỹ 0,544; tránh mua đuổi sau khi Mỹ chạy quá nóng vì tương quan hướng Âu→Mỹ hơi âm (-0,093)."
            : "Khi Á và Âu cùng mở rộng một hướng, kiểm tra thêm OnlyLowHold trên XAUUSD (-10,20 bps) hoặc USDJPY OnlyHighHold (68,9% Mỹ tăng tiếp).",
      pitfall: "Đặt Stop-Loss cố định quá nhỏ bằng ngày bình thường trong khi biên độ ngày hôm đó đang ở vùng Q75 trở lên.",
    };
  }

  return {
    badgeTone: "info",
    badgeText: "Trung tính, Chờ xác nhận phiên Mỹ",
    strategy: "Lọc theo hướng London đóng cửa (ưu tiên kịch bản OnlyLowHold hoặc đợi ORB 13:00 UTC)",
    entryWindow: "13:00–16:59 UTC (đỉnh thanh khoản $12,20–$12,88/giờ trên XAUUSD)",
    targetAndExit: "Đóng hoặc siết chặt vị thế trước 17:00 UTC vì nửa sau phiên Mỹ chỉ tiếp diễn 49,3%",
    empiricalAnchor:
      "Trên XAUUSD, tỷ lệ tiếp diễn chung từ London sang Mỹ là 50,3%, nhưng riêng nhóm OnlyLowHold (n = 389) đạt 53,7% giảm tiếp (-10,20 bps).",
    pitfall: "Mở lệnh breakout mới vào lúc 17:00–20:00 UTC khi động lực trong ngày đã cạn kiệt.",
  };
}

export function SessionPlaybookLab() {
  const [asiaMode, setAsiaMode] = useState<AsiaVolatilityMode>("expanded");
  const [londonMode, setLondonMode] = useState<LondonBehaviorMode>("break_hold");
  const [assetFocus, setAssetFocus] = useState<AssetFocus>("XAUUSD");

  const diagnosis = useMemo(
    () => diagnoseSessionScenario(asiaMode, londonMode, assetFocus),
    [asiaMode, londonMode, assetFocus],
  );

  return (
        <ArticleCard className="p-4 sm:p-6 my-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">
                Phòng chẩn đoán phản ứng nối tiếp giữa các phiên
              </h3>
              <Badge variant="info">Dữ liệu XAUUSD, FX, BTC</Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Thiết lập trạng thái phiên Á, phản ứng phiên London và tài sản bạn đang theo dõi để lấy phương án khớp lệnh tương ứng.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">1. Biên độ Phiên Á (00–06 UTC)</div>
              <ButtonGroup>
                <Button
                  size="sm"
                  variant={asiaMode === "compressed" ? "default" : "outline"}
                  onClick={() => setAsiaMode("compressed")}
                >
                  Nén (&le; Q25)
                </Button>
                <Button
                  size="sm"
                  variant={asiaMode === "normal" ? "default" : "outline"}
                  onClick={() => setAsiaMode("normal")}
                >
                  Trung bình
                </Button>
                <Button
                  size="sm"
                  variant={asiaMode === "expanded" ? "default" : "outline"}
                  onClick={() => setAsiaMode("expanded")}
                >
                  Rộng (&ge; Q75)
                </Button>
              </ButtonGroup>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">2. Hành vi London so với Range Á</div>
              <ButtonGroup className="flex-wrap">
                <Button
                  size="sm"
                  variant={londonMode === "break_hold" ? "default" : "outline"}
                  onClick={() => setLondonMode("break_hold")}
                >
                  Phá &amp; giữ
                </Button>
                <Button
                  size="sm"
                  variant={londonMode === "sweep_low_fail" ? "default" : "outline"}
                  onClick={() => setLondonMode("sweep_low_fail")}
                >
                  Quét đáy Á
                </Button>
                <Button
                  size="sm"
                  variant={londonMode === "sweep_high_fail" ? "default" : "outline"}
                  onClick={() => setLondonMode("sweep_high_fail")}
                >
                  Quét đỉnh Á
                </Button>
                <Button
                  size="sm"
                  variant={londonMode === "both_swept" ? "default" : "outline"}
                  onClick={() => setLondonMode("both_swept")}
                >
                  Quét 2 đầu
                </Button>
              </ButtonGroup>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">3. Tài sản giao dịch</div>
              <ButtonGroup>
                <Button
                  size="sm"
                  variant={assetFocus === "XAUUSD" ? "default" : "outline"}
                  onClick={() => setAssetFocus("XAUUSD")}
                >
                  XAUUSD
                </Button>
                <Button
                  size="sm"
                  variant={assetFocus === "FX_MAJORS" ? "default" : "outline"}
                  onClick={() => setAssetFocus("FX_MAJORS")}
                >
                  FX Chính
                </Button>
                <Button
                  size="sm"
                  variant={assetFocus === "BTCUSD" ? "default" : "outline"}
                  onClick={() => setAssetFocus("BTCUSD")}
                >
                  BTCUSD
                </Button>
              </ButtonGroup>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-foreground">Phương án thực thi khuyến nghị</div>
              <Badge variant={diagnosis.badgeTone}>{diagnosis.badgeText}</Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div className="rounded-md border border-border/70 bg-background p-3">
                <div className="text-xs text-muted-foreground mb-1">Chiến thuật ưu tiên</div>
                <div className="font-medium text-foreground">{diagnosis.strategy}</div>
              </div>
              <div className="rounded-md border border-border/70 bg-background p-3">
                <div className="text-xs text-muted-foreground mb-1">Cửa sổ thời gian khớp lệnh</div>
                <div className="font-medium text-foreground">{diagnosis.entryWindow}</div>
              </div>
            </div>

            <div className="rounded-md border border-border/70 bg-background p-3 text-sm">
              <div className="text-xs text-muted-foreground mb-1">Mục tiêu &amp; Quy tắc thoát lệnh</div>
              <div className="text-foreground">{diagnosis.targetAndExit}</div>
            </div>

            <div className="space-y-1.5 pt-1 text-sm">
              <p className="text-foreground">
                <strong>Neo dữ liệu thực nghiệm:</strong> {diagnosis.empiricalAnchor}
              </p>
              <p className={cn(diagnosis.badgeTone === "destructive" ? "text-destructive font-medium" : "text-muted-foreground")}>
                <strong>Cạm bẫy cần tránh:</strong> {diagnosis.pitfall}
              </p>
            </div>
          </div>
        </ArticleCard>
  );
}
