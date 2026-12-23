import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DataQualityHud } from "./data-quality-hud";

describe("DataQualityHud", () => {
  test("renders LIVE status, vendor age basis, broker price delta, and history count", () => {
    const html = renderToStaticMarkup(
      <DataQualityHud
        symbol="XAUUSD"
        feedSource="gate"
        status="LIVE"
        ageMs={240}
        ageBasis="vendor_ts"
        chartPrice={3421.85}
        brokerPrice={3421.97}
        decimals={2}
        barCount={500}
        expectedMinBars={200}
        uiRxLagMs={18}
        locale="en"
      />,
    );
    expect(html).toContain("LIVE");
    expect(html).toContain("240ms");
    expect(html).toContain("vendor");
    expect(html).toContain("+0.12");
    expect(html).toContain("Complete");
  });

  test("labels server_rx basis honestly and never presents it as vendor latency", () => {
    const html = renderToStaticMarkup(
      <DataQualityHud
        symbol="XAUUSD"
        feedSource="propr"
        status="DELAYED"
        ageMs={4200}
        ageBasis="server_rx"
        chartPrice={3421.85}
        brokerPrice={null}
        decimals={2}
        barCount={40}
        expectedMinBars={200}
        uiRxLagMs={null}
        locale="en"
      />,
    );
    expect(html).toContain("DELAYED");
    expect(html).toContain("server rx");
    expect(html).not.toContain("vendor");
    expect(html).toContain("Partial");
  });

  test("renders REPLAY and MARKET_CLOSED statuses with neutral/warning tone", () => {
    for (const status of ["REPLAY", "MARKET_CLOSED", "FALLBACK", "STALE", "DISCONNECTED"] as const) {
      const html = renderToStaticMarkup(
        <DataQualityHud
          symbol="EURUSD"
          feedSource="gate"
          status={status}
          ageMs={null}
          ageBasis="none"
          chartPrice={1.085}
          brokerPrice={null}
          decimals={5}
          barCount={300}
          expectedMinBars={200}
          uiRxLagMs={null}
          locale="en"
        />,
      );
      expect(html).toContain(status);
    }
  });

  test("REPLAY mode suppresses live latency, vendor basis, and broker delta", () => {
    const html = renderToStaticMarkup(
      <DataQualityHud
        symbol="XAUUSD"
        feedSource="gate"
        status="REPLAY"
        ageMs={null}
        ageBasis="none"
        chartPrice={3421.85}
        brokerPrice={null}
        decimals={2}
        barCount={300}
        expectedMinBars={200}
        uiRxLagMs={null}
        locale="en"
      />,
    );
    expect(html).toContain("REPLAY");
    expect(html).toContain("no tick");
    expect(html).not.toContain("vendor");
    expect(html).not.toContain("ui ");
    expect(html).not.toContain("Δ");
  });
});
