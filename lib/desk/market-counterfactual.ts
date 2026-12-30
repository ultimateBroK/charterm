import type { OhlcBar } from "@/lib/forex/analyze";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";

export type CounterfactualOutcomeType = "HIT_SL_FIRST" | "HIT_TP_FIRST" | "NEITHER_HIT";

export type MarketCounterfactualOutcome = {
  outcome: CounterfactualOutcomeType;
  shadowExitPrice: number;
  shadowPnl: number;
  deltaPnl: number; // actualPnl - shadowPnl (positive means trader outperformed shadow/saved capital)
  verdict: "ProtectiveExit" | "EarlyExit" | "Disciplined";
  verdictLabelVi: string;
  verdictLabelEn: string;
  explanationVi: string;
  explanationEn: string;
  hitBarTimestamp?: number;
  maxFavorablePrice: number;
  maxAdversePrice: number;
  pipsDifference: number;
};

/**
 * Calculates theoretical PnL given an exit price, preserving exact volume and tick value.
 */
export function estimatePnlAtPrice(trade: Mt5HistoryTrade, targetPrice: number): number {
  const actualProfit = trade.profit ?? 0;
  const actualDelta = Math.abs(trade.closePrice - trade.openPrice);

  let pnlPerUnit: number;
  if (actualDelta > 0.0001 && Math.abs(actualProfit) > 0.01) {
    pnlPerUnit = Math.abs(actualProfit) / actualDelta;
  } else {
    // Fallback formula by asset class
    const sym = (trade.symbol || "").toUpperCase();
    const vol = trade.volume || 0.1;
    if (sym.includes("XAU") || sym.includes("GOLD")) {
      pnlPerUnit = vol * 100; // 1 lot Gold = 100 oz ($100 per $1 move)
    } else if (sym.includes("BTC")) {
      pnlPerUnit = vol * 1;
    } else if (sym.includes("JPY")) {
      pnlPerUnit = (vol * 100000) / (trade.openPrice || 150);
    } else {
      pnlPerUnit = vol * 100000; // Standard FX pair
    }
  }

  const priceDiff = trade.type === "BUY"
    ? targetPrice - trade.openPrice
    : trade.openPrice - targetPrice;

  return Number((priceDiff * pnlPerUnit).toFixed(2));
}

/**
 * Evaluates what actually happened on the market after the trader exited.
 * Replays subsequent market candlestick bars to check if price hit SL or TP first.
 */
