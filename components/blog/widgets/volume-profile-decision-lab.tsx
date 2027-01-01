"use client";

import { useMemo, useState } from "react";
import { SlidersIcon } from "lucide-react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";

type LabContextId = "balance-edge" | "lvn-pullback" | "poor-extreme" | "rule-80";
type LabDeltaId = "absorption" | "initiative" | "exhaustion";

interface LabScenario {
  label: string;
  summary: string;
}

const LAB_CONTEXTS: Record<LabContextId, LabScenario> = {
  "balance-edge": {
    label: "Giá chạm VAH / VAL (Ngày D-Shape)",
    summary: "Thị trường đang Open-Auction hoặc cân bằng quanh VPOC ngày trước.",
  },
  "lvn-pullback": {
    label: "Giá hồi về LVN sau phá IB (Open-Drive)",
    summary: "Phe OTF đã đẩy giá thoát khỏi Value Area kèm dải Single Prints rõ rệt.",
  },
  "poor-extreme": {
    label: "Xuất hiện Poor High / Poor Low bằng phẳng",
    summary: "Đỉnh/đáy có ≥ 2 TPO chạm cùng mức giá, không có đuôi từ chối (Excess).",
  },
  "rule-80": {
    label: "Mở cửa ngoài VA, đóng 2 TPO trong VA",
    summary: "Giá mở ngoài biên hôm trước nhưng thất bại, quay lại chấp nhận bên trong Value Area.",
  },
};

const LAB_DELTAS: Record<LabDeltaId, LabScenario> = {
  absorption: {
    label: "Absorption + CVD Divergence",
    summary: "Volume dồn lớn ở biên nhưng giá bị chặn đứng, CVD lệch pha với đỉnh/đáy giá.",
  },
  initiative: {
    label: "Initiative Delta Mở Rộng",
    summary: "Imbalance chéo liên tiếp, CVD tăng/giảm đồng pha dứt khoát theo hướng phá vỡ.",
  },
  exhaustion: {
    label: "Exhaustion (Cạn Volume + Zero Print)",
    summary: "Động lượng khớp ở cực trị đột ngột rơi tự do, không còn lực đẩy tiếp.",
  },
};

interface LabVerdict {
  badge: string;
  tone: "emerald" | "amber" | "red";
  setupName: string;
  diagnosis: string;
  entry: string;
  stopLoss: string;
  target: string;
  warning: string;
}

