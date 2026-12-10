"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BookOpenIcon,
  ClockIcon,
  CompassIcon,
  LayersIcon,
  SlidersIcon,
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
import { SessionConditionalPlaybookChart } from "../diagrams/charts/session-conditional-playbook-chart";
import { SessionHourlyVolatilityChart } from "../diagrams/charts/session-hourly-volatility-chart";
import { SessionReturnVsVolatilityChart } from "../diagrams/charts/session-return-vs-volatility-chart";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "ban-chat-giao-dich-khong-chi-bao",
    label: "Bản chất của giao dịch không chỉ báo trên tài sản thanh khoản cao",
    icon: LayersIcon,
    cat: "Phần 1 · Nền tảng vi mô",
  },
  {
    id: "nam-chien-thuat-kinh-dien-khong-chi-bao",
    label: "5 chiến thuật kinh điển không dùng chỉ báo và bằng chứng định lượng",
    icon: BookOpenIcon,
    cat: "Phần 2 · Chiến thuật kinh điển",
  },
  {
    id: "cau-truc-thanh-khoan-theo-mui-gio",
    label: "Cấu trúc thanh khoản theo múi giờ UTC: Vì sao biên độ lệch gấp 2,4 lần",
    icon: ClockIcon,
    cat: "Phần 3 · Bản đồ múi giờ",
  },
  {
    id: "kiem-chung-tuong-quan-giua-cac-phien",
    label: "Tương quan giữa các phiên giao dịch: Hướng đi gần 0, Biên độ truyền dẫn mạnh",
    icon: ActivityIcon,
    cat: "Phần 4 · Kiểm chứng tương quan",
  },
  {
    id: "phan-ung-co-dieu-kien-va-nhung-lam-tuong",
    label: "Phản ứng có điều kiện Á, Âu, Mỹ: 4 kịch bản thực chiến trên 2.022 ngày XAUUSD",
    icon: AlertTriangleIcon,
    cat: "Phần 5 · Kịch bản nối tiếp",
  },
  {
    id: "phong-thi-nghiem-va-ma-tran-thuc-thi",
    label: "Bộ chẩn đoán phiên tương tác và Ma trận thực thi không chỉ báo",
    icon: SlidersIcon,
    cat: "Phần 6 · Ma trận thực thi",
  },
];

const KPI_CARDS = [
  {
    value: "2.022 ngày",
    label: "Mẫu H1 liên tục của XAUUSD (2018–2026) đủ cả 3 phiên Á, Âu, Mỹ, đối chiếu cùng EURUSD, USDJPY, GBPUSD, BTCUSD",
  },
  {
    value: "r = -0,019 / +0,021",
    label: "Tương quan hướng tuyến tính Á→Âu và Âu→Mỹ trên XAUUSD (xác suất cùng chiều 50,3%, vô nghĩa thống kê)",
  },
  {
    value: "r = 0,615 (t=35,0)",
    label: "Tương quan biên độ Á→Âu trên XAUUSD (Volatility Spillover truyền dẫn mạnh từ phiên trước sang phiên sau)",
  },
  {
    value: "56,5% vs 49,2%",
    label: "Xác suất Mỹ tiếp diễn khi London phá range Á: Á rộng (>= Q75) đạt 56,5% (+13,76 bps), Á nén (<= Q25) chỉ 49,2%",
  },
];

const CLASSIC_STRATEGIES_MATRIX = [
  {
    name: "1. Donchian N-Bar Breakout (Turtle 1983)",
    rawInput: "Giá High/Low thuần túy trong 20 hoặc 55 ngày (không làm mượt)",
    mechanism: "Time-Series Momentum (Moskowitz, Ooi & Pedersen 2012): phản ứng chậm ban đầu và dòng tiền phòng hộ trả phần bù rủi ro",
    empiricalNote: "BTCUSD D1 phá đỉnh 20N tăng tiếp 58,4% (+2,34%/5N), nhưng phá đáy 20N trên XAUUSD/BTCUSD thất bại >52%",
  },
  {
    name: "2. Turtle Soup & Wyckoff Spring / Upthrust",
    rawInput: "Đỉnh/đáy 20 ngày hoặc phiên trước, râu nến vượt biên rồi đóng ngược vào trong",
    mechanism: "Cụm Stop-Loss tích tụ ngay ngoài số tròn và đỉnh/đáy cũ (Osler, Fed NY 2003) tạo bẫy thanh khoản khi cầu đuổi hụt hơi",
    empiricalNote: "XAUUSD D1 chọc đáy 20N rồi đóng trên đáy (n=70) hồi tăng 55,7% sau 5 ngày, vượt trội so với bán đuổi (42,0%)",
  },
  {
    name: "3. Opening Range Breakout (Toby Crabel 1990)",
    rawInput: "High/Low 5–60 phút đầu phiên + khoảng đệm Stretch + ngày nén NR4/NR7",
    mechanism: "Dòng tiền tổ chức và tái cân bằng danh mục dồn vào cửa sổ mở cửa tạo mất cân bằng cung cầu tức thời",
    empiricalNote: "Zarattini, Barbon & Aziz (2024): ORB 5 phút trên Top 20 cổ phiếu có RVOL cao đạt Sharpe 2,81 (cảnh báo slippage)",
  },
  {
    name: "4. Cấu trúc thị trường & S/R Flip",
    rawInput: "Đỉnh/đáy swing (Dow), biên độ thân nến, cú chạm kiểm định đầu tiên (First Retest)",
    mechanism: "Lo, Mamaysky & Wang (Journal of Finance 2000): mẫu hình cấu trúc mang thông tin gia tăng khi lọc đúng bối cảnh",
    empiricalNote: "Vùng cản bị phá bởi thân nến lớn và retest lần đầu giữ cấu trúc sạch hơn vùng đã chạm quá 3 lần",
  },
  {
    name: "5. Session Liquidity & Killzone Sweeps",
    rawInput: "Đồng hồ UTC (Á 00–06h, London 07–12h, NY 13–20h) + High/Low phiên trước",
    mechanism: "Lệch pha thanh khoản giữa các múi giờ (biên độ 13–15h UTC gấp 2,4 lần 04–05h UTC trên XAUUSD)",
    empiricalNote: "Đầu London quét đáy Á rồi đóng trong range (n=308) chạm lại đỉnh Á tới 58,1%, nhưng không nên giữ tới cuối Mỹ",
  },
];

