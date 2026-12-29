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
    label: "Lý thuyết Đấu giá (AMT) và 3 lớp dữ liệu: TPO, Volume Profile, Delta",
    icon: CompassIcon,
    cat: "Phần 1, Cách thị trường đấu giá",
  },
  {
    id: "giai-phau-volume-profile-va-tinh-chat-dong-chay",
    label: "Đọc Volume Profile: VPOC, VAH/VAL, HVN/LVN và Naked POC",
    icon: BarChart3Icon,
    cat: "Phần 2, Bản đồ khối lượng",
  },
  {
    id: "tpo-market-profile-mo-cua-va-hinh-dang",
    label: "TPO Market Profile: 4 kiểu mở cửa, dáng chữ p/b/D và quy tắc 80%",
    icon: LayersIcon,
    cat: "Phần 3, Trục thời gian TPO",
  },
  {
    id: "delta-cvd-va-vi-mo-footprint",
    label: "Delta, CVD và Footprint: phân biệt hấp thụ, kiệt sức và phá vỡ thật",
    icon: ActivityIcon,
    cat: "Phần 4, Đọc Delta và Footprint",
  },
  {
    id: "bon-setup-hop-nhat-va-bo-mo-phong-quyet-dinh",
    label: "4 setup kết hợp VP, TPO, Delta và bảng thử nhanh bối cảnh",
    icon: TargetIcon,
    cat: "Phần 5, 4 setup giao dịch",
  },
  {
    id: "sai-lam-du-lieu-va-checklist-truoc-phien",
    label: "Giới hạn dữ liệu theo sàn, 5 lỗi thường gặp và checklist trước phiên",
    icon: ShieldAlertIcon,
    cat: "Phần 6, Dữ liệu & Checklist",
  },
];

const PILLAR_CARDS = [
  {
    value: "TPO (Time)",
    label: "Đo thời gian thị trường chấp nhận một vùng giá (30 phút mỗi chữ cái) để biết phiên đang cân bằng hay có xu hướng.",
  },
  {
    value: "Volume Profile",
    label: "Đo khối lượng khớp theo trục giá, chỉ ra VPOC, VAH/VAL (~70% volume), HVN giữ giá và LVN trượt nhanh.",
  },
  {
    value: "Delta & CVD",
    label: "Đo chênh lệch lệnh chủ động (Hit Ask − Hit Bid), giúp nhận diện hấp thụ (Iceberg) hay lực đẩy phá vỡ thật.",
  },
  {
    value: "Quy tắc 80% VA",
    label: "Mở ngoài Value Area hôm trước rồi quay lại đóng 2 TPO liên tiếp trong VA → xác suất cao giá đi tới biên đối diện.",
  },
];

const THREE_LAYER_MATRIX = [
  {
    tool: "TPO / Market Profile",
    question: "Thị trường dành bao nhiêu thời gian ở mức giá này?",
    edge: "Đọc ý đồ tổ chức qua Initial Balance (IB), 4 kiểu mở cửa, Single Prints, Poor High/Low và Quy tắc 80%.",
    blindspot: "Dễ nhiễu khi giá đi ngang biên độ hẹp nhiều giờ nhưng thanh khoản mỏng, thiếu tiền lớn khớp.",
    assetTrust: "Tin cậy trên mọi thị trường (Futures, Crypto, Forex/CFD) vì chỉ cần Giá và Thời gian.",
  },
  {
    tool: "Volume Profile (VP)",
    question: "Bao nhiêu khối lượng tiền/hợp đồng đổi chủ tại mức giá này?",
    edge: "Xác định VPOC, VAH/VAL, HVN (tường thanh khoản), LVN (khe trượt giá) và nPOC chưa chạm.",
    blindspot: "Chỉ ghi lại tổng khối lượng đã khớp, chưa cho biết phe nào đang chủ động đánh vào hiện tại.",
    assetTrust: "Chuẩn nhất trên Futures (CME/Eurex) và Crypto Perps; hạn chế trên Forex/CFD dùng Tick Volume.",
  },
  {
    tool: "Delta & CVD / Footprint",
    question: "Ai đang chủ động khớp lệnh thị trường (Market Buy hay Market Sell)?",
    edge: "Nhận diện Absorption (lệnh Limit ẩn chặn Market Orders), CVD Divergence và Unfinished Auction tại biên.",
    blindspot: "Dùng một mình rất dễ chết khi cố fade Trend Day (Delta phân kỳ sớm nhưng giá vẫn đi thêm nhiều ATR).",
    assetTrust: "Cần dữ liệu Bid/Ask thực (CME, sàn Perp/Crypto tập trung); không tin được trên CFD thiếu sổ lệnh.",
  },
];

