use super::backtest::run_pa_backtest;
use super::indicators::round_dec;
use super::types::{ExecModel, PaBacktestConfig, PaBacktestTradeOut, PaBar};
use serde::Serialize;
use std::collections::HashSet;

pub const ALL_PA_SETUPS: [&str; 6] = [
    "trend_pullback",
    "breakout_retest",
    "liquidity_sweep_reversal",
    "range_fade",
    "false_breakout",
    "smc_a_sequence",
];

pub const ALL_VALIDATION_SESSIONS: [&str; 4] = ["asia", "london", "ny", "off"];

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WalkForwardWindow {
    pub index: usize,
    pub train_start: usize,
    pub train_end: usize,
    pub test_start: usize,
    pub test_end: usize,
}

#[derive(Clone)]
pub struct ValidationConfig {
    pub source: String,
    pub symbol: String,
    pub timeframe: String,
    pub htf_timeframe: String,
    pub train_bars: usize,
    pub test_bars: usize,
    pub step_bars: usize,
    pub min_bars: usize,
    pub commission_per_lot: f64,
    pub swap_per_bar: f64,
    pub backtest: PaBacktestConfig,
}

impl ValidationConfig {
    pub fn default_for_source(source: &str, symbol: &str, timeframe: &str) -> Self {
        Self {
            source: source.trim().to_ascii_lowercase(),
            symbol: symbol.trim().to_ascii_uppercase(),
            timeframe: timeframe.trim().to_ascii_lowercase(),
            htf_timeframe: String::new(),
            train_bars: 200,
            test_bars: 100,
            step_bars: 100,
            min_bars: 300,
            commission_per_lot: 0.0,
            swap_per_bar: 0.0,
            backtest: PaBacktestConfig {
                symbol_class: 1,
                decimals: 2,
                pip_size: 0.1,
                spread_points: 0.25,
                slippage_points: 0.10,
                initial_balance: 10_000.0,
                risk_percent: 0.5,
                exec_model: ExecModel::Confirmation,
                min_window_size: 20,
                max_trades: 0,
                max_pending_bars: 10,
                early_be_r: 1.2,
                require_killzone: false,
                ltf_swing_len: 5,
                is_intraday_tf: true,
                htf_tf_ms: 3_600_000.0,
            },
        }
    }
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ValidationWindowReport {
    pub window_index: usize,
    pub train_start: usize,
    pub train_end: usize,
    pub test_start: usize,
    pub test_end: usize,
    pub train_start_ts: f64,
    pub train_end_ts: f64,
    pub test_start_ts: f64,
    pub test_end_ts: f64,
    pub trades: usize,
    pub win_rate: f64,
    pub expectancy_r_gross: f64,
    pub expectancy_r_net: f64,
    pub profit_factor: f64,
    pub max_drawdown_usd: f64,
    pub max_drawdown_pct: f64,
    pub train_trades: usize,
    pub train_expectancy_r_net: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SetupValidationMetrics {
    pub setup: String,
    pub trades: usize,
    pub win_rate: f64,
    pub expectancy_r_gross: f64,
    pub expectancy_r_net: f64,
    pub profit_factor: f64,
    pub max_drawdown_usd: f64,
    pub max_drawdown_pct: f64,
    pub avg_mae_r: f64,
    pub avg_mfe_r: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionBreakdownRow {
    pub session: String,
    pub trades: usize,
    pub win_rate: f64,
    pub expectancy_r_gross: f64,
    pub expectancy_r_net: f64,
    pub profit_factor: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct StrategyValidationReport {
    pub status: String,
    pub reason: Option<String>,
    pub source: String,
    pub symbol: String,
    pub timeframe: String,
    pub htf_timeframe: String,
    pub total_bars: usize,
    pub min_bars_required: usize,
    pub train_bars: usize,
    pub test_bars: usize,
    pub step_bars: usize,
    pub spread_points: f64,
    pub slippage_points: f64,
    pub commission_per_lot: f64,
    pub swap_per_bar: f64,
    pub total_trades: usize,
    pub overall_win_rate: f64,
    pub overall_expectancy_r_gross: f64,
    pub overall_expectancy_r_net: f64,
    pub overall_profit_factor: f64,
    pub overall_max_drawdown_usd: f64,
    pub overall_max_drawdown_pct: f64,
    pub windows: Vec<ValidationWindowReport>,
    pub setup_metrics: Vec<SetupValidationMetrics>,
    pub session_breakdown: Vec<SessionBreakdownRow>,
}

/// Build strictly non-overlapping train -> test walk-forward windows.
/// Guarantees `train_end <= test_start` and `test_end <= total_bars` for every window.
pub fn build_walk_forward_windows(
    total_bars: usize,
    train_bars: usize,
    test_bars: usize,
    step_bars: usize,
) -> Vec<WalkForwardWindow> {
    if train_bars == 0 || test_bars == 0 || step_bars == 0 {
        return Vec::new();
    }
    let span = match train_bars.checked_add(test_bars) {
        Some(v) => v,
        None => return Vec::new(),
    };
    if total_bars < span {
        return Vec::new();
    }

    let mut windows = Vec::new();
    let mut start = 0usize;
    let mut idx = 0usize;
    while let Some(test_end) = start.checked_add(span) {
        if test_end > total_bars {
            break;
        }
        let train_end = start + train_bars;
        windows.push(WalkForwardWindow {
            index: idx,
            train_start: start,
            train_end,
            test_start: train_end,
            test_end,
        });
        idx += 1;
        match start.checked_add(step_bars) {
            Some(next) => start = next,
            None => break,
        }
    }
    windows
}

/// Return net R after deducting round-trip commission (per lot) and swap (per lot per bar held).
/// Safely returns gross `trade.pnl_r` when `risk_usd <= 0.0` or non-finite.
pub fn adjusted_trade_r(
    trade: &PaBacktestTradeOut,
    commission_per_lot: f64,
    swap_per_bar: f64,
) -> f64 {
    if !trade.risk_usd.is_finite() || trade.risk_usd <= 0.0 {
        return trade.pnl_r;
    }
    let lot = if trade.lot_size.is_finite() {
        trade.lot_size.max(0.0)
    } else {
        0.0
    };
    let comm = if commission_per_lot.is_finite() {
        commission_per_lot.max(0.0)
    } else {
        0.0
    };
    let swap = if swap_per_bar.is_finite() {
        swap_per_bar.max(0.0)
    } else {
        0.0
    };
    let total_cost_usd = comm * lot + swap * (trade.bars_held as f64) * lot;
    trade.pnl_r - (total_cost_usd / trade.risk_usd)
}

fn session_bucket_utc(ts_ms: f64) -> &'static str {
    let secs = (ts_ms / 1000.0).floor() as i64;
    let hour = secs.div_euclid(3600).rem_euclid(24);
    if hour < 7 {
        "asia"
    } else if hour < 12 {
        "london"
    } else if hour < 21 {
        "ny"
    } else {
        "off"
    }
}

fn is_valid_single_source(source: &str) -> bool {
    matches!(source, "gate" | "propr" | "mt5")
}

struct AggregatedMetrics {
    trades: usize,
    win_rate: f64,
    expectancy_r_gross: f64,
    expectancy_r_net: f64,
    profit_factor: f64,
    max_drawdown_usd: f64,
    max_drawdown_pct: f64,
    avg_mae_r: f64,
    avg_mfe_r: f64,
}

fn aggregate_trades(
    trades: &[&PaBacktestTradeOut],
    initial_balance: f64,
    commission_per_lot: f64,
    swap_per_bar: f64,
) -> AggregatedMetrics {
    let count = trades.len();
    if count == 0 {
        return AggregatedMetrics {
            trades: 0,
            win_rate: 0.0,
            expectancy_r_gross: 0.0,
            expectancy_r_net: 0.0,
            profit_factor: 0.0,
            max_drawdown_usd: 0.0,
            max_drawdown_pct: 0.0,
            avg_mae_r: 0.0,
            avg_mfe_r: 0.0,
        };
    }

    let mut wins = 0usize;
    let mut sum_gross_r = 0.0;
    let mut sum_net_r = 0.0;
    let mut gross_profit_usd = 0.0;
    let mut gross_loss_usd = 0.0;
    let mut sum_mae_r = 0.0;
    let mut sum_mfe_r = 0.0;

    let mut balance = initial_balance;
    let mut peak = initial_balance;
    let mut max_dd_usd = 0.0;
    let mut max_dd_pct = 0.0;

    for t in trades {
        let net_r = adjusted_trade_r(t, commission_per_lot, swap_per_bar);
        let net_usd = if t.risk_usd.is_finite() && t.risk_usd > 0.0 {
            net_r * t.risk_usd
        } else {
            t.pnl_usd
        };

        sum_gross_r += t.pnl_r;
        sum_net_r += net_r;
        sum_mae_r += t.mae_r;
        sum_mfe_r += t.mfe_r;

        if net_r > 0.0 {
            wins += 1;
        }
        if net_usd > 0.0 {
            gross_profit_usd += net_usd;
        } else if net_usd < 0.0 {
            gross_loss_usd += net_usd.abs();
        }

        balance += net_usd;
        if balance > peak {
            peak = balance;
        }
        let dd_usd = peak - balance;
        let dd_pct = if peak > 0.0 { (dd_usd / peak) * 100.0 } else { 0.0 };
        if dd_usd > max_dd_usd {
            max_dd_usd = dd_usd;
        }
        if dd_pct > max_dd_pct {
            max_dd_pct = dd_pct;
        }
    }

    let denom = count as f64;
    let profit_factor = if gross_loss_usd > 0.0 {
        round_dec(gross_profit_usd / gross_loss_usd, 2)
    } else if gross_profit_usd > 0.0 {
        999.0
    } else {
        0.0
    };

    AggregatedMetrics {
        trades: count,
        win_rate: round_dec((wins as f64 / denom) * 100.0, 2),
        expectancy_r_gross: round_dec(sum_gross_r / denom, 3),
        expectancy_r_net: round_dec(sum_net_r / denom, 3),
        profit_factor,
        max_drawdown_usd: round_dec(max_dd_usd, 2),
        max_drawdown_pct: round_dec(max_dd_pct, 2),
        avg_mae_r: round_dec(sum_mae_r / denom, 3),
        avg_mfe_r: round_dec(sum_mfe_r / denom, 3),
    }
}

fn empty_setup_metrics() -> Vec<SetupValidationMetrics> {
    ALL_PA_SETUPS
        .iter()
        .map(|s| SetupValidationMetrics {
            setup: (*s).to_string(),
            trades: 0,
            win_rate: 0.0,
            expectancy_r_gross: 0.0,
            expectancy_r_net: 0.0,
            profit_factor: 0.0,
            max_drawdown_usd: 0.0,
            max_drawdown_pct: 0.0,
            avg_mae_r: 0.0,
            avg_mfe_r: 0.0,
        })
        .collect()
}

fn empty_session_breakdown() -> Vec<SessionBreakdownRow> {
    ALL_VALIDATION_SESSIONS
        .iter()
        .map(|s| SessionBreakdownRow {
            session: (*s).to_string(),
            trades: 0,
            win_rate: 0.0,
            expectancy_r_gross: 0.0,
            expectancy_r_net: 0.0,
            profit_factor: 0.0,
        })
        .collect()
}

fn empty_report(
    status: &str,
    reason: Option<String>,
    source: String,
    total_bars: usize,
    min_bars_required: usize,
    cfg: &ValidationConfig,
) -> StrategyValidationReport {
    StrategyValidationReport {
        status: status.to_string(),
        reason,
        source,
        symbol: cfg.symbol.clone(),
        timeframe: cfg.timeframe.clone(),
        htf_timeframe: cfg.htf_timeframe.clone(),
        total_bars,
        min_bars_required,
        train_bars: cfg.train_bars,
        test_bars: cfg.test_bars,
        step_bars: cfg.step_bars,
        spread_points: cfg.backtest.spread_points,
        slippage_points: cfg.backtest.slippage_points,
        commission_per_lot: cfg.commission_per_lot,
        swap_per_bar: cfg.swap_per_bar,
        total_trades: 0,
        overall_win_rate: 0.0,
        overall_expectancy_r_gross: 0.0,
        overall_expectancy_r_net: 0.0,
        overall_profit_factor: 0.0,
        overall_max_drawdown_usd: 0.0,
        overall_max_drawdown_pct: 0.0,
        windows: Vec::new(),
        setup_metrics: empty_setup_metrics(),
        session_breakdown: empty_session_breakdown(),
    }
}

fn slice_htf_closed_before<'a>(htf_bars: &'a [PaBar], htf_tf_ms: f64, cutoff_ts: f64) -> &'a [PaBar] {
    if htf_bars.is_empty() {
        return &[];
    }
    let end = htf_bars.partition_point(|b| b.ts_ms + htf_tf_ms <= cutoff_ts);
    &htf_bars[..end]
}

/// Run an offline single-source, no-lookahead walk-forward strategy validation across all 6 PA setups.
pub fn run_strategy_validation(
    ltf_bars: &[PaBar],
    htf_bars: &[PaBar],
    cfg: &ValidationConfig,
    news_ms: &[f64],
) -> StrategyValidationReport {
    let source = cfg.source.trim().to_ascii_lowercase();
    let min_bars_required = cfg
        .min_bars
        .max(cfg.train_bars.saturating_add(cfg.test_bars));

    if !is_valid_single_source(&source) {
        return empty_report(
            "INVALID_SOURCE",
            Some(format!(
                "Invalid single source '{}'; expected one of: gate, propr, mt5",
                cfg.source
            )),
            source,
            ltf_bars.len(),
            min_bars_required,
            cfg,
        );
    }

    let windows = build_walk_forward_windows(
        ltf_bars.len(),
        cfg.train_bars,
        cfg.test_bars,
        cfg.step_bars,
    );
    if ltf_bars.len() < min_bars_required || windows.is_empty() {
        return empty_report(
            "INSUFFICIENT_DATA",
            Some(format!(
                "Source '{}' returned {} bars; minimum required is {} (train={}, test={})",
                source,
                ltf_bars.len(),
                min_bars_required,
                cfg.train_bars,
                cfg.test_bars
            )),
            source,
            ltf_bars.len(),
            min_bars_required,
            cfg,
        );
    }

    let init_bal = cfg.backtest.initial_balance;
    let htf_tf_ms = cfg.backtest.htf_tf_ms;
    let mut window_reports = Vec::with_capacity(windows.len());
    let mut all_oos_trades: Vec<PaBacktestTradeOut> = Vec::new();
    let mut seen_oos_trades: HashSet<(usize, &'static str, &'static str)> = HashSet::new();

    for w in &windows {
        let train_slice = &ltf_bars[w.train_start..w.train_end];
        let combined_slice = &ltf_bars[w.train_start..w.test_end];
        let train_start_ts = ltf_bars[w.train_start].ts_ms;
        let train_end_ts = ltf_bars[w.train_end - 1].ts_ms;
        let test_start_ts = ltf_bars[w.test_start].ts_ms;
        let test_end_ts = ltf_bars[w.test_end - 1].ts_ms;

        // Strictly isolate HTF bars closed at or before each window's end timestamp.
        let htf_train = slice_htf_closed_before(htf_bars, htf_tf_ms, train_end_ts);
        let htf_combined = slice_htf_closed_before(htf_bars, htf_tf_ms, test_end_ts);

        let mut train_cfg = cfg.backtest.clone();
        train_cfg.max_trades = 0;
        let train_res = run_pa_backtest(train_slice, htf_train, &train_cfg, news_ms);
        let train_refs: Vec<&PaBacktestTradeOut> = train_res.trades.iter().collect();
        let train_agg = aggregate_trades(
            &train_refs,
            init_bal,
            cfg.commission_per_lot,
            cfg.swap_per_bar,
        );

        // Warm up rolling indicators on [train_start, train_end), then only allow entries
        // starting at test_start (offset = train_end - train_start) through test_end - 1.
        let mut test_cfg = cfg.backtest.clone();
        test_cfg.min_window_size = w.test_start - w.train_start;
        test_cfg.max_trades = 0;
        let test_res = run_pa_backtest(combined_slice, htf_combined, &test_cfg, news_ms);

        let oos_trades: Vec<PaBacktestTradeOut> = test_res
            .trades
            .into_iter()
            .filter(|t| {
                let abs_entry = w.train_start + t.entry_index;
                abs_entry >= w.test_start && abs_entry < w.test_end
            })
            .map(|mut t| {
                t.entry_index += w.train_start;
                t.exit_index += w.train_start;
                t
            })
            .collect();

        let oos_refs: Vec<&PaBacktestTradeOut> = oos_trades.iter().collect();
        let oos_agg = aggregate_trades(
            &oos_refs,
            init_bal,
            cfg.commission_per_lot,
            cfg.swap_per_bar,
        );

        window_reports.push(ValidationWindowReport {
            window_index: w.index,
            train_start: w.train_start,
            train_end: w.train_end,
            test_start: w.test_start,
            test_end: w.test_end,
            train_start_ts,
            train_end_ts,
            test_start_ts,
            test_end_ts,
            trades: oos_agg.trades,
            win_rate: oos_agg.win_rate,
            expectancy_r_gross: oos_agg.expectancy_r_gross,
            expectancy_r_net: oos_agg.expectancy_r_net,
            profit_factor: oos_agg.profit_factor,
            max_drawdown_usd: oos_agg.max_drawdown_usd,
            max_drawdown_pct: oos_agg.max_drawdown_pct,
            train_trades: train_agg.trades,
            train_expectancy_r_net: train_agg.expectancy_r_net,
        });

        for t in oos_trades {
            if seen_oos_trades.insert((t.entry_index, t.setup, t.direction)) {
                all_oos_trades.push(t);
            }
        }
    }

    all_oos_trades.sort_by(|a, b| {
        a.entry_timestamp
            .total_cmp(&b.entry_timestamp)
            .then_with(|| a.entry_index.cmp(&b.entry_index))
    });

    let all_refs: Vec<&PaBacktestTradeOut> = all_oos_trades.iter().collect();
    let overall = aggregate_trades(&all_refs, init_bal, cfg.commission_per_lot, cfg.swap_per_bar);

    let setup_metrics = ALL_PA_SETUPS
        .iter()
        .map(|setup| {
            let matching: Vec<&PaBacktestTradeOut> = all_oos_trades
                .iter()
                .filter(|t| t.setup == *setup)
                .collect();
            let agg = aggregate_trades(
                &matching,
                init_bal,
                cfg.commission_per_lot,
                cfg.swap_per_bar,
            );
            SetupValidationMetrics {
                setup: (*setup).to_string(),
                trades: agg.trades,
                win_rate: agg.win_rate,
                expectancy_r_gross: agg.expectancy_r_gross,
                expectancy_r_net: agg.expectancy_r_net,
                profit_factor: agg.profit_factor,
                max_drawdown_usd: agg.max_drawdown_usd,
                max_drawdown_pct: agg.max_drawdown_pct,
                avg_mae_r: agg.avg_mae_r,
                avg_mfe_r: agg.avg_mfe_r,
            }
        })
        .collect();

    let session_breakdown = ALL_VALIDATION_SESSIONS
        .iter()
        .map(|sess| {
            let matching: Vec<&PaBacktestTradeOut> = all_oos_trades
                .iter()
                .filter(|t| session_bucket_utc(t.entry_timestamp) == *sess)
                .collect();
            let agg = aggregate_trades(
                &matching,
                init_bal,
                cfg.commission_per_lot,
                cfg.swap_per_bar,
            );
            SessionBreakdownRow {
                session: (*sess).to_string(),
                trades: agg.trades,
                win_rate: agg.win_rate,
                expectancy_r_gross: agg.expectancy_r_gross,
                expectancy_r_net: agg.expectancy_r_net,
                profit_factor: agg.profit_factor,
            }
        })
        .collect();

    StrategyValidationReport {
        status: "OK".to_string(),
        reason: None,
        source,
        symbol: cfg.symbol.clone(),
        timeframe: cfg.timeframe.clone(),
        htf_timeframe: cfg.htf_timeframe.clone(),
        total_bars: ltf_bars.len(),
        min_bars_required,
        train_bars: cfg.train_bars,
        test_bars: cfg.test_bars,
        step_bars: cfg.step_bars,
        spread_points: cfg.backtest.spread_points,
        slippage_points: cfg.backtest.slippage_points,
        commission_per_lot: cfg.commission_per_lot,
        swap_per_bar: cfg.swap_per_bar,
        total_trades: overall.trades,
        overall_win_rate: overall.win_rate,
        overall_expectancy_r_gross: overall.expectancy_r_gross,
        overall_expectancy_r_net: overall.expectancy_r_net,
        overall_profit_factor: overall.profit_factor,
        overall_max_drawdown_usd: overall.max_drawdown_usd,
        overall_max_drawdown_pct: overall.max_drawdown_pct,
        windows: window_reports,
        setup_metrics,
        session_breakdown,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn synthetic_bars(count: usize) -> Vec<PaBar> {
        let mut bars = Vec::with_capacity(count);
        let mut px = 2650.0;
        for i in 0..count {
            let wave = (i as f64 * 0.27).sin() * 4.5 + (i as f64 * 0.09).cos() * 3.1;
            let next = 2650.0 + wave;
            let open = px;
            let spread = 1.5;
            bars.push(PaBar {
                ts_ms: 1_788_246_000_000.0 + (i as f64) * 300_000.0,
                open,
                high: open.max(next) + spread,
                low: open.min(next) - spread,
                close: next,
                volume: 1000.0,
            });
            px = next;
        }
        bars
    }

    fn sample_trade(
        pnl_r: f64,
        risk_usd: f64,
        lot_size: f64,
        bars_held: usize,
    ) -> PaBacktestTradeOut {
        PaBacktestTradeOut {
            id: 1,
            setup: "trend_pullback",
            direction: "buy",
            entry_index: 210,
            entry_timestamp: 1_788_246_000_000.0,
            entry_price: 2650.0,
            stop_loss: 2640.0,
            take_profit1: 2670.0,
            take_profit2: 2680.0,
            planned_rr: 2.0,
            lot_size,
            risk_usd,
            exit_index: 210 + bars_held,
            exit_timestamp: 1_788_246_000_000.0 + (bars_held as f64) * 300_000.0,
            exit_price: 2670.0,
            exit_reason: "tp2_hit",
            tp1_hit: true,
            pnl_r,
            pnl_usd: pnl_r * risk_usd,
            mae_points: 2.0,
            mfe_points: 22.0,
            initial_risk_dist: 10.0,
            mae_r: 0.2,
            mfe_r: 2.2,
            entry_session: "london",
            balance_after: 10_000.0 + pnl_r * risk_usd,
            bars_held,
        }
    }

    #[test]
    fn walk_forward_windows_never_overlap_train_into_test() {
        let bars = synthetic_bars(600);
        let cfg = ValidationConfig::default_for_source("gate", "XAUUSD", "m5");
        let windows = build_walk_forward_windows(bars.len(), 200, 100, 100);
        assert!(!windows.is_empty());
        for w in &windows {
            assert!(w.train_end <= w.test_start);
            assert!(w.test_end <= bars.len());
        }
        let report = run_strategy_validation(&bars, &[], &cfg, &[]);
        assert_eq!(report.source, "gate");
        assert_eq!(report.status, "OK");
        assert_eq!(report.setup_metrics.len(), 6);
        assert_eq!(report.session_breakdown.len(), 4);
        assert_eq!(report.windows.len(), windows.len());
        let setup_names: Vec<&str> = report
            .setup_metrics
            .iter()
            .map(|s| s.setup.as_str())
            .collect();
        assert_eq!(setup_names, ALL_PA_SETUPS.to_vec());
        let session_names: Vec<&str> = report
            .session_breakdown
            .iter()
            .map(|s| s.session.as_str())
            .collect();
        assert_eq!(session_names, ALL_VALIDATION_SESSIONS.to_vec());
    }

    #[test]
    fn returns_insufficient_data_when_bars_below_minimum_window() {
        let bars = synthetic_bars(40);
        let cfg = ValidationConfig::default_for_source("propr", "XAUUSD", "m5");
        let report = run_strategy_validation(&bars, &[], &cfg, &[]);
        assert_eq!(report.status, "INSUFFICIENT_DATA");
        assert_eq!(report.source, "propr");
        assert!(report.windows.is_empty());
        assert_eq!(report.setup_metrics.len(), 6);
        assert_eq!(report.session_breakdown.len(), 4);
    }

    #[test]
    fn commission_and_swap_reduce_net_expectancy_r() {
        let t = sample_trade(2.0, 100.0, 1.0, 12); // +2R gross, 1 lot, 12 bars held
        let gross_r = adjusted_trade_r(&t, 0.0, 0.0);
        let net_r = adjusted_trade_r(&t, 7.0, 1.5); // $7 comm + $18 swap on $100 risk = -0.25R
        assert!((gross_r - 2.0).abs() < 1e-6);
        assert!((net_r - 1.75).abs() < 1e-6);

        let zero_risk = sample_trade(1.5, 0.0, 1.0, 10);
        assert!((adjusted_trade_r(&zero_risk, 7.0, 1.5) - 1.5).abs() < 1e-6);
    }

    #[test]
    fn walk_forward_handles_edge_window_params() {
        assert!(build_walk_forward_windows(500, 0, 100, 100).is_empty());
        assert!(build_walk_forward_windows(500, 200, 0, 100).is_empty());
        assert!(build_walk_forward_windows(500, 200, 100, 0).is_empty());
        assert!(build_walk_forward_windows(299, 200, 100, 100).is_empty());
        let exact = build_walk_forward_windows(300, 200, 100, 100);
        assert_eq!(exact.len(), 1);
        assert_eq!(exact[0].train_start, 0);
        assert_eq!(exact[0].train_end, 200);
        assert_eq!(exact[0].test_start, 200);
        assert_eq!(exact[0].test_end, 300);
    }

    #[test]
    fn rejects_mixed_or_empty_source_and_isolates_future_bars() {
        let mut bars = synthetic_bars(400);
        let bad_cfg = ValidationConfig::default_for_source("all", "XAUUSD", "m5");
        let bad_report = run_strategy_validation(&bars, &[], &bad_cfg, &[]);
        assert_eq!(bad_report.status, "INVALID_SOURCE");
        assert!(bad_report.windows.is_empty());

        let empty_cfg = ValidationConfig::default_for_source("", "XAUUSD", "m5");
        assert_eq!(
            run_strategy_validation(&bars, &[], &empty_cfg, &[]).status,
            "INVALID_SOURCE"
        );

        let cfg = ValidationConfig::default_for_source("gate", "XAUUSD", "m5");
        let before = run_strategy_validation(&bars, &[], &cfg, &[]);
        // Mutate bars strictly after window 0's test_end (300..400).
        for b in &mut bars[300..400] {
            b.open += 500.0;
            b.high += 500.0;
            b.low += 500.0;
            b.close += 500.0;
        }
        let after = run_strategy_validation(&bars, &[], &cfg, &[]);
        assert_eq!(before.windows[0], after.windows[0]);
    }

    #[test]
    fn overlapping_test_windows_deduplicate_global_oos_trades() {
        let mut bars = Vec::with_capacity(500);
        let mut px = 2650.0;
        for i in 0..500 {
            let trend = (i as f64) * 0.08;
            let wave = (i as f64 * 0.35).sin() * 6.0 + (i as f64 * 0.11).cos() * 4.0;
            let next = 2650.0 + trend + wave;
            let open = px;
            let wick = if i % 7 == 0 { 5.5 } else { 1.8 };
            bars.push(PaBar {
                ts_ms: 1_788_246_000_000.0 + (i as f64) * 300_000.0,
                open,
                high: open.max(next) + wick,
                low: open.min(next) - wick,
                close: next,
                volume: 1200.0,
            });
            px = next;
        }

        let mut cfg = ValidationConfig::default_for_source("gate", "XAUUSD", "m5");
        cfg.train_bars = 200;
        cfg.test_bars = 100;
        cfg.step_bars = 50;
        cfg.min_bars = 300;
        cfg.backtest.require_killzone = false;

        let report = run_strategy_validation(&bars, &[], &cfg, &[]);
        assert_eq!(report.status, "OK");
        assert!(report.windows.len() >= 4);
        assert!(report.windows[0].test_end > report.windows[1].test_start);

        let sum_window_trades: usize = report.windows.iter().map(|w| w.trades).sum();
        let sum_setup_trades: usize = report.setup_metrics.iter().map(|s| s.trades).sum();
        let sum_session_trades: usize = report.session_breakdown.iter().map(|s| s.trades).sum();

        assert_eq!(sum_setup_trades, report.total_trades);
        assert_eq!(sum_session_trades, report.total_trades);
        assert!(
            report.total_trades <= sum_window_trades,
            "deduplicated total ({}) must never exceed sum of window trades ({})",
            report.total_trades,
            sum_window_trades
        );

        // Also assert exact dedup behavior against duplicate global trade entries.
        let mut deduped = Vec::new();
        let mut seen: HashSet<(usize, &'static str, &'static str)> = HashSet::new();
        let t_a = sample_trade(1.5, 100.0, 1.0, 5); // entry_index=210, trend_pullback, buy
        let t_a_dup = sample_trade(1.5, 100.0, 1.0, 5); // identical global entry
        let mut t_b = sample_trade(2.0, 100.0, 1.0, 8);
        t_b.entry_index = 260;
        for t in [t_a, t_a_dup, t_b] {
            if seen.insert((t.entry_index, t.setup, t.direction)) {
                deduped.push(t);
            }
        }
        assert_eq!(deduped.len(), 2);
        // Ensure we actually had overlapping trades in the end-to-end synthetic run.
        if sum_window_trades > 0 {
            assert!(
                report.total_trades < sum_window_trades,
                "expected overlapping step=50/test=100 windows to deduplicate at least one trade (total={}, sum_windows={})",
                report.total_trades,
                sum_window_trades
            );
        }
    }
}
