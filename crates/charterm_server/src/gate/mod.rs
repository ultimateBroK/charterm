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
pub struct GateStockPosition {
    pub symbol: String,
    pub symbol_desc: String,
    pub volume: f64,
    pub last_price: f64,
    pub market_value: f64,
    pub cost_basis: f64,
    pub position_pnl: f64,
    pub today_pnl: f64,
    pub pnl_rate_pct: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GateEarnLend {
    pub currency: String,
    pub amount: f64,
    pub value_usdt: f64,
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
    pub earn_total_usdt: f64,
    pub spot_total_usdt: f64,
    pub futures_total_usdt: f64,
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
    pub stock_positions: Vec<GateStockPosition>,
    pub earn_lends: Vec<GateEarnLend>,
    pub spot_balances: Vec<GateSpotBalance>,
    pub spot_open_orders_count: usize,
    pub metrics: GateAccountMetrics,
    pub modules: HashMap<String, GateModuleStatus>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub raw_sections: Option<Value>,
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
    let path = &state.gate_config_path;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(parent, std::fs::Permissions::from_mode(0o700));
        }
    }
    let updated_at = chrono::Utc::now().to_rfc3339();
    let payload = json!({
        "apiKey": k,
        "apiSecret": s,
        "updatedAt": updated_at,
    });
    std::fs::write(path, serde_json::to_string_pretty(&payload).unwrap_or_default())
        .map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600));
    }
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
    let ts_sec = chrono::Utc::now().timestamp();
    let hdr_map = build_gate_auth_headers("GET", api_path, query, "", creds, ts_sec);
    let mut req = state.http.get(&url);
    for (k, v) in hdr_map {
        req = req.header(&k, v);
    }
    let resp = req.send().await.map_err(|e| GateApiError {
        status: 502,
        label: "NETWORK_ERROR".into(),
        message: e.to_string(),
    })?;
    let status = resp.status().as_u16();
    let val: Value = resp.json().await.unwrap_or(Value::Null);
    if !(200..300).contains(&status) {
        let label = val["label"].as_str().unwrap_or("GATE_ERROR").to_string();
        let message = val["message"]
            .as_str()
            .unwrap_or("Gate API error")
            .to_string();
        return Err(GateApiError {
            status,
            label,
            message,
        });
    }
    Ok(val)
}

fn vf(v: &Value, fb: f64) -> f64 {
    v.as_f64()
        .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
        .filter(|x| x.is_finite())
        .unwrap_or(fb)
}

async fn get_fx_rates(state: &AppState, currencies: &[String]) -> GateFxRates {
    let mut spot_prices = HashMap::new();
    let stables: HashSet<&'static str> = ["USDT", "USDC", "USD", "FDUSD", "DAI", "TUSD", "USDE"].into_iter().collect();
    for c in currencies {
        let cu = c.trim().to_ascii_uppercase();
        if stables.contains(cu.as_str()) {
            spot_prices.insert(cu, 1.0);
        }
    }
    let mut btc_usdt = 60_000.0;
    let base = state.gate_api_base.trim_end_matches('/');
    if let Ok(resp) = state
        .http
        .get(format!("{base}/spot/tickers?currency_pair=BTC_USDT"))
        .send()
        .await
    {
        if let Ok(arr) = resp.json::<Value>().await {
            if let Some(p) = arr.as_array().and_then(|a| a.first()).map(|x| vf(&x["last"], 0.0)) {
                if p > 0.0 {
                    btc_usdt = p;
                }
            }
        }
    }
    spot_prices.insert("BTC".into(), btc_usdt);

    let mut usd_vnd = 25_500.0;
    let mut fx_fallback = true;
    if let Ok(resp) = state.http.get(&state.gate_fx_url).send().await {
        if let Ok(v) = resp.json::<Value>().await {
            let r = vf(&v["rates"]["VND"], 0.0);
            if r > 1000.0 {
                usd_vnd = r;
                fx_fallback = false;
            }
        }
    }
    GateFxRates {
        btc_usdt,
        usd_vnd,
        spot_prices_usdt: spot_prices,
        updated_at: chrono::Utc::now().timestamp_millis(),
        fx_fallback,
    }
}