function evaluateOrderflowMatrix(context: LabContextId, delta: LabDeltaId): LabVerdict {
  if (context === "balance-edge" && (delta === "absorption" || delta === "exhaustion")) {
    return {
      badge: "Xác suất cao, Mean Reversion",
      tone: "emerald",
      setupName: "Setup 1: Value Area Edge Fade",
      diagnosis:
        delta === "absorption"
          ? "Limit thụ động đang hấp thụ toàn bộ phe đánh Breakout muộn ngay tại rìa VAH/VAL trong một ngày cân bằng."
          : "Phe chủ động đã cạn nhiên liệu tại biên Value Area; không có OTF tham gia mở rộng vùng giá.",
      entry: "Chờ nến M5/M15 đóng quay lại vào trong VAH (Short) hoặc trên VAL (Long) sau cụm hấp thụ.",
      stopLoss: "Đặt ngoài râu cực trị cụm Absorption/Exhaustion + đệm 0,25 × ATR (hoặc ngoài biên LVN lân cận).",
      target: "TP1: VPOC phiên hiện tại (hoặc nPOC gần nhất), TP2: Biên Value Area đối diện.",
      warning: "Hủy ngay kịch bản Fade nếu giá tích lũy quá lâu ngay sát biên VAH/VAL mà không bật ngược (dấu hiệu sắp nén phá vỡ).",
    };
  }

  if (context === "balance-edge" && delta === "initiative") {
    return {
      badge: "Cảnh báo, Đổi trạng thái sang Imbalance",
      tone: "amber",
      setupName: "Cấm Fade, chuyển sang Break & Retest LVN",
      diagnosis:
        "VAH/VAL không còn giữ được giá vì Initiative Delta đang mở rộng đồng pha với khối lượng thực. Đứng ngược lúc này là chặn đầu xe tải.",
      entry: "Bỏ ý định bán/mua ngược tại biên; chờ nến đóng dứt khoát ngoài VA tạo LVN mới rồi canh Pullback.",
      stopLoss: "Đặt sâu vào bên trong VPOC cũ hoặc dưới đáy nến Imbalance đầu tiên.",
      target: "Mở rộng theo 1x – 1,5x biên độ Initial Balance hoặc hướng tới HVN/nPOC khung lớn tiếp theo.",
      warning: "Lỗi phổ biến nhất của trader học Orderflow là thấy giá chạm VAH liền đặt Limit ngược chiều mà không nhìn Delta đang bùng nổ.",
    };
  }

  if (context === "lvn-pullback" && (delta === "absorption" || delta === "initiative")) {
    return {
      badge: "Xác suất cao, Trend Continuation",
      tone: "emerald",
      setupName: "Setup 2: LVN / Single Prints Pullback",
      diagnosis:
        "Trong ngày có xu hướng, LVN (hoặc dải Single Prints TPO) là mốc phòng thủ của phe kiểm soát. Nhịp hồi về đây gặp hấp thụ ngược hoặc Delta bật lại là điểm đi tiếp đẹp.",
      entry: "Khớp lệnh tại mép LVN / Single Prints khi Delta đảo chiều thuận theo hướng Open-Drive ban đầu.",
      stopLoss: "Đặt xuyên qua đáy/đỉnh của vùng LVN (vào lại bên trong vùng cân bằng cũ, nơi luận điểm xu hướng không còn đứng vững).",
      target: "Đỉnh/đáy mở rộng mới hoặc nPOC khung D1/W1 chưa được lấp.",
      warning: "Nếu giá chui sâu quá 50% vùng HVN cũ kèm khối lượng lớn, phiên đã chuyển về cân bằng nên cần thoát sớm.",
    };
  }

  if (context === "lvn-pullback" && delta === "exhaustion") {
    return {
      badge: "Trung bình, Cần chờ xác nhận lại",
      tone: "amber",
      setupName: "Theo dõi thêm Footprint tại LVN",
      diagnosis:
        "Giá hồi về LVN với lực ngược yếu dần (Exhaustion) là tín hiệu tốt cho phe thuận xu hướng, nhưng chưa thấy lệnh chủ động quay lại kéo giá đi.",
      entry: "Chờ xuất hiện 1 nhịp Initiative Delta thuận xu hướng (Imbalance bar) trước khi vào, tránh bắt dao nếu thanh khoản vẫn trống.",
      stopLoss: "Sau mép HVN kế tiếp phía dưới/trên LVN.",
      target: "Kiểm định lại cực trị của phiên trước khi tính mở rộng tiếp.",
      warning: "Exhaustion chỉ báo hết lực ngược, không tự tạo ra lực đẩy mới nếu thiếu OTF.",
    };
  }

  if (context === "poor-extreme" && delta === "initiative") {
    return {
      badge: "Xác suất cao, Repair Auction",
      tone: "emerald",
      setupName: "Setup 3: Poor High / Poor Low Sweep & Repair",
      diagnosis:
        "Poor High/Low cho thấy phiên trước kết thúc vội và để lại cụm Stop-Loss ngay sau mép phẳng. Initiative Delta lao vào quét qua mức này là nhịp sửa đấu giá thường gặp.",
      entry: "Đánh thuận pha đẩy xuyên qua Poor High/Low khi thấy cụm Stop-run, hoặc vào sau nhịp retest nhanh mép vừa phá.",
      stopLoss: "Sau đỉnh/đáy swing nhỏ hình thành ngay trước cú đẩy qua mức Poor.",
      target: "Vùng Excess / LVN / nPOC tiếp theo phía trên (hoặc dưới) mức Poor.",
      warning: "Phân biệt rõ: nếu vừa chọc thủng Poor High/Low vài tick mà Delta đảo ngược và bị nuốt trọn (Absorption), đó là Liquidity Sweep giả; chuyển sang đánh đảo chiều.",
    };
  }

  if (context === "poor-extreme") {
    return {
      badge: "Cảnh báo Trap, Bẫy đảo chiều tại Poor Extreme",
      tone: "red",
      setupName: "Setup 3 (Biến thể Sweep): Đợi quét thanh khoản xong mới vào",
      diagnosis:
        "Thấy Poor High/Low kèm Absorption/Exhaustion khiến nhiều người vào ngược ngay tại mức phẳng, nhưng thống kê AMT cho thấy thị trường rất hay nhích qua thêm vài tick để quét sạch Stop trước khi đảo chiều thật.",
      entry: "Kiên nhẫn đợi giá chọc thủng Poor High/Low 2–5 tick, kích hoạt cụm dừng lỗ rồi rút chân đóng ngược vào trong kèm Delta đảo pha.",
      stopLoss: "Đặt ngoài râu cao nhất/thấp nhất của cú quét thanh khoản.",
      target: "VPOC của phiên hiện tại hoặc điểm khởi phát nhịp đẩy.",
      warning: "Đặt Limit chặn ngay trên Poor High/Low là công thức dễ bị quét SL nhất trong Market Profile.",
    };
  }

  if (context === "rule-80" && delta === "absorption") {
    return {
      badge: "Xác suất cao nhất, Dalton 80% Rule",
      tone: "emerald",
      setupName: "Setup 4: Quy tắc 80% Value Area Rotation",
      diagnosis:
        "Thị trường mở cửa ngoài Value Area nhưng không giữ được vùng giá mới, đóng 2 bracket 30 phút (TPO) liên tiếp bên trong VA. Kết hợp Absorption tại mép VA xác nhận dòng tiền lớn đang kéo giá xoay hết toàn bộ vùng cân bằng.",
      entry: "Vào lệnh tại lần kiểm định lại mép VAH (bán xuống) hoặc VAL (mua lên) sau khi bracket TPO thứ 2 đóng trọn trong VA.",
      stopLoss: "Đặt ngoài cực trị của nhịp mở cửa thất bại (hoặc ngoài mép VAH/VAL + 0,35 × ATR).",
      target: "TP1: VPOC giữa vùng, TP2: Biên Value Area đối diện (VAL nếu Short, VAH nếu Long).",
      warning: "Quy tắc 80% mất hiệu lực vào những ngày có tin vĩ mô cấp 1 (CPI, NFP, FOMC) làm dịch chuyển cấu trúc đột ngột.",
    };
  }

  return {
    badge: "Bối cảnh Quy tắc 80%, Kiểm tra lực xoay",
    tone: delta === "exhaustion" ? "emerald" : "amber",
    setupName: "Setup 4: Xoay chiều Value Area (Chờ lọc Delta)",
    diagnosis:
      delta === "exhaustion"
        ? "Phe mở cửa ngoài VA đã hụt lực, hai chữ cái TPO quay về trong VA mở đường cho nhịp hồi quy về biên đối diện."
        : "Giá đã chui vào trong VA 2 TPO nhưng Initiative Delta vẫn giằng co; đợi Delta đổi dấu đồng pha với hướng xoay vào trong VA.",
    entry: "Chỉ khớp lệnh khi Delta trên khung M5/M15 chuyển sang cùng hướng với đường xoay từ VAH về VAL (hoặc ngược lại).",
    stopLoss: "Ngoài biên VA vừa bị xuyên thủng + đệm ATR.",
    target: "VPOC trước, chốt phần còn lại tại biên đối diện của Value Area hôm trước.",
    warning: "Không áp dụng quy tắc 80% nếu Value Area ngày hôm trước quá hẹp (Non-Trend Day) vì tỷ lệ R:R sẽ không đạt tối thiểu 1:2.",
  };
}

