import { fetchMt5LiveCandle, isMt5StreamAvailable } from "@/lib/mt5/market-stream";
import { isMt5Connected } from "@/lib/mt5/background-worker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = (searchParams.get("symbol") || "XAUUSD").trim().toUpperCase();

    const available = isMt5Connected() || (await isMt5StreamAvailable());
    if (!available) {
      return Response.json({ connected: false, price: null });
    }

    const live = await fetchMt5LiveCandle(symbol);
    if (!live || !Number.isFinite(live.price)) {
      return Response.json({ connected: true, price: null });
    }

    return Response.json({
      connected: true,
      symbol: live.symbol,
      brokerSymbol: live.brokerSymbol,
      price: live.price,
      timestamp: Date.now(),
    });
  } catch (err: any) {
    return Response.json({ connected: false, price: null, error: err?.message }, { status: 500 });
  }
}
