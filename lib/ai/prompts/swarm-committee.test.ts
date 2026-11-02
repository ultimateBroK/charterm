import { describe, expect, it } from "bun:test";
import {
  parseTradingDeskDossier,
  SWARM_COMMITTEE_SYSTEM_PROMPT,
} from "./swarm-committee";

describe("swarm-committee prompt & parser", () => {
  it("contains all 4 specialized roles in system prompt", () => {
    expect(SWARM_COMMITTEE_SYSTEM_PROMPT).toContain("SMC Market Structure Analyst");
    expect(SWARM_COMMITTEE_SYSTEM_PROMPT).toContain("Macro & News Sentinel");
    expect(SWARM_COMMITTEE_SYSTEM_PROMPT).toContain("Prop Firm Risk Guard Officer");
    expect(SWARM_COMMITTEE_SYSTEM_PROMPT).toContain("Execution Lead PM");
  });

  it("parses explicit trading-desk json code block", () => {
    const rawAiOutput = `
Phân tích theo yêu cầu Hội đồng:

\`\`\`trading-desk
{
  "symbol": "XAUUSD",
  "timeframe": "M15",
  "verdict": {
    "verdict": "BUY",
    "confluenceScore": 88,
    "bullPercent": 85,
    "bearPercent": 15,
    "entryPrice": 2642.50,
    "stopLoss": 2636.00,
    "takeProfit": 2658.00,
    "riskReward": "1:2.4",
    "recommendedLot": 0.45,
    "riskPercent": 0.5,
    "keyThesisVi": "Quét sạch thanh khoản Asian Low và phản ứng mạnh tại Bullish H1 FVG.",
    "keyThesisEn": "Asian Low sweep followed by strong impulse out of H1 Bullish FVG."
  },
  "specialists": [
    {
      "role": "smc",
      "titleVi": "SMC Structure Analyst",
      "titleEn": "SMC Structure Analyst",
      "bias": "BULLISH",
      "summaryVi": "Cấu trúc H1 chuyển tiếp MSS Bullish sau khi quét Asian Low.",
      "summaryEn": "H1 market structure shift to bullish following Asian Low liquidity sweep.",
      "keyPointsVi": ["Vùng quét SSL: 2639.20"],
      "keyPointsEn": ["SSL sweep level: 2639.20"]
    }
  ]
}
\`\`\`
    `.trim();

    const dossier = parseTradingDeskDossier(rawAiOutput);
    expect(dossier).not.toBeNull();
    expect(dossier?.symbol).toBe("XAUUSD");
    expect(dossier?.verdict.verdict).toBe("BUY");
    expect(dossier?.verdict.confluenceScore).toBe(88);
    expect(dossier?.verdict.bullPercent).toBe(85);
    expect(dossier?.verdict.entryPrice).toBe(2642.50);
    expect(dossier?.verdict.stopLoss).toBe(2636.00);
    expect(dossier?.verdict.takeProfit).toBe(2658.00);
    expect(dossier?.specialists.length).toBe(1);
    expect(dossier?.specialists[0].role).toBe("smc");
  });

  it("extracts heuristic dossier from standard markdown sections", () => {
    const markdown = `
### 1. SMC Market Structure Analyst
Cấu trúc XAUUSD M15 cho thấy Liquidity Sweep đáy phiên Á tại 2640.00.

### 2. Macro & News Sentinel
Phiên New York mở cửa không có tin đỏ. DXY đang suy yếu.

### 3. Prop Firm Risk Guard
Khối lượng khuyến nghị 0.50 Lot. Rủi ro 0.5%.

### 4. Lead PM Verdict
Quyết định: BUY XAUUSD tại Entry 2645.00, Stop Loss 2638.00, Take Profit 2660.00.
Tỷ lệ RR: 1:2.14.
    `.trim();

    const dossier = parseTradingDeskDossier(markdown);
    expect(dossier).not.toBeNull();
    expect(dossier?.symbol).toBe("XAUUSD");
    expect(dossier?.verdict.verdict).toBe("BUY");
    expect(dossier?.verdict.entryPrice).toBe(2645.00);
    expect(dossier?.verdict.stopLoss).toBe(2638.00);
    expect(dossier?.verdict.takeProfit).toBe(2660.00);
    expect(dossier?.specialists.length).toBe(4);
  });

  it("returns null for ordinary conversation without desk elements", () => {
    const text = "Xin chào, hôm nay giá vàng thế nào?";
    expect(parseTradingDeskDossier(text)).toBeNull();
  });
});
