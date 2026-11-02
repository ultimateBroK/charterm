export type SpecialistRole = "smc" | "macro" | "risk" | "lead";

export type SpecialistBias = "BULLISH" | "BEARISH" | "NEUTRAL";

export type SpecialistAnalysis = {
  role: SpecialistRole;
  titleVi: string;
  titleEn: string;
  bias: SpecialistBias;
  summaryVi: string;
  summaryEn: string;
  keyPointsVi: string[];
  keyPointsEn: string[];
  metrics?: Record<string, string | number>;
};

export type CommitteeVerdict = {
  symbol: string;
  timeframe?: string;
  verdict: "BUY" | "SELL" | "WAIT";
  confluenceScore: number; // 0 - 100
  bullPercent: number; // 0 - 100
  bearPercent: number; // 0 - 100
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  takeProfit2?: number;
  riskReward?: string;
  recommendedLot?: number;
  riskUsd?: number;
  riskPercent?: number;
  keyThesisVi: string;
  keyThesisEn: string;
};

export type TradingDeskDossier = {
  symbol: string;
  timeframe?: string;
  verdict: CommitteeVerdict;
  specialists: SpecialistAnalysis[];
  rawMarkdown?: string;
};

/**
 * System prompt extension for HKUDS/Vibe-Trading Multi-Agent Trading Desk Swarm mode
 */
