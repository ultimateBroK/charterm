// Verify PNG output + MetaTrader MCP fallback path (XPTUSD is NOT on Gate,
// but IS on the official MetaTrader MarketData server).
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { renderPositionChartPng, buildDemoPosition, fetchChartBars } from "../lib/telegram/chart-renderer.ts";
import { loadRuntimeMcpConfig } from "../lib/mt5/runtime-config.ts";

const cfg = loadRuntimeMcpConfig();

const meta = await sharp("/tmp/position-chart-demo.png").metadata();
console.log("demo PNG:", meta.width, "x", meta.height, "format:", meta.format);

// Fallback source probe: symbol Gate does NOT carry
const src = await fetchChartBars("XPTUSD", cfg.mtMarketDataKey);
console.log("XPTUSD source:", src?.source, src?.timeframe, "bars:", src?.bars.length);

if (src?.source === "mt-marketdata" && src.bars.length > 30) {
  const png = await renderPositionChartPng(
    "XPTUSD",
    buildDemoPosition("XPTUSD", src.bars[src.bars.length - 1].close, { type: "SELL" }),
    { language: "vi", mtMarketDataKey: cfg.mtMarketDataKey }
  );
  if (png) {
    writeFileSync("/tmp/position-chart-xptusd.png", png);
    const m2 = await sharp("/tmp/position-chart-xptusd.png").metadata();
    console.log("XPTUSD PNG:", m2.width, "x", m2.height, "bytes:", png.length);
  } else {
    console.log("XPTUSD render returned null");
  }
}