const OPEN_TYPES_ROWS = [
  {
    openType: "Open-Drive (OD)",
    conviction: "Rất cao",
    behavior: "Mở cửa chạy thẳng một chiều, không quay lại giá mở cửa; tạo Single Prints và mở rộng mạnh khỏi IB.",
    playbook: "Đừng cản tàu. Chờ giá hồi nông về LVN gần nhất hoặc Single Prints đầu tiên kèm Delta thuận chiều.",
  },
  {
    openType: "Open-Test-Drive (OTD)",
    conviction: "Cao",
    behavior: "Nhún nhanh kiểm định một mốc quan trọng (VAH/VAL hôm qua, Overnight High/Low) rồi bị từ chối dứt khoát và đảo chiều mạnh.",
    playbook: "Vào theo hướng Drive sau khi thấy Buying/Selling Tail trên TPO và Delta đảo chiều quét phe thử nghiệm.",
  },
  {
    openType: "Open-Rejection-Reverse (ORR)",
    conviction: "Trung bình – Cao",
    behavior: "Đẩy lên/xuống một nhịp đủ bẫy phe breakout, sau đó bị hấp thụ và quay ngược xuyên qua vùng mở cửa.",
    playbook: "Canh đảo chiều về VPOC hoặc biên VA đối diện khi giá phá ngược qua giá mở cửa kèm CVD Divergence.",
  },
  {
    openType: "Open-Auction (OA)",
    conviction: "Thấp (Cân bằng)",
    behavior: "Xoay vòng hai chiều quanh giá mở cửa trong biên độ hẹp; chưa có Other Timeframe (OTF) tham gia.",
    playbook: "Đánh D-Shape Mean Reversion (fade VAH/VAL về POC) hoặc đứng ngoài chờ giá phá IB kèm Volume.",
  },
];

const TPO_SHAPES_ROWS = [
  {
    shape: "D-Shape (Phân phối chuẩn)",
    psychology: "Hai phe mua bán đồng thuận giá hợp lý; phân phối hình quả chuông đối xứng quanh POC.",
    strategy: "Fade biên trên VAH (Short) và biên dưới VAL (Long) về VPOC khi Delta cho thấy kiệt sức hoặc hấp thụ.",
  },
  {
    shape: "p-Shape (Phình trên, đuôi dưới)",
    psychology: "Short Covering (phe bán khống đóng lệnh gấp) hoặc lực mua đẩy giá lên vùng cân bằng mới ở trên.",
    strategy: "Không bán đuổi. Nếu xuất hiện sau nhịp giảm dài, xem như dấu hiệu chững giảm; canh mua lại quanh POC phần phình trên.",
  },
  {
    shape: "b-Shape (Phình dưới, đuôi trên)",
    psychology: "Long Liquidation (phe mua bị quét cắt lỗ hàng loạt) hoặc phân phối từ trên xuống vùng giá thấp hơn.",
    strategy: "Không bắt đáy sớm. Chờ cụm hấp thụ (Absorption) ở đáy phần phình hoặc giá reclaim lên lại trên VAL.",
  },
  {
    shape: "Double Distribution (Chữ B)",
    psychology: "Dịch chuyển hẳn vùng giá trị (Value Area Migration): hai cụm cân bằng nối bằng dải mỏng Single Prints.",
    strategy: "Đánh theo hướng phân phối thứ 2. Dải Single Prints ở giữa thường đỡ hoặc chặn nhịp retest.",
  },
];

