import { describe, it, expect } from "bun:test";
import { GET } from "./route";

describe("GET /api/mt5/trade-chart", () => {
  it("generates M30 chart JSON for closed trade", async () => {
    const req = new Request(
      "http://localhost:3000/api/mt5/trade-chart?symbol=XAUUSD&type=BUY&openPrice=2650.0&closePrice=2665.5&openTime=2026-08-15T10:00:00Z&closeTime=2026-08-15T12:30:00Z&profit=310.0&volume=0.2&sl=2640.0&tp=2670.0&format=json"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.symbol).toBe("XAUUSD");
    expect(data.timeframe).toBe("M30");
    expect(typeof data.svg).toBe("string");
    expect(data.svg).toContain("svg");
    expect(data.svg).toContain("VỊ THẾ ĐÃ ĐÓNG");
    expect(data.svg).toContain("P/L +310.00");
    expect(data.stats.pips).toBe(155); // (2665.5 - 2650.0) / 0.1 = 155 pips
    expect(data.stats.duration).toBe("2h 30m");
    expect(data.stats.rr).toBeGreaterThan(1);
  });

  it("returns SVG format when format=svg", async () => {
    const req = new Request(
      "http://localhost:3000/api/mt5/trade-chart?symbol=EURUSD&type=SELL&openPrice=1.0850&closePrice=1.0810&profit=40.0&format=svg"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/svg+xml");

    const text = await res.text();
    expect(text).toContain("<svg");
    expect(text).toContain("EURUSD");
  });

  it("returns PNG image when format=png", async () => {
    const req = new Request(
      "http://localhost:3000/api/mt5/trade-chart?symbol=XAUUSD&type=BUY&openPrice=2650.0&closePrice=2660.0&profit=200.0&format=png"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");

    const buf = await res.arrayBuffer();
    expect(buf.byteLength).toBeGreaterThan(1000);
  });

  it("auto resolves trade by ticket from MT5 mock history", async () => {
    const req = new Request(
      "http://localhost:3000/api/mt5/trade-chart?ticket=1001&format=json"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.stats.ticket).toBe(1001);
    expect(data.symbol).toBeDefined();
    expect(data.svg).toContain("svg");
  });
});
