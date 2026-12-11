"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  BarChart3Icon,
  CheckCircle2Icon,
  CompassIcon,
  DatabaseIcon,
  LayersIcon,
  ShieldAlertIcon,
  SlidersIcon,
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
import { VolumeProfileNodeMechanicsChart } from "../diagrams/charts/volume-profile-node-mechanics-chart";
import { DeltaAbsorptionVsBreakoutChart } from "../diagrams/charts/delta-absorption-vs-breakout-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "ly-thuyet-dau-gia-va-kien-truc-ba-lop",
    label: "Lý thuyết Đấu giá (AMT) & Kiến trúc 3 lớp: TPO – Volume Profile – Delta",
    icon: CompassIcon,
    cat: "Phần 1 · Triết lý đấu giá",
  },
  {
    id: "giai-phau-volume-profile-va-tinh-chat-dong-chay",
    label: "Giải phẫu Volume Profile: VPOC, VAH/VAL, HVN/LVN & Naked POC",
    icon: BarChart3Icon,
    cat: "Phần 2 · Bản đồ khối lượng",
  },
  {
    id: "tpo-market-profile-mo-cua-va-hinh-dang",
    label: "TPO Market Profile: 4 kiểu mở cửa, hình dạng chữ p/b/D & Quy tắc 80%",
    icon: LayersIcon,
    cat: "Phần 3 · Trục thời gian TPO",
  },
  {
    id: "delta-cvd-va-vi-mo-footprint",
    label: "Delta, CVD & Vi mô Footprint: Phân biệt Hấp thụ, Kiệt sức và Phá vỡ thật",
    icon: ActivityIcon,
    cat: "Phần 4 · Kính hiển vi Delta",
  },
  {
    id: "bon-setup-hop-nhat-va-bo-mo-phong-quyet-dinh",
    label: "4 Setup hợp nhất VP + TPO + Delta và Bộ mô phỏng bối cảnh thực chiến",
    icon: TargetIcon,
    cat: "Phần 5 · 4 Setup thực chiến",
  },
  {
    id: "sai-lam-du-lieu-va-checklist-truoc-phien",
    label: "Giới hạn dữ liệu theo sàn, 5 lỗi chí tử và Checklist 5 bước trước khi bấm lệnh",
    icon: ShieldAlertIcon,
    cat: "Phần 6 · Rủi ro & Checklist",
  },
];

const PILLAR_CARDS = [
  {
    value: "TPO (Time)",
    label: "Đo thời gian thị trường chấp nhận một vùng giá (30 phút/chữ cái), định hình bối cảnh Cân bằng hay Xu hướng.",
  },
  {
    value: "Volume Profile",
    label: "Đo khối lượng thực khớp theo trục giá, vạch ra VPOC, VAH/VAL (~70% volume), HVN giữ giá và LVN trượt giá.",
  },
  {
    value: "Delta & CVD",
    label: "Đo chênh lệch lệnh chủ động (Hit Ask − Hit Bid), phơi bày Hấp thụ thụ động (Iceberg) hay Bùng nổ thật.",
  },
  {
    value: "Quy tắc 80% VA",
    label: "Mở cửa ngoài Value Area hôm trước rồi quay lại đóng 2 TPO liên tiếp trong VA → xác suất quét tới biên đối diện.",
  },
];

const THREE_LAYER_MATRIX = [
  {
    tool: "TPO / Market Profile",
    question: "Thị trường dành bao nhiêu THỜI GIAN ở mức giá này?",
    edge: "Đọc ý đồ tổ chức qua Initial Balance (IB), 4 kiểu mở cửa, Single Prints, Poor High/Low và Quy tắc 80%.",
    blindspot: "Có thể bị nhiễu khi giá đi ngang biên độ hẹp nhiều giờ nhưng thanh khoản rất mỏng (không có tiền lớn khớp).",
    assetTrust: "Tin cậy trên mọi thị trường (Futures, Crypto, Forex/CFD) vì chỉ cần Giá + Thời gian.",
  },
  {
    tool: "Volume Profile (VP)",
    question: "Bao nhiêu KHỐI LƯỢNG tiền/hợp đồng thực sự đổi chủ tại mức giá này?",
    edge: "Xác định chính xác VPOC, VAH/VAL, HVN (tường thanh khoản) và LVN (khe hở trượt giá) hoặc nPOC chưa chạm.",
    blindspot: "Chỉ phản ánh lịch sử giao dịch thụ động/tổng thể — không cho biết bên nào đang chủ động tấn công ở hiện tại.",
    assetTrust: "Chuẩn xác nhất trên Futures (CME/Eurex) và Crypto Perps; hạn chế trên Forex/CFD dùng Tick Volume.",
  },
  {
    tool: "Delta & CVD / Footprint",
    question: "Ai đang CHỦ ĐỘNG khớp lệnh thị trường (Market Buy vs Market Sell)?",
    edge: "Bắt được Absorption (lệnh Limit ẩn chặn đứng Market Orders), CVD Divergence và Unfinished Auction tại biên.",
    blindspot: "Đứng một mình rất dễ chết khi cố fade Trend Day (Delta phân kỳ sớm nhưng giá vẫn chạy xa thêm nhiều ATR).",
    assetTrust: "Bắt buộc cần dữ liệu Bid/Ask thực (CME, sàn Perp/Crypto tập trung); vô nghĩa trên CFD không có sổ lệnh.",
  },
];