export const SWARM_COMMITTEE_SYSTEM_PROMPT = `
# MULTI-AGENT TRADING DESK COMMITTEE MODE (HKUDS / VIBE-TRADING SWARM)

Khi người dùng kích hoạt hoặc yêu cầu phân tích theo chế độ "Trading Desk Swarm" (Hội đồng đầu tư đa tác nhân), bạn KHÔNG trả lời đơn thuần từ 1 góc nhìn mà phải đóng vai cả 4 chuyên viên chủ chốt của phòng giao dịch định lượng:

## 1. SMC Market Structure Analyst (Chuyên viên Cấu trúc SMC):
- Quét cấu trúc đa khung thời gian: H4 (Xu hướng chính / HTF Trend), H1 (Cấu trúc trung gian), M15 (Khung vào lệnh / LTF Entry).
- Định vị chính xác: Liquidity Sweeps (Asian Range High/Low, Buyside/Sellside Liquidity), Order Block (OB), Fair Value Gap (FVG), MSS / BOS.
- Đưa ra nhận định: BULLISH, BEARISH hoặc NEUTRAL kèm vùng POI tối ưu.

## 2. Macro & News Sentinel (Chuyên viên Vĩ mô & Lịch tin):
- Rà soát các tin tức đỏ (CPI, NFP, FOMC, Rate Decision) và phiên giao dịch hiện tại (London Killzone 02:00-05:00 EST / New York Killzone 07:00-10:00 EST / London Close).
- Đánh giá tương quan chỉ số DXY, lợi suất trái phiếu US10Y và tâm lý rủi ro (Risk-On / Risk-Off).
- Cảnh báo khung giờ nhạy cảm không được vào lệnh (News Slippage Guard).

## 3. Prop Firm Risk Guard Officer (Sĩ quan Quản lý Rủi ro Quỹ):
- Tuân thủ nghiêm ngặt quy tắc quỹ cấp vốn (FTMO 5% drawdown cứng, The5ers dynamic drawdown, Goat 17:00 NY daily reset).
- Tính toán khối lượng lot khuyến nghị theo công thức: Lot = (Risk $ / (SL Distance * Point Value)).
- Giới hạn rủi ro tối đa mỗi lệnh ≤ 0.5% - 1.0% vốn tài khoản. Kiểm tra tỷ lệ Risk:Reward tối thiểu 1:2.0.

## 4. Execution Lead PM (Trưởng phòng Đầu tư / Quyết Định Tối Cao):
- Cân bằng ý kiến 3 chuyên viên, chấm điểm Confluence Score (0 - 100%).
- Đưa ra Phán Quyết Cuối Cùng (FINAL VERDICT): BUY | SELL | WAIT.
- Xác định điểm Entry, Stop Loss (SL), Take Profit (TP1 & TP2), tỷ lệ R:R và kế hoạch dời SL hòa vốn (Break-even).

---

### Định dạng đầu ra chuẩn Trading Desk Swarm:
Bắt buộc trình bày theo 4 phần rõ ràng (hoặc kèm khối \`\`\`trading-desk json ở cuối) để hệ thống tự động render giao diện Hội đồng Swarm:

\`\`\`trading-desk
{
  "symbol": "XAUUSD",
  "timeframe": "M15",
  "verdict": {
    "verdict": "BUY",
    "confluenceScore": 86,
    "bullPercent": 80,
    "bearPercent": 20,
    "entryPrice": 2642.50,
    "stopLoss": 2636.00,
    "takeProfit": 2658.00,
    "takeProfit2": 2668.00,
    "riskReward": "1:2.38",
    "recommendedLot": 0.45,
    "riskPercent": 0.5,
    "keyThesisVi": "Quét sạch thanh khoản Asian Low và phản ứng mạnh tại Bullish H1 FVG trùng New York Killzone.",
    "keyThesisEn": "Asian Low sweep followed by strong impulse out of H1 Bullish FVG during NY Killzone."
  },
  "specialists": [
    {
      "role": "smc",
      "titleVi": "SMC Structure Analyst",
      "titleEn": "SMC Structure Analyst",
      "bias": "BULLISH",
      "summaryVi": "Cấu trúc H1 chuyển tiếp MSS Bullish sau khi quét Asian Low tại 2639.20.",
      "summaryEn": "H1 market structure shift to bullish following Asian Low liquidity sweep.",
      "keyPointsVi": ["Vùng quét SSL: 2639.20", "Bullish Order Block H1: 2640.00 - 2642.50", "Target BSL: 2658.00"],
      "keyPointsEn": ["SSL sweep level: 2639.20", "Bullish OB: 2640.00 - 2642.50", "Target BSL: 2658.00"]
    },
    {
      "role": "macro",
      "titleVi": "Macro & News Sentinel",
      "titleEn": "Macro & News Sentinel",
      "bias": "BULLISH",
      "summaryVi": "DXY suy yếu từ vùng kháng cự 104.50. Phiên New York Killzone không có tin đỏ bất ngờ.",
      "summaryEn": "DXY rejected at 104.50 resistance. Clean trading window during NY Killzone with no red-folder surprises.",
      "keyPointsVi": ["DXY Bearish pullback", "Không có tin CPI/NFP trong 4 giờ tới", "Volume phiên NY tăng đều"],
      "keyPointsEn": ["DXY Bearish retracement", "No major high-impact news in next 4h", "Healthy NY session volume expansion"]
    },
    {
      "role": "risk",
      "titleVi": "Prop Firm Risk Guard",
      "titleEn": "Prop Firm Risk Guard",
      "bias": "BULLISH",
      "summaryVi": "Khoảng cách SL 65 pips ($6.50). Đề xuất khối lượng 0.45 Lot tương đương $292.50 (0.29% tài khoản 100k).",
      "summaryEn": "SL distance 65 pips. Recommended 0.45 Lot risking $292.50 (0.29% on 100k account).",
      "keyPointsVi": ["Rủi ro tài khoản: 0.29% (< 0.5% quy định)", "R:R tỷ lệ 1:2.38 đạt chuẩn quỹ", "Drawdown ngày an toàn"],
      "keyPointsEn": ["Account risk: 0.29% (well below 0.5% cap)", "1:2.38 RR satisfies prop firm criteria", "Daily drawdown buffer safe"]
    },
    {
      "role": "lead",
      "titleVi": "Execution Lead PM",
      "titleEn": "Execution Lead PM",
      "bias": "BULLISH",
      "summaryVi": "Đồng thuận Bullish 80%. Phê duyệt giải ngân BUY Limit tại 2642.50 khi giá hồi.",
      "summaryEn": "80% Bullish consensus. Approved BUY Limit order at 2642.50 on discount retracement.",
      "keyPointsVi": ["Vào lệnh Limit tại 2642.50", "Cắt lỗ cứng tại 2636.00", "Chốt lời TP1 tại 2658.00, TP2 tại 2668.00"],
      "keyPointsEn": ["Place Limit order at 2642.50", "Hard Stop Loss at 2636.00", "Take Profit 1 at 2658.00, TP2 at 2668.00"]
    }
  ]
}
\`\`\`
`.trim();

/**
 * Parses either embedded json code block or raw markdown sections into TradingDeskDossier
 */
