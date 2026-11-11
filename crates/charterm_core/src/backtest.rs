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
    // Index FVGs by activation index (f.index + 2) to eliminate lookahead bias.
    // An FVG formed across bars [i-1, i, i+1] is only confirmed when bar i+1 closes,
    // so it can only be activated and retested starting at bar i+2.
    let mut fvgs_by_activation: std::collections::HashMap<usize, Vec<crate::types::FvgItem>> =
        std::collections::HashMap::new();
    for f in fvgs {
        fvgs_by_activation.entry(f.index + 2).or_default().push(f);
    }
    let mut active_fvgs: Vec<crate::types::FvgItem> = Vec::new();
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
        let curr_open = bar.open;
        let curr_high = bar.high;
        let curr_low = bar.low;
        let bar_time = bar.get_time(i);

        // Activate newly confirmed FVGs at bar i (i >= fvg.index + 2)
        if let Some(new_fvgs) = fvgs_by_activation.remove(&i) {
            active_fvgs.extend(new_fvgs);
        }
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

        // 2. Open new trade on FVG retest if no active trades
        if active_trades.is_empty() {
            let mut triggered_index = None;
            for (idx, fvg_val) in active_fvgs.iter().enumerate() {
                let fvg_range = fvg_val.top - fvg_val.bottom;
                if fvg_range <= 0.0 {
                    continue;
                }
                if fvg_val.direction == crate::types::Direction::Bull {
                    let sl = fvg_val.bottom - (fvg_range * 0.2);
                    // Invalidate if price completely blew past SL without clean retest
                    if curr_low <= sl && curr_open <= sl {
                        triggered_index = Some((idx, false));
                        break;
                    }
                    // Retest: price pulled back to or inside FVG zone [bottom, top]
                    if curr_low <= fvg_val.top && curr_high >= fvg_val.bottom {
                        let entry = curr_open.min(fvg_val.top);
                        let risk = entry - sl;
                        if risk > 0.0 {
                            let risk_amt = balance * (risk_percent / 100.0);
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
                                setup: "Bullish FVG Retest".to_string(),
                                exit_time: None,
                                exit_price: None,
                                exit_reason: None,
                                pnl: None,
                                return_pct: None,
                            });
                            triggered_index = Some((idx, true));
                            break;
                        }
                    }
                } else {
                    let sl = fvg_val.top + (fvg_range * 0.2);
                    // Invalidate if price blew past SL
                    if curr_high >= sl && curr_open >= sl {
                        triggered_index = Some((idx, false));
                        break;
                    }
                    // Retest: price rose into FVG zone [bottom, top]
                    if curr_high >= fvg_val.bottom && curr_low <= fvg_val.top {
                        let entry = curr_open.max(fvg_val.bottom);
                        let risk = sl - entry;
                        if risk > 0.0 {
                            let risk_amt = balance * (risk_percent / 100.0);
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
                                setup: "Bearish FVG Retest".to_string(),
                                exit_time: None,
                                exit_price: None,
                                exit_reason: None,
                                pnl: None,
                                return_pct: None,
                            });
                            triggered_index = Some((idx, true));
                            break;
                        }
                    }
                }
            }
            if let Some((idx, _)) = triggered_index {
                active_fvgs.remove(idx);
            }
            // Prune stale FVGs older than 50 bars
            active_fvgs.retain(|f| i.saturating_sub(f.index) <= 50);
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
