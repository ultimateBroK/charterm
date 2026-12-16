use std::ffi::CString;
use std::os::raw::c_char;

use crate::types::{BacktestOptions, Bar};
use crate::{smc_backtest, smc_scan};

/// Number of `f64` lanes per bar in the packed binary buffer:
/// `[time, open, high, low, close, volume]`
pub const BAR_STRIDE: usize = 6;

fn json_error(msg: &str) -> *mut c_char {
    let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
    let err_json = format!("{{\"success\":false,\"error\":\"{}\"}}", escaped);
    CString::new(err_json).unwrap_or_default().into_raw()
}

pub fn decode_packed_bars(flat: &[f64]) -> Result<Vec<Bar>, String> {
    if flat.is_empty() || flat.len() % BAR_STRIDE != 0 {
        return Err("Invalid packed bar buffer length".to_string());
    }
    let count = flat.len() / BAR_STRIDE;
    let mut bars = Vec::with_capacity(count);
    for (idx, chunk) in flat.chunks_exact(BAR_STRIDE).enumerate() {
        let time = chunk[0];
        let open = chunk[1];
        let high = chunk[2];
        let low = chunk[3];
        let close = chunk[4];
        let volume = chunk[5];
        if !open.is_finite() || !high.is_finite() || !low.is_finite() || !close.is_finite() {
            return Err(format!("Bar {} contains non-finite OHLC value", idx));
        }
        let clean_time = if time.is_finite() { Some(time) } else { Some(idx as f64) };
        let clean_vol = if volume.is_finite() { Some(volume) } else { Some(100.0) };
        bars.push(Bar {
            time: clean_time,
            open,
            high,
            low,
            close,
            volume: clean_vol,
        });
    }
    Ok(bars)
}

#[no_mangle]
pub unsafe extern "C" fn charterm_smc_scan_binary(
    bars_ptr: *const f64,
    bar_count: usize,
    swing_length: usize,
) -> *mut c_char {
    if bars_ptr.is_null() || bar_count == 0 {
        return json_error("Empty or null binary bars buffer");
    }
    let total_f64 = match bar_count.checked_mul(BAR_STRIDE) {
        Some(n) => n,
        None => return json_error("Bar count overflow"),
    };
    let flat = std::slice::from_raw_parts(bars_ptr, total_f64);
    let bars = match decode_packed_bars(flat) {
        Ok(b) => b,
        Err(e) => return json_error(&e),
    };
    let swing = if swing_length == 0 { 5 } else { swing_length };
    let result = smc_scan(&bars, swing);
    match serde_json::to_string(&result) {
        Ok(json_str) => match CString::new(json_str) {
            Ok(c_str) => c_str.into_raw(),
            Err(_) => json_error("Nul byte in serialized output JSON"),
        },
        Err(e) => json_error(&format!("Serialization failed: {}", e)),
    }
}

#[no_mangle]
pub unsafe extern "C" fn charterm_smc_backtest_binary(
    bars_ptr: *const f64,
    bar_count: usize,
    initial_balance: f64,
    risk_percent: f64,
    rr_ratio: f64,
    swing_length: usize,
) -> *mut c_char {
    if bars_ptr.is_null() || bar_count == 0 {
        return json_error("Empty or null binary bars buffer");
    }
    let total_f64 = match bar_count.checked_mul(BAR_STRIDE) {
        Some(n) => n,
        None => return json_error("Bar count overflow"),
    };
    let flat = std::slice::from_raw_parts(bars_ptr, total_f64);
    let bars = match decode_packed_bars(flat) {
        Ok(b) => b,
        Err(e) => return json_error(&e),
    };
    let opts = BacktestOptions {
        initial_balance: if initial_balance.is_finite() && initial_balance > 0.0 {
            initial_balance
        } else {
            10_000.0
        },
        risk_percent: if risk_percent.is_finite() && risk_percent > 0.0 {
            risk_percent
        } else {
            1.0
        },
        rr_ratio: if rr_ratio.is_finite() && rr_ratio > 0.0 {
            rr_ratio
        } else {
            2.5
        },
        swing_length: if swing_length == 0 { 5 } else { swing_length },
    };
    let result = smc_backtest(&bars, &opts);
    match serde_json::to_string(&result) {
        Ok(json_str) => match CString::new(json_str) {
            Ok(c_str) => c_str.into_raw(),
            Err(_) => json_error("Nul byte in serialized output JSON"),
        },
        Err(e) => json_error(&format!("Serialization failed: {}", e)),
    }
}

