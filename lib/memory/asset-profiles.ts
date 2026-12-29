/**
 * Tầng 3: Asset Regime Profiles (Hồ sơ Đặc tính, Phiên Vàng & Cạm Bẫy Cặp Tiền)
 *
 * Cung cấp thông tin chuyên sâu về cá tính từng tài sản, phiên giao dịch tối ưu,
 * độ co giãn Stop Loss chuẩn và các cạm bẫy thanh khoản đặc thù để nạp vào AI Trader context.
 */

export type KillzoneInfo = {
  name: string;
  timeUtc7: string;
  description: string;
};

export type AssetProfile = {
  symbol: string;
  name: string;
  category: "metals" | "crypto" | "forex_majors" | "forex_crosses" | "indices";
  volatility: "extreme" | "high" | "medium" | "low";
  typicalAtrPips: number;
  minSlBufferPips: number;
  bestKillzones: KillzoneInfo[];
  macroDrivers: string[];
  knownTraps: string[];
  personalityRules: string;
};

export const ASSET_PROFILES: Record<string, AssetProfile> = {
  XAUUSD: {
    symbol: "XAUUSD",
    name: "Gold / US Dollar",
    category: "metals",
    volatility: "extreme",
    typicalAtrPips: 180,
    minSlBufferPips: 35,
    bestKillzones: [
      {
        name: "London Open & Expansion",
        timeUtc7: "14:00 - 16:30",
        description: "Đi theo cấu trúc kỹ thuật Price Action mượt mà nhất, ít bị râu hỗn loạn.",
      },
      {
        name: "New York AM & News Window",
        timeUtc7: "19:30 - 22:30",
        description: "Biên độ bùng nổ, quét thanh khoản cực mạnh hai đầu trước khi đẩy sóng chính.",
      },
      {
        name: "New York Mid-Morning Window",
        timeUtc7: "21:00 - 22:00",
        description: "Khung giờ vàng săn FVG sau khi thị trường Mỹ hấp thụ tin tức ban đầu.",
      },
    ],
    macroDrivers: [
      "Lợi suất trái phiếu Mỹ (US10Y / Real Yields) nghịch đảo mạnh với Vàng",
      "Chỉ số đồng USD (DXY)",
      "Tin tức lạm phát CPI/PPI và lãi suất FOMC",
      "Căng thẳng địa chính trị & lực mua gom của các Ngân hàng Trung ương",
    ],
    knownTraps: [
      "Bẫy phá vỡ giả 19:30-20:15: Thường vượt đỉnh/đáy phiên Á trước khi đảo chiều thật.",
      "Tuyệt đối không đặt SL quá mỏng dưới 25 pips vì râu nến quét thanh khoản (Liquidity Wick) rất dài.",
      "Tránh mua đuổi Breakout tại đỉnh ngày nếu chưa có nến M15 đóng thân nến vượt cản.",
    ],
    personalityRules:
      "Vàng là cỗ máy săn thanh khoản. Ưu tiên chờ Quét biên (Liquidity Sweep) rồi mới vào lệnh theo ChoCH M5. Giữ SL an toàn tối thiểu 35-50 pips vào phiên Mỹ.",
  },
  BTCUSD: {
    symbol: "BTCUSD",
    name: "Bitcoin / US Dollar",
    category: "crypto",
    volatility: "extreme",
    typicalAtrPips: 1200,
    minSlBufferPips: 250,
    bestKillzones: [
      {
        name: "New York Open Overlap",
        timeUtc7: "20:30 - 00:00",
        description: "Thời điểm dòng tiền ETF và quỹ Mỹ vào thị trường mạnh nhất.",
      },
      {
        name: "Monday Asian Open",
        timeUtc7: "07:00 - 09:30",
        description: "Quét thanh khoản cuối tuần (Weekend Range Sweep) và thiết lập High/Low của tuần mới.",
      },
    ],
    macroDrivers: [
      "Dòng vốn ròng Spot ETF (Inflow/Outflow)",
      "Thanh khoản stablecoin & funding rates trên các sàn phái sinh",
      "Khẩu vị rủi ro thị trường chứng khoán Mỹ (Nasdaq correlation)",
    ],
    knownTraps: [
      "Weekend Chop Zone (Thứ 7 & CN): Volume thấp, các đợt breakout cuối tuần 80% là Fakeout.",
      "Funding Rate quá cao (> 0.05%): Dễ có nhịp Long Squeeze quét râu sâu 1000-2000 giá.",
      "CME Gap vào rạng sáng thứ Hai: Giá có xu hướng quay lại lấp Gap trước khi chạy xu hướng.",
    ],
    personalityRules:
      "Không giao dịch phá vỡ vào cuối tuần. Chờ quét thanh khoản đỉnh/đáy của tuần trước (Prev Week High/Low) trên khung H4/D1.",
  },
  EURUSD: {
    symbol: "EURUSD",
    name: "Euro / US Dollar",
    category: "forex_majors",
    volatility: "medium",
    typicalAtrPips: 65,
    minSlBufferPips: 12,
    bestKillzones: [
      {
        name: "Frankfurt & London Open",
        timeUtc7: "13:30 - 16:30",
        description: "Tạo cấu trúc chính trong ngày (High or Low of the Day hình thành ở 70% số phiên).",
      },
      {
        name: "New York AM Overlap",
        timeUtc7: "19:30 - 22:00",
        description: "Tiếp diễn sóng London hoặc đảo chiều tin tức Mỹ.",
      },
    ],
    macroDrivers: [
      "Chênh lệch chính sách lãi suất ECB vs FED",
      "Dữ liệu kinh tế Đức & Eurozone (PMI, CPI)",
      "Tâm lý thị trường Risk-on / Risk-off toàn cầu",
    ],
    knownTraps: [
      "Phiên Á thường đi ngang tích luỹ (Asian Range 15-25 pips). Tuyệt đối không trade breakout phiên Á.",
      "Bẫy mở cửa London 14:00 thường quét đáy phiên Á trước khi tăng tốc đẩy sóng thật.",
    ],
    personalityRules:
      "Cặp tiền dễ đọc theo Price Action & S/R. Quan sát phá vỡ giả đỉnh/đáy phiên Á lúc 14:00-15:00 rồi đánh thuận xu hướng H4 về vùng cản đối diện.",
  },
  GBPUSD: {
    symbol: "GBPUSD",
    name: "British Pound / US Dollar",
    category: "forex_majors",
    volatility: "high",
    typicalAtrPips: 95,
    minSlBufferPips: 18,
    bestKillzones: [
      {
        name: "London Open Session",
        timeUtc7: "14:00 - 17:00",
        description: "Thanh khoản bùng nổ mạnh mẽ nhất, nhịp di chuyển dứt khoát.",
      },
      {
        name: "New York AM",
        timeUtc7: "19:30 - 22:30",
        description: "Tác động kép từ dữ liệu Anh và Mỹ.",
      },
    ],
    macroDrivers: [
      "Chính sách BoE & Lạm phát Anh",
      "Dữ liệu việc làm và bán lẻ Mỹ",
      "Tương quan chặt chẽ với EURUSD nhưng biên độ rộng hơn 1.3 - 1.5 lần",
    ],
    knownTraps: [
      "Râu quét (Spikes) dài hơn EURUSD: Cần đặt SL sau điểm Swing Point thực tế cộng thêm buffer 5 pips.",
      "Bẫy tin tức kinh tế Anh lúc 13:00 - 14:00 UTC+7.",
    ],
    personalityRules:
      "Biên độ rộng và nhạy sóng. Luôn quản lý rủi ro chặt chẽ 1:2 R:R trở lên và chốt lời từng phần tại London Close.",
  },
  USDJPY: {
    symbol: "USDJPY",
    name: "US Dollar / Japanese Yen",
    category: "forex_majors",
    volatility: "high",
    typicalAtrPips: 110,
    minSlBufferPips: 20,
    bestKillzones: [
      {
        name: "Tokyo Open (Phiên Á)",
        timeUtc7: "07:30 - 10:30",
        description: "Thời điểm các ngân hàng Nhật fix tỷ giá (Gotobi Days).",
      },
      {
        name: "New York AM & PM",
        timeUtc7: "19:30 - 00:00",
        description: "Chạy cực mạnh theo diễn biến lợi suất trái phiếu Mỹ (US10Y) và thị trường chứng khoán Mỹ.",
      },
    ],
    macroDrivers: [
      "Chênh lệch lợi suất trái phiếu chính phủ Mỹ - Nhật (US10Y - JP10Y)",
      "Chính sách can thiệp tỷ giá (Intervention) của Bộ Tài chính Nhật Bản (MoF / BoJ)",
      "Khẩu vị rủi ro toàn cầu (Yen là đồng tiền trú ẩn)",
    ],
    knownTraps: [
      "Trend cực dốc: Không bắt đỉnh/đáy ngược trend khi chưa có ChoCH H1/H4 rõ ràng.",
      "Hồi quy nông: USDJPY trong xu hướng mạnh chỉ hồi về FVG 0.382-0.5 chứ hiếm khi về sâu OTE 0.705.",
    ],
    personalityRules:
      "Tôn trọng xu hướng tuyệt đối. Chỉ đánh thuận xu hướng H4 và tham chiếu sát sao biến động của US10Y.",
  },
};

