use crate::ffi_binary::BAR_STRIDE;
use std::ffi::CString;
use std::os::raw::c_char;
use super::backtest::run_pa_backtest;
use super::candidates::evaluate_live_pa_signal;
use super::types::{ExecModel, PaBacktestConfig, PaBar, PaSetupType};

fn decode_pa_bars(ptr: *const f64, count: usize) -> Result<Vec<PaBar>, String> {
    if count == 0 {
        return Ok(Vec::new());
    }
    if ptr.is_null() {
        return Err("Null bars pointer".to_string());
    }
    let total = count.checked_mul(BAR_STRIDE).ok_or("Bar count overflow")?;
    let flat = unsafe { std::slice::from_raw_parts(ptr, total) };
    let mut out = Vec::with_capacity(count);
    for (idx, c) in flat.chunks_exact(BAR_STRIDE).enumerate() {
        if !c[1].is_finite() || !c[2].is_finite() || !c[3].is_finite() || !c[4].is_finite() {
            return Err(format!("Non-finite OHLC at bar {idx}"));
        }
        out.push(PaBar {
            ts_ms: if c[0].is_finite() { c[0] } else { idx as f64 },
            open: c[1],
            high: c[2],
            low: c[3],
            close: c[4],
            volume: if c[5].is_finite() { c[5] } else { 100.0 },
        });
    }
    Ok(out)
}

fn json_err_ptr(msg: &str) -> *mut c_char {
    let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
    CString::new(format!("{{\"error\":\"{escaped}\"}}"))
        .unwrap_or_default()
        .into_raw()
}

/// Scalar options buffer layout (`16` f64 values):
/// `[symbolClass, decimals, pipSize, spreadPoints, slippagePoints, initialBalance, riskPercent, execModelCode, minWindowSize, maxTrades, maxPendingBars, earlyBeR, requireKillzone, ltfSwingLen, isIntradayTf, htfTfMs]`
#[no_mangle]
pub unsafe extern "C" fn charterm_pa_backtest_binary(
    ltf_ptr: *const f64,
    ltf_count: usize,
    htf_ptr: *const f64,
    htf_count: usize,
    news_ptr: *const f64,
    news_count: usize,
    opts_ptr: *const f64,
    opts_len: usize,
) -> *mut c_char {
    if opts_ptr.is_null() || opts_len < 16 {
        return json_err_ptr("Missing PA backtest scalar options buffer");
    }
    if news_count > 0 && news_ptr.is_null() {
        return json_err_ptr("Null news timestamps pointer");
    }
    let opts = std::slice::from_raw_parts(opts_ptr, opts_len);
    let ltf = match decode_pa_bars(ltf_ptr, ltf_count) {
        Ok(b) => b,
        Err(e) => return json_err_ptr(&e),
    };
    let htf = match decode_pa_bars(htf_ptr, htf_count) {
        Ok(b) => b,
        Err(e) => return json_err_ptr(&e),
    };
    let mut news_ts = if news_count > 0 {
        std::slice::from_raw_parts(news_ptr, news_count)
            .iter()
            .copied()
            .filter(|v| v.is_finite())
            .collect::<Vec<_>>()
    } else {
        Vec::new()
    };
    news_ts.sort_by(|a, b| a.total_cmp(b));

    let clean_pos = |v: f64, default: f64| -> f64 {
        if v.is_finite() && v > 0.0 { v } else { default }
    };
    let clean_nonneg = |v: f64, default: f64| -> f64 {
        if v.is_finite() && v >= 0.0 { v } else { default }
    };

    let cfg = PaBacktestConfig {
        symbol_class: if opts[0].is_finite() && opts[0] >= 0.0 { opts[0] as u32 } else { 0 },
        decimals: if opts[1].is_finite() && opts[1] >= 0.0 { (opts[1] as u32).min(10) } else { 5 },
        pip_size: clean_pos(opts[2], 0.0001),
        spread_points: clean_nonneg(opts[3], 0.0),
        slippage_points: clean_nonneg(opts[4], 0.0),
        initial_balance: clean_pos(opts[5], 10_000.0),
        risk_percent: clean_pos(opts[6], 0.5),
        exec_model: match opts[7] as i32 {
            1 => ExecModel::Retest,
            2 => ExecModel::LimitCe,
            _ => ExecModel::Confirmation,
        },
        min_window_size: if opts[8].is_finite() { (opts[8].max(15.0)) as usize } else { 20 },
        max_trades: if opts[9].is_finite() && opts[9] > 0.0 { opts[9] as usize } else { 0 },
        max_pending_bars: if opts[10].is_finite() && opts[10] >= 0.0 { opts[10] as usize } else { 10 },
        early_be_r: clean_nonneg(opts[11], 0.0),
        require_killzone: opts[12].is_finite() && opts[12] >= 0.5,
        ltf_swing_len: if opts[13].is_finite() { (opts[13] as usize).clamp(2, 10) } else { 5 },
        is_intraday_tf: opts[14].is_finite() && opts[14] >= 0.5,
        htf_tf_ms: clean_pos(opts[15], 3_600_000.0),
    };

    let result = run_pa_backtest(&ltf, &htf, &cfg, &news_ts);
    match serde_json::to_string(&result) {
        Ok(s) => CString::new(s)
            .unwrap_or_else(|_| CString::new("{\"error\":\"Nul in JSON\"}").unwrap())
            .into_raw(),
        Err(e) => json_err_ptr(&format!("Serialize PA backtest failed: {e}")),
    }
}

