import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET } from "./route";
import { clearChartRendererCache } from "@/lib/telegram/chart-renderer";

describe("GET /api/mt5/trade-chart historical candlestick pipeline", () => {
  it("resolves ticket #46840351 using real Gate TradFi M30 candles and aligns UTC timezone", async () => {
    clearChartRendererCache();

    const url = "http://localhost:3000/api/mt5/trade-chart?ticket=46840351&symbol=XAUUSD.x&type=SELL&openPrice=4054.34&closePrice=4049.36&sl=4054.24&tp=4034.34&volume=0.04&profit=19.92&openTime=2026-10-28T12:16:12&closeTime=2026-10-28T15:11:58&format=json";
    const req = new Request(url);
    const res = await GET(req);
    assert.equal(res.status, 200);

    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.barSource === "gate" || json.barSource === "mt");
    assert.ok(json.resolvedOpenTimeUtc === "2026-10-28T09:16:12.000Z" || json.resolvedOpenTimeUtc === "2026-10-28T10:16:12.000Z");
    assert.ok(json.resolvedCloseTimeUtc === "2026-10-28T12:11:58.000Z" || json.resolvedCloseTimeUtc === "2026-10-28T13:11:58.000Z");

    // SVG must contain real market data source and NOT synthetic replay label
    assert.ok(
      json.svg.includes("Khung M30") && (json.svg.includes("Gate TradFi") || json.svg.includes("MetaTrader")),
      "SVG should cite real market data source",
    );
    assert.ok(!json.svg.includes("Tái hiện Lịch sử"), "SVG should not be synthetic replay");
    assert.ok(json.svg.includes("ENTRY 4054.34"), "SVG should draw entry price");
    assert.ok(json.svg.includes("CLOSE 4049.36"), "SVG should draw close price");
  });

  it("resolves historical trade from October 16, 2026 via Gate TradFi", async () => {
    clearChartRendererCache();
    const url = "http://localhost:3000/api/mt5/trade-chart?ticket=44610738&symbol=XAUUSD.x&type=BUY&openPrice=4179.51&closePrice=4182.42&sl=4169.51&tp=4209.51&volume=0.04&profit=11.64&openTime=2026-10-16T10:01:03&closeTime=2026-10-16T12:31:30&format=json";
    const req = new Request(url);
    const res = await GET(req);
    assert.equal(res.status, 200);

    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.barSource, "gate");
    assert.ok(json.resolvedOpenTimeUtc.includes("2026-10-16"));

    // Verify counterfactual analysis reflects market reality: price plunged to SL
    assert.ok(json.counterfactual, "Response must include counterfactual outcome");
    assert.equal(json.counterfactual.outcome, "HIT_SL_FIRST");
    assert.equal(json.counterfactual.shadowExitPrice, 4169.51);
    assert.equal(json.counterfactual.shadowPnl, -40.00);
    assert.equal(json.counterfactual.verdict, "ProtectiveExit");
    assert.ok(json.counterfactual.deltaPnl > 50, "Trader outperformed shadow by preserving capital");
  });
  it("falls back to standardized :00 and :30 aligned synthesizer when symbol is exotic/unknown", async () => {
    clearChartRendererCache();

    const url = "http://localhost:3000/api/mt5/trade-chart?ticket=999999&symbol=XYZUNKNOWN&type=BUY&openPrice=100.50&closePrice=105.20&openTime=2026-10-28T12:16:12&closeTime=2026-10-28T15:11:58&format=json";
    const req = new Request(url);
    const res = await GET(req);
    assert.equal(res.status, 200);

    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.barSource, "synthetic");
    assert.equal(json.counterfactual, null, "Synthetic bars must not emit a replay-verified counterfactual");
    assert.ok(json.svg.includes("Tái hiện Lịch sử Lệnh"), "SVG should indicate synthetic reconstruction for unknown symbol");
    assert.ok(json.svg.includes("ENTRY 100.5"));
    assert.ok(json.svg.includes("105.2"));
  });

  it("supports format=svg and format=png", async () => {
    clearChartRendererCache();

    const svgReq = new Request("http://localhost:3000/api/mt5/trade-chart?symbol=XAUUSD&openPrice=4054.34&closePrice=4049.36&openTime=2026-10-28T12:16:12&format=svg");
    const svgRes = await GET(svgReq);
    assert.equal(svgRes.status, 200);
    assert.equal(svgRes.headers.get("Content-Type"), "image/svg+xml; charset=utf-8");
    const svgText = await svgRes.text();
    assert.ok(svgText.startsWith("<svg"));

    const pngReq = new Request("http://localhost:3000/api/mt5/trade-chart?symbol=XAUUSD&openPrice=4054.34&closePrice=4049.36&openTime=2026-10-28T12:16:12&format=png");
    const pngRes = await GET(pngReq);
    assert.equal(pngRes.status, 200);
    assert.equal(pngRes.headers.get("Content-Type"), "image/png");
    const pngBuf = await pngRes.arrayBuffer();
    assert.ok(pngBuf.byteLength > 1000);
  });
});
