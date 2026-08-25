/**
 * Autonomous Market Watchdog Scanner Engine.
 * Periodically scans major instruments across H1 (Anchor) and M15 (Execution)
 * to identify high-probability SMC/ICT trade setups and dispatch alerts.
 */

import { analyzeSmc, type SmcAnalysisExtended } from "@/lib/forex/smc";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import { activeWindows, ICT_KILLZONES } from "@/lib/forex/sessions";
import { DEFAULT_FOREX_DATA_SOURCE } from "@/lib/forex/data-source";

export interface WatchdogSignal {
  id: string;
  symbol: string;
  direction: "BUY" | "SELL";
  score: number; // 0 to 100
  setupName: string;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  rrRatio: number;
  sessionName: string;
  rationale: string;
  timestamp: number;
}

export interface WatchdogScanResult {
  scanTimestamp: number;
  scannedCount: number;
  signalsFound: WatchdogSignal[];
}

export const WATCHDOG_UNIVERSE = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "XAUUSD",
  "BTCUSD",
];

export async function scanInstrumentSetup(
  symbol: string,
  dataSource = DEFAULT_FOREX_DATA_SOURCE
): Promise<WatchdogSignal | null> {
  try {
    // 1. Fetch H1 (Anchor timeframe) and M15 (Execution timeframe)
    const [h1Res, m15Res] = await Promise.all([
      fetchForexSeries({ symbol, timeframe: "h1", source: dataSource }),
      fetchForexSeries({ symbol, timeframe: "m15", source: dataSource }),
    ]);

    if ("error" in h1Res || "error" in m15Res) {
      return null;
    }

    if (!h1Res.bars?.length || !m15Res.bars?.length) {
      return null;
    }

    const currentPrice = m15Res.bars[m15Res.bars.length - 1]!.close;
    const h1Smc = analyzeSmc(h1Res.bars);
    const m15Smc = analyzeSmc(m15Res.bars);

    const now = Date.now();
    const activeKz = activeWindows(now, ICT_KILLZONES);
    const isKillzone = activeKz.length > 0;
    const sessionName = isKillzone ? activeKz[0]!.label : "Off-Peak Window";

    let score = 50;
    const rationaleParts: string[] = [];

    // Check Killzone Alignment
    if (isKillzone) {
      score += 15;
      rationaleParts.push(`Đang trong Killzone phiên ${sessionName}`);
    }

    let direction: "BUY" | "SELL" = "BUY";
    let setupName = "Standard SMC Pullback";
    let sl = currentPrice * 0.995;
    let tp = currentPrice * 1.015;

    // Check H1 Premium / Discount
    if (h1Smc.premiumDiscount) {
      const pd = h1Smc.premiumDiscount;
      if (pd.zone === "discount") {
        direction = "BUY";
        score += 15;
        rationaleParts.push("H1 đang ở vùng Discount giá rẻ");
      } else if (pd.zone === "premium") {
        direction = "SELL";
        score += 15;
        rationaleParts.push("H1 đang ở vùng Premium giá cao");
      }
    }

    // Check Order Block Rejection
    const nearbyOb = h1Smc.orderBlocks?.find((ob) => {
      const dist = Math.abs(currentPrice - ob.top) / currentPrice;
      return dist < 0.003;
    });

    if (nearbyOb) {
      score += 20;
      setupName = `H1 ${nearbyOb.direction.toUpperCase()} Order Block Tap`;
      rationaleParts.push(`Chạm vùng H1 OB (${nearbyOb.top.toFixed(4)} - ${nearbyOb.bottom.toFixed(4)})`);
      if (nearbyOb.direction === "bull") {
        direction = "BUY";
        sl = nearbyOb.bottom * 0.999;
        tp = currentPrice + (currentPrice - sl) * 2.5;
      } else {
        direction = "SELL";
        sl = nearbyOb.top * 1.001;
        tp = currentPrice - (sl - currentPrice) * 2.5;
      }
    }

    // Check M15 FVG Presence
    const recentFvg = m15Smc.fvg?.slice(-3).find((f) => f.direction === (direction === "BUY" ? "bull" : "bear"));
    if (recentFvg) {
      score += 10;
      rationaleParts.push(`Xuất hiện M15 ${recentFvg.direction} FVG`);
    }

    const risk = Math.abs(currentPrice - sl);
    const reward = Math.abs(tp - currentPrice);
    const rrRatio = risk > 0 ? Number((reward / risk).toFixed(2)) : 2.0;

    if (score >= 65 && rrRatio >= 1.5) {
      return {
        id: `sig-${symbol}-${Date.now()}`,
        symbol,
        direction,
        score: Math.min(100, score),
        setupName,
        entryPrice: Number(currentPrice.toFixed(symbol.includes("JPY") ? 3 : 5)),
        stopLoss: Number(sl.toFixed(symbol.includes("JPY") ? 3 : 5)),
        takeProfit: Number(tp.toFixed(symbol.includes("JPY") ? 3 : 5)),
        rrRatio,
        sessionName,
        rationale: rationaleParts.join(" • "),
        timestamp: Date.now(),
      };
    }

    return null;
  } catch (err) {
    console.error(`[MarketWatchdog] Error scanning ${symbol}:`, err);
    return null;
  }
}

export async function runMarketWatchdogScan(
  symbols: string[] = WATCHDOG_UNIVERSE
): Promise<WatchdogScanResult> {
  const results: WatchdogSignal[] = [];

  for (const sym of symbols) {
    const signal = await scanInstrumentSetup(sym);
    if (signal) {
      results.push(signal);
    }
  }

  return {
    scanTimestamp: Date.now(),
    scannedCount: symbols.length,
    signalsFound: results.sort((a, b) => b.score - a.score),
  };
}