const D1_BREAKOUT_VS_SWEEP = [
  {
    asset: "BTCUSD D1 (5.002 ngày · 2013–2026)",
    scenario: "Phá & đóng cửa trên đỉnh 20 ngày",
    n: "185",
    followPct: "58,4% tăng tiếp",
    avg5d: "+2,34%",
  },
  {
    asset: "BTCUSD D1 (5.002 ngày · 2013–2026)",
    scenario: "Phá & đóng cửa dưới đáy 20 ngày",
    n: "102",
    followPct: "47,1% giảm tiếp",
    avg5d: "-0,58% (bán khống lỗ)",
  },
  {
    asset: "XAUUSD D1 (3.124 ngày · 2015–2026)",
    scenario: "Phá & đóng cửa trên đỉnh 20 ngày",
    n: "119",
    followPct: "52,9% tăng tiếp",
    avg5d: "+0,24%",
  },
  {
    asset: "XAUUSD D1 (3.124 ngày · 2015–2026)",
    scenario: "Phá & đóng cửa dưới đáy 20 ngày",
    n: "81",
    followPct: "42,0% giảm tiếp",
    avg5d: "-0,26% (bán khống lỗ)",
  },
  {
    asset: "XAUUSD D1 (3.124 ngày · 2015–2026)",
    scenario: "Chọc đáy 20 ngày & đóng quay vào trong (Turtle Soup)",
    n: "70",
    followPct: "55,7% hồi tăng",
    avg5d: "0,00% (chọn điểm thoát sớm)",
  },
];

const SESSION_CORR_TABLE = [
  {
    asset: "XAUUSD (2018–2026)",
    days: "2.022",
    retAL: "-0,0188 (t = -0,85)",
    retLN: "+0,0212 (t = +0,95)",
    retNA: "+0,0104 (t = +0,46)",
    rngAL: "0,6149 (t = 35,04)",
    rngLN: "0,4726 (t = 24,10)",
    rngNA: "0,5769 (t = 31,34)",
  },
  {
    asset: "BTCUSD (2026)",
    days: "232",
    retAL: "+0,1718 (t = +2,64)",
    retLN: "-0,0932 (t = -1,42)",
    retNA: "+0,0654 (t = +0,99)",
    rngAL: "0,6305 (t = 12,32)",
    rngLN: "0,5436 (t = 9,82)",
    rngNA: "0,4695 (t = 8,05)",
  },
  {
    asset: "EURUSD (2024–2026)",
    days: "183",
    retAL: "-0,0236 (t = -0,32)",
    retLN: "+0,0022 (t = +0,03)",
    retNA: "-0,1279 (t = -1,73)",
    rngAL: "0,2887 (t = 4,06)",
    rngLN: "0,2329 (t = 3,22)",
    rngNA: "0,2004 (t = 2,74)",
  },
  {
    asset: "USDJPY (2026)",
    days: "179",
    retAL: "+0,0240 (t = +0,32)",
    retLN: "+0,1075 (t = +1,44)",
    retNA: "-0,1046 (t = -1,40)",
    rngAL: "0,3459 (t = 4,90)",
    rngLN: "0,3542 (t = 5,04)",
    rngNA: "0,4061 (t = 5,90)",
  },
  {
    asset: "GBPUSD (2026)",
    days: "132",
    retAL: "+0,0693 (t = +0,79)",
    retLN: "+0,0783 (t = +0,90)",
    retNA: "-0,2085 (t = -2,42)",
    rngAL: "0,1908 (t = 2,22)",
    rngLN: "0,0417 (t = 0,48)",
    rngNA: "0,1323 (t = 1,52)",
  },
];

