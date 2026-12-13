import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { DEFAULT_FOREX_DATA_SOURCE } from "@/lib/forex/data-source";
import {
  runNativeSmcScan,
  runNativeSmcBacktest,
  getActiveSmcEngineType,
} from "@/lib/forex/smc";


export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = (searchParams.get("symbol") || "EURUSD").toUpperCase();
  const tf = (searchParams.get("timeframe") || "h1").toLowerCase() as ForexTimeframe;
  const action = searchParams.get("action") || "scan";

  try {
    const seriesRes = await fetchForexSeries({
      symbol,
      timeframe: tf,
      source: DEFAULT_FOREX_DATA_SOURCE,
    });

    if ("error" in seriesRes || !seriesRes.bars || seriesRes.bars.length === 0) {
      return Response.json(
        { success: false, error: "error" in seriesRes ? seriesRes.error : "No candle data found" },
        { status: 400 }
      );
    }

    if (action === "backtest") {
      const rr = parseFloat(searchParams.get("rr") || "2.5");
      const risk = parseFloat(searchParams.get("risk") || "1.0");
      const result = await runNativeSmcBacktest(seriesRes.bars, { rrRatio: rr, riskPercent: risk });
      return Response.json(
        { success: true, data: result },
        {
          headers: {
            "X-SMC-Engine": getActiveSmcEngineType(),
          },
        }
      );
    }

    const scanResult = await runNativeSmcScan(seriesRes.bars);
    return Response.json(
      { success: true, data: scanResult },
      {
        headers: {
          "X-SMC-Engine": getActiveSmcEngineType(),
        },
      }
    );
  } catch (err: any) {
    console.error("[API:smc-quant] Error:", err);
    return Response.json(
      { success: false, error: err.message || "Failed to execute SMC Quant Engine" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const symbol = (body.symbol || "EURUSD").toUpperCase();
    const tf = (body.timeframe || "h1").toLowerCase() as ForexTimeframe;
    const action = body.action || "scan";

    let bars = body.bars;
    if (!bars || !Array.isArray(bars) || bars.length === 0) {
      const seriesRes = await fetchForexSeries({
        symbol,
        timeframe: tf,
        source: DEFAULT_FOREX_DATA_SOURCE,
      });
      if ("error" in seriesRes || !seriesRes.bars) {
        return Response.json(
          { success: false, error: "error" in seriesRes ? seriesRes.error : "No candle data found" },
          { status: 400 }
        );
      }
      bars = seriesRes.bars;
    }

    if (action === "backtest") {
      const result = await runNativeSmcBacktest(bars, body.options || {});
      return Response.json(
        { success: true, data: result },
        {
          headers: {
            "X-SMC-Engine": getActiveSmcEngineType(),
          },
        }
      );
    }

    const result = await runNativeSmcScan(bars, body.swingLength || 5);
    return Response.json(
      { success: true, data: result },
      {
        headers: {
          "X-SMC-Engine": getActiveSmcEngineType(),
        },
      }
    );
  } catch (err: any) {
    console.error("[API:smc-quant] POST Error:", err);
    return Response.json(
      { success: false, error: err.message || "Failed to execute SMC Quant Engine" },
      { status: 500 }
    );
  }
}