const DELTA_DIAGNOSTIC_ROWS = [
  {
    signal: "Absorption (Hấp thụ)",
    footprint: "Khối lượng lớn dồn vào 1–3 mức giá tại biên (VAH/VAL/LVN), Delta cùng chiều đẩy tới nhưng nến đóng rút râu hoặc thân cụt.",
    meaning: "Tổ chức kê lệnh Limit/Iceberg nuốt lệnh thị trường của đám đông.",
    action: "Chuẩn bị đánh đảo chiều khi nến kế tiếp xác nhận gãy ngược khỏi cụm hấp thụ.",
  },
  {
    signal: "Exhaustion (Kiệt sức)",
    footprint: "Giá tiến sát cực biên mới nhưng Volume & Delta thu hẹp đột ngột, xuất hiện Zero Print (0 hợp đồng) ở mép ngoài.",
    meaning: "Phe chủ động không còn chấp nhận trả giá cao hơn hay thấp hơn.",
    action: "Đánh hồi quy về VPOC/HVN gần nhất; SL đặt gọn ngay ngoài râu cực trị.",
  },
  {
    signal: "Initiative Imbalance",
    footprint: "Mất cân bằng chéo (Ask ≥ 3x Bid liên tiếp nhiều tick) kèm CVD bứt phá dứt khoát và nến đóng ngoài VAH/VAL.",
    meaning: "Other Timeframe Buyers/Sellers chấp nhận mua đắt/bán rẻ để mở rộng vùng giá mới.",
    action: "Đừng đánh ngược. Chờ nhịp hồi về LVN hoặc mép Value Area vừa phá để đi theo xu hướng.",
  },
  {
    signal: "Unfinished Auction",
    footprint: "Tại giá cao nhất/thấp nhất của nến hoặc phiên vẫn còn khối lượng khớp dày ở cả 2 bên Bid và Ask (thay vì thon về 0).",
    meaning: "Phiên hết giờ cắt ngang cuộc đấu giá trước khi hai bên hết nhu cầu giao dịch.",
    action: "Đánh dấu làm mục tiêu nam châm (tương tự Poor High/Low) cho phiên kế tiếp.",
  },
];