const LONDON_STATE_NY_TABLE = [
  {
    state: "OnlyHighHold (London đóng > Asia High)",
    share: "23,3% (n = 472)",
    nyFollow: "50,0% Mỹ tăng tiếp",
    avgNy: "+1,39 bps",
    reading: "Đà tăng giữ được nhưng trung tính ở phiên Mỹ, cần cấu trúc H1/M15 riêng",
  },
  {
    state: "OnlyLowHold (London đóng < Asia Low)",
    share: "19,2% (n = 389)",
    nyFollow: "53,7% Mỹ giảm tiếp",
    avgNy: "-10,20 bps",
    reading: "Áp lực bán xuyên biên Á có quán tính sang phiên Mỹ rõ nhất",
  },
  {
    state: "OnlyHighFail (Quét Asia High, đóng trong)",
    share: "17,5% (n = 354)",
    nyFollow: "46,6% Mỹ giảm",
    avgNy: "+6,33 bps",
    reading: "Không giữ short mù tới cuối ngày Mỹ; chỉ chốt tại đối biên Asia Low",
  },
  {
    state: "OnlyLowFail (Quét Asia Low, đóng trong)",
    share: "16,0% (n = 323)",
    nyFollow: "54,5% Mỹ tăng",
    avgNy: "+7,25 bps",
    reading: "Quét đáy Á trong xu hướng tăng nền tạo phản hồi dương sạch nhất",
  },
  {
    state: "BothSwept (London quét cả 2 đầu Á)",
    share: "13,2% (n = 267)",
    nyFollow: "Hỗn loạn 2 chiều",
    avgNy: "Không ổn định",
    reading: "Thanh khoản 2 đầu đã bị dọn; ưu tiên đứng ngoài chờ cấu trúc mới",
  },
  {
    state: "InsideLondon (Nằm gọn trong range Á)",
    share: "10,8% (n = 217)",
    nyFollow: "Nén chờ mở cửa Mỹ",
    avgNy: "Chờ ORB 13:00 UTC",
    reading: "Áp dụng Opening Range Breakout lúc 13:00–13:30 UTC tại New York",
  },
];

const SESSION_FLOW_DIAGRAM = `flowchart TD
  A["Kết thúc Phiên Á (06:59 UTC)<br/>Ghi nhận Asia High / Low &amp; Phân vị biên độ"] --> B{"Phiên Á nén (&le; Q25)<br/>hay mở rộng (&ge; Q75)?"}
  B -- "Á mở rộng &ge; Q75<br/>London đóng giữ ngoài biên" --> C["Kịch bản Thuận dòng<br/>Break &amp; Retest / ORB 13h UTC<br/>(56,5% Mỹ tiếp diễn · +13,76 bps)"]
  B -- "Đầu London (07–08h UTC)<br/>quét 1 đầu Á rồi đóng ngược vào trong" --> D["Kịch bản Judas / Turtle Soup<br/>Nhắm chốt lời tại đối biên range Á<br/>(58,1% chạm đỉnh Á khi quét đáy Á)"]
  B -- "London quét cả 2 đầu Á<br/>(13,2% số ngày)" --> E["Bẫy 2 chiều<br/>Đứng ngoài, chờ cấu trúc sau tin Mỹ"]
  B -- "Á nén &le; Q25<br/>London phá biên mỏng" --> F["Cảnh báo nhiễu<br/>Mỹ tiếp diễn chỉ 49,2% (+0,60 bps)<br/>Không đuổi Breakout sớm"]`;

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
      badgeText: "Cảnh báo · Thanh khoản 2 đầu đã quét",
      strategy: "Đứng ngoài hoặc chờ tái cấu trúc hoàn toàn sau mở cửa Mỹ (13:30–14:00 UTC)",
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
      badgeText: "Lợi thế dương · Judas Sweep Đáy Á",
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
      badgeText: "Thận trọng · Chốt ngắn tại đối biên",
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
      badgeText: "Nhiễu cao · Á nén không bảo chứng Mỹ chạy",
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
      badgeText: "Ưu thế xu hướng · Dòng tiền thực đã kích hoạt",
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
    badgeText: "Trung tính · Chờ xác nhận phiên Mỹ",
    strategy: "Lọc theo hướng London đóng cửa (ưu tiên kịch bản OnlyLowHold hoặc đợi ORB 13:00 UTC)",
    entryWindow: "13:00–16:59 UTC (đỉnh thanh khoản $12,20–$12,88/giờ trên XAUUSD)",
    targetAndExit: "Đóng hoặc siết chặt vị thế trước 17:00 UTC vì nửa sau phiên Mỹ chỉ tiếp diễn 49,3%",
    empiricalAnchor:
      "Trên XAUUSD, tỷ lệ tiếp diễn chung từ London sang Mỹ là 50,3%, nhưng riêng nhóm OnlyLowHold (n = 389) đạt 53,7% giảm tiếp (-10,20 bps).",
    pitfall: "Mở lệnh breakout mới vào lúc 17:00–20:00 UTC khi động lực trong ngày đã cạn kiệt.",
  };
}