pub async fn fetch_gate_account_snapshot(
    state: &Arc<AppState>,
    creds: &GateCredentials,
    force_refresh: bool,
) -> Result<(GateAccountSnapshot, GateFxRates), String> {
    let now_ms = chrono::Utc::now().timestamp_millis();
    if !force_refresh {
        if let Some(cached) = state.gate_cache.lock().clone() {
            if let Ok((snap, fx)) = serde_json::from_value::<(GateAccountSnapshot, GateFxRates)>(cached) {
                if now_ms - snap.fetched_at < SNAPSHOT_CACHE_TTL_MS {
                    return Ok((snap, fx));
                }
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

    let results = tokio::join!(
        call_mod("totalBalance", "Wallet Total Balance", "/wallet/total_balance", "currency=USDT"),
        call_mod("totalBalanceBtc", "Wallet Total (BTC)", "/wallet/total_balance", "currency=BTC"),
        call_mod("fee", "Fee Tier", "/wallet/fee", ""),
        call_mod("unifiedMode", "Unified Mode", "/unified/unified_mode", ""),
        call_mod("stockAssets", "Stocks Assets", "/stock/users/assets", ""),
        call_mod("stockPositions", "Stocks Positions", "/stock/positions", ""),
        call_mod("stockTransactions", "Stocks Transactions", "/stock/transactions", "page=1&limit=50"),
        call_mod("earnLends", "Simple Earn Lends", "/earn/uni/lends", ""),
        call_mod("spot", "Spot Accounts", "/spot/accounts", ""),
        call_mod("spotOpenOrders", "Spot Open Orders", "/spot/open_orders", ""),
        call_mod("futures", "Futures USDT", "/futures/usdt/accounts", ""),
    );

    let list = [
        results.0, results.1, results.2, results.3, results.4, results.5,
        results.6, results.7, results.8, results.9, results.10,
    ];
    let mut modules = HashMap::new();
    let mut by_key: HashMap<&'static str, Value> = HashMap::new();
    for (k, val_opt, status) in list {
        modules.insert(k.to_string(), status);
        if let Some(v) = val_opt {
            by_key.insert(k, v);
        }
    }

    let total_usdt_raw = by_key.get("totalBalance");
    let total_btc_raw = by_key.get("totalBalanceBtc");
    let fee_raw = by_key.get("fee");
    let stock_assets_raw = by_key.get("stockAssets").and_then(|v| v.get("data"));
    let spot_arr = by_key.get("spot").and_then(|v| v.as_array()).cloned().unwrap_or_default();
    let earn_arr = by_key.get("earnLends").and_then(|v| v.as_array()).cloned().unwrap_or_default();

    let currencies: Vec<String> = spot_arr
        .iter()
        .filter_map(|b| b["currency"].as_str().map(String::from))
        .chain(earn_arr.iter().filter_map(|e| e["currency"].as_str().map(String::from)))
        .collect();
    let fx = get_fx_rates(state, &currencies).await;

    let spot_balances: Vec<GateSpotBalance> = spot_arr
        .iter()
        .filter_map(|b| {
            let cur = b["currency"].as_str()?.to_ascii_uppercase();
            let avail = vf(&b["available"], 0.0);
            let locked = vf(&b["locked"], 0.0);
            let tot = avail + locked;
            if tot <= 0.0 {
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

    let earn_lends: Vec<GateEarnLend> = earn_arr
        .iter()
        .filter_map(|l| {
            let cur = l["currency"].as_str()?.to_ascii_uppercase();
            let amt = vf(&l["amount"], 0.0);
            let px = *fx.spot_prices_usdt.get(&cur).unwrap_or(&0.0);
            Some(GateEarnLend {
                currency: cur,
                amount: amt,
                value_usdt: amt * px,
            })
        })
        .collect();

    let stock_positions: Vec<GateStockPosition> = by_key
        .get("stockPositions")
        .and_then(|v| v["data"]["list"].as_array())
        .map(|arr| {
            arr.iter()
                .map(|it| {
                    let vol = vf(&it["volume"], 0.0);
                    let avg_cost = vf(&it["avg_cost_price"], 0.0);
                    let last_px = vf(&it["last_price"], 0.0);
                    GateStockPosition {
                        symbol: it["symbol"].as_str().unwrap_or("").into(),
                        symbol_desc: it["symbol_desc"].as_str().unwrap_or("").into(),
                        volume: vol,
                        last_price: last_px,
                        market_value: vol * last_px,
                        cost_basis: vol * avg_cost,
                        position_pnl: vf(&it["position_pnl"], 0.0),
                        today_pnl: vf(&it["today_pnl"], 0.0),
                        pnl_rate_pct: vf(&it["pnl_rate_pct"], 0.0) * 100.0,
                    }
                })
                .collect()
        })
        .unwrap_or_default();

    let stocks_mkt_val = stock_assets_raw
        .map(|d| vf(&d["position_market_value"], 0.0))
        .unwrap_or_else(|| stock_positions.iter().map(|p| p.market_value).sum());
    let stocks_cash = stock_assets_raw.map(|d| vf(&d["balance"], 0.0)).unwrap_or(0.0);
    let stocks_equity = stock_assets_raw
        .map(|d| vf(&d["equity"], stocks_cash + stocks_mkt_val))
        .unwrap_or(stocks_cash + stocks_mkt_val);
    let stocks_cost: f64 = stock_positions.iter().map(|p| p.cost_basis).sum();
    let stocks_roi = if stocks_cost > 0.0 {
        ((stocks_mkt_val - stocks_cost) / stocks_cost) * 100.0
    } else {
        0.0
    };

    let earn_bucket = total_usdt_raw
        .and_then(|v| v["details"]["finance"]["amount"].as_str().or_else(|| v["details"]["finance"]["amount"].as_f64().map(|_| "")))
        .and_then(|_| total_usdt_raw.map(|v| vf(&v["details"]["finance"]["amount"], 0.0)))
        .unwrap_or(0.0);
    let earn_total = if earn_bucket > 0.0 {
        earn_bucket
    } else {
        earn_lends.iter().map(|e| e.value_usdt).sum()
    };
    let spot_total = total_usdt_raw
        .map(|v| vf(&v["details"]["spot"]["amount"], 0.0))
        .filter(|v| *v > 0.0)
        .unwrap_or_else(|| spot_balances.iter().map(|s| s.value_usdt).sum());
    let futures_total = by_key
        .get("futures")
        .map(|v| vf(&v["total"], 0.0))
        .unwrap_or_else(|| total_usdt_raw.map(|v| vf(&v["details"]["futures"]["amount"], 0.0)).unwrap_or(0.0));

    let total_nav_usdt = total_usdt_raw
        .map(|v| vf(&v["total"]["amount"], 0.0))
        .unwrap_or(stocks_equity + earn_total + spot_total + futures_total);
    let total_nav_btc = total_btc_raw
        .map(|v| vf(&v["total"]["amount"], 0.0))
        .unwrap_or_else(|| if fx.btc_usdt > 0.0 { total_nav_usdt / fx.btc_usdt } else { 0.0 });
    let unreal_pnl = total_usdt_raw
        .map(|v| vf(&v["total"]["unrealised_pnl"], 0.0))
        .unwrap_or_else(|| stock_assets_raw.map(|d| vf(&d["position_pnl"], 0.0)).unwrap_or(0.0));

    let total_dividends: f64 = by_key
        .get("stockTransactions")
        .and_then(|v| v["data"]["list"].as_array())
        .map(|arr| {
            arr.iter()
                .filter(|tx| tx["type"].as_str() == Some("dividend"))
                .map(|tx| vf(&tx["change"], 0.0).max(0.0))
                .sum()
        })
        .unwrap_or(0.0);

    let uid = fee_raw.map(|v| v["user_id"].as_i64().unwrap_or(0)).unwrap_or(0);
    let snap = GateAccountSnapshot {
        account_uid: uid,
        fetched_at: now_ms,
        stale: false,
        stale_reason: None,
        unified_mode: by_key
            .get("unifiedMode")
            .and_then(|v| v["mode"].as_str())
            .unwrap_or("classic")
            .to_string(),
        stock_positions,
        earn_lends,
        spot_balances,
        spot_open_orders_count: by_key
            .get("spotOpenOrders")
            .and_then(|v| v.as_array())
            .map(|a| a.len())
            .unwrap_or(0),
        metrics: GateAccountMetrics {
            total_nav_usdt,
            total_nav_btc,
            unrealized_pnl_usdt: unreal_pnl,
            today_pnl_usdt: stock_assets_raw.map(|d| vf(&d["today_pnl"], 0.0)).unwrap_or(0.0),
            stocks_equity_usdt: stocks_equity,
            stocks_cash_usdt: stocks_cash,
            stocks_market_value_usdt: stocks_mkt_val,
            stocks_cost_basis_usdt: stocks_cost,
            stocks_roi_pct: stocks_roi,
            total_dividends_usdt: total_dividends,
            earn_total_usdt: earn_total,
            spot_total_usdt: spot_total,
            futures_total_usdt: futures_total,
        },
        modules,
        raw_sections: None,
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
}