const DATA_RELIABILITY_ROWS = [
  {
    market: "Futures Tập Trung (CME: ES, NQ, GC, CL)",
    vpQuality: "Chuẩn nhất (100% số hợp đồng thực)",
    tpoQuality: "Đầy đủ, chuẩn",
    deltaQuality: "Đầy đủ (MBO / Tick Bid-Ask cấp sàn)",
    guidance: "Dùng cả 3 lớp (TPO + VP + Footprint/CVD). Lưu ý data real-time CME cần phí vendor.",
  },
  {
    market: "Crypto Perpetuals (Binance, Bybit, Hyperliquid)",
    vpQuality: "Tốt (theo thanh khoản từng sàn lớn)",
    tpoQuality: "Tốt (24/7, nên chia phiên Á – Âu – Mỹ UTC)",
    deltaQuality: "Khá tốt (Aggressor Trade stream thực tế)",
    guidance: "Dùng được VP + CVD của sàn đầu bảng; cảnh giác wash-trade trên cặp thanh khoản thấp.",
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
      topicLabel="Orderflow, VP, TPO & Delta"
      readTime="16 phút đọc"
    >
      <ArticleEpigraph
        kicker="Chuyên Khảo Vi Cấu Trúc & Đấu Giá Thị Trường"
        icon={CompassIcon}
        quote="Nến chỉ cho bạn thấy giá đã đi tới đâu. TPO cho biết thị trường có chịu ở lại vùng đó không. Volume Profile đánh dấu nơi tiền lớn đổi chủ. Delta cho thấy ai đang chủ động khớp lệnh ngay lúc va chạm."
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
        badge="Phần 1, Cách thị trường đấu giá"
        title="Lý thuyết Đấu giá (AMT) và 3 lớp dữ liệu: TPO, Volume Profile, Delta"
        subtitle="Biểu đồ nến thiếu chiều thanh khoản; 3 công cụ này bổ sung thời gian, khối lượng và lực chủ động"
        icon={CompassIcon}
      >
        <ArticleSubheading badge="1.1" title="Thị trường vận hành thế nào theo Auction Market Theory?" />
        <ArticleParagraph>
          Theo <strong>Lý thuyết Đấu giá Thị trường (Auction Market Theory, AMT)</strong> do Peter Steidlmayer khởi xướng tại sàn CBOT năm 1985 và James Dalton hệ thống hóa trong <em>Mind Over Markets</em>, thị trường chỉ làm một việc: tạo thuận lợi cho giao dịch (<em>Facilitate Trade</em>). Giá luân phiên giữa hai trạng thái:
        </ArticleParagraph>
        <ArticleList>
          <li>
            Trong trạng thái cân bằng (Balance / Rotation), người mua và người bán đồng thuận vùng giá hiện tại là hợp lý (<em>Fair Value</em>). Giá xoay hai chiều trong biên độ xác định với thanh khoản dày ở giữa.
          </li>
          <li>
            Trong trạng thái mất cân bằng (Imbalance / Price Discovery), tin mới hoặc dòng vốn lớn từ tổ chức (<em>Other Timeframe Participants, OTF</em>) phá vỡ sự đồng thuận cũ. Giá buộc phải chạy nhanh một chiều để tìm vùng giá mới đủ hấp dẫn bên đối ứng.
          </li>
        </ArticleList>

        <ArticleSubheading badge="1.2" title="Vai trò của 3 lớp: bối cảnh, bản đồ và điểm bóp cò" />
        <ArticleParagraph>
          Nhiều trader mới học Orderflow nhồi nhét đủ loại chỉ báo lên màn hình, hoặc cố bắt đỉnh đáy chỉ vì thấy một cụm Delta lệch pha. Khi giao dịch, bạn nên đi theo thứ tự từ rộng đến hẹp: TPO xác định trạng thái ngày và khung thời gian. Tiếp theo, Volume Profile đánh dấu vùng giá trị và nút thanh khoản. Cuối cùng, Delta và Footprint xác nhận lực khớp lệnh ngay tại điểm giá chạm mốc.
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Công cụ</Table.Head>
                <Table.Head>Câu hỏi chính</Table.Head>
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

        <ArticleCallout variant="info" title="Vì sao nên ghép cả 3 lớp?">
          TPO cho thấy thị trường dừng ở một mức giá suốt 3 tiếng, nhưng không nói rõ trong 3 tiếng đó khớp 500 hay 500.000 hợp đồng. Volume Profile chỉ ra cụm volume lớn, nhưng không phân biệt được hai bên đang trao tay cân bằng (<em>Fair Value</em>) hay một bên lớn đang kê Limit nuốt sạch lệnh mua đuổi (<em>Absorption</em>). Delta giải quyết nốt câu hỏi cuối này.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="giai-phau-volume-profile-va-tinh-chat-dong-chay"
        badge="Phần 2, Bản đồ khối lượng"
        title="Đọc Volume Profile: VPOC, VAH/VAL, HVN/LVN và Naked POC"
        subtitle="Cách phân phối khối lượng theo trục giá chỉ ra vùng giá bị hút dính và vùng giá trượt nhanh"
        icon={BarChart3Icon}
      >
        <ArticleSubheading badge="2.1" title="4 mốc cấu trúc trên mọi Volume Profile" />
        <ArticleParagraph>
          Thanh Volume ở đáy biểu đồ đo khối lượng theo <em>thời gian</em>. <strong>Volume Profile</strong> xoay ngang biểu đồ đó để chiếu khối lượng lên <em>trục giá</em>. Bạn cần đọc nhanh bốn mốc sau:
        </ArticleParagraph>
        <ArticleList ordered>
          <li>
            VPOC (Volume Point of Control) là mức giá có tổng khối lượng khớp lớn nhất trong phiên hoặc vùng bạn chọn. Giá thường bị kéo về đây vì cả người mua lẫn người bán giao dịch thoải mái nhất ở mốc này.
          </li>
          <li>
            Value Area (VAH và VAL) bao phủ khoảng <strong>68%–70% tổng khối lượng</strong> (tương đương 1 độ lệch chuẩn), tính mở rộng dần lên xuống từ VPOC. Cạnh trên là VAH (Value Area High), cạnh dưới là VAL (Value Area Low).
          </li>
          <li>
            HVN (High Volume Node) là phần phình to trên cột ngang. Vùng này có thanh khoản dày và nhiều vị thế cũ đang giữ, nên khi giá quay lại thường chạy chậm và đi ngang.
          </li>
          <li>
            LVN (Low Volume Node) là phần thắt eo giữa hai HVN. Trước đó thị trường ít giao dịch ở mức giá này nên đi qua rất nhanh; khi quay lại, giá thường bật mạnh theo xu hướng hoặc trượt thẳng sang HVN kế tiếp.
          </li>
        </ArticleList>

        <VolumeProfileNodeMechanicsChart />

        <ArticleSubheading badge="2.2" title="Ba tầng Profile và Naked POC (nPOC)" />
        <ArticleParagraph>
          Nếu chỉ bật Session Volume Profile của riêng hôm nay, bạn sẽ mất bối cảnh lớn hơn. Trader thường chồng 3 lớp Profile theo thứ tự ưu tiên:
        </ArticleParagraph>
        <ArticleList>
          <li>
            Composite Volume Profile (Tuần / Tháng / cả nhịp sóng) giúp đánh dấu các HVN và LVN lớn để tránh đánh ngược sóng chính.
          </li>
          <li>
            Session / Daily Volume Profile (hôm qua và hôm nay) cung cấp <code>pVAH</code>, <code>pVAL</code>, <code>pPOC</code> cho các kịch bản mở cửa trong ngày.
          </li>
          <li>
            Naked POC (nPOC / Virgin POC) là những VPOC của các ngày trước <strong>chưa từng bị giá chạm lại</strong> sau khi đóng phiên. Lệnh chưa tái cân bằng vẫn còn tồn quanh đó, nên nPOC hay hút giá quay về kiểm định trong 1–5 phiên kế tiếp.
          </li>
        </ArticleList>

        <ArticleQuote
          quote="Đừng đặt lệnh ngay giữa VPOC hay HVN đang hình thành: vùng đó nhiễu nhất và R:R tệ nhất. Điểm vào đẹp thường nằm ở rìa Value Area (VAH/VAL) hoặc khe LVN."
          context="Nguyên tắc chọn vị trí trên Volume Profile"
        />
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="tpo-market-profile-mo-cua-va-hinh-dang"
        badge="Phần 3, Trục thời gian TPO"
        title="TPO Market Profile: 4 kiểu mở cửa, dáng chữ p/b/D và quy tắc 80%"
        subtitle="Đọc từng khung 30 phút để phân biệt nhịp Short Covering với dòng tiền mở vị thế mới"
        icon={LayersIcon}
      >
        <ArticleSubheading badge="3.1" title="Initial Balance (IB) và 4 kiểu mở cửa theo James Dalton" />
        <ArticleParagraph>
          Trên biểu đồ <strong>TPO (Time Price Opportunity)</strong>, mỗi khung <strong>30 phút</strong> mang một chữ cái (<code>A, B, C, D...</code>). Hai chữ đầu (<code>A</code> và <code>B</code>, tức 60 phút đầu phiên chính) tạo thành <strong>Initial Balance (IB)</strong>. Khi giá nằm gọn trong IB cả ngày, phe <em>Day Timeframe</em> đang cầm nhịp. Khi giá phá mạnh biên IB gấp 1,5x–2x, các tổ chức <em>Other Timeframe (OTF)</em> đã vào cuộc.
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

        <ArticleSubheading badge="3.2" title="4 hình dạng TPO và các dấu vết đấu giá bất thường" />
        <ArticleParagraph>
          Khi các chữ cái TPO xếp chồng dần trong phiên, hình thù của Profile cho thấy rõ động cơ sau đường giá mà nến Nhật dễ che mất:
        </ArticleParagraph>

        <div className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Hình dạng TPO</Table.Head>
                <Table.Head>Tâm lý và dòng tiền</Table.Head>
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
            Đuôi từ chối (Excess, hay Buying/Selling Tail) gồm các chữ cái đơn lẻ cao ít nhất 2–3 tick ở đỉnh hoặc đáy, cho thấy thị trường từ chối rõ vùng giá đó và đấu giá đã xong.
          </li>
          <li>
            Poor High / Poor Low ngược lại với Excess: đỉnh hoặc đáy phẳng lì với <code>≥ 2 chữ cái TPO</code> nằm ngang nhau, thiếu đuôi rút chân. Một tường lệnh thụ động tạm thời đang chặn dòng tiền ngắn hạn, nên giá rất dễ quay lại xuyên qua mức Poor này để dọn thanh khoản.
          </li>
          <li>
            Single Prints là dải giá giữa phiên chỉ có đúng 1 cột chữ cái duy nhất (không có chữ sau chồng lên), tương ứng với một khe LVN rõ trên Volume Profile.
          </li>
        </ArticleList>

        <ArticleSubheading badge="3.3" title="Quy tắc 80% Value Area (Dalton's 80% Rule)" />
        <ArticleCallout variant="success" title="Điều kiện kích hoạt Quy tắc 80% trên TPO">
          Khi phiên mới mở cửa nằm trọn <strong>bên ngoài Value Area hôm trước</strong> (trên <code>pVAH</code> hoặc dưới <code>pVAL</code>), rồi quay đầu <strong>đóng cửa 2 chữ cái TPO 30 phút liên tiếp bên trong Value Area</strong>, thống kê trên thị trường tương lai ghi nhận xác suất xấp xỉ <strong>80%</strong> giá sẽ đi xuyên qua VPOC để chạm <strong>biên Value Area đối diện</strong>.
        </ArticleCallout>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="delta-cvd-va-vi-mo-footprint"
        badge="Phần 4, Đọc Delta và Footprint"
        title="Delta, CVD và Footprint: phân biệt hấp thụ, kiệt sức và phá vỡ thật"
        subtitle="Volume lớn ở kháng cự có thể báo đảo chiều hoặc tiếp diễn; đối chiếu với Delta giúp bạn đứng đúng bên"
        icon={ActivityIcon}
      >
        <ArticleSubheading badge="4.1" title="Công thức Delta và Cumulative Volume Delta (CVD)" />
        <ArticleParagraph>
          Mỗi khớp lệnh đều có hai phía: lệnh chờ <strong>Limit (thụ động)</strong> nằm sẵn trên sổ lệnh và lệnh thị trường <strong>Market (chủ động)</strong> khớp thẳng vào giá tốt nhất. Lệnh Market mua khớp bên bán (<em>Hit Ask</em>) cộng vào <code>Ask Volume</code>; lệnh Market bán khớp bên mua (<em>Hit Bid</em>) cộng vào <code>Bid Volume</code>.
        </ArticleParagraph>

        <LatexMath
          title="Định nghĩa Delta từng nến & Cumulative Volume Delta (CVD)"
          description="Delta đo chênh lệch tính chủ động trong từng đơn vị thời gian hoặc mức giá; CVD cộng dồn Delta qua chuỗi t nến để theo dõi độ bền của áp lực mua/bán chủ động."
          math={"\\Delta_t = V_{\\text{Ask}, t} - V_{\\text{Bid}, t}, \\qquad \\text{CVD}_T = \\sum_{t=1}^{T} \\Delta_t"}
        />

        <ArticleSubheading badge="4.2" title="Hấp thụ (Absorption) khác gì phá vỡ chủ động (Initiative)?" />
        <ArticleParagraph>
          Nhiều tài liệu quên nhắc rằng <strong>mọi lệnh Market Buy đều khớp với một lệnh Limit Sell</strong>. Thấy Delta dương rất lớn tại đỉnh <code>VAH</code> chưa chắc phe mua đang thắng. Bạn luôn phải so sánh nỗ lực (Delta/Volume) với kết quả (biên độ đóng cửa của giá).
        </ArticleParagraph>

        <DeltaAbsorptionVsBreakoutChart />

        <ArticleSubheading badge="4.3" title="Bảng đọc 4 trạng thái Footprint tại vùng VP/TPO" />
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
        badge="Phần 5, 4 setup giao dịch"
        title="4 setup kết hợp VP, TPO, Delta và bảng thử nhanh bối cảnh"
        subtitle="Luồng 4 bước từ đọc phiên đến vào lệnh, kèm công cụ thử nhanh từng cặp tín hiệu"
        icon={TargetIcon}
      >
        <ArticleSubheading badge="5.1" title="Luồng quyết định 4 bước từ mở phiên tới khi đặt lệnh" />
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
    F -- "Có" --> H["4. Vào thuận xu hướng<br/>SL sau HVN cũ, TP nPOC"]
    F -- "Chui sâu vào HVN" --> I["Đứng ngoài / Cắt bỏ"]`}
        />

        <ArticleSubheading badge="5.2" title="Chi tiết 4 setup khi đủ cả 3 lớp xác nhận" />
        <ArticleList ordered>
          <li>
            Setup 1 (Value Area Edge Fade) dùng trong ngày <code>Open-Auction</code> hoặc <code>D-Shape</code>. Khi giá chạm <code>pVAH</code>, <code>pVAL</code> hoặc <code>nPOC</code> kèm <em>Absorption</em> hay <em>CVD Divergence</em> trên Footprint, bạn vào lệnh lúc nến M5/M15 đóng ngược vào trong Value Area. Đặt TP1 tại VPOC và TP2 ở biên VA đối diện.
          </li>
          <li>
            Setup 2 (LVN / Single Prints Pullback) đi theo xu hướng OTF. Sau <code>Open-Drive</code> hoặc cú phá IB tạo <code>Double Distribution</code>, đừng đuổi theo đỉnh sóng. Đặt cảnh báo ở <strong>LVN</strong> hoặc dải <strong>Single Prints</strong> gần nhất, chỉ vào khi nhịp hồi giảm volume rồi Delta bật mạnh thuận hướng chính.
          </li>
          <li>
            Setup 3 (Poor High / Poor Low Sweep &amp; Repair) khai thác đấu giá chưa xong. Khi phiên trước để lại <code>Poor High</code> hoặc <code>Poor Low</code> (≥ 2 TPO bằng phẳng) kèm <em>Unfinished Auction</em>, đừng đặt lệnh ngược ngay tại đường phẳng. Đợi giá quét qua 2–5 tick: nếu Delta mở rộng tiếp thì đánh thuận pha phá vỡ; nếu bị hấp thụ rút chân đóng lại trong biên thì đánh đảo chiều về VPOC.
          </li>
          <li>
            Setup 4 (Quy tắc 80% Value Area Rotation) kích hoạt khi giá mở cửa ngoài VA hôm trước nhưng quay lại đóng đủ <strong>2 chữ cái TPO 30 phút</strong> liên tiếp trong VA. Chờ nhịp kiểm định lại mép VAH/VAL mà Delta không đẩy thoát ra ngoài nổi, rồi vào lệnh về biên đối diện nếu VA đủ rộng để đạt <code>R:R ≥ 1:2</code>.
          </li>
        </ArticleList>

        <ArticleSubheading badge="5.3" title="Bảng thử nhanh tổ hợp TPO, Volume Profile và Delta" />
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
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="sai-lam-du-lieu-va-checklist-truoc-phien"
        badge="Phần 6, Dữ liệu & Checklist"
        title="Giới hạn dữ liệu theo sàn, 5 lỗi thường gặp và checklist trước phiên"
        subtitle="Kiểm tra nguồn dữ liệu trước khi tin vào bất kỳ con số Delta hay Volume Profile nào"
        icon={ShieldAlertIcon}
      >
        <ArticleSubheading badge="6.1" title="Chất lượng dữ liệu: Futures, Crypto và Spot Forex/CFD" />
        <ArticleParagraph>
          Dữ liệu đầu vào méo thì công cụ Orderflow nào cũng dễ dẫn bạn sai hướng. Trước khi bật Volume Profile và Delta lên chart, hãy kiểm tra xem sàn bạn đang giao dịch trả về loại volume gì:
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

        <ArticleCallout variant="warning" icon={DatabaseIcon} title="Lưu ý cho trader Forex và Vàng CFD (MT5 / TradingView)">
          Spot Forex/CFD là thị trường phi tập trung (OTC), nên đa số broker chỉ trả về <strong>Tick Volume</strong> (đếm số lần giá nhích thay vì số lot khớp thật). Bởi vậy <strong>TPO Market Profile</strong> (tính từ Giá và Thời gian) vẫn dùng tốt trên CFD. Nếu cần đọc Volume Profile và Delta cho Vàng hoặc chỉ số Mỹ, bạn nên đối chiếu hợp đồng tương lai tương ứng trên CME (<code>GC=F</code>, <code>ES=F</code>, <code>NQ=F</code>).
        </ArticleCallout>

        <ArticleSubheading badge="6.2" title="5 lỗi thường gặp khi dùng VP, TPO và Delta" />
        <ArticleList ordered>
          <li>
            Đừng chặn đầu Trend Day chỉ vì thấy CVD Divergence. Trong ngày <code>Open-Drive</code>, tổ chức có thể rải Limit thụ động gom dần khi giá chùng nhẹ, làm CVD đi xuống trong khi giá vẫn leo suốt phiên. Đọc Open Type trên TPO trước khi nghĩ tới chuyện đánh ngược theo CVD.
          </li>
          <li>
            Tránh vào lệnh ngay tại VPOC đang hình thành. VPOC là vùng giá đi ngang và quét hai đầu nhiều nhất, SL hẹp rất dễ bị dính.
          </li>
          <li>
            Đừng nhầm p-Shape (Short Covering) với xu hướng tăng bền. Dáng chữ <code>p</code> hay xuất hiện cuối nhịp giảm khi phe bán khống đồng loạt đóng lệnh; nếu sau đó thiếu lực mua mới (<em>Initiative Buyers</em>) xây Value Area cao hơn, giá rất dễ tụt lại.
          </li>
          <li>
            Đừng chia bước giá Footprint quá nhỏ trên tài sản chạy mạnh. Xem từng <code>0,01</code> trên Vàng hay <code>1 USD</code> trên BTC làm biểu đồ vụn ra, khó thấy cụm Absorption. Gộp bước giá (<em>Tick Aggregation</em>) sao cho mỗi nến M5 chứa khoảng 10–25 hàng giá.
          </li>
          <li>
            Đừng đặt Stop-Loss sát VAH/VAL hoặc Poor High/Low. Các biên này rất hay bị quét trước khi giá chọn hướng. Đặt SL ngoài đuôi Excess, ngoài vùng LVN, hoặc cộng đệm ít nhất <code>0,25 × ATR</code>.
          </li>
        </ArticleList>

        <ArticleSubheading badge="6.3" title="Checklist 5 bước trước mỗi phiên giao dịch" />
        <ArticleCallout variant="success" icon={CheckCircle2Icon} title="Quy trình 5 phút chuẩn bị trước khi mở phiên">
          <ArticleList ordered>
            <li>
              Kẻ sẵn <code>pVAH</code>, <code>pVAL</code>, <code>pPOC</code>, các <code>nPOC</code> chưa lấp và <code>Poor High/Low</code> gần nhất từ phiên trước.
            </li>
            <li>
              Quan sát giá mở cửa trong 30–60 phút đầu: nằm trong VA, ngoài VA hay tạo gap, và thuộc kiểu nào trong 4 Open Types.
            </li>
            <li>
              Chọn 1 kịch bản duy nhất cho phiên: cân bằng (Fade biên về VPOC) hoặc xu hướng (đợi hồi về LVN/Single Prints). Đừng trộn hai cách đánh cùng lúc.
            </li>
            <li>
              Đợi giá chạm đúng rìa đã vẽ rồi mới soi Absorption, Initiative hay Exhaustion trên Delta. Tránh vào lệnh lửng lơ giữa hai vùng.
            </li>
            <li>
              Tính khối lượng cố định <code>0,25%–0,50%</code> tài khoản dựa trên khoảng cách SL đặt sau vùng vô hiệu cấu trúc.
            </li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