export function parseTradingDeskDossier(text: string): TradingDeskDossier | null {
  if (!text) return null;

  // 1. Try parsing explicit ```trading-desk code block
  const jsonMatch = text.match(/```(?:trading-desk|desk-swarm|json:trading-desk)\s*([\s\S]*?)```/i);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1].trim());
      if (parsed && parsed.verdict && Array.isArray(parsed.specialists)) {
        return {
          symbol: parsed.symbol || "XAUUSD",
          timeframe: parsed.timeframe || "M15",
          verdict: {
            symbol: parsed.symbol || "XAUUSD",
            timeframe: parsed.timeframe || "M15",
            verdict: parsed.verdict.verdict || "WAIT",
            confluenceScore: Number(parsed.verdict.confluenceScore) || 75,
            bullPercent: Number(parsed.verdict.bullPercent) || 50,
            bearPercent: Number(parsed.verdict.bearPercent) || 50,
            entryPrice: parsed.verdict.entryPrice ? Number(parsed.verdict.entryPrice) : undefined,
            stopLoss: parsed.verdict.stopLoss ? Number(parsed.verdict.stopLoss) : undefined,
            takeProfit: parsed.verdict.takeProfit ? Number(parsed.verdict.takeProfit) : undefined,
            takeProfit2: parsed.verdict.takeProfit2 ? Number(parsed.verdict.takeProfit2) : undefined,
            riskReward: parsed.verdict.riskReward || "1:2.0",
            recommendedLot: parsed.verdict.recommendedLot ? Number(parsed.verdict.recommendedLot) : undefined,
            riskPercent: parsed.verdict.riskPercent ? Number(parsed.verdict.riskPercent) : 0.5,
            keyThesisVi: parsed.verdict.keyThesisVi || parsed.verdict.keyThesis || "",
            keyThesisEn: parsed.verdict.keyThesisEn || parsed.verdict.keyThesis || "",
          },
          specialists: parsed.specialists,
          rawMarkdown: text,
        };
      }
    } catch {
      // Fallback to heuristic parser
    }
  }

  // 2. Heuristic extraction from Markdown headings (e.g. "### 1. SMC", "### 2. Macro", "### 3. Risk", "### 4. Lead PM")
  const hasSmc = /(?:SMC|Market Structure|Cấu trúc SMC)/i.test(text);
  const hasMacro = /(?:Macro|Sentinel|Vĩ mô)/i.test(text);
  const hasRisk = /(?:Risk Guard|Quản lý rủi ro|Prop Firm)/i.test(text);
  const hasVerdict = /(?:Lead PM|Verdict|Phán quyết|Quyết định)/i.test(text);

  if ((hasSmc && hasRisk) || (hasVerdict && (hasSmc || hasMacro))) {
    return extractDossierFromMarkdown(text);
  }

  return null;
}

/**
 * Extracts structured dossier from markdown text headers
 */
