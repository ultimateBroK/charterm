use crate::market::instruments::{pair_info, resolve_symbol};
use crate::market::schedule::{normalize_timeframe, timeframe_ms};
use charterm_core::price_action::{ExecModel, PaBacktestConfig, PaSetupType};

pub fn default_swing_length(tf: &str) -> usize {
    match normalize_timeframe(tf).as_str() {
        "m1" | "m2" | "m3" | "m5" => 4,
        "m10" | "m15" | "m30" | "m45" | "h1" | "h2" | "h3" | "h4" | "h8" | "h12" => 5,
        _ => 4,
    }
}

pub fn default_htf_for(tf: &str) -> Option<&'static str> {
    match normalize_timeframe(tf).as_str() {
        "m1" | "m2" | "m3" | "m5" => Some("h1"),
        "m10" | "m15" | "m30" | "m45" => Some("h4"),
        "h1" | "h2" | "h3" => Some("h4"),
        "h4" | "h8" | "h12" => Some("d1"),
        _ => None,
    }
}

pub fn desk_analyze_lookback(tf: &str) -> i64 {
    match normalize_timeframe(tf).as_str() {
        "m1" => 3,
        "m2" | "m3" | "m5" => 7,
        "m10" | "m15" => 21,
        "m30" | "m45" => 35,
        "h1" => 70,
        "h2" | "h3" | "h4" => 120,
        "d1" => 365,
        _ => 90,
    }
}

pub fn parse_exec_model(raw: Option<&str>, fallback: ExecModel) -> ExecModel {
    match raw.map(str::trim).map(str::to_ascii_lowercase).as_deref() {
        Some("retest") => ExecModel::Retest,
        Some("limit_ce") => ExecModel::LimitCe,
        Some("confirmation") => ExecModel::Confirmation,
        _ => fallback,
    }
}

pub fn parse_setup_type(raw: Option<&str>) -> Option<PaSetupType> {
    match raw.map(str::trim).map(str::to_ascii_lowercase).as_deref() {
        Some("smc_a_sequence") => Some(PaSetupType::SmcASequence),
        Some("liquidity_sweep_reversal") => Some(PaSetupType::LiquiditySweepReversal),
        Some("trend_pullback") => Some(PaSetupType::TrendPullback),
        Some("false_breakout") => Some(PaSetupType::FalseBreakout),
        Some("breakout_retest") => Some(PaSetupType::BreakoutRetest),
        Some("range_fade") => Some(PaSetupType::RangeFade),
        _ => None,
    }
}

pub fn build_pa_config(
    raw_symbol: &str,
    ltf: &str,
    htf: &str,
    initial_balance: f64,
    risk_percent: f64,
    exec_model: ExecModel,
    require_killzone: bool,
) -> PaBacktestConfig {
    let symbol = resolve_symbol(raw_symbol).unwrap_or_else(|| "XAUUSD".to_string());
    let info = pair_info(&symbol);
    let (symbol_class, pip_size, spread_points, slippage_points) = if info.is_crypto {
        (3, 1.0, 5.0, 2.0)
    } else if symbol.starts_with("XAU") || symbol.starts_with("XAG") {
        (1, 0.1, 0.25, 0.10)
    } else if symbol.contains("JPY") {
        (2, 0.01, 0.015, 0.005)
    } else {
        (0, 0.0001, 0.00012, 0.00004)
    };
    let canon_ltf = normalize_timeframe(ltf);
    let is_intraday_tf = matches!(
        canon_ltf.as_str(),
        "m1" | "m2" | "m3" | "m5" | "m10" | "m15" | "m30" | "m45" | "h1"
    );

    PaBacktestConfig {
        symbol_class,
        decimals: info.decimals,
        pip_size,
        spread_points,
        slippage_points,
        initial_balance: initial_balance.clamp(100.0, 100_000_000.0),
        risk_percent: risk_percent.clamp(0.05, 5.0),
        exec_model,
        min_window_size: 25,
        max_trades: 100,
        max_pending_bars: 10,
        early_be_r: 0.75,
        require_killzone,
        ltf_swing_len: 3,
        is_intraday_tf,
        htf_tf_ms: timeframe_ms(&normalize_timeframe(htf)) as f64,
    }
}