export function evaluateMarketCounterfactual(
  trade: Mt5HistoryTrade,
  bars: OhlcBar[],
  closeTsUtcMs?: number,
  openTsUtcMs?: number
): MarketCounterfactualOutcome {
  const openPrice = trade.openPrice;
  const closePrice = trade.closePrice;
  const sl = trade.sl && trade.sl > 0 ? trade.sl : undefined;
  const tp = trade.tp && trade.tp > 0 ? trade.tp : undefined;
  const costs = (trade.swap || 0) + (trade.commission || 0);
  const actualPnl = Number(((trade.profit || 0) + costs).toFixed(2));

  const sym = (trade.symbol || "").toUpperCase();
  let pipSize = 0.0001;
  if (sym.includes("JPY")) pipSize = 0.01;
  else if (sym.includes("XAU") || sym.includes("GOLD")) pipSize = 0.1;
  else if (sym.includes("BTC") || sym.includes("ETH") || sym.includes("US30") || sym.includes("NAS")) pipSize = 1.0;

  // If trade has no SL or TP defined, or no price action bars
  if (!bars || bars.length === 0 || (!sl && !tp)) {
    const missingStops = !sl && !tp;
    return {
      outcome: "NEITHER_HIT",
      shadowExitPrice: closePrice,
      shadowPnl: actualPnl,
      deltaPnl: 0,
      verdict: "Disciplined",
      verdictLabelVi: "Tuân thủ kế hoạch",
      verdictLabelEn: "Disciplined",
      explanationVi: missingStops
        ? "Chưa đặt cắt lỗ hoặc chốt lời."
        : "Thiếu dữ liệu nến sau khi đóng lệnh.",
      explanationEn: missingStops
        ? "No stop loss set."
        : "No post-exit candle data.",
      maxFavorablePrice: closePrice,
      maxAdversePrice: closePrice,
      pipsDifference: 0,
    };
  }

  // Already-closed-at-SL / Already-closed-at-TP guard:
  // If the trade already closed at (or past) its predefined SL or TP with normal slippage/spread tolerance,
  // post-exit market replay must classify it as Disciplined with 0 delta instead of re-triggering SL/TP on exit bars.
  if (sl !== undefined) {
    const slTol = Math.max(pipSize * 3, Math.abs(openPrice - sl) * 0.05);
    const closedAtSl =
      trade.type === "BUY"
        ? (sl < openPrice && closePrice <= sl + slTol) || Math.abs(closePrice - sl) <= pipSize * 3
        : (sl > openPrice && closePrice >= sl - slTol) || Math.abs(closePrice - sl) <= pipSize * 3;
    if (closedAtSl) {
      return {
        outcome: "NEITHER_HIT",
        shadowExitPrice: closePrice,
        shadowPnl: actualPnl,
        deltaPnl: 0,
        verdict: "Disciplined",
        verdictLabelVi: "Tuân thủ kế hoạch",
        verdictLabelEn: "Disciplined Execution",
        explanationVi: "Lệnh khớp dừng lỗ (SL) đúng kế hoạch ban đầu.",
        explanationEn: "Trade closed at planned stop loss (SL) according to execution rules.",
        maxFavorablePrice: closePrice,
        maxAdversePrice: closePrice,
        pipsDifference: 0,
      };
    }
  }

  if (tp !== undefined) {
    const tpTol = Math.max(pipSize * 3, Math.abs(tp - openPrice) * 0.05);
    const closedAtTp =
      trade.type === "BUY"
        ? (tp > openPrice && closePrice >= tp - tpTol) || Math.abs(closePrice - tp) <= pipSize * 3
        : (tp < openPrice && closePrice <= tp + tpTol) || Math.abs(closePrice - tp) <= pipSize * 3;
    if (closedAtTp) {
      return {
        outcome: "NEITHER_HIT",
        shadowExitPrice: closePrice,
        shadowPnl: actualPnl,
        deltaPnl: 0,
        verdict: "Disciplined",
        verdictLabelVi: "Tuân thủ kế hoạch",
        verdictLabelEn: "Disciplined Execution",
        explanationVi: "Lệnh chốt lời (TP) đầy đủ đúng mục tiêu ban đầu.",
        explanationEn: "Trade closed at planned take profit (TP) target according to plan.",
        maxFavorablePrice: closePrice,
        maxAdversePrice: closePrice,
        pipsDifference: 0,
      };
    }
  }

  // Filter bars occurring AT or AFTER trade close
  const cutoffMs = closeTsUtcMs ?? (trade.closeTime ? new Date(trade.closeTime).getTime() : 0);
  const openMs = openTsUtcMs ?? (trade.openTime ? new Date(trade.openTime).getTime() : 0);
  // Give a 15-minute tolerance buffer so the candle enclosing the exit is inspected
  let postExitBars = cutoffMs > 0
    ? bars.filter((b) => b.timestamp >= cutoffMs - 15 * 60 * 1000)
    : bars;

  if (openMs > 0 && cutoffMs > openMs && postExitBars.length > 1 && postExitBars[0]!.timestamp < openMs) {
    const fromOpenBars = postExitBars.filter((b) => b.timestamp >= openMs);
    if (fromOpenBars.length > 0) {
      postExitBars = fromOpenBars;
    }
  }

  const candidateBars = postExitBars.length > 0 ? postExitBars : bars;

  let maxFavorablePrice = closePrice;
  let maxAdversePrice = closePrice;
  let outcome: CounterfactualOutcomeType = "NEITHER_HIT";
  let hitBarTimestamp: number | undefined = undefined;
  let shadowExitPrice = closePrice;

  for (const bar of candidateBars) {
    if (trade.type === "BUY") {
      if (bar.high > maxFavorablePrice) maxFavorablePrice = bar.high;
      if (bar.low < maxAdversePrice) maxAdversePrice = bar.low;

      const hitSl = sl !== undefined && bar.low <= sl;
      const hitTp = tp !== undefined && bar.high >= tp;

      if (hitSl && hitTp) {
        // Single-bar ambiguity: whichever level was closer to bar.open was reached first
        const distSl = Math.abs(bar.open - sl);
        const distTp = Math.abs(bar.open - tp);
        if (distTp <= distSl) {
          outcome = "HIT_TP_FIRST";
          shadowExitPrice = tp;
        } else {
          outcome = "HIT_SL_FIRST";
          shadowExitPrice = sl;
        }
        hitBarTimestamp = bar.timestamp;
        break;
      } else if (hitSl) {
        outcome = "HIT_SL_FIRST";
        shadowExitPrice = sl!;
        hitBarTimestamp = bar.timestamp;
        break;
      } else if (hitTp) {
        outcome = "HIT_TP_FIRST";
        shadowExitPrice = tp!;
        hitBarTimestamp = bar.timestamp;
        break;
      }
    } else {
      // SELL trade
      if (bar.low < maxFavorablePrice) maxFavorablePrice = bar.low;
      if (bar.high > maxAdversePrice) maxAdversePrice = bar.high;

      const hitSl = sl !== undefined && bar.high >= sl;
      const hitTp = tp !== undefined && bar.low <= tp;

      if (hitSl && hitTp) {
        const distSl = Math.abs(bar.open - sl);
        const distTp = Math.abs(bar.open - tp);
        if (distTp <= distSl) {
          outcome = "HIT_TP_FIRST";
          shadowExitPrice = tp;
        } else {
          outcome = "HIT_SL_FIRST";
          shadowExitPrice = sl;
        }
        hitBarTimestamp = bar.timestamp;
        break;
      } else if (hitSl) {
        outcome = "HIT_SL_FIRST";
        shadowExitPrice = sl!;
        hitBarTimestamp = bar.timestamp;
        break;
      } else if (hitTp) {
        outcome = "HIT_TP_FIRST";
        shadowExitPrice = tp!;
        hitBarTimestamp = bar.timestamp;
        break;
      }
    }
  }

  // Calculate Shadow PnL according to market reality (matching net actualPnl with swap + commission)
  let shadowPnl = actualPnl;
  let verdict: MarketCounterfactualOutcome["verdict"] = "Disciplined";
  let verdictLabelVi = "Tuân thủ kỷ luật";
  let verdictLabelEn = "Disciplined Execution";
  let explanationVi = "Lệnh khớp đúng kế hoạch hoặc đóng sát giá mục tiêu.";
  let explanationEn = "Trade executed according to plan or exited near target.";

  if (outcome === "HIT_SL_FIRST") {
    const candidateShadowPnl = Number((estimatePnlAtPrice(trade, shadowExitPrice) + costs).toFixed(2));
    if (actualPnl > candidateShadowPnl + 0.05) {
      shadowPnl = candidateShadowPnl;
      verdict = "ProtectiveExit";
      verdictLabelVi = "Chốt Bảo Toàn Vốn (Tránh Dính SL)";
      verdictLabelEn = "Protective Exit (Saved From SL)";
      const savedAmount = Number((actualPnl - shadowPnl).toFixed(2));
      explanationVi = `Thực tế sau khi bạn đóng lệnh, thị trường đã đảo chiều và chạm SL ${shadowExitPrice}. Quyết định thoát lệnh của bạn đã bảo toàn vốn và cứu tài khoản khỏi khoản lỗ $${Math.abs(shadowPnl).toFixed(2)} (vượt trội hơn Shadow +$${savedAmount.toFixed(2)}).`;
      explanationEn = `After you exited, price reversed and triggered SL at ${shadowExitPrice}. Your manual exit preserved capital and saved the account from a -$${Math.abs(shadowPnl).toFixed(2)} loss (Outperformed Shadow by +$${savedAmount.toFixed(2)}).`;
    } else {
      outcome = "NEITHER_HIT";
      shadowExitPrice = closePrice;
      shadowPnl = actualPnl;
      hitBarTimestamp = undefined;
    }
  } else if (outcome === "HIT_TP_FIRST") {
    const candidateShadowPnl = Number((estimatePnlAtPrice(trade, shadowExitPrice) + costs).toFixed(2));
    if (candidateShadowPnl > actualPnl + 0.05) {
      shadowPnl = candidateShadowPnl;
      verdict = "EarlyExit";
      verdictLabelVi = "Chốt Non (Bỏ Lỡ TP)";
      verdictLabelEn = "Early Exit (Missed TP)";
      const missedAmount = Number((shadowPnl - actualPnl).toFixed(2));
      explanationVi = `Thực tế sau khi bạn đóng lệnh, thị trường đã tiếp tục đi đúng hướng và chạm TP ${shadowExitPrice}. Giữ vị thế theo kỷ luật ban đầu sẽ mang lại thêm +$${missedAmount.toFixed(2)}.`;
      explanationEn = `After you exited, price continued in trade direction and triggered full TP at ${shadowExitPrice}. Holding position would have captured an additional +$${missedAmount.toFixed(2)}.`;
    } else {
      outcome = "NEITHER_HIT";
      shadowExitPrice = closePrice;
      shadowPnl = actualPnl;
      hitBarTimestamp = undefined;
    }
  } else {
    // Neither hit: check if trade closed near TP or near SL
    shadowExitPrice = closePrice;
    shadowPnl = actualPnl;
  }

  // Pip delta calculation
  const actualDiff = trade.type === "BUY" ? closePrice - openPrice : openPrice - closePrice;
  const shadowDiff = trade.type === "BUY" ? shadowExitPrice - openPrice : openPrice - shadowExitPrice;
  const pipsDifference = Number(((actualDiff - shadowDiff) / pipSize).toFixed(1));

  const deltaPnl = Number((actualPnl - shadowPnl).toFixed(2));

  return {
    outcome,
    shadowExitPrice,
    shadowPnl,
    deltaPnl,
    verdict,
    verdictLabelVi,
    verdictLabelEn,
    explanationVi,
    explanationEn,
    hitBarTimestamp,
    maxFavorablePrice,
    maxAdversePrice,
    pipsDifference,
  };
}