#[no_mangle]
pub unsafe extern "C" fn charterm_forecast_binary(
    bars_ptr: *const f64,
    bar_count: usize,
    horizon: usize,
    lookback: usize,
    confidence_threshold: f64,
    swing_length: usize,
) -> *mut c_char {
    if bars_ptr.is_null() || bar_count == 0 {
        return json_error("Empty or null binary bars buffer");
    }
    let total_f64 = match bar_count.checked_mul(BAR_STRIDE) {
        Some(n) => n,
        None => return json_error("Bar count overflow"),
    };
    let flat = std::slice::from_raw_parts(bars_ptr, total_f64);
    let bars = match decode_packed_bars(flat) {
        Ok(b) => b,
        Err(e) => return json_error(&e),
    };
    let defaults = crate::forecast::ForecastConfig::default();
    let cfg = crate::forecast::ForecastConfig {
        horizon: if horizon == 0 { defaults.horizon } else { horizon },
        lookback: if lookback == 0 { defaults.lookback } else { lookback },
        confidence_threshold: if confidence_threshold.is_finite() && confidence_threshold > 0.0 {
            confidence_threshold
        } else {
            defaults.confidence_threshold
        },
        swing_length: if swing_length == 0 {
            defaults.swing_length
        } else {
            swing_length
        },
        cooldown_bars: defaults.cooldown_bars,
    };
    let result = crate::forecast::run_forecast(&bars, &cfg);
    match serde_json::to_string(&result) {
        Ok(json_str) => match CString::new(json_str) {
            Ok(c_str) => c_str.into_raw(),
            Err(_) => json_error("Nul byte in serialized output JSON"),
        },
        Err(e) => json_error(&format!("Serialization failed: {}", e)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::charterm_free_string;
    use std::ffi::CStr;

    fn make_packed_sine_bars(count: usize) -> Vec<f64> {
        let mut flat = Vec::with_capacity(count * BAR_STRIDE);
        for i in 0..count {
            let s = (i as f64 / 5.0).sin() * 0.0030;
            flat.push(1_700_000_000.0 + (i as f64) * 900.0);
            flat.push(1.0800 + s);
            flat.push(1.0820 + s);
            flat.push(1.0790 + s);
            flat.push(1.0810 + s);
            flat.push(150.0);
        }
        flat
    }

    #[test]
    fn binary_scan_matches_direct_smc_scan() {
        let flat = make_packed_sine_bars(60);
        let bars = decode_packed_bars(&flat).expect("valid bars");
        let expected = serde_json::to_string(&smc_scan(&bars, 5)).unwrap();

        let ptr = unsafe { charterm_smc_scan_binary(flat.as_ptr(), 60, 5) };
        assert!(!ptr.is_null());
        let actual = unsafe { CStr::from_ptr(ptr).to_str().unwrap().to_owned() };
        unsafe { charterm_free_string(ptr) };

        assert_eq!(actual, expected);
    }

    #[test]
    fn binary_backtest_matches_direct_smc_backtest() {
        let flat = make_packed_sine_bars(60);
        let bars = decode_packed_bars(&flat).expect("valid bars");
        let opts = BacktestOptions {
            initial_balance: 10_000.0,
            risk_percent: 1.0,
            rr_ratio: 2.0,
            swing_length: 5,
        };
        let expected = serde_json::to_string(&smc_backtest(&bars, &opts)).unwrap();

        let ptr = unsafe { charterm_smc_backtest_binary(flat.as_ptr(), 60, 10_000.0, 1.0, 2.0, 5) };
        assert!(!ptr.is_null());
        let actual = unsafe { CStr::from_ptr(ptr).to_str().unwrap().to_owned() };
        unsafe { charterm_free_string(ptr) };

        assert_eq!(actual, expected);
    }

    #[test]
    fn rejects_null_empty_and_non_finite_bars() {
        let null_ptr = unsafe { charterm_smc_scan_binary(std::ptr::null(), 10, 5) };
        let null_json = unsafe { CStr::from_ptr(null_ptr).to_str().unwrap().to_owned() };
        unsafe { charterm_free_string(null_ptr) };
        assert!(null_json.contains("\"success\":false"));

        let empty_ptr = unsafe { charterm_smc_scan_binary([0.0f64; 6].as_ptr(), 0, 5) };
        let empty_json = unsafe { CStr::from_ptr(empty_ptr).to_str().unwrap().to_owned() };
        unsafe { charterm_free_string(empty_ptr) };
        assert!(empty_json.contains("\"success\":false"));

        let bad_bar = [1_700_000_000.0, 1.0, f64::NAN, 0.9, 1.0, 100.0];
        let err = decode_packed_bars(&bad_bar).unwrap_err();
        assert!(err.contains("non-finite"));
    }

    #[test]
    fn binary_forecast_matches_direct_run_forecast() {
        let flat = make_packed_sine_bars(160);
        let bars = decode_packed_bars(&flat).expect("valid bars");
        let cfg = crate::forecast::ForecastConfig::default();
        let expected =
            serde_json::to_string(&crate::forecast::run_forecast(&bars, &cfg)).unwrap();

        let ptr = unsafe {
            charterm_forecast_binary(
                flat.as_ptr(),
                160,
                cfg.horizon,
                cfg.lookback,
                cfg.confidence_threshold,
                cfg.swing_length,
            )
        };
        assert!(!ptr.is_null());
        let actual = unsafe { CStr::from_ptr(ptr).to_str().unwrap().to_owned() };
        unsafe { charterm_free_string(ptr) };
        assert_eq!(actual, expected);
    }
}