export function IndicatorFreeStrategiesSessionCorrelation2026Article() {
  const [asiaMode, setAsiaMode] = useState<AsiaVolatilityMode>("expanded");
  const [londonMode, setLondonMode] = useState<LondonBehaviorMode>("break_hold");
  const [assetFocus, setAssetFocus] = useState<AssetFocus>("XAUUSD");

  const diagnosis = useMemo(
    () => diagnoseSessionScenario(asiaMode, londonMode, assetFocus),
    [asiaMode, londonMode, assetFocus],
  );

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      topicLabel="Chiến thuật Không chỉ báo & Tương quan Phiên"
      readTime="22 phút đọc"
      autoNumber
    >
      <ArticleEpigraph
        kicker="Khảo cứu Định lượng · Price Action Thuần túy & Vi cấu trúc Phiên"
        quote="Loại bỏ chỉ báo khỏi biểu đồ không giúp bạn thoát khỏi bài toán xác suất. Thứ quyết định lợi nhuận trên các tài sản thanh khoản cao là nơi cụm lệnh dừng lỗ tập trung, chu kỳ truyền dẫn biến động và kỷ luật chỉ đặt cược khi cấu trúc phiên xác nhận mất cân bằng cung cầu."
        author="Charterm Research Desk · Kiểm chứng thực nghiệm trên XAUUSD (2.022 ngày H1 / 3.124 ngày D1), BTCUSD, EURUSD, USDJPY & GBPUSD"
        date="10/12/2026"
        icon={CompassIcon}
      />

      {/* PHẦN 1 */}
      <ArticleSection
        id="ban-chat-giao-dich-khong-chi-bao"
        badge="Phần 1 · Nền tảng vi mô"
        title="Bản chất của giao dịch không chỉ báo trên tài sản thanh khoản cao"
        subtitle="Vì sao chỉ báo chậm trên Vàng, FX chính và BTC, và bốn dữ liệu thô thay thế hoàn toàn công thức làm mượt"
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
          Phần lớn bộ chỉ báo kỹ thuật phổ thông như RSI, MACD hay Stochastic đều được xây dựng bằng cách biến đổi toán học chính chuỗi giá mở, cao, thấp, đóng cửa (OHLC) trong quá khứ. Trên các tài sản thanh khoản cao như Vàng (<code>XAUUSD</code>), các cặp ngoại hối chính (<code>EURUSD</code>, <code>USDJPY</code>, <code>GBPUSD</code>), chỉ số Mỹ (<code>US500</code>, <code>NAS100</code>) hay <code>BTCUSD</code>, chênh lệch giá mua bán mỏng và dòng lệnh tổ chức phản ứng gần như tức thời với dữ liệu vĩ mô. Khi đường trung bình hay bộ dao động phát tín hiệu giao cắt, nửa đầu sạch nhất của nhịp dịch chuyển thường đã trôi qua.
        </ArticleParagraph>

        <ArticleParagraph>
          Tuy nhiên, giao dịch không dùng chỉ báo không phải là nhìn nến bằng cảm tính. Toàn bộ các phương pháp không chỉ báo sống sót qua nhiều thập kỷ đều chỉ dùng bốn biến số thô có thể kiểm chứng được:
        </ArticleParagraph>

        <ArticleList>
          <li>
            <strong>Các cực trị giá lịch sử (Swing High/Low, đỉnh đáy N ngày):</strong> đánh dấu ranh giới nơi phe mua và phe bán từng đảo chiều hoặc tích tụ lệnh chờ.
          </li>
          <li>
            <strong>Mốc tâm lý và số tròn:</strong> nghiên cứu của Carol Osler tại Fed New York (2003) chứng minh trên thị trường ngoại hối, lệnh chốt lời tập trung dày đặc tại các mốc số tròn, còn lệnh dừng lỗ xếp hàng ngay phía ngoài các mốc đó.
          </li>
          <li>
            <strong>Biên độ thân và râu nến theo ngữ cảnh phiên:</strong> thân nến dài ít bóng phản ánh lực đẩy chủ động (Displacement), còn bóng nến dài đóng ngược vào vùng cũ phản ánh nỗ lực phá vỡ thất bại.
          </li>
          <li>
            <strong>Đồng hồ thời gian (UTC Session Clock):</strong> tách biệt giờ thanh khoản mỏng khỏi giờ dòng tiền tổ chức đổ vào khớp lệnh tại London và New York.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 2 */}
      <ArticleSection
        id="nam-chien-thuat-kinh-dien-khong-chi-bao"
        badge="Phần 2 · Chiến thuật kinh điển"
        title="5 chiến thuật kinh điển không dùng chỉ báo và bằng chứng định lượng"
        subtitle="Giải phẫu cơ chế kiếm tiền, nghiên cứu học thuật hậu thuẫn và điểm chết của từng hệ thống kinh điển"
        icon={BookOpenIcon}
      >
        <ArticleParagraph>
          Bảng dưới đây tổng hợp năm hệ thống giao dịch không chỉ báo có lịch sử kiểm chứng dài nhất trên thị trường tài chính, từ kỷ nguyên sàn giao dịch hàng hóa thập niên 1980 đến dữ liệu định lượng hiện đại:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-6">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head className="min-w-[180px]">Chiến thuật</Table.Head>
                <Table.Head className="min-w-[170px]">Dữ liệu thô sử dụng</Table.Head>
                <Table.Head className="min-w-[230px]">Cơ chế &amp; Học thuật</Table.Head>
                <Table.Head className="min-w-[220px]">Kiểm chứng thực tế</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {CLASSIC_STRATEGIES_MATRIX.map((row) => (
                <Table.Row key={row.name}>
                  <Table.Cell className="font-semibold text-foreground">{row.name}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.rawInput}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.mechanism}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-foreground">{row.empiricalNote}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="2.1"
          title="Donchian 20 ngày vs. Turtle Soup: Nghịch lý bất đối xứng trên Vàng và Bitcoin"
        />

        <ArticleParagraph>
          Trong bài nghiên cứu <em>Time Series Momentum</em> (Journal of Financial Economics, 2012), Moskowitz, Ooi và Pedersen kiểm định 58 hợp đồng tương lai thanh khoản cao và chứng minh xu hướng tự tương quan theo thời gian là một hiện tượng có thật, sinh lời nhờ việc nhà đầu cơ nhận phần bù rủi ro từ các tổ chức phòng hộ. Kênh Donchian (chỉ đơn giản là giá cao nhất và thấp nhất 20 ngày, hoàn toàn không có công thức trung bình) là dạng biểu diễn thuần túy nhất của quy luật này.
        </ArticleParagraph>

        <ArticleParagraph>
          Ngược lại hoàn toàn, Linda Raschke thiết kế chiến thuật <strong>Turtle Soup</strong> (và Richard Wyckoff mô tả qua mẫu hình <strong>Spring / Upthrust</strong>) để đánh ngược khi giá vừa vượt qua đỉnh/đáy 20 ngày nhưng hụt lực và đóng cửa quay lại vào trong biên cũ. Khi chạy kiểm chứng song song cả hai chiến thuật trên chuỗi dữ liệu D1 dài hạn trong kho của Charterm, một sự thật bất đối xứng hiện ra rất rõ:
        </ArticleParagraph>

        <ArticleCard className="p-0 overflow-hidden my-6">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head className="min-w-[200px]">Tài sản &amp; Chuỗi D1</Table.Head>
                <Table.Head className="min-w-[220px]">Kịch bản 20 ngày (nến chạm đầu tiên)</Table.Head>
                <Table.Head className="min-w-[70px]">Số mẫu</Table.Head>
                <Table.Head className="min-w-[140px]">Tỷ lệ sau 5 ngày</Table.Head>
                <Table.Head className="min-w-[140px]">Lợi suất TB 5 ngày</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {D1_BREAKOUT_VS_SWEEP.map((row) => (
                <Table.Row key={`${row.asset}-${row.scenario}`}>
                  <Table.Cell className="font-medium text-foreground">{row.asset}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.scenario}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm">{row.n}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-foreground">{row.followPct}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm font-semibold">{row.avg5d}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleCallout variant="warning" title="Bài học thực chiến từ dữ liệu D1 2013–2026">
          <ArticleParagraph>
            Trên các tài sản có dòng tiền tích lũy vĩ mô dài hạn như Bitcoin và Vàng, <strong>breakout chiều lên</strong> (phá đỉnh 20 ngày) giữ kỳ vọng dương, trong khi <strong>breakout chiều xuống</strong> (phá đáy 20 ngày) lại có xác suất thất bại quá nửa và cho lợi suất bán khống âm (-0,26% trên Vàng, -0,58% trên Bitcoin sau 5 ngày). Nói ngắn gọn: cùng một quy tắc Donchian nhưng không thể đánh đối xứng mù quáng ở chiều bán khống trên các tài sản có độ lệch dương dài hạn.
          </ArticleParagraph>
        </ArticleCallout>

        <ArticleSubheading
          badge="2.2"
          title="Opening Range Breakout (Crabel 1990) &amp; điều kiện sống còn về thanh khoản"
        />

        <ArticleParagraph>
          Toby Crabel (1990) chỉ ra rằng biên độ 5 đến 60 phút đầu phiên đóng vai trò như phép đo cân bằng ban đầu. Nghiên cứu quy mô lớn của Carlo Zarattini, Andrea Barbon và Andrew Aziz (2024) kiểm định ORB 5 phút trên hơn 7.000 cổ phiếu Mỹ (2016–2023) cho thấy: đánh ORB dàn trải toàn thị trường không thắng nổi phí giao dịch, nhưng khi lọc đúng Top 20 tài sản có khối lượng bất thường lúc mở cửa, danh mục đạt Sharpe Ratio 2,81. Trên thị trường FX và Vàng (không có phiên khớp lệnh định kỳ như chứng khoán), quy tắc tương đương là <strong>chỉ kích hoạt ORB tại hai thời điểm bùng nổ thanh khoản: mở cửa London (07:00 UTC) và mở cửa New York (13:00–13:30 UTC)</strong>.
        </ArticleParagraph>

        <ArticleSubheading
          badge="2.3"
          title="Cấu trúc thị trường (Dow) và S/R Flip (Break &amp; Retest)"
        />

        <ArticleParagraph>
          Nghiên cứu của Lo, Mamaysky và Wang (<em>Journal of Finance</em>, 2000) khẳng định các mẫu hình cấu trúc biểu đồ cổ điển cung cấp thông tin gia tăng thực tế khi đặt trong đúng bối cảnh chế độ thị trường. Trong thực hành không chỉ báo, một ngưỡng hỗ trợ/kháng cự càng bị kiểm định nhiều lần càng mất lực do lệnh chờ đã khớp cạn; điểm vào có tỷ lệ rủi ro trên lợi nhuận sạch nhất là nhịp <strong>kiểm định lại lần đầu (First Retest)</strong> ngay sau khi vùng giá vừa bị xuyên phá bởi một nến thân dài dứt khoát.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 3 */}
      <ArticleSection
        id="cau-truc-thanh-khoan-theo-mui-gio"
        badge="Phần 3 · Bản đồ múi giờ"
        title="Cấu trúc thanh khoản theo múi giờ UTC: Vì sao biên độ lệch gấp 2,4 lần"
        subtitle="Đo lường trực tiếp biên độ trung bình theo từng giờ trong ngày trên 46.152 nến H1 XAUUSD và 5.566 nến H1 BTCUSD"
        icon={ClockIcon}
      >
        <ArticleParagraph>
          Trước khi bàn đến việc phiên trước có dự báo được phiên sau hay không, cần nhìn thẳng vào cấu trúc vật lý của dòng tiền theo 24 giờ UTC. Trên 46.152 cây nến H1 của Vàng từ năm 2018 đến tháng 12/2026, độ lớn cây nến không phân bố đều mà tạo thành ba bậc thang rất rõ:
        </ArticleParagraph>

        <SessionHourlyVolatilityChart />

        <ArticleList>
          <li>
            <strong>Nhịp sáng Á (01:00–02:00 UTC · 08:00–09:00 giờ Việt Nam):</strong> biên độ H1 của Vàng tăng nhẹ lên 7,95–8,68 USD nhờ lực khớp lệnh mở cửa Tokyo, Hồng Kông và Sàn Vàng Thượng Hải, sau đó rơi xuống vùng trũng 5,03–5,34 USD vào trưa Á (04:00–05:00 UTC).
          </li>
          <li>
            <strong>Cửa sổ London (07:00–09:00 UTC · 14:00–16:00 giờ Việt Nam):</strong> biên độ nới lên 7,15–7,69 USD/giờ khi dòng tiền ngân hàng châu Âu nhập cuộc và kiểm định lại cực trị phiên Á.
          </li>
          <li>
            <strong>Đỉnh giao thoa Âu–Mỹ (13:00–15:00 UTC · 20:00–22:00 giờ Việt Nam):</strong> biên độ bùng nổ lên <strong>12,20–12,88 USD/giờ</strong> (gấp hơn 2,4 lần giờ trưa Á), đồng bộ với tin vĩ mô Mỹ và giờ mở cửa chứng khoán New York. Hiện tượng này lặp lại y hệt trên <code>BTCUSD</code>: dù giao dịch 24/7, biên độ giờ 10:00–11:00 UTC chỉ quanh 325–332 USD nhưng nhảy vọt lên <strong>596–679 USD/giờ</strong> vào lúc 13:00–15:00 UTC.
          </li>
        </ArticleList>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 4 */}
      <ArticleSection
        id="kiem-chung-tuong-quan-giua-cac-phien"
        badge="Phần 4 · Kiểm chứng tương quan"
        title="Tương quan giữa các phiên giao dịch: Hướng đi gần 0, Biên độ truyền dẫn mạnh"
        subtitle="Đối chiếu tương quan tuyến tính về lợi suất và tương quan truyền dẫn biến động (Volatility Spillover) qua ba phiên Á, Âu, Mỹ"
        icon={ActivityIcon}
      >
        <ArticleParagraph>
          Để kiểm tra giả thuyết <em>&ldquo;phiên này phản ứng ra sao thì phiên tiếp theo chạy thế nào&rdquo;</em> mà không rơi vào ngụy biện nhớ lại vài ví dụ đẹp, tôi chia từng ngày giao dịch thành ba cửa sổ UTC tách biệt hoàn toàn: <strong>Phiên Á (00:00–06:59 UTC)</strong>, <strong>Phiên London (07:00–12:59 UTC)</strong> và <strong>Phiên New York (13:00–20:59 UTC)</strong>. Sau đó tính hệ số tương quan Pearson (<code>r</code>) và thống kê <code>t</code> cho cả <strong>hướng lợi suất</strong> lẫn <strong>biên độ dao động</strong>.
        </ArticleParagraph>

        <SessionReturnVsVolatilityChart />

        <ArticleCard className="p-0 overflow-hidden my-6">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head className="min-w-[140px]">Tài sản</Table.Head>
                <Table.Head className="min-w-[70px]">Số ngày</Table.Head>
                <Table.Head className="min-w-[140px]">Hướng Á→Âu</Table.Head>
                <Table.Head className="min-w-[140px]">Hướng Âu→Mỹ</Table.Head>
                <Table.Head className="min-w-[140px]">Hướng Mỹ→Á</Table.Head>
                <Table.Head className="min-w-[140px]">Biên độ Á→Âu</Table.Head>
                <Table.Head className="min-w-[140px]">Biên độ Âu→Mỹ</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {SESSION_CORR_TABLE.map((row) => (
                <Table.Row key={row.asset}>
                  <Table.Cell className="font-semibold text-foreground">{row.asset}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.days}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground">{row.retAL}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground">{row.retLN}</Table.Cell>
                  <Table.Cell className="font-mono text-xs text-muted-foreground">{row.retNA}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground">{row.rngAL}</Table.Cell>
                  <Table.Cell className="font-mono text-xs font-semibold text-foreground">{row.rngLN}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <div className="my-5 grid gap-4 md:grid-cols-2">
          <ArticlePillarCard
            pillarNumber={1}
            kicker="Kết luận 1 · Hiệu quả thị trường yếu"
            title="Biết hướng phiên trước không đoán được hướng phiên sau"
            badgeColor="amber"
          >
            Trên 2.022 ngày XAUUSD, xác suất phiên Mỹ đi cùng dấu với phiên London là <strong>50,3%</strong> ở cả chiều tăng và giảm. Tương quan hướng Á→Âu (<code>r = -0,0188</code>) và Âu→Mỹ (<code>r = +0,0212</code>) đều nằm gọn trong nhiễu ngẫu nhiên. Nếu một chiến lược chỉ dựa vào việc &ldquo;phiên Á xanh thì mua phiên Âu&rdquo;, kỳ vọng toán học bằng 0 trước phí.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber={2}
            kicker="Kết luận 2 · Volatility Spillover"
            title="Biên độ truyền dẫn xuyên múi giờ với độ tin cậy cực cao"
            badgeColor="emerald"
          >
            Ngược lại, biên độ dao động truyền dẫn rất mạnh qua mọi múi giờ: trên XAUUSD đạt <code>r = 0,615</code> (Á→Âu, <code>t = 35,04</code>), <code>r = 0,473</code> (Âu→Mỹ, <code>t = 24,10</code>) và <code>r = 0,577</code> (Mỹ hôm trước → Á hôm sau, <code>t = 31,34</code>). Điều này giúp bạn <strong>định cỡ Stop-Loss và mục tiêu giá</strong> theo độ rộng của phiên vừa qua, thay vì dùng SL cứng.
          </ArticlePillarCard>
        </div>

        <ArticleQuote
          quote="Thị trường tài chính thanh khoản cao xóa rất nhanh tương quan tuyến tính về hướng giữa các múi giờ để triệt tiêu cơ hội kinh doanh chênh lệch giá, nhưng giữ nguyên sự lan truyền của trạng thái biến động từ Đông sang Tây."
          context="Đối chiếu từ mô hình Diebold–Yilmaz Spillover & Kiểm chứng 2.022 ngày XAUUSD"
        />
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 5 */}
      <ArticleSection
        id="phan-ung-co-dieu-kien-va-nhung-lam-tuong"
        badge="Phần 5 · Kịch bản nối tiếp"
        title="Phản ứng có điều kiện Á, Âu, Mỹ: 4 kịch bản thực chiến trên 2.022 ngày XAUUSD"
        subtitle="Khi gạt tương quan tuyến tính sang một bên để kiểm tra hành vi quét đỉnh/đáy và độ nén của phiên trước"
        icon={AlertTriangleIcon}
      >
        <ArticleParagraph>
          Lý do nhiều trader vẫn cảm thấy có mối liên hệ giữa các phiên là vì hành vi thực tế không diễn ra tuyến tính, mà diễn ra <strong>có điều kiện tại các ranh giới thanh khoản</strong> (đỉnh và đáy phiên trước). Dưới đây là kết quả kiểm chứng 4 kịch bản phổ biến nhất trên dữ liệu H1 của Vàng:
        </ArticleParagraph>

        <SessionConditionalPlaybookChart />

        <ArticleSubheading
          badge="5.1"
          title="Lầm tưởng 1: Á nén chặt (range hẹp) + London phá biên thì Mỹ sẽ bùng nổ?"
        />

        <ArticleParagraph>
          Phân loại biên độ phiên Á so với 20 ngày giao dịch liền trước cho ra một kết quả đảo ngược hoàn toàn niềm tin sách giáo khoa. Khi phiên Á bị nén chặt (biên độ thuộc nhóm 25% thấp nhất, <code>&le; Q25</code>) và London đóng cửa phá ra khỏi vùng Á (<code>n = 325</code> ngày), phiên Mỹ chỉ đi tiếp cùng hướng London <strong>49,2%</strong> với lợi suất trung bình <strong>+0,60 bps</strong> (không có ý nghĩa). Ngược lại, khi phiên Á <strong>đã mở rộng mạnh từ trước (<code>&ge; Q75</code>)</strong> và London tiếp tục giữ được giá đóng cửa ngoài biên Á (<code>n = 237</code> ngày), phiên Mỹ đi tiếp cùng hướng đạt <strong>56,5%</strong> với lợi suất trung bình <strong>+13,76 bps</strong>.
        </ArticleParagraph>

        <ArticleSubheading
          badge="5.2"
          title="Lầm tưởng 2: Đầu phiên London quét đỉnh/đáy Á (Judas Swing) là tín hiệu giữ tới cuối ngày Mỹ?"
        />

        <ArticleParagraph>
          Tôi kiểm tra đúng cơ chế bẫy đầu phiên London: trong 2 giờ 07:00–08:59 UTC, giá chỉ quét một đầu của range Á rồi nến H1 lúc 08:00 UTC đóng cửa tụt ngược lại vào trong <code>[Asia Low, Asia High]</code>. Khi quét <code>Asia Low</code> và rút chân vào trong (<code>n = 308</code>), xác suất giá hồi lên chạm <code>Asia High</code> trong phần còn lại của ngày đạt <strong>58,1%</strong>. Khi quét <code>Asia High</code> và tụt vào trong (<code>n = 358</code>), xác suất giá giảm chạm <code>Asia Low</code> đạt <strong>52,8%</strong>; nhưng nếu bạn tham lam giữ lệnh Short đó tới tận lúc đóng cửa New York (20:59 UTC), kết quả trung bình lại âm <strong>-3,44 bps</strong>. Nói cách khác, <strong>Judas Swing là chiến thuật săn đối biên trong ngày, không phải lệnh đảo chiều cả ngày</strong>.
        </ArticleParagraph>

        <ArticleSubheading
          badge="5.3"
          title="Toàn cảnh 6 trạng thái kết thúc phiên London và phản ứng phiên Mỹ"
        />

        <ArticleCard className="p-0 overflow-hidden my-6">
          <Table density="compact" striped framed>
            <Table.Header>
              <Table.Row>
                <Table.Head className="min-w-[210px]">Trạng thái London (12:59 UTC) vs Range Á</Table.Head>
                <Table.Head className="min-w-[110px]">Tỷ trọng</Table.Head>
                <Table.Head className="min-w-[140px]">Phản ứng phiên Mỹ</Table.Head>
                <Table.Head className="min-w-[100px]">Mức TB Mỹ</Table.Head>
                <Table.Head className="min-w-[230px]">Hàm ý giao dịch</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {LONDON_STATE_NY_TABLE.map((row) => (
                <Table.Row key={row.state}>
                  <Table.Cell className="font-semibold text-foreground">{row.state}</Table.Cell>
                  <Table.Cell className="font-mono text-xs">{row.share}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-foreground">{row.nyFollow}</Table.Cell>
                  <Table.Cell className="font-mono text-xs sm:text-sm">{row.avgNy}</Table.Cell>
                  <Table.Cell className="text-xs sm:text-sm text-muted-foreground">{row.reading}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </ArticleCard>

        <ArticleSubheading
          badge="5.4"
          title="Lầm tưởng 3 &amp; 4: Phiên Mỹ chạy cực mạnh thì Á hôm sau hồi, và sau 17h UTC còn chạy tiếp không?"
        />

        <ArticleParagraph>
          Trên nhóm Top 10% ngày phiên Mỹ biến động mạnh nhất của Vàng (<code>n = 198</code>), phiên Á sáng hôm sau đảo chiều <strong>54,0%</strong> với mức hồi trung bình chỉ <strong>+2,66 bps</strong> (<code>t = 0,43</code>, không đủ bù chi phí spread nếu bán/mua ngược chiều một cách máy móc). Trên <code>EURUSD</code> và <code>GBPUSD</code> mẫu 2026 (Top 20% Mỹ), tỷ lệ Á sáng hôm sau hồi ngược đạt 64,9% và 66,7% nhưng cỡ mẫu chỉ 27–37 ngày nên cần thêm dữ liệu trước khi chuẩn hóa thành luật cứng.
        </ArticleParagraph>

        <ArticleParagraph>
          Cuối cùng, nếu tách phiên Mỹ thành nửa đầu (13:00–16:59 UTC) và nửa sau (17:00–20:59 UTC) trên 2.022 ngày XAUUSD, xác suất nửa sau đi cùng chiều nửa đầu chỉ đạt <strong>49,3%</strong> (lợi suất trung bình <strong>+0,06 bps</strong>). Sau khi sàn London đóng cửa lúc 16:00–17:00 UTC (23:00–00:00 giờ Việt Nam), mọi vị thế breakout mở muộn gần như chỉ giao dịch trong nhiễu ngẫu nhiên.
        </ArticleParagraph>
      </ArticleSection>

      <ArticleDivider />

      {/* PHẦN 6 */}
      <ArticleSection
        id="phong-thi-nghiem-va-ma-tran-thuc-thi"
        badge="Phần 6 · Ma trận thực thi"
        title="Bộ chẩn đoán phiên tương tác và Ma trận thực thi không chỉ báo"
        subtitle="Chọn trạng thái phiên Á, hành vi London và tài sản để đối chiếu chiến thuật kinh điển phù hợp với dữ liệu thực nghiệm"
        icon={SlidersIcon}
      >
        <MermaidDiagram
          title="Sơ đồ cây quyết định theo trạng thái phiên Á và London"
          description="Luồng phân nhánh từ lúc kết thúc phiên Á (06:59 UTC) sang lựa chọn chiến thuật Breakout, Judas Sweep hay đứng ngoài."
          chart={SESSION_FLOW_DIAGRAM}
        />

        <ArticleCard className="p-4 sm:p-6 my-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">
                Phòng chẩn đoán phản ứng nối tiếp giữa các phiên
              </h3>
              <Badge variant="info">Dữ liệu XAUUSD · FX · BTC</Badge>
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

        <ArticleCallout variant="success" title="Ba nguyên tắc chốt hạ cho trader bỏ chỉ báo">
          <ArticleParagraph>
            Sau khi loại bỏ chỉ báo khỏi biểu đồ, lợi thế giao dịch không đến từ cảm giác nến mà đến từ ba nguyên tắc kỷ luật sau:
          </ArticleParagraph>
          <ArticleList>
            <li>
              <strong>Đừng dự báo hướng tuyến tính giữa các phiên:</strong> xác suất Á xanh → Âu xanh hay Âu tăng → Mỹ tăng chỉ loanh quanh 50%. Hãy dùng phiên trước để đo <strong>kích thước biến động</strong> và đánh dấu <strong>bể thanh khoản (High/Low)</strong>.
            </li>
            <li>
              <strong>Ghép đúng chiến thuật với đúng trạng thái phiên:</strong> dùng <strong>Turtle Soup / Judas Sweep</strong> cho cú quét giả đầu phiên để ăn về đối biên range Á; chỉ dùng <strong>Break &amp; Retest / ORB 13:00 UTC</strong> khi phiên trước đã có mở rộng thực sự hoặc phá vỡ đóng cửa dứt khoát.
            </li>
            <li>
              <strong>Tôn trọng đồng hồ thanh khoản:</strong> tránh đặt SL quá chặt khi phiên trước có biên độ cao (volatility spillover), và đóng bớt vị thế hoặc ngừng mở lệnh breakout mới sau 17:00 UTC.
            </li>
          </ArticleList>
        </ArticleCallout>
      </ArticleSection>
    </BlogArticleShell>
  );
}
