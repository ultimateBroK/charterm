use crate::http::guard::{encode_uri_component, write_secret_file_0600};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::Arc;
use tokio::sync::Semaphore;

pub const EMPTY_BODY_SHA512: &str =
    "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e";
const SNAPSHOT_CACHE_TTL_MS: i64 = 20_000;

#[rustfmt::skip]
const SHA512_K: [u64; 80] = [
    0x428a2f98d728ae22, 0x7137449123ef65cd, 0xb5c0fbcfec4d3b2f, 0xe9b5dba58189dbbc,
    0x3956c25bf348b538, 0x59f111f1b605d019, 0x923f82a4af194f9b, 0xab1c5ed5da6d8118,
    0xd807aa98a3030242, 0x12835b0145706fbe, 0x243185be4ee4b28c, 0x550c7dc3d5ffb4e2,
    0x72be5d74f27b896f, 0x80deb1fe3b1696b1, 0x9bdc06a725c71235, 0xc19bf174cf692694,
    0xe49b69c19ef14ad2, 0xefbe4786384f25e3, 0x0fc19dc68b8cd5b5, 0x240ca1cc77ac9c65,
    0x2de92c6f592b0275, 0x4a7484aa6ea6e483, 0x5cb0a9dcbd41fbd4, 0x76f988da831153b5,
    0x983e5152ee66dfab, 0xa831c66d2db43210, 0xb00327c898fb213f, 0xbf597fc7beef0ee4,
    0xc6e00bf33da88fc2, 0xd5a79147930aa725, 0x06ca6351e003826f, 0x142929670a0e6e70,
    0x27b70a8546d22ffc, 0x2e1b21385c26c926, 0x4d2c6dfc5ac42aed, 0x53380d139d95b3df,
    0x650a73548baf63de, 0x766a0abb3c77b2a8, 0x81c2c92e47edaee6, 0x92722c851482353b,
    0xa2bfe8a14cf10364, 0xa81a664bbc423001, 0xc24b8b70d0f89791, 0xc76c51a30654be30,
    0xd192e819d6ef5218, 0xd69906245565a910, 0xf40e35855771202a, 0x106aa07032bbd1b8,
    0x19a4c116b8d2d0c8, 0x1e376c085141ab53, 0x2748774cdf8eeb99, 0x34b0bcb5e19b48a8,
    0x391c0cb3c5c95a63, 0x4ed8aa4ae3418acb, 0x5b9cca4f7763e373, 0x682e6ff3d6b2b8a3,
    0x748f82ee5defb2fc, 0x78a5636f43172f60, 0x84c87814a1f0ab72, 0x8cc702081a6439ec,
    0x90befffa23631e28, 0xa4506cebde82bde9, 0xbef9a3f7b2c67915, 0xc67178f2e372532b,
    0xca273eceea26619c, 0xd186b8c721c0c207, 0xeada7dd6cde0eb1e, 0xf57d4f7fee6ed178,
    0x06f067aa72176fba, 0x0a637dc5a2c898a6, 0x113f9804bef90dae, 0x1b710b35131c471b,
    0x28db77f523047d84, 0x32caab7b40c72493, 0x3c9ebe0a15c9bebc, 0x431d67c49c100d4c,
    0x4cc5d4becb3e42b6, 0x597f299cfc657e2a, 0x5fcb6fab3ad6faec, 0x6c44198c4a475817,
];