export function VolumeProfileDecisionLab() {
  const [selectedContext, setSelectedContext] = useState<LabContextId>("balance-edge");
  const [selectedDelta, setSelectedDelta] = useState<LabDeltaId>("absorption");

  const verdict = useMemo(
    () => evaluateOrderflowMatrix(selectedContext, selectedDelta),
    [selectedContext, selectedDelta],
  );
  return (
        <ArticleCard className="my-4 p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground">
            <SlidersIcon className="size-3.5 text-indigo-500" />
            <span>Chọn cấu trúc TPO/VP đang quan sát và tín hiệu Delta hiện tại</span>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-muted-foreground">1. Bối cảnh TPO &amp; Vùng Volume Profile:</div>
              <ButtonGroup className="flex-wrap">
                {(Object.keys(LAB_CONTEXTS) as LabContextId[]).map((id) => (
                  <Button
                    key={id}
                    size="xs"
                    variant={selectedContext === id ? "default" : "outline"}
                    onClick={() => setSelectedContext(id)}
                  >
                    {LAB_CONTEXTS[id].label}
                  </Button>
                ))}
              </ButtonGroup>
              <div className="text-xs text-muted-foreground">{LAB_CONTEXTS[selectedContext].summary}</div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-muted-foreground">2. Tín hiệu Delta / Footprint tại điểm chạm:</div>
              <ButtonGroup className="flex-wrap">
                {(Object.keys(LAB_DELTAS) as LabDeltaId[]).map((id) => (
                  <Button
                    key={id}
                    size="xs"
                    variant={selectedDelta === id ? "default" : "outline"}
                    onClick={() => setSelectedDelta(id)}
                  >
                    {LAB_DELTAS[id].label}
                  </Button>
                ))}
              </ButtonGroup>
              <div className="text-xs text-muted-foreground">{LAB_DELTAS[selectedDelta].summary}</div>
            </div>
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/25 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-sm text-foreground">{verdict.setupName}</div>
              <Badge
                variant={verdict.tone === "emerald" ? "default" : "outline"}
                size="sm"
                className="font-mono text-[11px]"
              >
                {verdict.badge}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{verdict.diagnosis}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-border/60">
              <div className="rounded-lg border border-border/60 bg-background/60 p-2.5">
                <div className="text-[11px] font-mono uppercase text-muted-foreground">Điểm vào (Trigger)</div>
                <div className="mt-1 text-xs leading-relaxed font-medium">{verdict.entry}</div>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/60 p-2.5">
                <div className="text-[11px] font-mono uppercase text-muted-foreground">Stop-Loss (Invalidation)</div>
                <div className="mt-1 text-xs leading-relaxed font-medium">{verdict.stopLoss}</div>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/60 p-2.5">
                <div className="text-[11px] font-mono uppercase text-muted-foreground">Chốt lời (Target)</div>
                <div className="mt-1 text-xs leading-relaxed font-medium">{verdict.target}</div>
              </div>
            </div>
            <div className="text-xs leading-relaxed text-amber-600 dark:text-amber-400">
              Cần lưu ý: {verdict.warning}
            </div>
          </div>
        </ArticleCard>
  );
}
