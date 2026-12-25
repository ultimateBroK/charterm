import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChallengeMeters } from "./challenge-meters";
import { calculateRiskGuard, RISK_GUARD_PRESETS } from "@/lib/mt5/risk-calc";
import type { Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";

const mockSafeAccount: Mt5AccountSummary = {
  login: 123456,
  name: "Demo Account",
  broker: "Goat Funded Trader",
  server: "GoatFundedTrader-Server",
  balance: 10000,
  equity: 10210.31,
  margin: 0,
  freeMargin: 10210.31,
  marginLevel: 0,
  floatingProfit: 210.31,
  currency: "USD",
  leverage: 100,
  isLive: false,
  lastUpdated: new Date().toISOString(),
};

const mockDangerAccount: Mt5AccountSummary = {
  login: 123456,
  name: "Demo Account",
  broker: "Goat Funded Trader",
  server: "GoatFundedTrader-Server",
  balance: 10000,
  equity: 9650,
  margin: 0,
  freeMargin: 9650,
  marginLevel: 0,
  floatingProfit: -350,
  currency: "USD",
  leverage: 100,
  isLive: false,
  lastUpdated: new Date().toISOString(),
};
const mockRiskSafe = calculateRiskGuard(mockSafeAccount, [], [], {
  ...RISK_GUARD_PRESETS.goat_p1,
  customProfitTargetAmount: 800,
});

const mockRiskDanger = calculateRiskGuard(mockDangerAccount, [], [], {
  ...RISK_GUARD_PRESETS.goat_p1,
  customProfitTargetAmount: 800,
});

describe("ChallengeMeters Cockpit Tri-Gauge", () => {
  it("returns null when risk is null", () => {
    const html = renderToString(<ChallengeMeters risk={null} />);
    expect(html).toBe("");
  });

  it("renders safe state with Hero Arc and twin Mini Dials", () => {
    const rawHtml = renderToString(<ChallengeMeters risk={mockRiskSafe} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    // Header checks
    expect(html).toContain("Thách thức quỹ");
    expect(html).toContain("An toàn");

    // Hero Semi-Arc (Mục Tiêu)
    expect(html).toContain("Mục Tiêu");
    expect(html).toContain("26.3%");
    expect(html).toContain("$210.31 / $800");
    expect(html).toContain("Đạt:");
    expect(html).toContain("+$210.31");
    expect(html).toContain("Thiếu:");
    expect(html).toContain("$589.69");

    // Dial 3A (Giới hạn lỗ ngày)
    expect(html).toContain("Giới hạn lỗ ngày");
    expect(html).toContain("12.2R");
    expect(html).toContain("Đệm:");
    expect(html).toContain("$610.31");
    expect(html).toContain("Hạn mức:");
    expect(html).toContain("$400");

    // Dial 3B (Sụt giảm tối đa)
    expect(html).toContain("Sụt giảm tối đa");
    expect(html).toContain("24.2R");
    expect(html).toContain("Đệm:");
    expect(html).toContain("$1,210.31");
    expect(html).toContain("Max DD:");
    expect(html).toContain("$1,000");
    expect(html).toContain("Sàn:");
    expect(html).toContain("$9,000");

    // Disciplined line & Rule 8.7 accordion stay hidden in safe state
    expect(html).not.toContain("Kỷ luật ngày:");
    expect(html).not.toContain("Cấm nhồi lệnh (Mục 8.7)");

    // 3 Gauge SVG primitives are present (1 Hero 230° calibrated dial + 2 Twin Shield 230° dials)
    const heroViewBoxMatches = html.match(/viewBox="-242 -242 484 368\.524"/g);
    const shieldViewBoxMatches = html.match(/viewBox="-234 -234 468 352\.524"/g);
    expect(heroViewBoxMatches?.length).toBe(1);
    expect(shieldViewBoxMatches?.length).toBe(2);

    // Both shield R-readouts align at identical y="-14" and render 3-zone survival bands
    expect(html).toContain('y="-14"');
    expect(html).toContain("var(--bear)");
    expect(html).toContain("var(--warn)");
    expect(html).toContain("var(--bull)");

    // Decorative 02 index chip removed; needle pointer still renders
    expect(html).not.toContain(">02<");
    expect(html).toContain("<polygon");
  });

  it("renders danger warning without false daily-lock when daily buffer is low but positive", () => {
    const rawHtml = renderToString(<ChallengeMeters risk={mockRiskDanger} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Nguy hiểm");
    expect(html).toContain("Nguy hiểm: sát giới hạn ngày (còn 1.0R)");
    expect(html).not.toContain("KHÓA: Chạm giới hạn lỗ ngày");
    expect(html).toContain("1.0R");
    expect(html).toContain("Lỗ:");
    expect(html).toContain("-$350");
  });

  it("never shows LOCKED banner during 43% daily warning buffer on 10K Goat Phase 1", () => {
    const warningAcc: Mt5AccountSummary = {
      ...mockSafeAccount,
      initialBalance: 10000,
      balance: 10476.1,
      equity: 10476.1,
      floatingProfit: 0,
    };
    const now = new Date("2026-12-01T21:10:00.000Z");
    const history: Mt5HistoryTrade[] = [
      {
        ticket: 201,
        symbol: "XAUUSD",
        type: "SELL",
        volume: 0.1,
        openPrice: 2650,
        closePrice: 2675,
        profit: -245.76,
        swap: 0,
        commission: 0,
        openTime: "2026-12-01T14:00:00.000Z",
        closeTime: "2026-12-01T15:00:00.000Z",
      },
    ];
    const riskWarning = calculateRiskGuard(
      warningAcc,
      history,
      [],
      RISK_GUARD_PRESETS.goat_p1,
      "en",
      now
    );
    const html = renderToString(<ChallengeMeters risk={riskWarning} />).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Cảnh báo");
    expect(html).toContain("3.7R");
    expect(html).toContain("29.5R");
    expect(html).toContain("43%");
    expect(html).toContain("3.7R (43%)");
    expect(html).not.toContain("KHÓA: Chạm giới hạn lỗ ngày");
    expect(html).not.toContain("LOCKED: Daily loss limit hit");
  });

  it("renders hard lock banner only when daily loss limit is actually breached", () => {
    const breachedAcc: Mt5AccountSummary = {
      ...mockSafeAccount,
      balance: 10000,
      equity: 9590,
      floatingProfit: -410,
    };
    const riskBreached = calculateRiskGuard(breachedAcc, [], [], RISK_GUARD_PRESETS.goat_p1);
    const html = renderToString(<ChallengeMeters risk={riskBreached} />).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Vi phạm");
    expect(html).toContain("KHÓA: Chạm giới hạn lỗ ngày");
  });

  it("renders max drawdown lock banner when max drawdown floor is breached", () => {
    const maxBreachedAcc: Mt5AccountSummary = {
      ...mockSafeAccount,
      initialBalance: 10000,
      balance: 8950,
      equity: 8950,
      floatingProfit: 0,
    };
    const riskMaxBreached = calculateRiskGuard(maxBreachedAcc, [], [], RISK_GUARD_PRESETS.goat_p1);
    const html = renderToString(<ChallengeMeters risk={riskMaxBreached} />).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Vi phạm");
    expect(html).toContain("KHÓA: Chạm giới hạn lỗ tối đa");
  });

  it("supports defaultCollapsed mode", () => {
    const html = renderToString(
      <ChallengeMeters risk={mockRiskSafe} defaultCollapsed={true} />
    );

    expect(html).toContain("Thách thức quỹ");
    expect(html).not.toContain("Giới hạn lỗ ngày");
    expect(html).not.toContain("Sụt giảm tối đa");
  });

  it("renders account age calculated from earliest trade", () => {
    const historyTrades: Mt5HistoryTrade[] = [
      {
        ticket: 1001,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.1,
        openPrice: 2400,
        closePrice: 2410,
        profit: 100,
        swap: 0,
        commission: -2,
        openTime: "2026-10-15T10:00:00.000Z",
        closeTime: "2026-10-15T12:00:00.000Z",
      },
    ];
    const riskWithHistory = calculateRiskGuard(mockSafeAccount, historyTrades, [], {
      ...RISK_GUARD_PRESETS.goat_p1,
      customProfitTargetAmount: 800,
    });
    const html = renderToString(<ChallengeMeters risk={riskWithHistory} />);

    expect(html).toContain("Tuổi tài khoản:");
    expect(html).toContain("ngày");
    expect(html).toContain("15/10/2026");
  });

  it("renders Phase 1 target properly without duplicate phase badge", () => {
    const riskP1 = calculateRiskGuard(mockSafeAccount, [], [], RISK_GUARD_PRESETS.ftmo_p1);
    const rawHtml = renderToString(<ChallengeMeters risk={riskP1} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).not.toContain(">P1<");
    expect(html).toContain('Target: <strong class="text-foreground font-medium">10%</strong>');
    expect(html).toContain("Mục Tiêu");
    expect(html).toContain("$1,000");
  });

  it("renders Phase 2 target properly without duplicate phase badge", () => {
    const riskP2 = calculateRiskGuard(mockSafeAccount, [], [], RISK_GUARD_PRESETS.ftmo_p2);
    const rawHtml = renderToString(<ChallengeMeters risk={riskP2} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).not.toContain(">P2<");
    expect(html).toContain('Target: <strong class="text-foreground font-medium">5%</strong>');
    expect(html).toContain("Mục Tiêu");
    expect(html).toContain("$500");
  });

  it("renders Funded state properly with Live badge and no target $0/$0", () => {
    const riskFunded = calculateRiskGuard(mockSafeAccount, [], [], RISK_GUARD_PRESETS.goat_funded);
    const html = renderToString(<ChallengeMeters risk={riskFunded} />);

    expect(html).toContain("LIVE");
    expect(html).toContain("Tài khoản thật");
    expect(html).toContain("Không áp target");
    expect(html).toContain("Lợi Nhuận Ròng");
    expect(html).toContain("Lợi nhuận:");
    expect(html).toContain("Trạng thái:");
    expect(html).not.toContain("/ $0");
    expect(html).not.toContain("Thiếu:");
  });

  it("renders reset countdown badge and closed/floating PnL breakdown", () => {
    const risk = calculateRiskGuard(mockSafeAccount, [], [], RISK_GUARD_PRESETS.goat_p1);
    const rawHtml = renderToString(<ChallengeMeters risk={risk} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Reset");
    expect(html).toContain("VN");
    expect(html).toContain("Chốt:");
    expect(html).toContain("Nổi:");
  });

  it("renders Daily Pause soft breach badge instead of hard lock when isSoftPause is true", () => {
    const softRisk = calculateRiskGuard(
      {
        ...mockSafeAccount,
        initialBalance: 100000,
        balance: 100000,
        equity: 97800,
        floatingProfit: -2200,
      },
      [],
      [],
      {
        firm: "e8",
        modelId: "e8_signature",
      }
    );
    const rawHtml = renderToString(<ChallengeMeters risk={softRisk} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("TẠM DỪNG NGÀY (Mở lại sau reset)");
    expect(html).not.toContain("KHÓA: Chạm giới hạn lỗ ngày");
  });

  it("renders large $100K account metrics and multi-digit closed/floating PnL in dedicated non-wrapping rows", () => {
    const largeAccount: Mt5AccountSummary = {
      ...mockSafeAccount,
      initialBalance: 100000,
      balance: 98765.44,
      equity: 99333.33,
      freeMargin: 99333.33,
      floatingProfit: 567.89,
    };
    const now = new Date("2026-12-01T21:10:00.000Z");
    const history: Mt5HistoryTrade[] = [
      {
        ticket: 301,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 1.0,
        openPrice: 2650,
        closePrice: 2637.65,
        profit: -1234.56,
        swap: 0,
        commission: 0,
        openTime: "2026-12-01T14:00:00.000Z",
        closeTime: "2026-12-01T15:00:00.000Z",
      },
    ];
    const largeRisk = calculateRiskGuard(
      largeAccount,
      history,
      [],
      RISK_GUARD_PRESETS.goat_p1,
      "vi",
      now
    );
    const rawHtml = renderToString(<ChallengeMeters risk={largeRisk} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Chốt:");
    expect(html).toContain("-$1,234.56");
    expect(html).toContain("Nổi:");
    expect(html).toContain("+$567.89");
    expect(html).not.toContain("flex-wrap items-center justify-between gap-x-1");
    expect(html).toMatch(/class="flex items-center justify-between gap-1 text-muted-foreground min-w-0"[^>]*title="Đã chốt kể từ giờ reset"/);
    expect(html).toMatch(/class="flex items-center justify-between gap-1 text-muted-foreground min-w-0"[^>]*title="Lãi\/lỗ các lệnh đang mở"/);
  });
});