const OPEN_TYPES_ROWS = [
  {
    openType: "Open-Drive (OD)",
    conviction: "Rất cao",
    behavior: "Mở cửa phóng thẳng một chiều, không bao giờ quay lại giá mở cửa; tạo Single Prints và mở rộng mạnh khỏi IB.",
    playbook: "Tuyệt đối không cản tàu. Chờ pullback nông về LVN gần nhất hoặc Single Prints đầu tiên kèm Delta thuận chiều.",
  },
  {
    openType: "Open-Test-Drive (OTD)",
    conviction: "Cao",
    behavior: "Nhún nhanh kiểm định một mốc quan trọng (VAH/VAL hôm qua, Overnight High/Low) rồi bị từ chối dứt khoát và đảo chiều mạnh.",
    playbook: "Vào lệnh theo hướng Drive sau khi thấy Buying/Selling Tail trên TPO và Delta đảo chiều quét phe thử nghiệm.",
  },
  {
    openType: "Open-Rejection-Reverse (ORR)",
    conviction: "Trung bình – Cao",
    behavior: "Đẩy lên/xuống một nhịp vừa đủ bẫy phe breakout, sau đó bị hấp thụ và quay ngược xuyên qua toàn bộ vùng mở cửa.",
    playbook: "Săn lệnh đảo chiều về VPOC hoặc biên VA đối diện khi giá phá ngược qua giá mở cửa kèm CVD Divergence.",
  },
  {
    openType: "Open-Auction (OA)",
    conviction: "Thấp (Cân bằng)",
    behavior: "Xoay vòng hai chiều quanh giá mở cửa trong biên độ hẹp; chưa có Other Timeframe (OTF) tham gia.",
    playbook: "Chuyển sang chế độ D-Shape Mean Reversion (fade VAH/VAL về POC) hoặc đứng ngoài chờ phá vỡ IB có Volume.",
  },
];

const TPO_SHAPES_ROWS = [
  {
    shape: "D-Shape (Phân phối chuẩn)",
    psychology: "Hai phe mua bán đồng thuận giá công bằng; phân phối hình quả chuông đối xứng quanh POC.",
    strategy: "Fade biên trên VAH (Short) và biên dưới VAL (Long) hướng về VPOC khi Delta cho thấy kiệt sức/hấp thụ.",
  },
  {
    shape: "p-Shape (Phình trên, đuôi dưới)",
    psychology: "Short Covering (phe bán khống hoảng loạn đóng lệnh) hoặc lực mua đẩy giá lên vùng cân bằng mới ở trên.",
    strategy: "Không bán đuổi. Nếu xuất hiện sau nhịp giảm dài, coi là tín hiệu dừng giảm; canh mua lại quanh POC phần phình trên.",
  },
  {
    shape: "b-Shape (Phình dưới, đuôi trên)",
    psychology: "Long Liquidation (phe mua bị quét cắt lỗ hàng loạt) hoặc phân phối từ trên xuống vùng giá thấp hơn.",
    strategy: "Không bắt đáy sớm. Chờ cụm hấp thụ (Absorption) tại đáy phần phình hoặc xác nhận reclaim lên lại trên VAL.",
  },
  {
    shape: "Double Distribution (Chữ B)",
    psychology: "Dịch chuyển hẳn vùng giá trị (Value Area Migration): hai cụm cân bằng nối bằng dải mỏng Single Prints.",
    strategy: "Giao dịch theo xu hướng phân phối thứ 2; dải Single Prints ở giữa là vùng đỡ/chặn tối ưu cho nhịp retest.",
  },
];

const DELTA_DIAGNOSTIC_ROWS = [
  {
    signal: "Absorption (Hấp thụ)",
    footprint: "Khối lượng cực lớn dồn vào 1–3 mức giá tại biên (VAH/VAL/LVN), Delta cùng chiều đẩy tới nhưng nến đóng rút râu hoặc thân cụt.",
    meaning: "Tổ chức đặt Limit/Iceberg thụ động nuốt sạch lệnh thị trường của đám đông.",
    action: "Chuẩn bị đảo chiều khi nến tiếp theo xác nhận gãy ngược khỏi cụm hấp thụ.",
  },
  {
    signal: "Exhaustion (Kiệt sức)",
    footprint: "Giá tiến sát cực biên mới nhưng Volume & Delta thu hẹp đột ngột, xuất hiện Zero Print (0 hợp đồng) ở mép ngoài.",
    meaning: "Không còn phe chủ động sẵn sàng trả giá cao hơn/thấp hơn nữa.",
    action: "Đánh hồi quy về VPOC/HVN gần nhất; SL đặt gọn ngay ngoài râu cực trị.",
  },
  {
    signal: "Initiative Imbalance",
    footprint: "Mất cân bằng chéo (Ask ≥ 3x Bid liên tiếp nhiều tick) kèm CVD bứt phá dứt khoát và nến đóng cửa ngoài VAH/VAL.",
    meaning: "Other Timeframe Buyers/Sellers chấp nhận mua đắt/bán rẻ để mở rộng vùng giá mới.",
    action: "Không fade! Chờ pullback về LVN hoặc mép Value Area vừa phá để vào thuận xu hướng.",
  },
  {
    signal: "Unfinished Auction",
    footprint: "Tại giá cao nhất/thấp nhất của nến hoặc phiên vẫn còn khối lượng khớp dày ở cả 2 bên Bid và Ask (thay vì thon về 0).",
    meaning: "Đấu giá bị cắt ngang bởi hết giờ chứ chưa thực sự hết người muốn giao dịch.",
    action: "Đánh dấu làm mục tiêu nam châm (tương tự Poor High/Low) cho phiên kế tiếp.",
  },
];

