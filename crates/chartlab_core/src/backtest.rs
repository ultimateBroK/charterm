use crate::fvg::detect_fvg;
use crate::types::{BacktestOptions, BacktestResult, Bar, EquityPoint, TradeRecord};

pub fn run_backtest(bars: &[Bar], options: &BacktestOptions) -> BacktestResult {
    let initial_balance = options.initial_balance;
    let risk_percent = options.risk_percent;
    let rr_ratio = options.rr_ratio;

    if bars.is_empty() {
        return BacktestResult {
            success: false,
            initial_balance,
            final_balance: initial_balance,
            net_profit: 0.0,
            net_profit_percent: 0.0,
            total_trades: 0,
            winning_trades: 0,
            losing_trades: 0,
            win_rate: 0.0,
            profit_factor: 0.0,
            max_drawdown_percent: 0.0,
            max_drawdown_dollars: 0.0,
            equity_curve: Vec::new(),
            trades: Vec::new(),
        };
    }

    let fvgs = detect_fvg(bars, false);
    // Index FVGs by bar index for O(1) lookup
    let mut fvg_map = std::collections::HashMap::new();
    for f in fvgs {
        fvg_map.insert(f.index, f);
    }

    let mut balance = initial_balance;
    let mut peak_balance = initial_balance;
    let mut max_drawdown_dollars = 0.0;
    let mut max_drawdown_pct = 0.0;

    let mut trades: Vec<TradeRecord> = Vec::new();
    let mut equity_curve = vec![EquityPoint {
        time: bars[0].get_time(0),
        equity: balance,
    }];

    let mut active_trades: Vec<TradeRecord> = Vec::new();

    for i in 0..bars.len() {
        let bar = &bars[i];
        let curr_high = bar.high;
        let curr_low = bar.low;
        let curr_close = bar.close;
        let bar_time = bar.get_time(i);

        // 1. Manage active trades
        let mut remaining_trades = Vec::new();
        for mut trade in active_trades {
            let mut closed = false;
            let mut pnl = 0.0;
            let mut exit_price = 0.0;
            let mut exit_reason = String::new();

            if trade.direction == "BUY" {
                if curr_low <= trade.sl {
                    exit_price = trade.sl;
                    pnl = -trade.risk_amount;
                    exit_reason = "SL_HIT".to_string();
                    closed = true;
                } else if curr_high >= trade.tp {
                    exit_price = trade.tp;
                    pnl = trade.risk_amount * trade.rr;
                    exit_reason = "TP_HIT".to_string();
                    closed = true;
                }
            } else {
                if curr_high >= trade.sl {
                    exit_price = trade.sl;
                    pnl = -trade.risk_amount;
                    exit_reason = "SL_HIT".to_string();
                    closed = true;
                } else if curr_low <= trade.tp {
                    exit_price = trade.tp;
                    pnl = trade.risk_amount * trade.rr;
                    exit_reason = "TP_HIT".to_string();
                    closed = true;
                }
            }

            if closed {
                balance += pnl;
                trade.exit_time = Some(bar_time);
                trade.exit_price = Some(exit_price);
                trade.exit_reason = Some(exit_reason);
                trade.pnl = Some((pnl * 100.0).round() / 100.0);
                trade.return_pct = Some(((pnl / initial_balance) * 10000.0).round() / 100.0);
                trades.push(trade);
            } else {
                remaining_trades.push(trade);
            }
        }
        active_trades = remaining_trades;

        // Drawdown tracking
        if balance > peak_balance {
            peak_balance = balance;
        }
        let dd_dollars = peak_balance - balance;
        let dd_pct = if peak_balance > 0.0 {
            (dd_dollars / peak_balance) * 100.0
        } else {
            0.0
        };
        if dd_dollars > max_drawdown_dollars {
            max_drawdown_dollars = dd_dollars;
        }
        if dd_pct > max_drawdown_pct {
            max_drawdown_pct = dd_pct;
        }

        // 2. Open new trade if no active trades
        if active_trades.is_empty() {
            if let Some(fvg_val) = fvg_map.get(&i) {
                let fvg_range = fvg_val.top - fvg_val.bottom;
                if fvg_range > 0.0 {
                    let risk_amt = balance * (risk_percent / 100.0);
                    if fvg_val.direction == crate::types::Direction::Bull {
                        let entry = curr_close;
                        let sl = fvg_val.bottom - (fvg_range * 0.2);
                        let risk = entry - sl;
                        if risk > 0.0 {
                            let tp = entry + (risk * rr_ratio);
                            active_trades.push(TradeRecord {
                                id: format!("trade-{}", trades.len() + 1),
                                direction: "BUY".to_string(),
                                entry_time: bar_time,
                                entry_price: entry,
                                sl,
                                tp,
                                rr: rr_ratio,
                                risk_amount: risk_amt,
                                setup: "Bullish FVG Pullback".to_string(),
                                exit_time: None,
                                exit_price: None,
                                exit_reason: None,
                                pnl: None,
                                return_pct: None,
                            });
                        }
                    } else {
                        let entry = curr_close;
                        let sl = fvg_val.top + (fvg_range * 0.2);
                        let risk = sl - entry;
                        if risk > 0.0 {
                            let tp = entry - (risk * rr_ratio);
                            active_trades.push(TradeRecord {
                                id: format!("trade-{}", trades.len() + 1),
                                direction: "SELL".to_string(),
                                entry_time: bar_time,
                                entry_price: entry,
                                sl,
                                tp,
                                rr: rr_ratio,
                                risk_amount: risk_amt,
                                setup: "Bearish FVG Rejection".to_string(),
                                exit_time: None,
                                exit_price: None,
                                exit_reason: None,
                                pnl: None,
                                return_pct: None,
                            });
                        }
                    }
                }
            }
        }

        if i % 5 == 0 || i == bars.len() - 1 {
            equity_curve.push(EquityPoint {
                time: bar_time,
                equity: (balance * 100.0).round() / 100.0,
            });
        }
    }

    let winning_trades = trades.iter().filter(|t| t.pnl.unwrap_or(0.0) > 0.0).count();
    let losing_trades = trades.iter().filter(|t| t.pnl.unwrap_or(0.0) <= 0.0).count();
    let total_trades = trades.len();
    let win_rate = if total_trades > 0 {
        (winning_trades as f64 / total_trades as f64) * 100.0
    } else {
        0.0
    };

    let gross_profit: f64 = trades
        .iter()
        .filter(|t| t.pnl.unwrap_or(0.0) > 0.0)
        .map(|t| t.pnl.unwrap_or(0.0))
        .sum();
    let gross_loss: f64 = trades
        .iter()
        .filter(|t| t.pnl.unwrap_or(0.0) <= 0.0)
        .map(|t| t.pnl.unwrap_or(0.0).abs())
        .sum();

    let profit_factor = if gross_loss > 0.0 {
        gross_profit / gross_loss
    } else if gross_profit > 0.0 {
        99.0
    } else {
        0.0
    };

    let net_profit = balance - initial_balance;
    let net_profit_percent = (net_profit / initial_balance) * 100.0;

    BacktestResult {
        success: true,
        initial_balance,
        final_balance: (balance * 100.0).round() / 100.0,
        net_profit: (net_profit * 100.0).round() / 100.0,
        net_profit_percent: (net_profit_percent * 100.0).round() / 100.0,
        total_trades,
        winning_trades,
        losing_trades,
        win_rate: (win_rate * 100.0).round() / 100.0,
        profit_factor: (profit_factor * 100.0).round() / 100.0,
        max_drawdown_percent: (max_drawdown_pct * 100.0).round() / 100.0,
        max_drawdown_dollars: (max_drawdown_dollars * 100.0).round() / 100.0,
        equity_curve,
        trades,
    }
}
