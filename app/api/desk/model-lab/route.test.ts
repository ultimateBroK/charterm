import { describe, expect, it } from "bun:test";
import { GET } from "./route";

describe("GET /api/desk/model-lab", () => {
  it("returns pipeline telemetry and gate data for default query", async () => {
    const req = new Request("http://localhost:3000/api/desk/model-lab?symbol=XAUUSD&timeframe=h1&bypassCache=true");
    const res = await GET(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data).toBeDefined();
    expect(json.data.symbol).toBe("XAUUSD");
    expect(json.data.timeframe).toBe("h1");
    expect(json.data.pipeline).toBeDefined();
    expect(json.data.pipeline.stages.length).toBe(8);
    expect(json.data.pipeline.summaryMetrics).toBeDefined();
  });
});
