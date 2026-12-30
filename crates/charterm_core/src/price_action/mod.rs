//! Pure Price Action Signal Engine & Rolling No-Lookahead Backtester.
//! Reuses `crate::market_structure::analyze_ict_smc` cleanly in memory with zero JSON overhead per bar.

mod backtest;
mod candidates;
mod ffi;
mod indicators;
mod scoring;
mod types;
mod validation;

pub use backtest::run_pa_backtest;
pub use candidates::evaluate_live_pa_signal;
pub use ffi::{charterm_pa_backtest_binary, charterm_pa_signal_binary};
pub(crate) use indicators::{ny_total_minutes, round_dec};
pub use types::{
    ExecModel, PaBacktestConfig, PaBacktestResultOut, PaBacktestTradeOut, PaBar,
    PaCandidateSignalOut, PaEquityPointOut, PaGradeDistOut, PaSetupStatOut, PaSetupType,
    PaSingleSignalOut,
};
pub use validation::{
    adjusted_trade_r, build_walk_forward_windows, run_strategy_validation, SessionBreakdownRow,
    SetupValidationMetrics, StrategyValidationReport, ValidationConfig, ValidationWindowReport,
    WalkForwardWindow, ALL_PA_SETUPS, ALL_VALIDATION_SESSIONS,
};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runs_pa_backtest_on_synthetic_zigzag_without_panic() {
        let mut ltf = Vec::with_capacity(180);
        let mut px = 2650.0;
        for i in 0..180 {
            let wave = (i as f64 * 0.27).sin() * 4.5 + (i as f64 * 0.09).cos() * 3.1;
            let next = 2650.0 + wave;
            let o = px;
            let sp = 1.5;
            ltf.push(PaBar {
                ts_ms: 1_788_246_000_000.0 + (i as f64) * 900_000.0,
                open: o,
                high: o.max(next) + sp,
                low: o.min(next) - sp,
                close: next,
                volume: 1000.0,
            });
            px = next;
        }
        let cfg = PaBacktestConfig {
            symbol_class: 1,
            decimals: 2,
            pip_size: 0.1,
            spread_points: 0.3,
            slippage_points: 0.05,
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
            htf_tf_ms: 14_400_000.0,
        };
        let res = run_pa_backtest(&ltf, &[], &cfg, &[]);
        assert_eq!(res.total_candles, 180);

        // Extreme timestamp stress test (never overflows or panics)
        assert_eq!(indicators::vn_day_and_week(i64::MAX).1 >= 0, true);
        let _ = ny_total_minutes(i64::MAX);
        let _ = ny_total_minutes(i64::MIN);
    }
}
