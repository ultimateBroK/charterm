import { getDb } from "@/lib/db/sqlite";
import { apiError } from "@/lib/api/response";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const statusParam = url.searchParams.get("status");
    const symbolParam = url.searchParams.get("symbol");
    const setupParam = url.searchParams.get("setup");
    const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10)));
    const offset = Math.max(0, parseInt(url.searchParams.get("offset") || "0", 10));

    const db = getDb();

    // 1. Fetch filtered signals
    let query = "SELECT * FROM trading_signals WHERE 1=1";
    const params: any[] = [];

    if (statusParam && statusParam !== "ALL") {
      query += " AND status = ?";
      params.push(statusParam);
    }
    if (symbolParam) {
      query += " AND symbol = ?";
      params.push(symbolParam.toUpperCase());
    }
    if (setupParam) {
      query += " AND setup = ?";
      params.push(setupParam);
    }

    query += " ORDER BY confirmed_bar_time DESC LIMIT ? OFFSET ?";
    params.push(limit, offset);

    const rows = db.prepare(query).all(...params) as any[];

    // 2. Fetch all rows for quant aggregate metrics calculation
    const allRows = db.prepare("SELECT * FROM trading_signals ORDER BY confirmed_bar_time ASC").all() as any[];

    let winCount = 0;
    let lossCount = 0;
    let pendingCount = 0;
    let activeCount = 0;
    let expiredCount = 0;
    let cancelledCount = 0;
    let totalPips = 0;
    let grossPipsWon = 0;
    let grossPipsLost = 0;
    let rrSum = 0;
    let rrCount = 0;
    let maeSum = 0;
    let mfeSum = 0;
    let excursionCount = 0;

    const bySetup: Record<string, { total: number; wins: number; losses: number; winRate: number; pips: number }> = {};
    const byTimeframe: Record<string, { total: number; wins: number; losses: number; winRate: number; pips: number }> = {};

    for (const r of allRows) {
      const st = r.status;
      const setup = r.setup || "unknown";
      const tf = r.timeframe || "m15";
      const pnl = typeof r.pnl_pips === "number" ? r.pnl_pips : 0;
      const rr = typeof r.realized_rr === "number" ? r.realized_rr : 0;
      const mae = typeof r.max_adverse_pips === "number" ? r.max_adverse_pips : 0;
      const mfe = typeof r.max_favorable_pips === "number" ? r.max_favorable_pips : 0;

      if (!bySetup[setup]) bySetup[setup] = { total: 0, wins: 0, losses: 0, winRate: 0, pips: 0 };
      if (!byTimeframe[tf]) byTimeframe[tf] = { total: 0, wins: 0, losses: 0, winRate: 0, pips: 0 };

      bySetup[setup].total++;
      bySetup[setup].pips = Number((bySetup[setup].pips + pnl).toFixed(1));
      byTimeframe[tf].total++;
      byTimeframe[tf].pips = Number((byTimeframe[tf].pips + pnl).toFixed(1));

      if (st === "PENDING") {
        pendingCount++;
      } else if (st === "ACTIVE") {
        activeCount++;
      } else if (st === "EXPIRED") {
        expiredCount++;
      } else if (st === "CANCELLED") {
        cancelledCount++;
      } else if (st === "TP1_HIT" || st === "TP2_HIT") {
        winCount++;
        bySetup[setup].wins++;
        byTimeframe[tf].wins++;
        totalPips += pnl;
        grossPipsWon += pnl;
        rrSum += rr;
        rrCount++;
        maeSum += mae;
        mfeSum += mfe;
        excursionCount++;
      } else if (st === "SL_HIT") {
        lossCount++;
        bySetup[setup].losses++;
        byTimeframe[tf].losses++;
        totalPips += pnl;
        grossPipsLost += Math.abs(pnl);
        rrSum += rr;
        rrCount++;
        maeSum += mae;
        mfeSum += mfe;
        excursionCount++;
      }
    }

    // Calculate win rates per setup & timeframe
    for (const k in bySetup) {
      const closed = bySetup[k].wins + bySetup[k].losses;
      bySetup[k].winRate = closed > 0 ? Number(((bySetup[k].wins / closed) * 100).toFixed(1)) : 0;
    }
    for (const k in byTimeframe) {
      const closed = byTimeframe[k].wins + byTimeframe[k].losses;
      byTimeframe[k].winRate = closed > 0 ? Number(((byTimeframe[k].wins / closed) * 100).toFixed(1)) : 0;
    }

    const closedTradesCount = winCount + lossCount;
    const winRate = closedTradesCount > 0 ? Number(((winCount / closedTradesCount) * 100).toFixed(1)) : 0;
    const profitFactor = grossPipsLost > 0 ? Number((grossPipsWon / grossPipsLost).toFixed(2)) : grossPipsWon > 0 ? 99.0 : 1.0;
    const averageRr = rrCount > 0 ? Number((rrSum / rrCount).toFixed(2)) : 0;
    const avgMaePips = excursionCount > 0 ? Number((maeSum / excursionCount).toFixed(1)) : 0;
    const avgMfePips = excursionCount > 0 ? Number((mfeSum / excursionCount).toFixed(1)) : 0;

    // Cumulative equity points for chart
    let runningPips = 0;
    const equityCurve = allRows
      .filter((r) => r.status === "TP1_HIT" || r.status === "TP2_HIT" || r.status === "SL_HIT")
      .map((r, i) => {
        runningPips += r.pnl_pips || 0;
        return {
          index: i + 1,
          time: r.hit_time || r.evaluated_at || r.created_at,
          symbol: r.symbol,
          setup: r.setup,
          stance: r.stance,
          pnlPips: r.pnl_pips,
          realizedRr: r.realized_rr,
          cumulativePips: Number(runningPips.toFixed(1)),
        };
      });

    return Response.json({
      success: true,
      data: {
        signals: rows,
        total: allRows.length,
        metrics: {
          totalSignals: allRows.length,
          activeSignals: activeCount,
          pendingSignals: pendingCount,
          winCount,
          lossCount,
          expiredCount,
          cancelledCount,
          winRate,
          averageRr,
          totalPips: Number(totalPips.toFixed(1)),
          profitFactor,
          avgMaePips,
          avgMfePips,
          bySetup,
          byTimeframe,
          equityCurve,
        },
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Signals history failed";
    return apiError(message, "INTERNAL", 500);
  }
}