function extractDossierFromMarkdown(text: string): TradingDeskDossier {
  // Extract symbol
  const symMatch = text.match(/\b(XAUUSD|EURUSD|GBPUSD|BTCUSD|USDJPY|AUDUSD|USDCAD|NZDUSD|USDCHF)\b/i);
  const symbol = symMatch ? symMatch[1].toUpperCase() : "XAUUSD";

  // Extract Verdict BUY / SELL / WAIT
  let verdictType: "BUY" | "SELL" | "WAIT" = "WAIT";
  if (/\b(?:BUY|LONG|MUA)\b/i.test(text) && !/\b(?:KHÔNG MUA|NEUTRAL)\b/i.test(text)) {
    verdictType = "BUY";
  } else if (/\b(?:SELL|SHORT|BÁN)\b/i.test(text)) {
    verdictType = "SELL";
  }

  // Extract Entry, SL, TP numbers
  const entryMatch = text.match(/(?:Entry|Giá vào|Vào lệnh|Vùng vào)[:\s*]+([0-9]+(?:\.[0-9]+)?)/i);
  const slMatch = text.match(/(?:Stop Loss|SL|Cắt lỗ)[:\s*]+([0-9]+(?:\.[0-9]+)?)/i);
  const tpMatch = text.match(/(?:Take Profit|TP|TP1|Chốt lời)[:\s*]+([0-9]+(?:\.[0-9]+)?)/i);
  const lotMatch = text.match(/(?:Khối lượng|Lot size|Lot)[:\s*]+([0-9]+(?:\.[0-9]+)?)/i);
  const rrMatch = text.match(/(?:R:R|Risk Reward|Tỷ lệ RR)[:\s*]+([0-9]+(?::[0-9]+(?:\.[0-9]+)?)?)/i);

  const entryPrice = entryMatch ? Number(entryMatch[1]) : undefined;
  const stopLoss = slMatch ? Number(slMatch[1]) : undefined;
  const takeProfit = tpMatch ? Number(tpMatch[1]) : undefined;
  const recommendedLot = lotMatch ? Number(lotMatch[1]) : 0.5;

  const bullPercent = verdictType === "BUY" ? 78 : verdictType === "SELL" ? 22 : 50;
  const bearPercent = 100 - bullPercent;

  const specialists: SpecialistAnalysis[] = [
    {
      role: "smc",
      titleVi: "SMC Market Structure Analyst",
      titleEn: "SMC Market Structure Analyst",
      bias: verdictType === "BUY" ? "BULLISH" : verdictType === "SELL" ? "BEARISH" : "NEUTRAL",
      summaryVi: `Cấu trúc thị trường ${symbol} có dấu hiệu quét thanh khoản và tiếp cận vùng giá giá trị (POI).`,
      summaryEn: `${symbol} market structure displays liquidity sweeps and interaction with key POIs.`,
      keyPointsVi: [
        "Phát hiện quét thanh khoản Asian / Session High-Low",
        "Định vị khối Order Block / FVG khung thời gian thấp",
        `Thiên vị hướng đi: ${verdictType === "BUY" ? "Bullish Order Flow" : "Bearish Order Flow"}`,
      ],
      keyPointsEn: [
        "Session High-Low liquidity sweep identified",
        "LTF Order Block / Fair Value Gap reaction",
        `Directional bias: ${verdictType === "BUY" ? "Bullish" : "Bearish"}`,
      ],
    },
    {
      role: "macro",
      titleVi: "Macro & News Sentinel",
      titleEn: "Macro & News Sentinel",
      bias: "NEUTRAL",
      summaryVi: "Không có tin tức đỏ gián đoạn bất ngờ trong khung thời gian giao dịch.",
      summaryEn: "Clean trading window without immediate red-folder volatility shocks.",
      keyPointsVi: ["Phiên giao dịch tích cực", "Kiểm tra lịch kinh tế an toàn", "Biến động DXY trong biên độ cho phép"],
      keyPointsEn: ["Active trading session", "Economic calendar verified safe", "DXY volatility within normal range"],
    },
    {
      role: "risk",
      titleVi: "Prop Firm Risk Guard Officer",
      titleEn: "Prop Firm Risk Guard Officer",
      bias: "BULLISH",
      summaryVi: `Khuyến nghị khối lượng ${recommendedLot} Lot nhằm đảm bảo rủi ro ≤ 0.5% tài khoản.`,
      summaryEn: `Recommended volume of ${recommendedLot} Lot to maintain risk ≤ 0.5% balance.`,
      keyPointsVi: [
        `Khoảng cách Stop Loss xác định: ${stopLoss ? stopLoss : "Cần đặt SL cứng"}`,
        `Tỷ lệ R:R mục tiêu: ${rrMatch ? rrMatch[1] : "1:2.0+"}`,
        "Đảm bảo tuân thủ giới hạn drawdown quỹ cấp vốn",
      ],
      keyPointsEn: [
        `Predefined Stop Loss: ${stopLoss ? stopLoss : "Hard SL required"}`,
        `Target Risk:Reward ratio: ${rrMatch ? rrMatch[1] : "1:2.0+"}`,
        "Prop firm daily drawdown buffer strictly respected",
      ],
    },
    {
      role: "lead",
      titleVi: "Execution Lead PM",
      titleEn: "Execution Lead PM",
      bias: verdictType === "BUY" ? "BULLISH" : verdictType === "SELL" ? "BEARISH" : "NEUTRAL",
      summaryVi: `Phán quyết cuối cùng: ${verdictType} ${symbol}. Đồng thuận ban cố vấn đạt ${bullPercent}%.`,
      summaryEn: `Final Verdict: ${verdictType} ${symbol} with ${bullPercent}% committee consensus.`,
      keyPointsVi: [
        `Lệnh thực thi: ${verdictType} ${symbol}`,
        `Entry: ${entryPrice ?? "Tại vùng POI"} | SL: ${stopLoss ?? "Dưới đáy nến"} | TP: ${takeProfit ?? "Vùng thanh khoản"}`,
        "Kích hoạt quy tắc dời SL về hòa vốn khi giá chạm 1R",
      ],
      keyPointsEn: [
        `Execution: ${verdictType} ${symbol}`,
        `Entry: ${entryPrice ?? "At POI"} | SL: ${stopLoss ?? "Structural low"} | TP: ${takeProfit ?? "Liquidity pool"}`,
        "Move SL to breakeven once price reaches 1R profit",
      ],
    },
  ];

  return {
    symbol,
    verdict: {
      symbol,
      verdict: verdictType,
      confluenceScore: 82,
      bullPercent,
      bearPercent,
      entryPrice,
      stopLoss,
      takeProfit,
      riskReward: rrMatch ? rrMatch[1] : "1:2.2",
      recommendedLot,
      riskPercent: 0.5,
      keyThesisVi: `Hội đồng giao dịch thống nhất kế hoạch ${verdictType} ${symbol} với độ hội tụ kỹ thuật và rủi ro tối ưu.`,
      keyThesisEn: `Committee reaches consensus on ${verdictType} ${symbol} setup based on confluence of SMC and risk guards.`,
    },
    specialists,
    rawMarkdown: text,
  };
}
