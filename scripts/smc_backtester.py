"""
SMC Strategy Backtester using `smartmoneyconcepts`.
Simulates systematic entry on Fair Value Gaps (FVG) and Order Blocks (OB)
with custom Risk-Reward ratio, SL/TP rules, and generates detailed equity curves.
"""

import sys
import json
import numpy as np
import pandas as pd
from smartmoneyconcepts import smc


def run_smc_backtest(
    bars, initial_balance=10000.0, risk_percent=1.0, rr_ratio=2.5, swing_length=5
):
    if not bars or len(bars) < swing_length * 4:
        return {
            "error": "Insufficient bars data for backtesting (minimum 50 bars required)"
        }

    df = pd.DataFrame(bars)
    for col in ["open", "high", "low", "close"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    if "volume" not in df.columns:
        df["volume"] = 100

    swings = smc.swing_highs_lows(df, swing_length=swing_length)
    fvg_df = smc.fvg(df)
    ob_df = smc.ob(df, swings)
    bos_df = smc.bos_choch(df, swings)

    balance = initial_balance
    peak_balance = initial_balance
    max_drawdown_dollars = 0.0
    max_drawdown_pct = 0.0

    trades = []
    equity_curve = [{"time": bars[0].get("time", 0), "equity": balance}]

    active_trades = []

    for i in range(len(bars)):
        bar = bars[i]
        curr_high = float(bar["high"])
        curr_low = float(bar["low"])
        curr_close = float(bar["close"])
        bar_time = bar.get("time", i)

        # 1. Manage existing open trades
        remaining_trades = []
        for trade in active_trades:
            pnl = 0.0
            closed = False
            exit_price = 0.0
            exit_reason = ""

            if trade["direction"] == "BUY":
                if curr_low <= trade["sl"]:
                    exit_price = trade["sl"]
                    pnl = -trade["risk_amount"]
                    exit_reason = "SL_HIT"
                    closed = True
                elif curr_high >= trade["tp"]:
                    exit_price = trade["tp"]
                    pnl = trade["risk_amount"] * trade["rr"]
                    exit_reason = "TP_HIT"
                    closed = True
            else:  # SELL
                if curr_high >= trade["sl"]:
                    exit_price = trade["sl"]
                    pnl = -trade["risk_amount"]
                    exit_reason = "SL_HIT"
                    closed = True
                elif curr_low <= trade["tp"]:
                    exit_price = trade["tp"]
                    pnl = trade["risk_amount"] * trade["rr"]
                    exit_reason = "TP_HIT"
                    closed = True

            if closed:
                balance += pnl
                trade["exit_time"] = bar_time
                trade["exit_price"] = exit_price
                trade["exit_reason"] = exit_reason
                trade["pnl"] = round(pnl, 2)
                trade["return_pct"] = round((pnl / initial_balance) * 100, 2)
                trades.append(trade)
            else:
                remaining_trades.append(trade)

        active_trades = remaining_trades

        # Update drawdown
        if balance > peak_balance:
            peak_balance = balance
        dd_dollars = peak_balance - balance
        dd_pct = (dd_dollars / peak_balance) * 100 if peak_balance > 0 else 0
        if dd_dollars > max_drawdown_dollars:
            max_drawdown_dollars = dd_dollars
        if dd_pct > max_drawdown_pct:
            max_drawdown_pct = dd_pct

        # 2. Look for new signals on this bar if no active trade
        if len(active_trades) == 0:
            # Check FVG signal on current bar
            if "FVG" in fvg_df.columns:
                fvg_val = fvg_df.iloc[i].get("FVG")
                if pd.notna(fvg_val) and fvg_val != 0:
                    top = float(fvg_df.iloc[i].get("Top", 0))
                    bottom = float(fvg_df.iloc[i].get("Bottom", 0))
                    fvg_range = top - bottom

                    if fvg_range > 0:
                        risk_amt = balance * (risk_percent / 100.0)
                        if fvg_val == 1:  # Bullish FVG
                            entry = curr_close
                            sl = bottom - (fvg_range * 0.2)
                            risk = entry - sl
                            if risk > 0:
                                tp = entry + (risk * rr_ratio)
                                active_trades.append(
                                    {
                                        "id": f"trade-{len(trades) + 1}",
                                        "direction": "BUY",
                                        "entry_time": bar_time,
                                        "entry_price": entry,
                                        "sl": sl,
                                        "tp": tp,
                                        "rr": rr_ratio,
                                        "risk_amount": risk_amt,
                                        "setup": "Bullish FVG Pullback",
                                    }
                                )
                        elif fvg_val == -1:  # Bearish FVG
                            entry = curr_close
                            sl = top + (fvg_range * 0.2)
                            risk = sl - entry
                            if risk > 0:
                                tp = entry - (risk * rr_ratio)
                                active_trades.append(
                                    {
                                        "id": f"trade-{len(trades) + 1}",
                                        "direction": "SELL",
                                        "entry_time": bar_time,
                                        "entry_price": entry,
                                        "sl": sl,
                                        "tp": tp,
                                        "rr": rr_ratio,
                                        "risk_amount": risk_amt,
                                        "setup": "Bearish FVG Rejection",
                                    }
                                )

        if i % 5 == 0 or i == len(bars) - 1:
            equity_curve.append({"time": bar_time, "equity": round(balance, 2)})

    winning_trades = [t for t in trades if t["pnl"] > 0]
    losing_trades = [t for t in trades if t["pnl"] <= 0]
    total_trades = len(trades)
    win_rate = (len(winning_trades) / total_trades * 100) if total_trades > 0 else 0.0

    gross_profit = sum(t["pnl"] for t in winning_trades)
    gross_loss = abs(sum(t["pnl"] for t in losing_trades))
    profit_factor = (
        (gross_profit / gross_loss)
        if gross_loss > 0
        else (99.0 if gross_profit > 0 else 0.0)
    )

    net_profit = balance - initial_balance
    net_profit_pct = (net_profit / initial_balance) * 100

    return {
        "success": True,
        "initialBalance": initial_balance,
        "finalBalance": round(balance, 2),
        "netProfit": round(net_profit, 2),
        "netProfitPercent": round(net_profit_pct, 2),
        "totalTrades": total_trades,
        "winningTrades": len(winning_trades),
        "losingTrades": len(losing_trades),
        "winRate": round(win_rate, 2),
        "profitFactor": round(profit_factor, 2),
        "maxDrawdownPercent": round(max_drawdown_pct, 2),
        "maxDrawdownDollars": round(max_drawdown_dollars, 2),
        "equityCurve": equity_curve,
        "trades": trades[:50],  # Top 50 trade logs
    }


def main():
    try:
        raw_input = sys.stdin.read().strip()
        if not raw_input:
            print(json.dumps({"error": "No input JSON provided"}))
            return

        payload = json.loads(raw_input)
        bars = payload.get("bars", [])
        initial_bal = payload.get("initialBalance", 10000.0)
        risk_pct = payload.get("riskPercent", 1.0)
        rr = payload.get("rrRatio", 2.5)
        swing_len = payload.get("swingLength", 5)

        result = run_smc_backtest(
            bars,
            initial_balance=initial_bal,
            risk_percent=risk_pct,
            rr_ratio=rr,
            swing_length=swing_len,
        )
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}))


if __name__ == "__main__":
    main()
