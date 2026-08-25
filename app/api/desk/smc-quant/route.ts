import { NextResponse } from "next/server";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { DEFAULT_FOREX_DATA_SOURCE } from "@/lib/forex/data-source";
import { runPythonSmcScan, runPythonSmcBacktest } from "@/lib/forex/smc";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
      return NextResponse.json(
        { success: false, error: "error" in seriesRes ? seriesRes.error : "No candle data found" },
        { status: 400 }
      );
    }

    if (action === "backtest") {
      const rr = parseFloat(searchParams.get("rr") || "2.5");
      const risk = parseFloat(searchParams.get("risk") || "1.0");
      const result = await runPythonSmcBacktest(seriesRes.bars, {
        rrRatio: rr,
        riskPercent: risk,
      });
      return NextResponse.json({ success: true, data: result });
    }

    const scanResult = await runPythonSmcScan(seriesRes.bars);
    return NextResponse.json({ success: true, data: scanResult });
  } catch (err: any) {
    console.error("[API:smc-quant] Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to execute Python SMC Quant Engine" },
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
        return NextResponse.json(
          { success: false, error: "error" in seriesRes ? seriesRes.error : "No candle data found" },
          { status: 400 }
        );
      }
      bars = seriesRes.bars;
    }

    if (action === "backtest") {
      const result = await runPythonSmcBacktest(bars, body.options || {});
      return NextResponse.json({ success: true, data: result });
    }

    const result = await runPythonSmcScan(bars, body.swingLength || 5);
    return NextResponse.json({ success: true, data: result });
  } catch (err: any) {
    console.error("[API:smc-quant] POST Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to execute Python SMC Quant Engine" },
      { status: 500 }
    );
  }
}
