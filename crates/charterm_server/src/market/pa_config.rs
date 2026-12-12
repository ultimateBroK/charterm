use crate::market::instruments::{pair_info, resolve_symbol, round_dec};
use crate::market::schedule::{normalize_timeframe, timeframe_ms};
use charterm_core::price_action::{ExecModel, PaBacktestConfig, PaSetupType};

pub fn default_swing_length(tf: &str) -> usize {
    match normalize_timeframe(tf).as_str() {
        "m1" | "m2" | "m3" | "m5" => 12,
        "m10" | "m15" | "m30" | "m45" => 8,
        "h1" | "h2" | "h3" => 10,
        "h4" | "h8" | "h12" => 8,
        "d1" | "w1" | "mn" => 5,
        _ => 8,
    }
}

pub fn default_htf_for(tf: &str) -> Option<&'static str> {
    match normalize_timeframe(tf).as_str() {
        "m1" | "m2" | "m3" => Some("m15"),
        "m5" | "m10" | "m15" => Some("h1"),
        "m30" | "m45" | "h1" | "h2" => Some("h4"),
        "h3" => Some("h12"),
        "h4" | "h8" | "h12" => Some("d1"),
        "d1" => Some("w1"),
        "w1" | "mn" => Some("mn"),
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
        "h8" | "h12" => 180,
        "d1" => 365,
        "w1" => 1095,
        "mn" => 2555,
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

pub fn setup_metadata(setup: &str) -> (&'static str, &'static str) {
    match setup {
        "trend_pullback" => ("Trend Pullback", "Hồi quy thuận xu hướng"),
        "breakout_retest" => ("Breakout Retest", "Phá vỡ & Retest"),
        "liquidity_sweep_reversal" => ("Liquidity Sweep Reversal", "Quét thanh khoản đảo chiều"),
        "range_fade" => ("Range Fade", "Đánh biên đi ngang"),
        "false_breakout" => ("False Breakout", "Phá vỡ giả"),
        "smc_a_sequence" => ("SMC A-Sequence", "Chuỗi A SMC chuẩn"),
        _ => ("No Qualified Setup", "Chưa có setup đạt chuẩn"),
    }
}

pub fn currencies_for_pair(symbol: &str) -> Vec<String> {
    let clean: String = symbol
        .trim()
        .to_ascii_uppercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect();
    if clean.starts_with("XAU")
        || clean.starts_with("XAG")
        || clean.starts_with("XPT")
        || clean.starts_with("XPD")
        || clean.starts_with("XTI")
        || clean.starts_with("XBR")
        || clean.starts_with("BTC")
        || clean.starts_with("ETH")
        || clean.starts_with("SOL")
        || clean.starts_with("XRP")
        || clean.starts_with("DOGE")
        || clean.contains("US30")
        || clean.contains("US500")
        || clean.contains("NAS100")
        || clean == "USIDX"
    {
        return vec!["USD".to_string()];
    }
    if clean.contains("GER40") || clean.contains("DAX") {
        return vec!["EUR".to_string()];
    }
    if clean.contains("UK100") {
        return vec!["GBP".to_string()];
    }
    if clean.contains("JPN225") || clean.contains("NIKKEI") {
        return vec!["JPY".to_string()];
    }
    if clean.len() >= 6 {
        return vec![clean[..3].to_string(), clean[3..6].to_string()];
    }
    vec!["USD".to_string()]
}

pub fn get_symbol_spec(symbol: &str) -> (u32, f64, f64, f64, f64, f64) {
    // Returns: (symbol_class, lot_multiplier, pip_size, pip_multiplier, spread_points, slippage_points)
    let sym = resolve_symbol(symbol).unwrap_or_else(|| "XAUUSD".to_string());
    if sym.starts_with("XAU") || sym.contains("GOLD") {
        return (1, 100.0, 0.1, 10.0, 0.25, 0.10);
    }
    if sym.starts_with("XAG") || sym.contains("SILVER") {
        return (0, 5000.0, 0.01, 100.0, 0.025, 0.01);
    }
    if sym.starts_with("BTC") {
        return (3, 1.0, 1.0, 1.0, 5.0, 2.0);
    }
    if sym.starts_with("ETH") {
        return (3, 1.0, 0.1, 10.0, 0.5, 0.2);
    }
    if sym.starts_with("SOL") {
        return (3, 1.0, 0.01, 100.0, 0.05, 0.02);
    }
    if sym.starts_with("XRP") || sym.starts_with("DOGE") {
        return (3, 1.0, 0.0001, 10_000.0, 0.001, 0.0005);
    }
    if matches!(
        sym.as_str(),
        "NAS100" | "US30" | "US500" | "GER40" | "UK100" | "JPN225" | "USIDX"
    ) {
        return (3, 1.0, 1.0, 1.0, 0.5, 0.2);
    }
    if sym.contains("JPY") {
        return (2, 100_000.0, 0.01, 100.0, 0.015, 0.005);
    }
    (0, 100_000.0, 0.0001, 10_000.0, 0.00015, 0.00004)
}

pub fn compute_risk_based_lot_size(
    symbol: &str,
    entry_price: f64,
    stop_loss: f64,
    risk_usd: f64,
) -> f64 {
    if !entry_price.is_finite()
        || !stop_loss.is_finite()
        || !risk_usd.is_finite()
        || entry_price <= 0.0
        || stop_loss <= 0.0
        || risk_usd <= 0.0
        || (entry_price - stop_loss).abs() < 1e-12
    {
        return 0.0;
    }
    let sym = resolve_symbol(symbol).unwrap_or_else(|| "XAUUSD".to_string());
    let (_, lot_mult, _, _, _, _) = get_symbol_spec(&sym);
    let price_dist = (entry_price - stop_loss).abs();
    let quote_per_usd = if sym.len() == 6 && !sym.ends_with("USD") && sym.ends_with("JPY") {
        entry_price.max(1.0)
    } else if sym.len() == 6 && sym.starts_with("USD") && !sym.ends_with("USD") {
        entry_price.max(0.01)
    } else {
        1.0
    };
    let loss_per_lot = (price_dist * lot_mult) / quote_per_usd;
    if !loss_per_lot.is_finite() || loss_per_lot <= 0.0 {
        return 0.0;
    }
    let raw_lot = risk_usd / loss_per_lot;
    let floored = ((raw_lot + 1e-9) * 100.0).floor() / 100.0;
    if floored >= 0.01 {
        round_dec(floored, 2)
    } else {
        0.0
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
    let (symbol_class, _, pip_size, _, spread_points, slippage_points) = get_symbol_spec(&symbol);
    let canon_ltf = normalize_timeframe(ltf);
    let is_intraday_tf = matches!(
        canon_ltf.as_str(),
        "m1" | "m2" | "m3" | "m5" | "m10" | "m15" | "m30" | "m45" | "h1" | "h2" | "h3" | "h4"
    );
    let ltf_swing_len = if matches!(
        canon_ltf.as_str(),
        "m1" | "m2" | "m3" | "m5" | "m10" | "m15" | "m30" | "m45" | "h1"
    ) {
        5
    } else {
        6
    };

    PaBacktestConfig {
        symbol_class,
        decimals: info.decimals,
        pip_size,
        spread_points,
        slippage_points,
        initial_balance: initial_balance.clamp(100.0, 100_000_000.0),
        risk_percent: risk_percent.clamp(0.05, 5.0),
        exec_model,
        min_window_size: 20,
        max_trades: 100,
        max_pending_bars: 10,
        early_be_r: 1.2,
        require_killzone,
        ltf_swing_len,
        is_intraday_tf,
        htf_tf_ms: timeframe_ms(&normalize_timeframe(htf)) as f64,
    }
}