const DATA_RELIABILITY_ROWS = [
  {
    market: "Futures Tập Trung (CME: ES, NQ, GC, CL)",
    vpQuality: "Chuẩn tuyệt đối (100% số hợp đồng thực)",
    tpoQuality: "Chuẩn tuyệt đối",
    deltaQuality: "Chuẩn tuyệt đối (MBO / Tick Bid-Ask cấp sàn)",
    guidance: "Dùng đầy đủ cả bộ 3 lớp (TPO + VP + Footprint/CVD). Lưu ý data real-time CME cần phí vendor.",
  },
  {
    market: "Crypto Perpetuals (Binance, Bybit, Hyperliquid)",
    vpQuality: "Tốt (theo thanh khoản từng sàn lớn)",
    tpoQuality: "Tốt (24/7, nên chia phiên Á – Âu – Mỹ UTC)",
    deltaQuality: "Khá tốt (Aggressor Trade stream thực tế)",
    guidance: "Dùng được VP + CVD của sàn đầu bảng; luôn cảnh giác với wash-trade trên cặp thanh khoản thấp.",
  },
  {
    market: "Spot Forex & CFD (XAUUSD, EURUSD, NAS100)",
    vpQuality: "Hạn chế (chỉ là Tick Volume của riêng broker)",
    tpoQuality: "Rất tốt (chỉ phụ thuộc Giá + Thời gian)",
    deltaQuality: "Không tin cậy (Tick Delta dễ sai lệch lớn)",
    guidance: "Dựa vào TPO (IB, Value Area, Single Prints, Poor High/Low) làm trục chính; mượn VP/CVD từ Futures (GC=F, NQ=F) nếu cần xác nhận.",
  },
];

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
      badge: "Xác suất cao · Mean Reversion",
      tone: "emerald",
      setupName: "Setup 1: Value Area Edge Fade",
      diagnosis:
        delta === "absorption"
          ? "Limit thụ động đang hấp thụ toàn bộ phe đánh Breakout muộn ngay tại rìa VAH/VAL trong một ngày cân bằng."
          : "Phe chủ động đã cạn nhiên liệu tại biên Value Area; không có OTF tham gia mở rộng vùng giá.",
      entry: "Chờ nến M5/M15 đóng quay lại vào trong VAH (Short) hoặc trên VAL (Long) sau cụm hấp thụ.",
      stopLoss: "Đặt ngoài râu cực trị cụm Absorption/Exhaustion + đệm 0,25 × ATR (hoặc ngoài biên LVN lân cận).",
      target: "TP1: VPOC phiên hiện tại (hoặc nPOC gần nhất) · TP2: Biên Value Area đối diện.",
      warning: "Hủy ngay kịch bản Fade nếu giá tích lũy quá lâu ngay sát biên VAH/VAL mà không bật ngược (dấu hiệu sắp nén phá vỡ).",
    };
  }

  if (context === "balance-edge" && delta === "initiative") {
    return {
      badge: "Cảnh báo · Đổi trạng thái sang Imbalance",
      tone: "amber",
      setupName: "Cấm Fade — Chuyển sang Break & Retest LVN",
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
      badge: "Xác suất cao · Trend Continuation",
      tone: "emerald",
      setupName: "Setup 2: LVN / Single Prints Pullback",
      diagnosis:
        "Trong ngày có xu hướng, LVN (hoặc dải Single Prints TPO) là ranh giới bảo vệ của phe kiểm soát. Nhịp hồi về đây gặp lực hấp thụ ngược hoặc Delta bật tiếp là điểm tiếp diễn tối ưu.",
      entry: "Khớp lệnh tại mép LVN / Single Prints khi Delta đảo chiều thuận theo hướng Open-Drive ban đầu.",
      stopLoss: "Đặt xuyên qua đáy/đỉnh của vùng LVN (vào lại bên trong vùng cân bằng cũ — nơi luận điểm xu hướng bị vô hiệu).",
      target: "Đỉnh/đáy mở rộng mới hoặc nPOC khung D1/W1 chưa được lấp.",
      warning: "Nếu giá chui sâu vào quá 50% vùng HVN cũ kèm khối lượng lớn, cấu trúc xu hướng đã chuyển về cân bằng — thoát sớm.",
    };
  }

  if (context === "lvn-pullback" && delta === "exhaustion") {
    return {
      badge: "Trung bình · Cần chờ xác nhận lại",
      tone: "amber",
      setupName: "Theo dõi thêm Footprint tại LVN",
      diagnosis:
        "Giá hồi về LVN với lực bán/mua yếu dần (Exhaustion) là dấu hiệu tích cực cho phe thuận xu hướng, nhưng chưa thấy lệnh chủ động quay lại kéo giá đi.",
      entry: "Chờ xuất hiện 1 nhịp Initiative Delta thuận xu hướng (Imbalance bar) trước khi vào, tránh bắt dao nếu thanh khoản vẫn trống.",
      stopLoss: "Sau mép HVN kế tiếp phía dưới/trên LVN.",
      target: "Kiểm định lại cực trị của phiên trước khi tính mở rộng tiếp.",
      warning: "Exhaustion chỉ báo hết lực ngược, không tự động tạo ra lực đẩy mới nếu vắng bóng OTF.",
    };
  }

  if (context === "poor-extreme" && delta === "initiative") {
    return {
      badge: "Xác suất cao · Repair Auction",
      tone: "emerald",
      setupName: "Setup 3: Poor High / Poor Low Sweep & Repair",
      diagnosis:
        "Poor High/Low chứng tỏ phiên trước kết thúc vội vã và để lại cụm Stop-Loss dày đặc ngay sau mép phẳng. Initiative Delta lao vào quét qua mức này là động thái sửa chữa đấu giá kinh điển.",
      entry: "Đánh thuận pha công phá qua Poor High/Low khi thấy cụm Stop-run hoặc vào sau nhịp retest nhanh mép vừa phá.",
      stopLoss: "Sau đỉnh/đáy swing nhỏ hình thành ngay trước cú đẩy qua mức Poor.",
      target: "Vùng Excess / LVN / nPOC tiếp theo phía trên (hoặc dưới) mức Poor.",
      warning: "Phân biệt rõ: nếu sau khi vừa chọc thủng Poor High/Low vài tick mà Delta đảo ngược + bị nuốt trọn (Absorption), đó là Liquidity Sweep giả — chuyển ngay sang đánh đảo chiều.",
    };
  }

  if (context === "poor-extreme") {
    return {
      badge: "Cảnh báo Trap · Bẫy đảo chiều tại Poor Extreme",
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
      badge: "Xác suất cao nhất · Dalton 80% Rule",
      tone: "emerald",
      setupName: "Setup 4: Quy tắc 80% Value Area Rotation",
      diagnosis:
        "Thị trường mở cửa ngoài Value Area nhưng không giữ được vùng giá mới, đóng 2 bracket 30 phút (TPO) liên tiếp bên trong VA. Kết hợp Absorption tại mép VA xác nhận dòng tiền lớn đang kéo giá xoay hết toàn bộ vùng cân bằng.",
      entry: "Vào lệnh tại lần kiểm định lại mép VAH (bán xuống) hoặc VAL (mua lên) sau khi bracket TPO thứ 2 đóng trọn trong VA.",
      stopLoss: "Đặt ngoài cực trị của nhịp mở cửa thất bại (hoặc ngoài mép VAH/VAL + 0,35 × ATR).",
      target: "TP1: VPOC giữa vùng · TP2: Biên Value Area đối diện (VAL nếu Short, VAH nếu Long).",
      warning: "Quy tắc 80% mất hiệu lực vào những ngày có tin vĩ mô cấp 1 (CPI, NFP, FOMC) làm dịch chuyển cấu trúc đột ngột.",
    };
  }

  return {
    badge: "Bối cảnh Quy tắc 80% · Kiểm tra lực xoay",
    tone: delta === "exhaustion" ? "emerald" : "amber",
    setupName: "Setup 4: Xoay chiều Value Area (Chờ lọc Delta)",
    diagnosis:
      delta === "exhaustion"
        ? "Phe mở cửa ngoài VA đã kiệt sức hoàn toàn, hai chữ cái TPO quay về trong VA tạo điều kiện cho nhịp hồi quy về biên đối diện."
        : "Giá đã chui vào trong VA 2 TPO nhưng Initiative Delta vẫn còn giằng co mạnh; cần đợi Delta đổi dấu đồng pha với hướng xoay vào trong VA.",
    entry: "Chỉ khớp lệnh khi Delta trên khung M5/M15 chuyển sang cùng hướng với đường xoay từ VAH về VAL (hoặc ngược lại).",
    stopLoss: "Ngoài biên VA vừa bị xuyên thủng + đệm ATR.",
    target: "VPOC trước, chốt phần còn lại tại biên đối diện của Value Area hôm trước.",
    warning: "Không áp dụng quy tắc 80% nếu Value Area ngày hôm trước quá hẹp (Non-Trend Day) vì tỷ lệ R:R sẽ không đạt tối thiểu 1:2.",
  };
}

