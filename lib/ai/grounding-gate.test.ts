import { describe, expect, it } from "bun:test";
import { auditFinancialClaims } from "./grounding-gate";

describe("grounding-gate financial auditor", () => {
  it("verifies prices that match live MT5 tick or verified levels", () => {
    const text = "Đề xuất vào lệnh BUY tại 2642.50 với Stop Loss tại 2636.00.";
    const claims = auditFinancialClaims(text, {
      currentPrice: 2642.50,
      verifiedPrices: [2636.00],
    });

    const entryClaim = claims.find((c) => c.raw === "2642.50");
    const slClaim = claims.find((c) => c.raw === "2636.00");

    expect(entryClaim).toBeDefined();
    expect(entryClaim?.status).toBe("verified");
    expect(slClaim).toBeDefined();
    expect(slClaim?.status).toBe("verified");
  });

  it("marks projected prices as interpolated when not in tick evidence", () => {
    const text = "Mục tiêu chốt lời mở rộng tại 2685.50 theo Fibo mở rộng.";
    const claims = auditFinancialClaims(text, {
      currentPrice: 2642.50,
      verifiedPrices: [2636.00],
    });

    const tpClaim = claims.find((c) => c.raw === "2685.50");
    expect(tpClaim).toBeDefined();
    expect(tpClaim?.status).toBe("interpolated");
  });

  it("identifies verified lot sizes from position size engine", () => {
    const text = "Khuyến nghị đi khối lượng 0.45 Lot cho lệnh này.";
    const claims = auditFinancialClaims(text, {
      verifiedLots: [0.45],
    });

    const lotClaim = claims.find((c) => c.type === "lot");
    expect(lotClaim).toBeDefined();
    expect(lotClaim?.status).toBe("verified");
    expect(lotClaim?.value).toBe(0.45);
  });

  it("filters out calendar years and ordinary integers", () => {
    const text = "Dự kiến trong năm 2026 sẽ có 3 lần cắt giảm lãi suất với biên độ 2%";
    const claims = auditFinancialClaims(text, {});
    expect(claims.some((c) => c.raw === "2026")).toBe(false);
    expect(claims.some((c) => c.raw === "3")).toBe(false);
  });
});
