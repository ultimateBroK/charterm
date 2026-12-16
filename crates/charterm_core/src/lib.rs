pub mod backtest;
pub mod bos_choch;
pub mod correlation;
pub mod ffi_binary;
pub mod forecast;
pub mod fvg;
pub mod ict_smc;
pub mod liquidity;
pub mod orb_engine;
pub mod order_block;
pub mod overview_analytics;
pub mod portfolio_analytics;
pub mod price_action;
pub mod strategy_fingerprint;
pub mod support_resistance;
pub mod swing;
pub mod types;

use std::ffi::CString;
use std::os::raw::c_char;

use backtest::run_backtest;
use bos_choch::detect_bos_choch;
use fvg::detect_fvg;
use liquidity::detect_liquidity;
use order_block::detect_order_blocks;
use swing::detect_swings;
use types::{BacktestInput, BacktestOptions, BacktestResult, Bar, ScanInput, ScanResult};

/// Pure Rust SMC Scanner
pub fn smc_scan(bars: &[Bar], swing_length: usize) -> ScanResult {
    let fvg = detect_fvg(bars, false);
    let swings = detect_swings(bars, swing_length);
    let bos_choch = detect_bos_choch(bars, &swings, true);
    let order_blocks = detect_order_blocks(bars, &swings, false);
    let liquidity = detect_liquidity(bars, &swings, 0.01);

    ScanResult {
        success: true,
        total_bars: bars.len(),
        fvg,
        order_blocks,
        bos_choch,
        liquidity,
    }
}

/// Pure Rust SMC Backtester
pub fn smc_backtest(bars: &[Bar], options: &BacktestOptions) -> BacktestResult {
    run_backtest(bars, options)
}

// ============================================================================
// Bun FFI C ABI Exports
// ============================================================================

fn json_error(msg: &str) -> *mut c_char {
    let escaped = msg.replace('\\', "\\\\").replace('"', "\\\"");
    let err_json = format!("{{\"success\":false,\"error\":\"{}\"}}", escaped);
    CString::new(err_json).unwrap_or_default().into_raw()
}

/// Executes SMC scan on JSON input: `{ "bars": [...], "swing_length": 5 }` or raw bars array `[...]`
/// Returns a heap-allocated C string containing JSON output. Must be freed with `charterm_free_string`.
#[no_mangle]
pub unsafe extern "C" fn charterm_smc_scan(input_ptr: *const u8, input_len: usize) -> *mut c_char {
    if input_ptr.is_null() || input_len == 0 {
        return json_error("Empty or null input buffer");
    }

    let slice = std::slice::from_raw_parts(input_ptr, input_len);

    // Try parsing as ScanInput object first
    let (bars, swing_length) = if let Ok(parsed) = serde_json::from_slice::<ScanInput>(slice) {
        (parsed.bars, parsed.swing_length)
    } else if let Ok(bars) = serde_json::from_slice::<Vec<Bar>>(slice) {
        (bars, 5)
    } else {
        return json_error("Failed to parse bars JSON input");
    };

    let result = smc_scan(&bars, swing_length);
    match serde_json::to_string(&result) {
        Ok(json_str) => match CString::new(json_str) {
            Ok(c_str) => c_str.into_raw(),
            Err(_) => json_error("Nul byte in serialized output JSON"),
        },
        Err(e) => json_error(&format!("Serialization failed: {}", e)),
    }
}

/// Executes SMC backtest on JSON input: `{ "bars": [...], "initialBalance": 10000, ... }`
/// Returns a heap-allocated C string containing JSON output. Must be freed with `charterm_free_string`.
#[no_mangle]
pub unsafe extern "C" fn charterm_smc_backtest(input_ptr: *const u8, input_len: usize) -> *mut c_char {
    if input_ptr.is_null() || input_len == 0 {
        return json_error("Empty or null input buffer");
    }

    let slice = std::slice::from_raw_parts(input_ptr, input_len);

    let (bars, options) = if let Ok(parsed) = serde_json::from_slice::<BacktestInput>(slice) {
        (parsed.bars, parsed.options)
    } else if let Ok(bars) = serde_json::from_slice::<Vec<Bar>>(slice) {
        (bars, BacktestOptions::default())
    } else {
        return json_error("Failed to parse backtest JSON input");
    };

    let result = smc_backtest(&bars, &options);
    match serde_json::to_string(&result) {
        Ok(json_str) => match CString::new(json_str) {
            Ok(c_str) => c_str.into_raw(),
            Err(_) => json_error("Nul byte in serialized output JSON"),
        },
        Err(e) => json_error(&format!("Serialization failed: {}", e)),
    }
}

/// Frees a C string allocated by `charterm_smc_scan` or `charterm_smc_backtest`.
#[no_mangle]
pub unsafe extern "C" fn charterm_free_string(ptr: *mut c_char) {
    if !ptr.is_null() {
        drop(CString::from_raw(ptr));
    }
}

// ============================================================================
// WebAssembly Bindings (Optional)
// ============================================================================

#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_charterm_smc_scan(input_json: &str) -> String {
    if let Ok(parsed) = serde_json::from_str::<ScanInput>(input_json) {
        let res = smc_scan(&parsed.bars, parsed.swing_length);
        serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{}\"}}", e))
    } else if let Ok(bars) = serde_json::from_str::<Vec<Bar>>(input_json) {
        let res = smc_scan(&bars, 5);
        serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{}\"}}", e))
    } else {
        "{\"error\":\"Invalid JSON input\"}".to_string()
    }
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_charterm_smc_backtest(input_json: &str) -> String {
    if let Ok(parsed) = serde_json::from_str::<BacktestInput>(input_json) {
        let res = smc_backtest(&parsed.bars, &parsed.options);
        serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{}\"}}", e))
    } else if let Ok(bars) = serde_json::from_str::<Vec<Bar>>(input_json) {
        let res = smc_backtest(&bars, &BacktestOptions::default());
        serde_json::to_string(&res).unwrap_or_else(|e| format!("{{\"error\":\"{}\"}}", e))
    } else {
        "{\"error\":\"Invalid JSON input\"}".to_string()
    }
}