export function VolumeProfileTpoDelta2026Article() {
  const [selectedContext, setSelectedContext] = useState<LabContextId>("balance-edge");
  const [selectedDelta, setSelectedDelta] = useState<LabDeltaId>("absorption");

  const verdict = useMemo(
    () => evaluateOrderflowMatrix(selectedContext, selectedDelta),
    [selectedContext, selectedDelta],
  );

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="indigo"
      topicLabel="Orderflow · VP, TPO & Delta"
      readTime="16 phút đọc"
    >
      <ArticleEpigraph
        kicker="Chuyên Khảo Vi Cấu Trúc & Đấu Giá Thị Trường"
        icon={CompassIcon}
        quote="Biểu đồ nến chỉ cho bạn thấy giá đã đi đến đâu. TPO cho bạn biết thị trường có đồng ý ở lại đó hay không. Volume Profile chỉ ra nơi tiền lớn thực sự đổi chủ. Còn Delta phơi bày ai đang bóp cò ngay tại khoảnh khắc va chạm."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-5">
        {PILLAR_CARDS.map((item, idx) => (
          <ArticlePillarCard
            key={item.value}
            pillarNumber={idx + 1}
            kicker="Trụ cột đấu giá"
            badgeColor="indigo"
            title={item.value}
          >
            {item.label}
          </ArticlePillarCard>
        ))}
      </div>

      <ArticleDivider />

      <ArticleSection
        id="ly-thuyet-dau-gia-va-kien-truc-ba-lop"
        badge="Phần 1 · Triết lý đấu giá"
        title="Lý thuyết Đấu giá (AMT) & Kiến trúc 3 lớp: TPO – Volume Profile – Delta"
        subtitle="Tại sao nhìn biểu đồ nến đơn thuần là xem bức ảnh 2D thiếu chiều sâu thanh khoản, và cách 3 công cụ bổ khuyết lẫn nhau"
        icon={CompassIcon}
      >
        <ArticleSubheading badge="1.1" title="Bản chất thị trường dưới góc nhìn Auction Market Theory" />
        <ArticleParagraph>
          Theo <strong>Lý thuyết Đấu giá Thị trường (Auction Market Theory — AMT)</strong> do Peter Steidlmayer khởi xướng tại sàn CBOT năm 1985 và được James Dalton hệ thống hóa trong <em>Mind Over Markets</em>, mọi thị trường tài chính chỉ tồn tại để thực hiện một mục đích duy nhất: <strong>tạo thuận lợi cho giao dịch (Facilitate Trade)</strong>. Để làm được điều đó, giá liên tục di chuyển qua hai trạng thái luân phiên:
        </ArticleParagraph>
        <ArticleList>
          <li>
            <strong>Trạng thái Cân bằng (Balance / Rotation):</strong> Người mua và người bán đồng thuận rằng vùng giá hiện tại là hợp lý (<em>Fair Value</em>). Giá dao động hai chiều trong một biên độ xác định, thanh khoản dồi dào ở tâm vùng giá.
          </li>
          <li>
            <strong>Trạng thái Mất cân bằng (Imbalance / Price Discovery):</strong> Một tin tức mới hoặc dòng vốn lớn từ các tổ chức (<em>Other Timeframe Participants — OTF</em>) phá vỡ sự đồng thuận cũ. Giá buộc phải chạy nhanh theo một chiều để tìm mức giá mới đủ hấp dẫn bên đối ứng quay lại giao dịch.
          </li>
        </ArticleList>

        <ArticleSubheading badge="1.2" title="Phân công nhiệm vụ 3 lớp: Bối cảnh – Bản đồ – Cò súng" />
        <ArticleParagraph>
          Sai lầm phổ biến nhất của trader khi tiếp cận Orderflow là nhồi nhét hàng loạt chỉ báo lên màn hình hoặc cố bắt đỉnh đáy chỉ vì thấy một cụm Delta lệch pha. Trong thực chiến, ba công cụ này phải vận hành theo thứ tự ưu tiên từ vĩ mô xuống vi mô: <strong>TPO định khung thời gian và trạng thái ngày</strong> → <strong>Volume Profile đánh dấu vùng giá trị và nút thanh khoản</strong> → <strong>Delta / Footprint xác nhận hành vi khớp lệnh ngay tại điểm chạm</strong>.
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Công cụ</Table.Head>
                <Table.Head>Câu hỏi cốt lõi</Table.Head>
                <Table.Head>Lợi thế đọc thị trường</Table.Head>
                <Table.Head>Điểm mù nếu đứng một mình</Table.Head>
                <Table.Head>Độ tin cậy theo sàn</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {THREE_LAYER_MATRIX.map((row) => (
                <Table.Row key={row.tool}>
                  <Table.Cell className="font-semibold text-xs">{row.tool}</Table.Cell>
                  <Table.Cell className="text-xs font-medium">{row.question}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.edge}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed text-muted-foreground">{row.blindspot}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.assetTrust}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleCallout variant="info" title="Tại sao không dùng chỉ một công cụ?">
          <strong>TPO</strong> cho bạn biết thị trường ngồi lì ở một mức giá suốt 3 tiếng đồng hồ, nhưng không cho biết trong 3 tiếng đó có 500 hợp đồng hay 500.000 hợp đồng khớp lệnh. Ngược lại, <strong>Volume Profile</strong> chỉ ra một cụm volume khổng lồ, nhưng không nói cho bạn biết cụm đó là do hai bên trao tay cân bằng (<em>Fair Value</em>) hay do một cá mập đang đặt tường Limit hấp thụ sạch phe mua đuổi (<em>Absorption</em>) — chỉ có <strong>Delta</strong> mới trả lời được câu hỏi cuối cùng này.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="giai-phau-volume-profile-va-tinh-chat-dong-chay"
        badge="Phần 2 · Bản đồ khối lượng"
        title="Giải phẫu Volume Profile: VPOC, VAH/VAL, HVN/LVN & Naked POC"
        subtitle="Hiểu bản chất thống kê của phân phối khối lượng theo trục giá để biết nơi nào giá bị hút dính và nơi nào giá trượt như trên băng"
        icon={BarChart3Icon}
      >
        <ArticleSubheading badge="2.1" title="4 mốc cấu trúc bắt buộc trên mọi Volume Profile" />
        <ArticleParagraph>
          Khác với thanh Volume thông thường nằm ở đáy biểu đồ (đo khối lượng theo <em>thời gian</em>), <strong>Volume Profile</strong> xoay ngang biểu đồ phân phối tần suất để chiếu khối lượng lên <em>trục giá</em>. Bốn thành phần cốt lõi bạn cần đọc trong vài giây gồm:
        </ArticleParagraph>
        <ArticleList ordered>
          <li>
            <strong>VPOC (Volume Point of Control):</strong> Mức giá có tổng khối lượng khớp lệnh lớn nhất trong phiên hoặc vùng được chọn. Đây là "trọng tâm hấp dẫn" của đấu giá — nơi người mua và người bán giao dịch thoải mái nhất.
          </li>
          <li>
            <strong>Value Area (VAH &amp; VAL):</strong> Vùng giá bao phủ khoảng <strong>68%–70% tổng khối lượng</strong> (tương đương 1 độ lệch chuẩn trong phân phối chuẩn), tính mở rộng dần lên trên và xuống dưới từ VPOC. Cạnh trên là <strong>VAH (Value Area High)</strong>, cạnh dưới là <strong>VAL (Value Area Low)</strong>.
          </li>
          <li>
            <strong>HVN (High Volume Node):</strong> Các phần phình to trên biểu đồ cột ngang. Đây là vùng "giá trị cũ" có thanh khoản dày đặc; khi giá quay lại HVN, lực cản từ các vị thế kẹt và lệnh khớp hai chiều thường làm giá <strong>chậm lại và xoay ngang</strong>.
          </li>
          <li>
            <strong>LVN (Low Volume Node):</strong> Các phần thắt eo hoặc khuyết lõm sâu giữa hai HVN. Đây là vùng thị trường từng đi xuyên qua cực nhanh vì từ chối giao dịch ở đó — khi giá quay lại LVN, nó thường phản ứng nhanh (hoặc bật tiếp theo xu hướng, hoặc trượt thẳng sang HVN kế tiếp).
          </li>
        </ArticleList>

        <VolumeProfileNodeMechanicsChart />

        <ArticleSubheading badge="2.2" title="Ba cấp độ Profile và khái niệm Naked POC (nPOC)" />
        <ArticleParagraph>
          Một lỗi kinh điển là chỉ bật Session Volume Profile của riêng ngày hôm nay mà quên bối cảnh đa phiên. Trader chuyên nghiệp thường chồng 3 lớp Profile theo thứ tự ưu tiên:
        </ArticleParagraph>
        <ArticleList>
          <li>
            <strong>Composite Volume Profile (Tuần / Tháng / Cả nhịp sóng):</strong> Xác định các vùng HVN và LVN lớn mang tính chiến lược — đây là khung xương để lọc bỏ các điểm vào ngược sóng lớn.
          </li>
          <li>
            <strong>Session / Daily Volume Profile (Ngày hôm qua &amp; hôm nay):</strong> Cung cấp mốc <code>pVAH</code>, <code>pVAL</code>, <code>pPOC</code> để áp dụng các kịch bản mở cửa trong ngày.
          </li>
          <li>
            <strong>Naked POC (nPOC / Virgin POC):</strong> Là các VPOC của những ngày trước đó <strong>chưa từng bị giá quay lại chạm tới</strong> sau khi phiên đó đóng cửa. Vì đây là vùng còn tồn đọng lượng lớn lệnh chưa tái cân bằng, nPOC hoạt động như mục tiêu giá (<em>magnet</em>) có xác suất được kiểm định lại rất cao trong 1–5 phiên kế tiếp.
          </li>
        </ArticleList>

        <ArticleQuote
          quote="Đừng bao giờ đặt điểm vào lệnh ngay giữa một VPOC hoặc HVN đang hình thành: đó là vùng nhiễu lớn nhất, tỷ lệ R:R tệ nhất. Điểm vào có xác suất cao luôn nằm ở rìa Value Area (VAH/VAL) hoặc khe hở LVN."
          context="Nguyên tắc chọn vị trí trên Volume Profile"
        />
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="tpo-market-profile-mo-cua-va-hinh-dang"
        badge="Phần 3 · Trục thời gian TPO"
        title="TPO Market Profile: 4 kiểu mở cửa, hình dạng chữ p/b/D & Quy tắc 80%"
        subtitle="Cách đọc đồng hồ thời gian 30 phút để phân biệt Short Covering giả tạo với sự dịch chuyển dòng tiền thật"
        icon={LayersIcon}
      >
        <ArticleSubheading badge="3.1" title="Initial Balance (IB) và 4 kiểu mở cửa của James Dalton" />
        <ArticleParagraph>
          Trên biểu đồ <strong>TPO (Time Price Opportunity)</strong>, mỗi khối thời gian <strong>30 phút</strong> được gán một chữ cái (<code>A, B, C, D...</code>). Hai chữ cái đầu tiên (<code>A</code> và <code>B</code> — 60 phút giao dịch đầu phiên chính) tạo nên <strong>Initial Balance (IB)</strong>. Nếu cả ngày giá nằm gọn trong IB, phe <em>Day Timeframe</em> đang kiểm soát; nếu giá phá mạnh qua biên IB với biên độ gấp 1,5x–2x IB, các tổ chức <em>Other Timeframe (OTF)</em> đã nhập cuộc.
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Kiểu mở cửa (Open Type)</Table.Head>
                <Table.Head>Độ quyết đoán OTF</Table.Head>
                <Table.Head>Hành vi giá 30–60 phút đầu</Table.Head>
                <Table.Head>Hành động khuyến nghị</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {OPEN_TYPES_ROWS.map((row) => (
                <Table.Row key={row.openType}>
                  <Table.Cell className="font-semibold text-xs">{row.openType}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.conviction}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.behavior}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.playbook}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleSubheading badge="3.2" title="4 hình dạng TPO & những dấu vết bất thường trên cấu trúc" />
        <ArticleParagraph>
          Khi các chữ cái TPO xếp chồng lên nhau theo thời gian trong phiên, hình thù của Profile tự nó bóc trần động cơ đằng sau đường giá mà nến Nhật giấu kín:
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hình dạng TPO</Table.Head>
                <Table.Head>Tâm lý &amp; bản chất dòng tiền</Table.Head>
                <Table.Head>Chiến lược giao dịch tương ứng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {TPO_SHAPES_ROWS.map((row) => (
                <Table.Row key={row.shape}>
                  <Table.Cell className="font-semibold text-xs">{row.shape}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.psychology}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.strategy}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleList>
          <li>
            <strong>Excess (Buying / Selling Tail):</strong> Đuôi gồm các chữ cái đơn lẻ (tối thiểu 2–3 tick chiều cao) ở cực đỉnh hoặc cực đáy, chứng minh thị trường từ chối mạnh mẽ và đấu giá đã <em>hoàn tất</em>.
          </li>
          <li>
            <strong>Poor High / Poor Low (Đấu giá chưa hoàn tất):</strong> Trái ngược với Excess, đỉnh hoặc đáy bị chặn phẳng lì bởi <code>≥ 2 chữ cái TPO</code> nằm ngang nhau (không có đuôi rút chân). Điều này báo hiệu dòng tiền ngắn hạn bị nghẽn bởi một bức tường lệnh thụ động tạm thời — xác suất rất cao giá sẽ phải quay lại vượt qua mức Poor này để "dọn dẹp" thanh khoản.
          </li>
          <li>
            <strong>Single Prints:</strong> Dải giá giữa phiên chỉ có 1 cột chữ cái duy nhất (không có chữ cái sau quay lại chồng lên), tương ứng với một LVN sắc nét trên Volume Profile.
          </li>
        </ArticleList>

        <ArticleSubheading badge="3.3" title="Quy tắc 80% Value Area (Dalton's 80% Rule)" />
        <ArticleCallout variant="success" title="Điều kiện kích hoạt Quy tắc 80% trên TPO">
          Khi phiên mới mở cửa hoàn toàn <strong>bên ngoài Value Area ngày hôm trước</strong> (trên <code>pVAH</code> hoặc dưới <code>pVAL</code>), nhưng không giữ được mà quay đầu vào trong và <strong>đóng cửa 2 chữ cái TPO 30 phút liên tiếp nằm trọn bên trong Value Area</strong>, lịch sử thị trường tương lai ghi nhận xác suất xấp xỉ <strong>80%</strong> giá sẽ tiếp tục di chuyển qua VPOC để chạm tới <strong>biên Value Area đối diện</strong>.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="delta-cvd-va-vi-mo-footprint"
        badge="Phần 4 · Kính hiển vi Delta"
        title="Delta, CVD & Vi mô Footprint: Phân biệt Hấp thụ, Kiệt sức và Phá vỡ thật"
        subtitle="Tại sao Volume cao tại kháng cự có thể báo hiệu cả đảo chiều lẫn tiếp diễn, và cách dùng Delta để không đứng nhầm chiến tuyến"
        icon={ActivityIcon}
      >
        <ArticleSubheading badge="4.1" title="Công thức cốt lõi của Delta và Cumulative Volume Delta (CVD)" />
        <ArticleParagraph>
          Mỗi giao dịch khớp trên thị trường đều có hai bên: một người đặt lệnh chờ <strong>Limit (Thụ động)</strong> nằm trên sổ lệnh và một người bóp cò lệnh thị trường <strong>Market (Chủ động)</strong> chấp nhận khớp ngay vào giá tốt nhất. Nếu lệnh Market mua khớp vào bên bán (<em>Hit Ask</em>), nó đóng góp vào <code>Ask Volume</code>. Nếu lệnh Market bán khớp vào bên mua (<em>Hit Bid</em>), nó đóng góp vào <code>Bid Volume</code>.
        </ArticleParagraph>

        <LatexMath
          title="Định nghĩa Delta từng nến & Cumulative Volume Delta (CVD)"
          description="Delta đo chênh lệch tính chủ động trong từng đơn vị thời gian hoặc mức giá; CVD cộng dồn Delta qua chuỗi t nến để theo dõi độ bền của áp lực mua/bán chủ động."
          math={"\\Delta_t = V_{\\text{Ask}, t} - V_{\\text{Bid}, t}, \\qquad \\text{CVD}_T = \\sum_{t=1}^{T} \\Delta_t"}
        />

        <ArticleSubheading badge="4.2" title="Hấp thụ (Absorption) vs. Phá vỡ chủ động (Initiative)" />
        <ArticleParagraph>
          Điểm cốt lõi mà sách giáo khoa hay bỏ sót là: <strong>mọi lệnh Market Buy đều khớp với một lệnh Limit Sell</strong>. Do đó, nhìn thấy Delta dương cực lớn tại đỉnh <code>VAH</code> không tự động có nghĩa là phe mua đang thắng. Bạn phải đối chiếu <strong>Nỗ lực (Delta/Volume)</strong> với <strong>Kết quả (Biên độ đóng cửa của giá)</strong>.
        </ArticleParagraph>

        <DeltaAbsorptionVsBreakoutChart />

        <ArticleSubheading badge="4.3" title="Bảng chẩn đoán 4 trạng thái Footprint ngay tại vùng VP/TPO" />
        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Tín hiệu vi mô</Table.Head>
                <Table.Head>Dấu hiệu trên Footprint / CVD</Table.Head>
                <Table.Head>Ý nghĩa dòng lệnh</Table.Head>
                <Table.Head>Hành động thực chiến</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DELTA_DIAGNOSTIC_ROWS.map((row) => (
                <Table.Row key={row.signal}>
                  <Table.Cell className="font-semibold text-xs">{row.signal}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.footprint}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.meaning}</Table.Cell>
                  <Table.Cell className="text-xs font-medium leading-relaxed">{row.action}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="bon-setup-hop-nhat-va-bo-mo-phong-quyet-dinh"
        badge="Phần 5 · 4 Setup thực chiến"
        title="4 Setup hợp nhất VP + TPO + Delta và Bộ mô phỏng bối cảnh thực chiến"
        subtitle="Quy trình ra quyết định 4 bước từ vĩ mô đến điểm vào lệnh và ma trận tương tác kiểm tra nhanh mọi tình huống trên chart"
        icon={TargetIcon}
      >
        <ArticleSubheading badge="5.1" title="Lưu đồ hợp nhất 3 tầng từ lúc mở phiên tới khi đặt lệnh" />
        <MermaidDiagram
          title="Quy trình ra quyết định 4 bước: TPO → Volume Profile → Delta → Quản trị rủi ro"
          description="Luôn xác định ngày Cân bằng hay Xu hướng trên TPO trước khi quyết định dùng Delta để Fade biên hay Đánh tiếp diễn tại LVN"
          chart={`flowchart LR
    A["1. TPO Context<br/>Đọc Open Type &amp; IB"] --> B{"Thị trường đang<br/>Balance hay Imbalance?"}
    B -- "D-Shape / Open-Auction" --> C["2A. Đánh dấu VP<br/>pVAH, pVAL, VPOC, nPOC"]
    B -- "Open-Drive / Double Dist" --> D["2B. Đánh dấu VP<br/>LVN &amp; Single Prints"]
    C --> E{"3A. Delta tại VAH/VAL<br/>Absorption hay CVD Div?"}
    D --> F{"3B. Delta tại LVN<br/>Initiative bật thuận pha?"}
    E -- "Có" --> G["4. Fade về VPOC / VA đối diện<br/>SL ngoài đuôi Excess"]
    E -- "Breakout thật" --> D
    F -- "Có" --> H["4. Vào thuận xu hướng<br/>SL sau HVN cũ · TP nPOC"]
    F -- "Chui sâu vào HVN" --> I["Đứng ngoài / Cắt bỏ"]`}
        />

        <ArticleSubheading badge="5.2" title="Chi tiết 4 Setup xác suất cao khi đủ cả 3 lớp xác nhận" />
        <ArticleList ordered>
          <li>
            <strong>Setup 1 — Value Area Edge Fade (Đánh hồi quy biên cân bằng):</strong> Xuất hiện trong ngày <code>Open-Auction</code> hoặc <code>D-Shape</code>. Giá chạm <code>pVAH</code>/<code>pVAL</code> hoặc chạm <code>nPOC</code> trùng hợp với <em>Absorption</em> hoặc <em>CVD Divergence</em> trên Footprint. Vào lệnh khi nến M5/M15 đóng ngược vào trong Value Area; mục tiêu <strong>TP1 = VPOC</strong>, <strong>TP2 = Biên VA đối diện</strong>.
          </li>
          <li>
            <strong>Setup 2 — LVN / Single Prints Pullback (Theo xu hướng OTF):</strong> Sau khi phiên mở kiểu <code>Open-Drive</code> hoặc phá vỡ IB tạo <code>Double Distribution</code>, không mua/bán đuổi ở đỉnh sóng. Đặt cảnh báo tại <strong>LVN</strong> hoặc dải <strong>Single Prints</strong> gần nhất; chỉ khớp lệnh khi nhịp hồi có khối lượng giảm dần và Delta đảo pha mạnh theo hướng chính.
          </li>
          <li>
            <strong>Setup 3 — Poor High / Poor Low Sweep &amp; Repair (Săn đấu giá dang dở):</strong> Phiên trước để lại <code>Poor High</code> hoặc <code>Poor Low</code> (≥ 2 TPO bằng phẳng) kèm <em>Unfinished Auction</em>. Không đặt lệnh ngược ngay tại đường phẳng; đợi giá chọc qua mức Poor 2–5 tick để quét Stop-Loss rồi quan sát: nếu Delta tiếp tục mở rộng → đánh thuận pha phá vỡ; nếu bị hấp thụ rút chân ngược đóng trong biên → đánh Sweep đảo chiều về VPOC.
          </li>
          <li>
            <strong>Setup 4 — Quy tắc 80% Value Area Rotation:</strong> Giá mở cửa ngoài Value Area hôm trước nhưng quay đầu đóng đủ <strong>2 chữ cái TPO 30 phút</strong> liên tiếp bên trong VA. Chờ nhịp kiểm định lại mép VAH/VAL với dấu hiệu Delta không thể đẩy thoát ra ngoài trở lại, vào lệnh hướng sang biên VA đối diện (với điều kiện biên độ VA đủ rộng để đạt <code>R:R ≥ 1:2</code>).
          </li>
        </ArticleList>

        <ArticleSubheading badge="5.3" title="Bộ mô phỏng Ma trận Quyết định: TPO × Volume Profile × Delta" />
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
              <strong>Lưu ý loại nhiễu:</strong> {verdict.warning}
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="sai-lam-du-lieu-va-checklist-truoc-phien"
        badge="Phần 6 · Rủi ro & Checklist"
        title="Giới hạn dữ liệu theo sàn, 5 lỗi chí tử và Checklist 5 bước trước khi bấm lệnh"
        subtitle="Bắt buộc kiểm tra chất lượng nguồn dữ liệu trước khi tin vào bất kỳ con số Delta hay Volume Profile nào"
        icon={ShieldAlertIcon}
      >
        <ArticleSubheading badge="6.1" title="Sự thật về nguồn dữ liệu: Futures vs. Crypto vs. Spot Forex/CFD" />
        <ArticleParagraph>
          Một công cụ Orderflow tốt đến mấy cũng trở nên vô hại hoặc gây hại nếu đầu vào dữ liệu bị méo. Trước khi bật Volume Profile và Delta lên chart, bạn phải biết sàn mình đang giao dịch cung cấp dữ liệu gì:
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Thị trường / Hạ tầng</Table.Head>
                <Table.Head>Volume Profile</Table.Head>
                <Table.Head>TPO Market Profile</Table.Head>
                <Table.Head>Delta &amp; Footprint</Table.Head>
                <Table.Head>Khuyến nghị áp dụng</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {DATA_RELIABILITY_ROWS.map((row) => (
                <Table.Row key={row.market}>
                  <Table.Cell className="font-semibold text-xs">{row.market}</Table.Cell>
                  <Table.Cell className="text-xs">{row.vpQuality}</Table.Cell>
                  <Table.Cell className="text-xs">{row.tpoQuality}</Table.Cell>
                  <Table.Cell className="text-xs">{row.deltaQuality}</Table.Cell>
                  <Table.Cell className="text-xs leading-relaxed">{row.guidance}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>

        <ArticleCallout variant="warning" icon={DatabaseIcon} title="Cảnh báo riêng cho Trader Forex &amp; Vàng CFD (MT5 / TradingView)">
          Thị trường Spot Forex/CFD là thị trường phi tập trung (OTC), nên phần lớn broker chỉ trả về <strong>Tick Volume</strong> (đếm số lần giá nhích chứ không đếm số lot thực khớp). Do đó, <strong>TPO Market Profile</strong> (dựa trên Giá và Thời gian) giữ nguyên giá trị trên CFD, còn nếu muốn đọc Volume Profile và Delta chuẩn xác cho Vàng hoặc Chỉ số Mỹ, hãy đối chiếu hợp đồng tương lai tương ứng trên CME (<code>GC=F</code>, <code>ES=F</code>, <code>NQ=F</code>).
        </ArticleCallout>

        <ArticleSubheading badge="6.2" title="5 lỗi chí tử khiến trader dùng VP + TPO + Delta vẫn thua lỗ" />
        <ArticleList ordered>
          <li>
            <strong>Chặn tàu Trend Day chỉ vì thấy CVD Divergence:</strong> Trên một ngày <code>Open-Drive</code>, các tổ chức có thể dùng lệnh Limit thụ động rải đều để mua vào khi giá giảm nhẹ, khiến CVD nhìn như đang giảm trong khi giá vẫn tăng một mạch suốt phiên. Luôn đọc Open Type trên TPO trước khi dùng CVD để đánh ngược.
          </li>
          <li>
            <strong>Vào lệnh ngay tại VPOC đang hình thành:</strong> VPOC là nơi giá đi ngang và quét hai đầu nhiều nhất. Giao dịch ở VPOC là đánh cược vào đồng xu sấp ngửa với khoảng SL chật hẹp.
          </li>
          <li>
            <strong>Nhầm p-Shape (Short Covering) với xu hướng tăng bền vững:</strong> Nhịp tăng chữ <code>p</code> rất hay xảy ra ở cuối xu hướng giảm khi phe bán khống đồng loạt chốt lời; nếu không thấy tiền mới (<em>Initiative Buyers</em>) tiếp tục xây Value Area cao hơn sau đó, giá thường xì hơi rất nhanh.
          </li>
          <li>
            <strong>Chia khung Tick Footprint quá nhỏ trên tài sản biến động mạnh:</strong> Ví dụ xem Footprint từng <code>0,01</code> trên Vàng hay <code>1 USD</code> trên BTC khiến biểu đồ nát vụn, không gom nổi cụm Absorption thực sự. Hãy gộp bước giá (<em>Tick Aggregation</em>) sao cho mỗi nến M5 chứa khoảng 10–25 hàng giá.
          </li>
          <li>
            <strong>Đặt Stop-Loss ngay sát VAH/VAL hoặc Poor High/Low:</strong> Các biên này là nam châm hút thanh khoản quét dừng lỗ. SL phải nằm phía sau lớp bảo vệ thực sự (ngoài đuôi Excess, ngoài vùng LVN, hoặc kèm đệm tối thiểu <code>0,25 × ATR</code>).
          </li>
        </ArticleList>

        <ArticleSubheading badge="6.3" title="Checklist 5 bước trước mỗi phiên giao dịch" />
        <ArticleCallout variant="success" icon={CheckCircle2Icon} title="Quy trình 5 phút chuẩn bị trước khi mở phiên">
          <ArticleList ordered>
            <li>
              <strong>Đánh dấu bản đồ từ hôm qua:</strong> Kẻ sẵn <code>pVAH</code>, <code>pVAL</code>, <code>pPOC</code>, các <code>nPOC</code> chưa lấp và <code>Poor High/Low</code> gần nhất.
            </li>
            <li>
              <strong>Quan sát vị trí mở cửa và 30–60 phút đầu:</strong> Giá mở trong VA, ngoài VA, hay tạo gap? Hình dạng mở cửa thuộc loại nào trong 4 Open Types?
            </li>
            <li>
              <strong>Chọn 1 kịch bản duy nhất cho phiên:</strong> Cân bằng (Fade biên về VPOC) hoặc Xu hướng (Đợi hồi về LVN/Single Prints). Không trộn hai tư duy cùng lúc.
            </li>
            <li>
              <strong>Chờ tín hiệu Delta đúng vùng giá:</strong> Kiên nhẫn đợi giá chạm đúng rìa đã vẽ rồi mới soi Absorption / Initiative / Exhaustion — tuyệt đối không giao dịch ở khoảng không giữa vùng.
            </li>
            <li>
              <strong>Khóa khối lượng theo khoảng SL cấu trúc:</strong> Tính lot cố định theo <code>0,25%–0,50%</code> tài khoản dựa trên khoảng cách SL thực tế đặt sau vùng vô hiệu hóa cấu trúc.
            </li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
