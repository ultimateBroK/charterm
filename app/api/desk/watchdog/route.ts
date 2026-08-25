import { NextResponse } from "next/server";
import { runMarketWatchdogScan, WATCHDOG_UNIVERSE } from "@/lib/forex/watchdog/market-watchdog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawSymbols = searchParams.get("symbols");
  const symbols = rawSymbols ? rawSymbols.split(",").map((s) => s.trim().toUpperCase()) : WATCHDOG_UNIVERSE;

  try {
    const result = await runMarketWatchdogScan(symbols);
    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to execute watchdog scan",
      },
      { status: 500 }
    );
  }
}