/// Scalar options buffer layout (`11` f64 values):
/// `[symbolClass, decimals, pipSize, accountBalance, riskPercent, execModelCode, ltfSwingLen, isIntradayTf, inKzFlag, hasNewsFlag, onlySetupCode]`
/// `onlySetupCode`: `-1` = all setups; `0..=5` = specific setup filter (`0=trend_pullback, 1=breakout_retest, 2=liquidity_sweep_reversal, 3=range_fade, 4=false_breakout, 5=smc_a_sequence`)
#[no_mangle]
pub unsafe extern "C" fn charterm_pa_signal_binary(
    ltf_ptr: *const f64,
    ltf_count: usize,
    htf_ptr: *const f64,
    htf_count: usize,
    opts_ptr: *const f64,
    opts_len: usize,
) -> *mut c_char {
    if opts_ptr.is_null() || opts_len < 11 {
        return json_err_ptr("Missing PA signal scalar options buffer");
    }
    let opts = std::slice::from_raw_parts(opts_ptr, opts_len);
    let ltf = match decode_pa_bars(ltf_ptr, ltf_count) {
        Ok(b) => b,
        Err(e) => return json_err_ptr(&e),
    };
    let htf = match decode_pa_bars(htf_ptr, htf_count) {
        Ok(b) => b,
        Err(e) => return json_err_ptr(&e),
    };

    let clean_pos = |v: f64, default: f64| -> f64 {
        if v.is_finite() && v > 0.0 { v } else { default }
    };

    let account_balance = clean_pos(opts[3], 10_000.0);
    let cfg = PaBacktestConfig {
        symbol_class: if opts[0].is_finite() && opts[0] >= 0.0 { opts[0] as u32 } else { 0 },
        decimals: if opts[1].is_finite() && opts[1] >= 0.0 { (opts[1] as u32).min(10) } else { 5 },
        pip_size: clean_pos(opts[2], 0.0001),
        spread_points: 0.0,
        slippage_points: 0.0,
        initial_balance: account_balance,
        risk_percent: clean_pos(opts[4], 0.5),
        exec_model: match opts[5] as i32 {
            1 => ExecModel::Retest,
            2 => ExecModel::LimitCe,
            _ => ExecModel::Confirmation,
        },
        min_window_size: 10,
        max_trades: 0,
        max_pending_bars: 10,
        early_be_r: 0.0,
        require_killzone: false,
        ltf_swing_len: if opts[6].is_finite() { (opts[6] as usize).clamp(2, 10) } else { 5 },
        is_intraday_tf: opts[7].is_finite() && opts[7] >= 0.5,
        htf_tf_ms: 14_400_000.0,
    };
    let in_kz = opts[8].is_finite() && opts[8] >= 0.5;
    let has_news = opts[9].is_finite() && opts[9] >= 0.5;
    let only_setup = match opts[10] as i32 {
        0 => Some(PaSetupType::TrendPullback),
        1 => Some(PaSetupType::BreakoutRetest),
        2 => Some(PaSetupType::LiquiditySweepReversal),
        3 => Some(PaSetupType::RangeFade),
        4 => Some(PaSetupType::FalseBreakout),
        5 => Some(PaSetupType::SmcASequence),
        _ => None,
    };

    let result = evaluate_live_pa_signal(&ltf, &htf, account_balance, &cfg, in_kz, has_news, only_setup);
    match serde_json::to_string(&result) {
        Ok(s) => CString::new(s)
            .unwrap_or_else(|_| CString::new("{\"error\":\"Nul in JSON\"}").unwrap())
            .into_raw(),
        Err(e) => json_err_ptr(&format!("Serialize PA signal failed: {e}")),
    }
}