/**
 * Lấy hồ sơ tài sản theo symbol (chuẩn hoá chữ hoa và ký tự)
 */
export function getAssetProfile(rawSymbol: string): AssetProfile | null {
  if (!rawSymbol) return null;
  const clean = rawSymbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (ASSET_PROFILES[clean]) return ASSET_PROFILES[clean];

  // Try matching without USD or matching prefix
  for (const [key, profile] of Object.entries(ASSET_PROFILES)) {
    if (clean.includes(key) || key.includes(clean)) {
      return profile;
    }
  }

  return null;
}

/**
 * Trả về đoạn văn tóm tắt hồ sơ cặp tiền để nạp vào Prompt Context cho AI
 */
export function getAssetProfileBrief(rawSymbol: string): string {
  const profile = getAssetProfile(rawSymbol);
  if (!profile) return "";

  const kzStr = profile.bestKillzones.map((k) => `• ${k.name} (${k.timeUtc7}): ${k.description}`).join("\n");
  const trapsStr = profile.knownTraps.map((t) => `• ${t}`).join("\n");
  const driversStr = profile.macroDrivers.join(", ");

  return `[HỒ SƠ ĐẶC TÍNH CẶP TIỀN - ${profile.symbol} (${profile.name})]
- Mức biến động: ${profile.volatility.toUpperCase()} | ATR điển hình: ~${profile.typicalAtrPips} pips | Đệm SL khuyến nghị: >= ${profile.minSlBufferPips} pips
- Khung giờ vàng (Best Killzones):
${kzStr}
- Yếu tố Vĩ mô dẫn dắt: ${driversStr}
- Cạm bẫy cần cảnh giác:
${trapsStr}
- Quy tắc cá tính: ${profile.personalityRules}`;
}