fn sha512_bytes(data: &[u8]) -> [u8; 64] {
    let mut h: [u64; 8] = [
        0x6a09e667f3bcc908, 0xbb67ae8584caa73b, 0x3c6ef372fe94f82b, 0xa54ff53a5f1d36f1,
        0x510e527fade682d1, 0x9b05688c2b3e6c1f, 0x1f83d9abfb41bd6b, 0x5be0cd19137e2179,
    ];
    let bit_len = (data.len() as u128) * 8;
    let mut padded = Vec::with_capacity(data.len() + 144);
    padded.extend_from_slice(data);
    padded.push(0x80);
    while (padded.len() % 128) != 112 {
        padded.push(0);
    }
    padded.extend_from_slice(&bit_len.to_be_bytes());

    for block in padded.as_chunks::<128>().0 {
        let mut w = [0u64; 80];
        for (slot, chunk) in w[..16].iter_mut().zip(block.as_chunks::<8>().0) {
            *slot = u64::from_be_bytes(*chunk);
        }
        for i in 16..80 {
            let s0 = w[i - 15].rotate_right(1) ^ w[i - 15].rotate_right(8) ^ (w[i - 15] >> 7);
            let s1 = w[i - 2].rotate_right(19) ^ w[i - 2].rotate_right(61) ^ (w[i - 2] >> 6);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..80 {
            let s1 = e.rotate_right(14) ^ e.rotate_right(18) ^ e.rotate_right(41);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(SHA512_K[i]).wrapping_add(w[i]);
            let s0 = a.rotate_right(28) ^ a.rotate_right(34) ^ a.rotate_right(39);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }
        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(hh);
    }

    let mut out = [0u8; 64];
    for (i, word) in h.iter().enumerate() {
        out[i * 8..(i + 1) * 8].copy_from_slice(&word.to_be_bytes());
    }
    out
}

fn hmac_sha512_hex(key: &[u8], msg: &[u8]) -> String {
    let mut k_block = [0u8; 128];
    if key.len() > 128 {
        k_block[..64].copy_from_slice(&sha512_bytes(key));
    } else {
        k_block[..key.len()].copy_from_slice(key);
    }
    let mut ipad = Vec::with_capacity(128 + msg.len());
    let mut opad = Vec::with_capacity(128 + 64);
    for &b in &k_block {
        ipad.push(b ^ 0x36);
        opad.push(b ^ 0x5c);
    }
    ipad.extend_from_slice(msg);
    let inner = sha512_bytes(&ipad);
    opad.extend_from_slice(&inner);
    let mac = sha512_bytes(&opad);
    to_hex_lower(&mac)
}

fn to_hex_lower(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        use std::fmt::Write;
        let _ = write!(&mut out, "{b:02x}");
    }
    out
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GateCredentials {
    pub api_key: String,
    pub api_secret: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GateConfigStatus {
    pub configured: bool,
    pub source: String,
    pub api_key_preview: Option<String>,
    pub has_secret: bool,
    pub updated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateModuleStatus {
    pub key: String,
    pub label: String,
    pub state: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub status_code: Option<u16>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_label: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateFxRates {
    pub btc_usdt: f64,
    pub usd_vnd: f64,
    pub spot_prices_usdt: HashMap<String, f64>,
    pub updated_at: i64,
    pub fx_fallback: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateWalletBucket {
    pub key: String,
    pub currency: String,
    pub amount: f64,
    pub unrealised_pnl: f64,
    pub borrowed: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateTotalBalance {
    pub currency: String,
    pub total_amount: f64,
    pub total_unrealised_pnl: f64,
    pub total_borrowed: f64,
    pub buckets: Vec<GateWalletBucket>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateFeeInfo {
    pub user_id: i64,
    pub taker_fee: f64,
    pub maker_fee: f64,
    pub futures_taker_fee: f64,
    pub futures_maker_fee: f64,
    pub delivery_taker_fee: f64,
    pub delivery_maker_fee: f64,
    pub gt_discount: bool,
    pub gt_taker_fee: f64,
    pub gt_maker_fee: f64,
    pub loan_fee: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateStockAssets {
    pub equity: f64,
    pub balance: f64,
    pub available: f64,
    pub outable: f64,
    pub loan_amount: f64,
    pub buy_power: f64,
    pub leverage: f64,
    pub position_market_value: f64,
    pub position_pnl: f64,
    pub today_pnl: f64,
    pub user_exists: bool,
    pub margin_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateStockPosition {
    pub symbol: String,
    pub symbol_desc: String,
    pub icon_link: String,
    pub exchange: String,
    pub quote_currency: String,
    pub trade_status: String,
    pub volume: f64,
    pub available: f64,
    pub avg_cost_price: f64,
    pub last_price: f64,
    pub market_value: f64,
    pub cost_basis: f64,
    pub position_pnl: f64,
    pub today_pnl: f64,
    pub pnl_rate_pct: f64,
    pub commission_rate: f64,
    pub weight_pct: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateStockOrder {
    pub order_id: String,
    pub symbol: String,
    pub symbol_desc: String,
    pub exchange: String,
    pub side: String,
    pub price_type: String,
    pub status: i64,
    pub status_desc: String,
    pub volume: f64,
    pub fill_volume: f64,
    pub price: f64,
    pub avg_fill_price: f64,
    pub commission: f64,
    pub time_setup: i64,
    pub time_done: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateStockTransaction {
    pub ref_id: String,
    pub asset: String,
    pub symbol: String,
    pub symbol_display: String,
    #[serde(rename = "type")]
    pub tx_type: String,
    pub type_desc: String,
    pub change: f64,
    pub balance: f64,
    pub time: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fee: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub price: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub qty: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tax_rate: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateEarnLend {
    pub currency: String,
    pub amount: f64,
    pub lent_amount: f64,
    pub frozen_amount: f64,
    pub min_rate: f64,
    pub interest_status: String,
    pub reinvest_left_amount: f64,
    pub value_usdt: f64,
    pub create_time: i64,
    pub update_time: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateEarnInterestRecord {
    pub currency: String,
    pub interest: f64,
    pub actual_rate: f64,
    pub status: i64,
    pub create_time: i64,
    pub value_usdt: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateEarnLendRecord {
    pub currency: String,
    pub amount: f64,
    pub last_wallet_amount: f64,
    pub last_lent_amount: f64,
    #[serde(rename = "type")]
    pub record_type: String,
    pub create_time: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateSpotBalance {
    pub currency: String,
    pub available: f64,
    pub locked: f64,
    pub total: f64,
    pub price_usdt: f64,
    pub value_usdt: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateSmallBalance {
    pub currency: String,
    pub available_balance: f64,
    pub convertible_to_gt: f64,
    pub estimated_as_usdt: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateTransferRecord {
    pub id: String,
    pub kind: String,
    pub currency: String,
    pub amount: f64,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chain: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub txid: Option<String>,
    pub timestamp: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateFuturesSummary {
    pub settle: String,
    pub total: f64,
    pub available: f64,
    pub unrealised_pnl: f64,
    pub order_margin: f64,
    pub position_margin: f64,
    pub open_positions_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateUnifiedSummary {
    pub mode: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total_equity_usdt: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub available_margin_usdt: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub maintenance_margin_rate: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub margin_ratio: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateAllocationSlice {
    pub id: String,
    pub label: String,
    pub value_usdt: f64,
    pub share_pct: f64,
    pub role: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateDividendPoint {
    pub time_ms: i64,
    pub symbol: String,
    pub amount_usdt: f64,
    pub cumulative_usdt: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateAccountMetrics {
    pub total_nav_usdt: f64,
    pub total_nav_btc: f64,
    pub unrealized_pnl_usdt: f64,
    pub today_pnl_usdt: f64,
    pub stocks_equity_usdt: f64,
    pub stocks_cash_usdt: f64,
    pub stocks_market_value_usdt: f64,
    pub stocks_cost_basis_usdt: f64,
    pub stocks_roi_pct: f64,
    pub total_dividends_usdt: f64,
    pub total_stock_fees_usdt: f64,
    pub total_stock_deposited_usdt: f64,
    pub earn_total_usdt: f64,
    pub spot_total_usdt: f64,
    pub futures_total_usdt: f64,
    pub wallet_allocations: Vec<GateAllocationSlice>,
    pub holding_allocations: Vec<GateAllocationSlice>,
    pub dividend_curve: Vec<GateDividendPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateAccountSnapshot {
    pub account_uid: i64,
    pub fetched_at: i64,
    pub stale: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stale_reason: Option<String>,
    pub unified_mode: String,
    pub total_balance_usdt: Option<GateTotalBalance>,
    pub total_balance_btc: Option<GateTotalBalance>,
    pub fee_info: Option<GateFeeInfo>,
    pub stock_assets: Option<GateStockAssets>,
    pub stock_positions: Vec<GateStockPosition>,
    pub stock_open_orders: Vec<GateStockOrder>,
    pub stock_order_history: Vec<GateStockOrder>,
    pub stock_transactions: Vec<GateStockTransaction>,
    pub earn_lends: Vec<GateEarnLend>,
    pub earn_interest_records: Vec<GateEarnInterestRecord>,
    pub earn_lend_records: Vec<GateEarnLendRecord>,
    pub spot_balances: Vec<GateSpotBalance>,
    pub spot_open_orders_count: usize,
    pub small_balances: Vec<GateSmallBalance>,
    pub deposits: Vec<GateTransferRecord>,
    pub withdrawals: Vec<GateTransferRecord>,
    pub futures: Option<GateFuturesSummary>,
    pub unified: Option<GateUnifiedSummary>,
    pub tradfi_assets: Option<Value>,
    pub metrics: GateAccountMetrics,
    pub modules: HashMap<String, GateModuleStatus>,
}

#[derive(Debug, Clone)]
pub struct GateApiError {
    pub status: u16,
    pub label: String,
    pub message: String,
}

pub fn build_gate_auth_headers(
    method: &str,
    api_path: &str,
    query: &str,
    body: &str,
    creds: &GateCredentials,
    timestamp_sec: i64,
) -> HashMap<String, String> {
    let norm = if api_path.starts_with('/') {
        api_path.to_string()
    } else {
        format!("/{api_path}")
    };
    let full_path = if norm.starts_with("/api/v4") {
        norm
    } else {
        format!("/api/v4{norm}")
    };
    let body_hash = if body.is_empty() {
        EMPTY_BODY_SHA512.to_string()
    } else {
        to_hex_lower(&sha512_bytes(body.as_bytes()))
    };
    let ts = timestamp_sec.to_string();
    let sign_string = format!("{}\n{}\n{}\n{}\n{}", method.to_ascii_uppercase(), full_path, query, body_hash, ts);
    let sign = hmac_sha512_hex(creds.api_secret.as_bytes(), sign_string.as_bytes());
    let mut headers = HashMap::new();
    headers.insert("Accept".into(), "application/json".into());
    headers.insert("Content-Type".into(), "application/json".into());
    headers.insert("KEY".into(), creds.api_key.clone());
    headers.insert("Timestamp".into(), ts);
    headers.insert("SIGN".into(), sign);
    headers
}

pub fn mask_api_key(api_key: Option<&str>) -> Option<String> {
    let clean = api_key.map(str::trim).unwrap_or("");
    if clean.is_empty() {
        return None;
    }
    let chars: Vec<char> = clean.chars().collect();
    if chars.len() <= 2 {
        return Some("•".repeat(chars.len()));
    }
    if chars.len() <= 8 {
        return Some(format!(
            "{}{}{}",
            chars[0],
            "•".repeat(chars.len() - 2),
            chars[chars.len() - 1]
        ));
    }
    let head: String = chars[..4].iter().collect();
    let tail: String = chars[chars.len() - 4..].iter().collect();
    Some(format!("{head}••••{tail}"))
}

pub fn load_gate_credentials(state: &AppState) -> (Option<GateCredentials>, String) {
    let path: &Path = &state.gate_config_path;
    if path.exists() {
        if let Ok(raw) = std::fs::read_to_string(path) {
            if let Ok(parsed) = serde_json::from_str::<Value>(&raw) {
                let k = parsed["apiKey"].as_str().map(str::trim).unwrap_or("");
                let s = parsed["apiSecret"].as_str().map(str::trim).unwrap_or("");
                if !k.is_empty() && !s.is_empty() {
                    return (
                        Some(GateCredentials {
                            api_key: k.into(),
                            api_secret: s.into(),
                            updated_at: parsed["updatedAt"].as_str().map(String::from),
                        }),
                        "file".into(),
                    );
                }
            }
        }
    }
    let ek = std::env::var("GATE_API_KEY").unwrap_or_default();
    let es = std::env::var("GATE_API_SECRET").unwrap_or_default();
    if !ek.trim().is_empty() && !es.trim().is_empty() {
        return (
            Some(GateCredentials {
                api_key: ek.trim().into(),
                api_secret: es.trim().into(),
                updated_at: None,
            }),
            "env".into(),
        );
    }
    (None, "none".into())
}

pub fn save_gate_credentials(
    state: &AppState,
    api_key: &str,
    api_secret: &str,
) -> Result<GateConfigStatus, String> {
    let k = api_key.trim();
    let s = api_secret.trim();
    if k.is_empty() || s.is_empty() {
        return Err("Both apiKey and apiSecret are required.".into());
    }
    let updated_at = chrono::Utc::now().to_rfc3339();
    let payload = json!({
        "apiKey": k,
        "apiSecret": s,
        "updatedAt": updated_at,
    });
    let raw = serde_json::to_string_pretty(&payload).unwrap_or_default();
    write_secret_file_0600(&state.gate_config_path, &raw)?;
    *state.gate_cache.lock() = None;
    Ok(GateConfigStatus {
        configured: true,
        source: "file".into(),
        api_key_preview: mask_api_key(Some(k)),
        has_secret: true,
        updated_at: Some(updated_at),
    })
}

pub fn get_gate_config_status(state: &AppState) -> GateConfigStatus {
    let (creds, source) = load_gate_credentials(state);
    match creds {
        Some(c) => GateConfigStatus {
            configured: true,
            source,
            api_key_preview: mask_api_key(Some(&c.api_key)),
            has_secret: !c.api_secret.is_empty(),
            updated_at: c.updated_at,
        },
        None => GateConfigStatus {
            configured: false,
            source: "none".into(),
            api_key_preview: None,
            has_secret: false,
            updated_at: None,
        },
    }
}

pub fn classify_gate_module_error(err: &GateApiError, key: &str, label: &str) -> GateModuleStatus {
    let lbl_u = err.label.to_ascii_uppercase();
    let msg_l = err.message.to_ascii_lowercase();
    let state = if err.status == 401 || err.status == 403 || lbl_u.contains("FORBIDDEN") {
        "no_permission"
    } else if err.status == 400
        && (lbl_u == "USER_NOT_FOUND"
            || lbl_u == "USER_NOT_EXIST"
            || lbl_u == "DATA_ERROR"
            || msg_l.contains("transfer funds")
            || msg_l.contains("does not exist"))
    {
        "not_activated"
    } else if err.status == 429 || lbl_u == "TOO_MANY_REQUESTS" {
        "rate_limited"
    } else {
        "error"
    };
    GateModuleStatus {
        key: key.into(),
        label: label.into(),
        state: state.into(),
        status_code: Some(err.status),
        error_label: Some(err.label.clone()),
        message: Some(err.message.clone()),
    }
}

fn gate_retry_backoff(attempt: usize, rate_limited: bool) -> std::time::Duration {
    let base_ms: u64 = if rate_limited { 450 } else { 200 };
    let exp_ms = base_ms.saturating_mul(1_u64 << attempt.min(3)).min(2_000);
    let jitter_ms = (chrono::Utc::now().timestamp_subsec_millis() as u64) % 100;
    std::time::Duration::from_millis(exp_ms + jitter_ms)
}

pub async fn gate_signed_get(
    state: &AppState,
    api_path: &str,
    query: &str,
    creds: &GateCredentials,
) -> Result<Value, GateApiError> {
    let base = state.gate_api_base.trim_end_matches('/');
    let url = if query.is_empty() {
        format!("{base}{api_path}")
    } else {
        format!("{base}{api_path}?{query}")
    };
    const MAX_ATTEMPTS: usize = 3;
    let mut last_err = GateApiError {
        status: 502,
        label: "NETWORK_ERROR".into(),
        message: "Gate request exhausted retries".into(),
    };
    for attempt in 0..MAX_ATTEMPTS {
        let ts_sec = chrono::Utc::now().timestamp();
        let hdr_map = build_gate_auth_headers("GET", api_path, query, "", creds, ts_sec);
        let mut req = state.http.get(&url);
        for (k, v) in hdr_map {
            req = req.header(&k, v);
        }
        let resp = match req.send().await {
            Ok(r) => r,
            Err(e) => {
                last_err = GateApiError {
                    status: 502,
                    label: "NETWORK_ERROR".into(),
                    message: e.to_string(),
                };
                if attempt + 1 < MAX_ATTEMPTS {
                    tokio::time::sleep(gate_retry_backoff(attempt, false)).await;
                    continue;
                }
                return Err(last_err);
            }
        };
        let status = resp.status().as_u16();
        let val: Value = resp.json().await.unwrap_or(Value::Null);
        if (200..300).contains(&status) {
            return Ok(val);
        }
        let label = val["label"].as_str().unwrap_or("GATE_ERROR").to_string();
        let message = val["message"]
            .as_str()
            .unwrap_or("Gate API error")
            .to_string();
        let rate_limited = status == 429 || label.eq_ignore_ascii_case("TOO_MANY_REQUESTS");
        let retryable = rate_limited || matches!(status, 502 | 503 | 504);
        last_err = GateApiError {
            status,
            label,
            message,
        };
        if retryable && attempt + 1 < MAX_ATTEMPTS {
            tokio::time::sleep(gate_retry_backoff(attempt, rate_limited)).await;
            continue;
        }
        return Err(last_err);
    }
    Err(last_err)
}

fn vf(v: &Value, fb: f64) -> f64 {
    v.as_f64()
        .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
        .filter(|x| x.is_finite())
        .unwrap_or(fb)
}

const FX_TTL_MS: i64 = 5 * 60_000;
const ALLOC_ROLES: &[&str] = &[
    "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "primary", "info", "success", "warning",
];

fn bucket_label(key: &str) -> &str {
    match key {
        "tradfi_spot" => "Gate Stocks",
        "finance" => "Simple Earn",
        "spot" => "Spot",
        "futures" => "Futures",
        "margin" => "Margin",
        "cfd" => "TradFi CFD",
        "delivery" => "Delivery",
        "options" => "Options",
        "quant" => "Quant",
        "payment" => "Payment",
        "meme_box" => "Alpha / Meme",
        "pre_ipos" => "Pre-IPO",
        "event_contract" => "Events",
        other => other,
    }
}

fn is_stablecoin(sym: &str) -> bool {
    matches!(
        sym,
        "USDT" | "USDC" | "USD" | "FDUSD" | "DAI" | "TUSD" | "USDE"
    )
}

async fn fetch_spot_last_price_usdt(state: &AppState, sym: &str) -> Option<f64> {
    if sym.is_empty() {
        return None;
    }
    if is_stablecoin(sym) {
        return Some(1.0);
    }
    let pair = encode_uri_component(&format!("{sym}_USDT"));
    let base = state.gate_api_base.trim_end_matches('/');
    let url = format!("{base}/spot/tickers?currency_pair={pair}");
    let resp = state.http.get(url).send().await.ok()?;
    let arr: Value = resp.json().await.ok()?;
    arr.as_array()
        .and_then(|a| a.first())
        .map(|x| vf(&x["last"], 0.0))
        .filter(|p| *p > 0.0)
}

async fn get_fx_rates(state: &AppState, currencies: &[String]) -> GateFxRates {
    let now_ms = chrono::Utc::now().timestamp_millis();
    let mut normalized = Vec::new();
    let mut seen = HashSet::new();
    for c in currencies {
        let cu = c.trim().to_ascii_uppercase();
        if !cu.is_empty() && cu != "BTC" && seen.insert(cu.clone()) {
            normalized.push(cu);
            if normalized.len() >= 12 {
                break;
            }
        }
    }

    let cached_fx = state
        .gate_fx_cache
        .lock()
        .as_ref()
        .and_then(|v| serde_json::from_value::<GateFxRates>(v.clone()).ok());

    if let Some(ref c) = cached_fx {
        if now_ms - c.updated_at < FX_TTL_MS
            && normalized
                .iter()
                .all(|cur| is_stablecoin(cur) || c.spot_prices_usdt.contains_key(cur))
        {
            return c.clone();
        }
    }

    let extra_futs = normalized.iter().map(|cur| async move {
        let px = fetch_spot_last_price_usdt(state, cur).await;
        (cur.clone(), px)
    });
    let (btc_res, vnd_res, extras) = tokio::join!(
        fetch_spot_last_price_usdt(state, "BTC"),
        async {
            let mut usd_vnd = None;
            if let Ok(resp) = state.http.get(&state.gate_fx_url).send().await {
                if let Ok(v) = resp.json::<Value>().await {
                    let r = vf(&v["rates"]["VND"], 0.0);
                    if r > 1000.0 {
                        usd_vnd = Some(r);
                    }
                }
            }
            usd_vnd
        },
        futures_util::future::join_all(extra_futs),
    );

    let btc_usdt = btc_res
        .filter(|p| *p > 0.0)
        .unwrap_or_else(|| cached_fx.as_ref().map(|c| c.btc_usdt).filter(|p| *p > 0.0).unwrap_or(60_000.0));
    let usd_vnd = vnd_res
        .unwrap_or_else(|| cached_fx.as_ref().map(|c| c.usd_vnd).filter(|r| *r > 1000.0).unwrap_or(25_500.0));
    let fx_fallback = vnd_res.is_none() || btc_res.is_none();

    let mut spot_prices = cached_fx
        .map(|c| c.spot_prices_usdt)
        .unwrap_or_default();
    spot_prices.insert("BTC".into(), btc_usdt);
    spot_prices.insert("USDT".into(), 1.0);
    spot_prices.insert("USDC".into(), 1.0);
    spot_prices.insert("USD".into(), 1.0);
    for (cur, px_opt) in extras {
        if let Some(p) = px_opt {
            spot_prices.insert(cur, p);
        }
    }

    let fx = GateFxRates {
        btc_usdt,
        usd_vnd,
        spot_prices_usdt: spot_prices,
        updated_at: now_ms,
        fx_fallback,
    };
    if let Ok(val) = serde_json::to_value(&fx) {
        *state.gate_fx_cache.lock() = Some(val);
    }
    fx
}

fn vs(v: &Value, fb: &str) -> String {
    v.as_str()
        .map(|s| s.to_string())
        .or_else(|| v.as_i64().map(|n| n.to_string()))
        .or_else(|| v.as_f64().map(|n| n.to_string()))
        .unwrap_or_else(|| fb.to_string())
}

fn vi(v: &Value, fb: i64) -> i64 {
    v.as_i64()
        .or_else(|| v.as_f64().map(|f| f as i64))
        .or_else(|| v.as_str().and_then(|s| s.trim().parse::<i64>().ok()))
        .unwrap_or(fb)
}

fn parse_total_balance(raw: Option<&Value>, fallback_currency: &str) -> Option<GateTotalBalance> {
    let raw = raw?.as_object()?;
    let total = raw.get("total")?.as_object()?;
    let details = raw.get("details").and_then(|v| v.as_object());
    let mut buckets = Vec::new();
    if let Some(det) = details {
        for (key, item) in det {
            buckets.push(GateWalletBucket {
                key: key.clone(),
                currency: vs(&item["currency"], fallback_currency),
                amount: vf(&item["amount"], 0.0),
                unrealised_pnl: vf(&item["unrealised_pnl"], 0.0),
                borrowed: vf(&item["borrowed"], 0.0),
            });
        }
    }
    Some(GateTotalBalance {
        currency: total
            .get("currency")
            .and_then(|v| v.as_str())
            .unwrap_or(fallback_currency)
            .to_string(),
        total_amount: total.get("amount").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        total_unrealised_pnl: total.get("unrealised_pnl").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        total_borrowed: total.get("borrowed").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        buckets,
    })
}

fn parse_fee_info(raw: Option<&Value>) -> Option<GateFeeInfo> {
    let raw = raw?.as_object()?;
    Some(GateFeeInfo {
        user_id: raw.get("user_id").map(|v| vi(v, 0)).unwrap_or(0),
        taker_fee: raw.get("taker_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        maker_fee: raw.get("maker_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        futures_taker_fee: raw.get("futures_taker_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        futures_maker_fee: raw.get("futures_maker_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        delivery_taker_fee: raw.get("delivery_taker_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        delivery_maker_fee: raw.get("delivery_maker_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        gt_discount: raw.get("gt_discount").and_then(|v| v.as_bool()).unwrap_or(false),
        gt_taker_fee: raw.get("gt_taker_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        gt_maker_fee: raw.get("gt_maker_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        loan_fee: raw.get("loan_fee").map(|v| vf(v, 0.0)).unwrap_or(0.0),
    })
}

fn parse_stock_assets(raw: Option<&Value>) -> Option<GateStockAssets> {
    let d = raw?.get("data")?.as_object()?;
    Some(GateStockAssets {
        equity: d.get("equity").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        balance: d.get("balance").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        available: d.get("available").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        outable: d.get("outable").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        loan_amount: d.get("loan_amount").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        buy_power: d.get("buy_power").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        leverage: d.get("leverage").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        position_market_value: d.get("position_market_value").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        position_pnl: d.get("position_pnl").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        today_pnl: d.get("today_pnl").map(|v| vf(v, 0.0)).unwrap_or(0.0),
        user_exists: d.get("user_exists").and_then(|v| v.as_bool()).unwrap_or(false),
        margin_enabled: d.get("margin_enabled").and_then(|v| v.as_bool()).unwrap_or(false),
    })
}

fn parse_stock_orders(raw: Option<&Value>) -> Vec<GateStockOrder> {
    let Some(list) = raw.and_then(|v| v["data"]["list"].as_array()) else {
        return Vec::new();
    };
    list.iter()
        .map(|it| GateStockOrder {
            order_id: vs(&it["order_id"], ""),
            symbol: vs(&it["symbol"], ""),
            symbol_desc: vs(&it["symbol_desc"], ""),
            exchange: vs(&it["exchange"], ""),
            side: if vi(&it["side"], 0) == 1 {
                "sell".into()
            } else {
                "buy".into()
            },
            price_type: vs(&it["price_type"], ""),
            status: vi(&it["status"], 0),
            status_desc: vs(&it["status_desc"], ""),
            volume: vf(&it["volume"], 0.0),
            fill_volume: vf(&it["fill_volume"], 0.0),
            price: vf(&it["price"], 0.0),
            avg_fill_price: vf(&it["avg_fill_price"], 0.0),
            commission: vf(&it["commission"], 0.0),
            time_setup: vi(&it["time_setup"], 0),
            time_done: vi(&it["time_done"], 0),
        })
        .collect()
}

fn parse_stock_transactions(raw: Option<&Value>) -> Vec<GateStockTransaction> {
    let Some(list) = raw.and_then(|v| v["data"]["list"].as_array()) else {
        return Vec::new();
    };
    list.iter()
        .map(|it| {
            let det = &it["detail"];
            let sym = vs(&it["symbol"], "");
            let sym_disp = {
                let d = vs(&it["symbol_display"], "");
                if d.is_empty() { sym.clone() } else { d }
            };
            let tx_type = vs(&it["type"], "").to_ascii_lowercase();
            let type_desc = {
                let td = vs(&it["type_desc"], "");
                if td.is_empty() { tx_type.clone() } else { td }
            };
            GateStockTransaction {
                ref_id: vs(&it["ref_id"], ""),
                asset: vs(&it["asset"], "USDT"),
                symbol: sym,
                symbol_display: sym_disp,
                tx_type,
                type_desc,
                change: vf(&it["change"], 0.0),
                balance: vf(&it["balance"], 0.0),
                time: vi(&it["time"], 0),
                fee: (!det["fee"].is_null()).then(|| vf(&det["fee"], 0.0)),
                price: (!det["price"].is_null()).then(|| vf(&det["price"], 0.0)),
                qty: (!det["qty"].is_null()).then(|| vf(&det["qty"], 0.0)),
                tax_rate: (!det["tax_rate"].is_null()).then(|| vf(&det["tax_rate"], 0.0)),
            }
        })
        .collect()
}

fn parse_transfers(raw: Option<&Value>, kind: &str) -> Vec<GateTransferRecord> {
    let Some(arr) = raw.and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    arr.iter()
        .map(|it| GateTransferRecord {
            id: vs(&it["id"], ""),
            kind: kind.into(),
            currency: vs(&it["currency"], ""),
            amount: vf(&it["amount"], 0.0),
            status: vs(&it["status"], ""),
            chain: it["chain"].as_str().filter(|s| !s.is_empty()).map(String::from),
            txid: it["txid"].as_str().filter(|s| !s.is_empty()).map(String::from),
            timestamp: vi(&it["timestamp"], 0),
        })
        .collect()
}

fn build_allocation_slices(items: Vec<(String, String, f64)>, total_usdt: f64) -> Vec<GateAllocationSlice> {
    let mut positive: Vec<(String, String, f64)> =
        items.into_iter().filter(|(_, _, v)| *v > 0.0001).collect();
    positive.sort_by(|a, b| b.2.partial_cmp(&a.2).unwrap_or(std::cmp::Ordering::Equal));
    let denom = if total_usdt > 0.0 {
        total_usdt
    } else {
        positive.iter().map(|(_, _, v)| *v).sum()
    };
    positive
        .into_iter()
        .enumerate()
        .map(|(idx, (id, label, value_usdt))| GateAllocationSlice {
            id,
            label,
            value_usdt,
            share_pct: if denom > 0.0 { (value_usdt / denom) * 100.0 } else { 0.0 },
            role: ALLOC_ROLES[idx % ALLOC_ROLES.len()].to_string(),
        })
        .collect()
}

pub async fn fetch_gate_account_snapshot(
    state: &Arc<AppState>,
    creds: &GateCredentials,
    force_refresh: bool,
) -> Result<(GateAccountSnapshot, GateFxRates), String> {
    let now_ms = chrono::Utc::now().timestamp_millis();
    let cached_prev = state
        .gate_cache
        .lock()
        .as_ref()
        .and_then(|v| serde_json::from_value::<(GateAccountSnapshot, GateFxRates)>(v.clone()).ok());

    if !force_refresh {
        if let Some((snap, fx)) = cached_prev.as_ref() {
            if now_ms - snap.fetched_at < SNAPSHOT_CACHE_TTL_MS {
                return Ok((snap.clone(), fx.clone()));
            }
        }
    }

    let sem = Arc::new(Semaphore::new(4));
    let call_mod = |key: &'static str, label: &'static str, path: &'static str, q: &'static str| {
        let st = Arc::clone(state);
        let cr = creds.clone();
        let sem = Arc::clone(&sem);
        async move {
            let _permit = sem.acquire().await.ok();
            match gate_signed_get(&st, path, q, &cr).await {
                Ok(v) => (
                    key,
                    Some(v),
                    GateModuleStatus {
                        key: key.into(),
                        label: label.into(),
                        state: "ok".into(),
                        status_code: Some(200),
                        ..Default::default()
                    },
                ),
                Err(e) => (key, None, classify_gate_module_error(&e, key, label)),
            }
        }
    };

    let (r0, r1, r2, r3, r4, r5, r6, r7, r8, r9) = tokio::join!(
        call_mod("totalBalance", "Wallet Total Balance", "/wallet/total_balance", "currency=USDT"),
        call_mod("totalBalanceBtc", "Wallet Total (BTC)", "/wallet/total_balance", "currency=BTC"),
        call_mod("fee", "Fee Tier", "/wallet/fee", ""),
        call_mod("unifiedMode", "Unified Mode", "/unified/unified_mode", ""),
        call_mod("stockAssets", "Stocks Assets", "/stock/users/assets", ""),
        call_mod("stockPositions", "Stocks Positions", "/stock/positions", ""),
        call_mod("stockOpenOrders", "Stocks Open Orders", "/stock/orders", ""),
        call_mod("stockOrderHistory", "Stocks Order History", "/stock/orders/history", "page=1&limit=50"),
        call_mod("stockTransactions", "Stocks Transactions", "/stock/transactions", "page=1&limit=50"),
        call_mod("earnLends", "Simple Earn Lends", "/earn/uni/lends", ""),
    );
    let (r10, r11, r12, r13, r14, r15, r16, r17, r18, r19) = tokio::join!(
        call_mod("earnInterest", "Simple Earn Interest", "/earn/uni/interest_records", "limit=50"),
        call_mod("earnLendRecords", "Simple Earn History", "/earn/uni/lend_records", "limit=30"),
        call_mod("spot", "Spot Accounts", "/spot/accounts", ""),
        call_mod("spotOpenOrders", "Spot Open Orders", "/spot/open_orders", ""),
        call_mod("smallBalance", "Convertible Dust", "/wallet/small_balance", ""),
        call_mod("deposits", "Deposits", "/wallet/deposits", "limit=30"),
        call_mod("withdrawals", "Withdrawals", "/wallet/withdrawals", "limit=30"),
        call_mod("futures", "Futures USDT", "/futures/usdt/accounts", ""),
        call_mod("futuresPositions", "Futures Positions", "/futures/usdt/positions", ""),
        call_mod("tradfi", "TradFi CFD", "/tradfi/users/assets", ""),
    );

    let list = [
        r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14, r15, r16, r17, r18, r19,
    ];
    let mut modules = HashMap::new();
    let mut by_key: HashMap<&'static str, Value> = HashMap::new();
    for (k, val_opt, status) in list {
        modules.insert(k.to_string(), status);
        if let Some(v) = val_opt {
            by_key.insert(k, v);
        }
    }

    let total_balance_usdt = parse_total_balance(by_key.get("totalBalance"), "USDT");
    if total_balance_usdt.is_none() {
        if let Some((mut prev_snap, _)) = cached_prev {
            let reason = modules
                .get("totalBalance")
                .and_then(|m| m.message.clone())
                .unwrap_or_else(|| "Gate API temporarily unavailable".into());
            prev_snap.stale = true;
            prev_snap.stale_reason = Some(reason);
            for (k, v) in modules {
                prev_snap.modules.insert(k, v);
            }
            let fx = get_fx_rates(state, &[]).await;
            return Ok((prev_snap, fx));
        }
    }

    let unified_mode = by_key
        .get("unifiedMode")
        .and_then(|v| v["mode"].as_str())
        .unwrap_or("classic")
        .to_string();
    let unified = if unified_mode != "classic" {
        let (_, u_raw, u_status) = call_mod("unified", "Unified Account", "/unified/accounts", "").await;
        modules.insert("unified".into(), u_status);
        u_raw.map(|raw| GateUnifiedSummary {
            mode: unified_mode.clone(),
            total_equity_usdt: Some(vf(
                &raw["unified_account_total_equity"],
                vf(&raw["total"], 0.0),
            )),
            available_margin_usdt: Some(vf(&raw["total_available_margin"], 0.0)),
            maintenance_margin_rate: Some(vf(&raw["total_maintenance_margin_rate"], 0.0)),
            margin_ratio: Some(vf(&raw["total_initial_margin_rate"], 0.0)),
        })
    } else {
        modules.insert(
            "unified".into(),
            GateModuleStatus {
                key: "unified".into(),
                label: "Unified Account".into(),
                state: "not_activated".into(),
                message: Some("Account mode is classic".into()),
                ..Default::default()
            },
        );
        None
    };

    let mut stock_transactions = parse_stock_transactions(by_key.get("stockTransactions"));
    let total_tx_pages = by_key
        .get("stockTransactions")
        .map(|v| vi(&v["data"]["total_page"], 1))
        .unwrap_or(1);
    if total_tx_pages > 1 {
        let (_, p2_raw, p2_status) = call_mod(
            "stockTransactionsP2",
            "Stocks Transactions P2",
            "/stock/transactions",
            "page=2&limit=50",
        )
        .await;
        modules.insert("stockTransactionsP2".into(), p2_status);
        if p2_raw.is_some() {
            stock_transactions.extend(parse_stock_transactions(p2_raw.as_ref()));
        }
    }

    let fee_info = parse_fee_info(by_key.get("fee"));
    let total_balance_btc = parse_total_balance(by_key.get("totalBalanceBtc"), "BTC");
    let stock_assets = parse_stock_assets(by_key.get("stockAssets"));
    let spot_arr = by_key.get("spot").and_then(|v| v.as_array()).cloned().unwrap_or_default();
    let earn_arr = by_key.get("earnLends").and_then(|v| v.as_array()).cloned().unwrap_or_default();
    let earn_int_arr = by_key.get("earnInterest").and_then(|v| v.as_array()).cloned().unwrap_or_default();
    let earn_rec_arr = by_key.get("earnLendRecords").and_then(|v| v.as_array()).cloned().unwrap_or_default();

    let currencies: Vec<String> = spot_arr
        .iter()
        .filter(|b| vf(&b["available"], 0.0) + vf(&b["locked"], 0.0) > 0.0)
        .filter_map(|b| b["currency"].as_str().map(String::from))
        .chain(earn_arr.iter().filter_map(|e| e["currency"].as_str().map(String::from)))
        .chain(earn_int_arr.iter().filter_map(|r| r["currency"].as_str().map(String::from)))
        .collect();
    let fx = get_fx_rates(state, &currencies).await;

    let mut spot_balances: Vec<GateSpotBalance> = spot_arr
        .iter()
        .filter_map(|b| {
            let cur = b["currency"].as_str()?.trim().to_ascii_uppercase();
            let avail = vf(&b["available"], 0.0);
            let locked = vf(&b["locked"], 0.0);
            let tot = avail + locked;
            if cur.is_empty() || tot <= 0.0 {
                return None;
            }
            let px = *fx.spot_prices_usdt.get(&cur).unwrap_or(&0.0);
            Some(GateSpotBalance {
                currency: cur,
                available: avail,
                locked,
                total: tot,
                price_usdt: px,
                value_usdt: tot * px,
            })
        })
        .collect();
    spot_balances.sort_by(|a, b| b.value_usdt.partial_cmp(&a.value_usdt).unwrap_or(std::cmp::Ordering::Equal));

    let earn_lends: Vec<GateEarnLend> = earn_arr
        .iter()
        .filter_map(|l| {
            let cur = l["currency"].as_str()?.trim().to_ascii_uppercase();
            let amt = vf(&l["amount"], 0.0);
            let px = *fx.spot_prices_usdt.get(&cur).unwrap_or(&0.0);
            Some(GateEarnLend {
                currency: cur,
                amount: amt,
                lent_amount: vf(&l["lent_amount"], 0.0),
                frozen_amount: vf(&l["frozen_amount"], 0.0),
                min_rate: vf(&l["min_rate"], 0.0),
                interest_status: vs(&l["interest_status"], ""),
                reinvest_left_amount: vf(&l["reinvest_left_amount"], 0.0),
                value_usdt: amt * px,
                create_time: vi(&l["create_time"], 0),
                update_time: vi(&l["update_time"], 0),
            })
        })
        .collect();

    let earn_interest_records: Vec<GateEarnInterestRecord> = earn_int_arr
        .iter()
        .filter_map(|r| {
            let cur = r["currency"].as_str()?.trim().to_ascii_uppercase();
            let interest = vf(&r["interest"], 0.0);
            let px = *fx.spot_prices_usdt.get(&cur).unwrap_or(&0.0);
            Some(GateEarnInterestRecord {
                currency: cur,
                interest,
                actual_rate: vf(&r["actual_rate"], 0.0),
                status: vi(&r["status"], 0),
                create_time: vi(&r["create_time"], 0),
                value_usdt: interest * px,
            })
        })
        .collect();

    let earn_lend_records: Vec<GateEarnLendRecord> = earn_rec_arr
        .iter()
        .map(|r| GateEarnLendRecord {
            currency: vs(&r["currency"], "").to_ascii_uppercase(),
            amount: vf(&r["amount"], 0.0),
            last_wallet_amount: vf(&r["last_wallet_amount"], 0.0),
            last_lent_amount: vf(&r["last_lent_amount"], 0.0),
            record_type: vs(&r["type"], ""),
            create_time: vi(&r["create_time"], 0),
        })
        .collect();

    let small_balances: Vec<GateSmallBalance> = by_key
        .get("smallBalance")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .map(|d| GateSmallBalance {
                    currency: vs(&d["currency"], "").to_ascii_uppercase(),
                    available_balance: vf(&d["available_balance"], 0.0),
                    convertible_to_gt: vf(&d["convertible_to_gt"], 0.0),
                    estimated_as_usdt: vf(&d["estimated_as_usdt"], 0.0),
                })
                .collect()
        })
        .unwrap_or_default();

    let mut stock_positions: Vec<GateStockPosition> = by_key
        .get("stockPositions")
        .and_then(|v| v["data"]["list"].as_array())
        .map(|arr| {
            arr.iter()
                .map(|it| {
                    let vol = vf(&it["volume"], 0.0);
                    let avg_cost = vf(&it["avg_cost_price"], 0.0);
                    let last_px = vf(&it["last_price"], 0.0);
                    let quote_cur = vs(&it["quote_currency"], "");
                    GateStockPosition {
                        symbol: vs(&it["symbol"], ""),
                        symbol_desc: vs(&it["symbol_desc"], ""),
                        icon_link: vs(&it["icon_link"], ""),
                        exchange: vs(&it["exchange"], ""),
                        quote_currency: if quote_cur.is_empty() { "USD".into() } else { quote_cur },
                        trade_status: vs(&it["trade_status"], ""),
                        volume: vol,
                        available: vf(&it["available"], 0.0),
                        avg_cost_price: avg_cost,
                        last_price: last_px,
                        market_value: vol * last_px,
                        cost_basis: vol * avg_cost,
                        position_pnl: vf(&it["position_pnl"], 0.0),
                        today_pnl: vf(&it["today_pnl"], 0.0),
                        pnl_rate_pct: vf(
                            &it["pnl_rate"],
                            vf(&it["pnl_rate_pct"], 0.0),
                        ),
                        commission_rate: vf(&it["commission_rate"], 0.0),
                        weight_pct: 0.0,
                    }
                })
                .collect()
        })
        .unwrap_or_default();

    let total_mv_for_weight: f64 = stock_positions.iter().map(|p| p.market_value.max(0.0)).sum();
    if total_mv_for_weight > 0.0 {
        for p in &mut stock_positions {
            p.weight_pct = (p.market_value.max(0.0) / total_mv_for_weight) * 100.0;
        }
    }

    let stock_open_orders = parse_stock_orders(by_key.get("stockOpenOrders"));
    let stock_order_history = parse_stock_orders(by_key.get("stockOrderHistory"));
    let deposits = parse_transfers(by_key.get("deposits"), "deposit");
    let withdrawals = parse_transfers(by_key.get("withdrawals"), "withdraw");

    let futures = by_key.get("futures").and_then(|f_raw| {
        let _ = f_raw.as_object()?;
        let open_pos = by_key
            .get("futuresPositions")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter(|p| vf(&p["size"], 0.0) != 0.0).count())
            .unwrap_or(0);
        Some(GateFuturesSummary {
            settle: "USDT".into(),
            total: vf(&f_raw["total"], 0.0),
            available: vf(&f_raw["available"], 0.0),
            unrealised_pnl: vf(&f_raw["unrealised_pnl"], 0.0),
            order_margin: vf(&f_raw["order_margin"], 0.0),
            position_margin: vf(&f_raw["position_margin"], 0.0),
            open_positions_count: open_pos,
        })
    });

    let stocks_mkt_val = stock_assets
        .as_ref()
        .map(|d| d.position_market_value)
        .unwrap_or_else(|| stock_positions.iter().map(|p| p.market_value).sum());
    let stocks_cash = stock_assets.as_ref().map(|d| d.balance).unwrap_or(0.0);
    let stocks_equity = stock_assets
        .as_ref()
        .map(|d| d.equity)
        .unwrap_or(stocks_cash + stocks_mkt_val);
    let stocks_cost: f64 = stock_positions.iter().map(|p| p.cost_basis).sum();
    let stocks_roi = if stocks_cost > 0.0 {
        ((stocks_mkt_val - stocks_cost) / stocks_cost) * 100.0
    } else {
        0.0
    };

    let earn_bucket = total_balance_usdt
        .as_ref()
        .and_then(|tb| tb.buckets.iter().find(|b| b.key == "finance"))
        .map(|b| b.amount)
        .unwrap_or(0.0);
    let earn_total = if earn_bucket > 0.0 {
        earn_bucket
    } else {
        earn_lends.iter().map(|e| e.value_usdt).sum()
    };
    let spot_bucket = total_balance_usdt
        .as_ref()
        .and_then(|tb| tb.buckets.iter().find(|b| b.key == "spot"))
        .map(|b| b.amount)
        .unwrap_or(0.0);
    let spot_total = if spot_bucket > 0.0 {
        spot_bucket
    } else {
        spot_balances.iter().map(|s| s.value_usdt).sum()
    };
    let futures_total = futures.as_ref().map(|f| f.total).unwrap_or_else(|| {
        total_balance_usdt
            .as_ref()
            .and_then(|tb| tb.buckets.iter().find(|b| b.key == "futures"))
            .map(|b| b.amount)
            .unwrap_or(0.0)
    });

    let total_nav_usdt = total_balance_usdt
        .as_ref()
        .map(|tb| tb.total_amount)
        .unwrap_or(stocks_equity + earn_total + spot_total + futures_total);
    let total_nav_btc = total_balance_btc
        .as_ref()
        .map(|tb| tb.total_amount)
        .unwrap_or_else(|| {
            if fx.btc_usdt > 0.0 {
                total_nav_usdt / fx.btc_usdt
            } else {
                0.0
            }
        });
    let unreal_pnl = total_balance_usdt
        .as_ref()
        .map(|tb| tb.total_unrealised_pnl)
        .unwrap_or_else(|| stock_assets.as_ref().map(|d| d.position_pnl).unwrap_or(0.0));

    let mut total_dividends = 0.0;
    let mut total_stock_fees = 0.0;
    let mut total_stock_deposited = 0.0;
    let mut div_events: Vec<(i64, String, f64)> = Vec::new();
    for tx in &stock_transactions {
        if tx.tx_type == "dividend" && tx.change > 0.0 {
            total_dividends += tx.change;
            let time_ms = if tx.time > 1_000_000_000_000 {
                tx.time
            } else {
                tx.time * 1000
            };
            let sym = if !tx.symbol_display.is_empty() {
                tx.symbol_display.clone()
            } else if !tx.symbol.is_empty() {
                tx.symbol.clone()
            } else {
                "ETF".into()
            };
            div_events.push((time_ms, sym, tx.change));
        } else if tx.tx_type == "fee" {
            total_stock_fees += tx.change.abs();
        } else if tx.tx_type == "deposit" && tx.change > 0.0 {
            total_stock_deposited += tx.change;
        }
    }
    div_events.sort_by_key(|e| e.0);
    let mut running_div = 0.0;
    let dividend_curve: Vec<GateDividendPoint> = div_events
        .into_iter()
        .map(|(time_ms, symbol, amount_usdt)| {
            running_div += amount_usdt;
            GateDividendPoint {
                time_ms,
                symbol,
                amount_usdt,
                cumulative_usdt: running_div,
            }
        })
        .collect();

    let wallet_alloc_items: Vec<(String, String, f64)> = total_balance_usdt
        .as_ref()
        .map(|tb| {
            tb.buckets
                .iter()
                .map(|b| (b.key.clone(), bucket_label(&b.key).to_string(), b.amount))
                .collect()
        })
        .unwrap_or_default();
    let wallet_allocations = build_allocation_slices(wallet_alloc_items, total_nav_usdt);

    let mut holding_items: Vec<(String, String, f64)> = stock_positions
        .iter()
        .map(|p| (format!("stock:{}", p.symbol), p.symbol.clone(), p.market_value))
        .collect();
    holding_items.push(("stock:cash".into(), "Stocks Cash".into(), stocks_cash));
    holding_items.push(("earn:total".into(), "Simple Earn".into(), earn_total));
    holding_items.push(("spot:total".into(), "Spot".into(), spot_total));
    holding_items.push(("futures:total".into(), "Futures".into(), futures_total));
    let holding_allocations = build_allocation_slices(holding_items, total_nav_usdt);

    let tradfi_assets = by_key
        .get("tradfi")
        .and_then(|v| v.get("data"))
        .filter(|d| d.is_object())
        .cloned();

    let uid = fee_info.as_ref().map(|f| f.user_id).unwrap_or(0);
    let snap = GateAccountSnapshot {
        account_uid: uid,
        fetched_at: now_ms,
        stale: false,
        stale_reason: None,
        unified_mode,
        total_balance_usdt,
        total_balance_btc,
        fee_info,
        stock_assets: stock_assets.clone(),
        stock_positions,
        stock_open_orders,
        stock_order_history,
        stock_transactions,
        earn_lends,
        earn_interest_records,
        earn_lend_records,
        spot_balances,
        spot_open_orders_count: by_key
            .get("spotOpenOrders")
            .and_then(|v| v.as_array())
            .map(|a| a.len())
            .unwrap_or(0),
        small_balances,
        deposits,
        withdrawals,
        futures,
        unified,
        tradfi_assets,
        metrics: GateAccountMetrics {
            total_nav_usdt,
            total_nav_btc,
            unrealized_pnl_usdt: unreal_pnl,
            today_pnl_usdt: stock_assets.as_ref().map(|d| d.today_pnl).unwrap_or(0.0),
            stocks_equity_usdt: stocks_equity,
            stocks_cash_usdt: stocks_cash,
            stocks_market_value_usdt: stocks_mkt_val,
            stocks_cost_basis_usdt: stocks_cost,
            stocks_roi_pct: stocks_roi,
            total_dividends_usdt: total_dividends,
            total_stock_fees_usdt: total_stock_fees,
            total_stock_deposited_usdt: total_stock_deposited,
            earn_total_usdt: earn_total,
            spot_total_usdt: spot_total,
            futures_total_usdt: futures_total,
            wallet_allocations,
            holding_allocations,
            dividend_curve,
        },
        modules,
    };

    if let Ok(val) = serde_json::to_value((&snap, &fx)) {
        *state.gate_cache.lock() = Some(val);
    }
    Ok((snap, fx))
}

pub fn format_gate_account_telegram_message(
    snap: &GateAccountSnapshot,
    fx: &GateFxRates,
    lang: &str,
) -> String {
    let is_vi = lang != "en";
    let m = &snap.metrics;
    let esc = crate::telegram::escape_html;
    let vnd_val = (m.total_nav_usdt * fx.usd_vnd).round() as i64;
    let mut lines = vec![
        if is_vi {
            format!("<b>📊 Báo Cáo Tài Chính Gate.io</b> (UID: <code>{}</code>)", snap.account_uid)
        } else {
            format!("<b>📊 Gate.io Financial Snapshot</b> (UID: <code>{}</code>)", snap.account_uid)
        },
        String::new(),
        format!(
            "<b>{}:</b> <code>${:.2} USDT</code> ({:.6} BTC · ~{} ₫)",
            if is_vi { "Tổng NAV" } else { "Total NAV" },
            m.total_nav_usdt,
            m.total_nav_btc,
            vnd_val
        ),
        format!(
            "<b>{}:</b> <code>{}{:.2}</code> | <b>{}:</b> <code>{}{:.2}</code>",
            if is_vi { "PnL Chưa Chốt" } else { "Unrealized PnL" },
            if m.unrealized_pnl_usdt >= 0.0 { "+" } else { "" },
            m.unrealized_pnl_usdt,
            if is_vi { "Hôm Nay" } else { "Today" },
            if m.today_pnl_usdt >= 0.0 { "+" } else { "" },
            m.today_pnl_usdt
        ),
        format!(
            "<b>Stocks/ETF:</b> <code>${:.2}</code> ({}: ${:.2})",
            m.stocks_equity_usdt,
            if is_vi { "Tiền mặt" } else { "Cash" },
            m.stocks_cash_usdt
        ),
        format!(
            "<b>Simple Earn:</b> <code>${:.2}</code> | <b>Spot:</b> <code>${:.2}</code>",
            m.earn_total_usdt, m.spot_total_usdt
        ),
        format!(
            "<b>{}:</b> <code>${:.4}</code>",
            if is_vi { "Cổ Tức Đã Nhận" } else { "Dividends Received" },
            m.total_dividends_usdt
        ),
    ];
    if !snap.stock_positions.is_empty() {
        lines.push(String::new());
        lines.push(format!("<b>{}:</b>", if is_vi { "Vị Thế Stocks / ETF" } else { "Stocks / ETF Positions" }));
        for pos in snap.stock_positions.iter().take(8) {
            lines.push(format!(
                "• <b>{}</b> ({}): {} @ ${:.2} → <code>{}{:.2}</code> ({:+.2}%)",
                esc(&pos.symbol),
                esc(&pos.symbol_desc),
                pos.volume,
                pos.last_price,
                if pos.position_pnl >= 0.0 { "+" } else { "" },
                pos.position_pnl,
                pos.pnl_rate_pct
            ));
        }
    }
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_gate_hmac_sha512_canonical_signature_and_mask() {
        assert_eq!(mask_api_key(Some("abcdefghijkl")), Some("abcd••••ijkl".to_string()));
        assert_eq!(mask_api_key(Some("abc")), Some("a•c".to_string()));
        assert_eq!(mask_api_key(Some("   ")), None);

        let creds = GateCredentials {
            api_key: "key123".into(),
            api_secret: "sec456".into(),
            updated_at: None,
        };
        let hdr = build_gate_auth_headers(
            "GET",
            "/wallet/total_balance",
            "currency=USDT",
            "",
            &creds,
            1_700_000_000,
        );
        assert_eq!(hdr.get("KEY").map(String::as_str), Some("key123"));
        assert_eq!(hdr.get("Timestamp").map(String::as_str), Some("1700000000"));
        assert_eq!(
            hdr.get("SIGN").map(String::as_str),
            Some("658f285e2497dbf28dfcd542cffa02458258634c0ff365b8e9af1143450ec0e281f9a92fd42a097e4b4a65c1eaca6349a22a905028e9bc04655713ebf21882ef")
        );
    }

    #[tokio::test]
    async fn test_gate_signed_get_retries_on_503_and_429() {
        use axum::{routing::get, Json, Router};
        use std::sync::atomic::{AtomicUsize, Ordering};

        let hits = Arc::new(AtomicUsize::new(0));
        let hits_srv = Arc::clone(&hits);
        let app = Router::new().route(
            "/wallet/total_balance",
            get(move || {
                let h = Arc::clone(&hits_srv);
                async move {
                    let n = h.fetch_add(1, Ordering::SeqCst);
                    match n {
                        0 => (axum::http::StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "label": "BUSY", "message": "retry" }))),
                        1 => (axum::http::StatusCode::TOO_MANY_REQUESTS, Json(json!({ "label": "TOO_MANY_REQUESTS", "message": "slow" }))),
                        _ => (axum::http::StatusCode::OK, Json(json!({ "total": { "currency": "USDT", "amount": "10" } }))),
                    }
                }
            }),
        );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

        let dir = std::env::temp_dir().join(format!("charterm_gate_retry_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let main_db = crate::db::main_db::MainDb::open_in_memory(&drizzle_dir).unwrap();
        let candle_db = crate::db::candle_db::CandleDb::open_in_memory().unwrap();
        let mut state = AppState::for_test(main_db, candle_db, dir.clone(), dir.clone(), dir.clone());
        state.gate_api_base = format!("http://{addr}");
        let creds = GateCredentials {
            api_key: "key123".into(),
            api_secret: "sec456".into(),
            updated_at: None,
        };

        let val = gate_signed_get(&state, "/wallet/total_balance", "currency=USDT", &creds)
            .await
            .expect("should succeed after retries");
        assert_eq!(hits.load(Ordering::SeqCst), 3);
        assert_eq!(val["total"]["amount"], "10");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
