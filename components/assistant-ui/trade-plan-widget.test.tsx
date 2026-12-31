import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { TradePlanWidget } from "./trade-plan-widget";

const SAMPLE_CODE = JSON.stringify({
  symbol: "XAUUSD",
  tf: "m15",
  verdict: "WAIT",
  price: 3633.74,
  confidence: "low",
  conflict: "M15 BUY 93/100 ≠ H4/H1 giảm",
  sessionNote: "Đóng cửa sớm Noel",
  range: [3611.42, 3649.25],
  atr: 7.04,
  balance: 10000,
  defaultRiskPct: 1,
  scenarios: [
    { side: "SELL", entry: 3647.5, sl: 3653.5, tp: [3634, 3620], invalidate: "M15 > 3662.1" },
    { side: "BUY", entry: 3614, sl: 3602.5, tp: [3634, 3649], invalidate: "M15 < 3602" },
    { side: "WAIT", note: "Biên 3611–3649, thiếu M5 xác nhận" },
  ],
  triggers: [
    { side: "SELL", text: "M5 pin bar tại 3647–3649" },
    { side: "BUY", text: "M5 rút râu dưới 3613" },
  ],
});

describe("TradePlanWidget", () => {
  it("renders trade plan card with ladder, live-calculated pip/lot values, conflict banner, and checklist", () => {
    const html = renderToStaticMarkup(
      <TradePlanWidget
        code={SAMPLE_CODE}
        language="trade-plan"
        components={{ Pre: "pre", Code: "code" } as never}
      />,
    );
    assert.match(html, /data-slot="trade-plan-widget"/);
    assert.match(html, /data-symbol="XAUUSD"/);
    assert.match(html, /data-verdict="WAIT"/);
    assert.match(html, /data-slot="trade-plan-ladder"/);
    assert.ok(html.includes("3633.74"));
    assert.ok(html.includes("3647.50"));
    assert.ok(html.includes("(60p)"));
    assert.ok(html.includes("(115p)"));
    assert.ok(html.includes("0.16"));
    assert.ok(html.includes("0.08"));
    assert.ok(html.includes("1:2.3 / 1:4.6"));
    assert.ok(html.includes("1:1.7 / 1:3.0"));
    assert.ok(html.includes("M15 BUY 93/100"));
    assert.ok(html.includes("M5 pin bar tại 3647–3649"));
  });

  it("shows pending state for incomplete streaming JSON and collapsible raw JSON when complete JSON is invalid", () => {
    const pendingHtml = renderToStaticMarkup(
      <TradePlanWidget
        code='{"symbol":"XAUUSD","verdict":"WAIT"'
        language="trade-plan"
        components={{ Pre: "pre", Code: "code" } as never}
      />,
    );
    assert.match(pendingHtml, /data-slot="trade-plan-pending"/);
    assert.doesNotMatch(pendingHtml, /data-slot="trade-plan-widget"/);

    const invalidHtml = renderToStaticMarkup(
      <TradePlanWidget
        code='{"symbol":"XAUUSD","scenarios":[]}'
        language="trade-plan"
        components={{ Pre: "pre", Code: "code" } as never}
      />,
    );
    assert.match(invalidHtml, /data-slot="trade-plan-invalid"/);
    assert.ok(invalidHtml.includes("&quot;symbol&quot;:&quot;XAUUSD&quot;"));
  });

  it("labels fallback $10k balance as simulated when balance is omitted", () => {
    const html = renderToStaticMarkup(
      <TradePlanWidget
        code={JSON.stringify({
          symbol: "XAUUSD",
          tf: "m15",
          verdict: "BUY",
          scenarios: [{ side: "BUY", entry: 3614, sl: 3602.5, tp: [3634] }],
        })}
        language="trade-plan"
        components={{ Pre: "pre", Code: "code" } as never}
      />,
    );
    assert.match(html, /\$10k (?:mô phỏng|sim)/);
  });

  it("renders single directional scenario full-width and uses borderless warning/confidence indicators", () => {
    const html = renderToStaticMarkup(
      <TradePlanWidget
        code={JSON.stringify({
          symbol: "XAUUSD",
          tf: "m15",
          verdict: "WAIT",
          price: 3565.5,
          confidence: "low",
          conflict: "M5 hồi ngược H1/H4 giảm",
          sessionNote: "31/12 cuối năm, thanh khoản mỏng",
          range: [3557.66, 3572.77],
          atr: 6,
          defaultRiskPct: 0.5,
          scenarios: [
            { side: "SELL", entry: 3572.5, sl: 3581, tp: [3558.5, 3531], invalidate: "M15 close > 3581.0" },
            { side: "WAIT", note: "Giữa range — NO-GO, ngồi yên" },
          ],
          triggers: [{ side: "SELL", text: "M5 từ chối 3572–3574" }],
        })}
        language="trade-plan"
        components={{ Pre: "pre", Code: "code" } as never}
      />,
    );
    assert.match(html, /data-layout="wide"/);
    assert.match(html, /data-slot="trade-plan-warning"/);
    assert.match(html, /data-slot="trade-plan-confidence"/);
    assert.doesNotMatch(html, /data-slot="alert-body"/);
  });

  it("renders WAIT-only plans without empty risk sizing controls", () => {
    const html = renderToStaticMarkup(
      <TradePlanWidget
        code={JSON.stringify({
          symbol: "XAUUSD",
          tf: "m15",
          verdict: "WAIT",
          sessionNote: "Nghỉ lễ thanh khoản thấp",
          scenarios: [{ side: "WAIT", note: "Đứng ngoài chờ phiên Âu" }],
        })}
        language="trade-plan"
        components={{ Pre: "pre", Code: "code" } as never}
      />,
    );
    assert.match(html, /data-slot="trade-plan-widget"/);
    assert.doesNotMatch(html, /data-slot="trade-plan-scenario"/);
    assert.doesNotMatch(html, /data-slot="trade-plan-ladder"/);
    assert.doesNotMatch(html, /data-slot="slider"/);
    assert.ok(html.includes("Đứng ngoài chờ phiên Âu"));
  });

  it("spans the last odd card full-width when there are 3 active scenarios", () => {
    const html = renderToStaticMarkup(
      <TradePlanWidget
        code={JSON.stringify({
          symbol: "XAUUSD",
          tf: "m15",
          verdict: "WAIT",
          scenarios: [
            { side: "BUY", entry: 3550, sl: 3545, tp: [3560] },
            { side: "SELL", entry: 3570, sl: 3575, tp: [3560] },
            { side: "SELL", label: "Breakout", entry: 3544, sl: 3550, tp: [3530] },
          ],
        })}
        language="trade-plan"
        components={{ Pre: "pre", Code: "code" } as never}
      />,
    );
    assert.equal((html.match(/data-layout="split"/g) ?? []).length, 2);
    assert.equal((html.match(/data-layout="wide"/g) ?? []).length, 1);
  });
});
