use crate::market::cache::ForexCache;
use crate::market::instruments::{
    all_known_pairs, from_gate_spot_pair, register_dynamic_instruments, to_gate_tradfi_symbol,
    DynamicInstrumentMeta,
};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::time::Duration;

const HYPERLIQUID_INFO_URL: &str = "https://api.hyperliquid.xyz/info";
const PROPR_UNIVERSE_CONFIG_URL: &str = "https://www.propr.xyz/api/universe/config";
const CATALOG_TTL_MS: i64 = 15 * 60_000;
const FALLBACK_TTL_MS: i64 = 30_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceSymbolItem {
    pub symbol: String,
    pub provider_symbol: String,
    pub label: String,
    pub asset_class: String,
    pub decimals: u32,
    pub source: String,
    pub market_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_live_ws: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceCatalogResponse {
    pub source: String,
    pub total: usize,
    pub counts_by_class: HashMap<String, usize>,
    pub symbols: Vec<SourceSymbolItem>,
    pub scanned_at: String,
    pub cached: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fallback: Option<bool>,
}

fn asset_class_rank(ac: &str) -> usize {
    match ac {
        "metal" => 0,
        "forex" => 1,
        "index" => 2,
        "commodity" => 3,
        "equity" => 4,
        "crypto" => 5,
        _ => 99,
    }
}

fn featured_priority(sym: &str) -> u32 {
    match sym {
        "XAUUSD" | "EURUSD" | "NAS100" | "XTIUSD" | "NVDA" | "BTCUSD" => 1,
        "XAGUSD" | "GBPUSD" | "US500" | "XBRUSD" | "TSLA" | "ETHUSD" => 2,
        "XPTUSD" | "USDJPY" | "US30" | "NG" | "AAPL" | "SOLUSD" => 3,
        "XPDUSD" | "USDCHF" | "GER40" | "WHEAT" | "MSFT" | "XRPUSD" => 4,
        "XCU" | "AUDUSD" | "UK100" | "SOYBEAN" | "AMZN" | "HYPEUSD" => 5,
        "USDCAD" | "JPN225" | "META" | "BNBUSD" => 6,
        "NZDUSD" | "HK50" | "GOOGL" | "DOGEUSD" => 7,
        "EURJPY" | "USIDX" | "AMD" | "SUIUSD" => 8,
        "GBPJPY" | "US2000" | "PLTR" | "ADAUSD" => 9,
        "EURGBP" | "KR200" | "COIN" | "LINKUSD" => 10,
        "MSTR" | "AVAXUSD" => 11,
        "AVGO" | "LTCUSD" => 12,
        "NFLX" | "NEARUSD" => 13,
        "ORCL" | "UNIUSD" => 14,
        "MU" | "AAVEUSD" => 15,
        "TSM" => 16,
        _ => 9999,
    }
}

fn asset_class_of(symbol: &str, is_crypto: bool) -> &'static str {
    if is_crypto {
        return "crypto";
    }
    let u = symbol.trim().to_ascii_uppercase();
    if u.starts_with("XAU")
        || u.starts_with("XAG")
        || u.starts_with("XPT")
        || u.starts_with("XPD")
        || matches!(u.as_str(), "XCU" | "XAL" | "XNI" | "XPB")
    {
        "metal"
    } else if u.starts_with("XTI")
        || u.starts_with("XBR")
        || matches!(u.as_str(), "NG" | "WHEAT" | "SOYBEAN" | "CORN")
    {
        "commodity"
    } else if matches!(
        u.as_str(),
        "NAS100"
            | "US30"
            | "US500"
            | "US2000"
            | "GER40"
            | "UK100"
            | "JPN225"
            | "HK50"
            | "AUS200"
            | "FRA40"
            | "EUSTX50"
            | "KR200"
            | "USIDX"
            | "VIX"
    ) {
        "index"
    } else if u.len() == 6 && u.chars().all(|c| c.is_ascii_alphabetic()) {
        "forex"
    } else {
        "equity"
    }
}

fn infer_decimals_from_price(price: f64, fallback: u32) -> u32 {
    if !price.is_finite() || price <= 0.0 {
        return fallback;
    }
    if price >= 10.0 {
        2
    } else if price >= 1.0 {
        3
    } else if price >= 0.05 {
        4
    } else if price >= 0.001 {
        5
    } else {
        6
    }
}

fn infer_decimals_for_tradfi(sym: &str, ac: &str) -> u32 {
    if let Some(p) = all_known_pairs().iter().find(|p| p.symbol == sym) {
        return p.decimals;
    }
    if ac == "forex" {
        if sym.ends_with("JPY")
            || sym.ends_with("HUF")
            || sym.ends_with("INR")
            || sym.ends_with("TWD")
            || sym.ends_with("THB")
        {
            return 3;
        }
        return 5;
    }
    if sym.starts_with("XAG") {
        return 3;
    }
    2
}

fn build_counts_by_class(items: &[SourceSymbolItem]) -> HashMap<String, usize> {
    let mut counts: HashMap<String, usize> = [
        ("metal", 0),
        ("forex", 0),
        ("index", 0),
        ("commodity", 0),
        ("equity", 0),
        ("crypto", 0),
    ]
    .into_iter()
    .map(|(k, v)| (k.to_string(), v))
    .collect();
    for item in items {
        *counts.entry(item.asset_class.clone()).or_insert(0) += 1;
    }
    counts
}

fn sort_catalog_items(items: &mut [SourceSymbolItem]) {
    items.sort_by(|a, b| {
        let ca = asset_class_rank(&a.asset_class);
        let cb = asset_class_rank(&b.asset_class);
        if ca != cb {
            return ca.cmp(&cb);
        }
        let pa = featured_priority(&a.symbol);
        let pb = featured_priority(&b.symbol);
        if pa != pb {
            return pa.cmp(&pb);
        }
        let ha = a.has_live_ws.unwrap_or(false);
        let hb = b.has_live_ws.unwrap_or(false);
        if ha != hb {
            return hb.cmp(&ha);
        }
        a.symbol.cmp(&b.symbol)
    });
}

fn register_catalog_into_runtime(items: &[SourceSymbolItem]) {
    let dyn_list: Vec<DynamicInstrumentMeta> = items
        .iter()
        .map(|item| {
            let (gate_type, gate_symbol, propr_coin) = match item.source.as_str() {
                "gate" => (
                    Some(if item.market_type == "spot" {
                        "spot".to_string()
                    } else {
                        "tradfi".to_string()
                    }),
                    Some(item.provider_symbol.clone()),
                    None,
                ),
                "propr" => (None, None, Some(item.provider_symbol.clone())),
                _ => (None, None, None),
            };
            DynamicInstrumentMeta {
                symbol: item.symbol.clone(),
                label: item.label.clone(),
                decimals: item.decimals,
                asset_class: item.asset_class.clone(),
                gate_type,
                gate_symbol,
                propr_coin,
            }
        })
        .collect();
    register_dynamic_instruments(dyn_list);
}

fn static_fallback_symbols(source: &str) -> Vec<SourceSymbolItem> {
    let mut items: Vec<SourceSymbolItem> = all_known_pairs()
        .iter()
        .map(|p| {
            let ac = asset_class_of(p.symbol, p.is_crypto);
            let provider_symbol = p
                .gate_spot_pair
                .map(str::to_string)
                .unwrap_or_else(|| to_gate_tradfi_symbol(p.symbol));
            let market_type = if source == "mt5" {
                "mt5"
            } else if p.is_crypto {
                "spot"
            } else {
                "tradfi"
            };
            SourceSymbolItem {
                symbol: p.symbol.to_string(),
                provider_symbol,
                label: p.label.to_string(),
                asset_class: ac.to_string(),
                decimals: p.decimals,
                source: source.to_string(),
                market_type: market_type.to_string(),
                has_live_ws: None,
                icon_url: None,
            }
        })
        .collect();
    sort_catalog_items(&mut items);
    items
}

pub fn build_source_catalog(
    cache: &ForexCache,
    source: &str,
    force_refresh: bool,
) -> SourceCatalogResponse {
    let key = format!("catalog:{source}");
    if !force_refresh {
        if let Some(hit) = cache.get(&key) {
            if let Ok(mut parsed) = serde_json::from_value::<SourceCatalogResponse>(hit) {
                parsed.cached = true;
                return parsed;
            }
        }
    }

    let symbols = static_fallback_symbols(source);
    let counts_by_class = build_counts_by_class(&symbols);
    SourceCatalogResponse {
        source: source.to_string(),
        total: symbols.len(),
        counts_by_class,
        symbols,
        scanned_at: chrono::Utc::now().to_rfc3339(),
        cached: false,
        fallback: Some(true),
    }
}

fn is_excluded_stablecoin(base: &str) -> bool {
    matches!(
        base,
        "USDC"
            | "USDT"
            | "FDUSD"
            | "USDE"
            | "DAI"
            | "TUSD"
            | "USDD"
            | "PYUSD"
            | "USD1"
            | "USDP"
            | "BUSD"
            | "EURT"
            | "EURC"
            | "USDG"
            | "RLUSD"
            | "GUSD"
            | "SUSD"
            | "FRAX"
            | "CRVUSD"
            | "USDS"
    )
}

fn is_leveraged_etf(base: &str) -> bool {
    let b = base.as_bytes();
    b.len() >= 3
        && matches!(b[b.len() - 1], b'L' | b'S')
        && matches!(b[b.len() - 2], b'2' | b'3' | b'5')
}

pub fn parse_gate_tradfi_symbols(raw_list: &[Value]) -> Vec<SourceSymbolItem> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for row in raw_list {
        if row.get("is_base").and_then(|v| v.as_bool()) == Some(false) {
            continue;
        }
        let Some(raw_sym) = row.get("symbol").and_then(|v| v.as_str()) else {
            continue;
        };
        let sym = raw_sym.trim().to_ascii_uppercase();
        if sym.is_empty() || !seen.insert(sym.clone()) {
            continue;
        }
        let ac = match row.get("category_id").and_then(|v| v.as_i64()) {
            Some(1) => "metal",
            Some(2) => "equity",
            Some(3) => "index",
            Some(4) => "forex",
            Some(5) => "commodity",
            _ => asset_class_of(&sym, false),
        };
        let precision = row
            .get("price_precision")
            .and_then(|v| v.as_u64())
            .filter(|&p| p <= 8)
            .map(|p| p as u32)
            .unwrap_or_else(|| infer_decimals_for_tradfi(&sym, ac));
        let known_label = all_known_pairs()
            .iter()
            .find(|p| p.symbol == sym)
            .map(|p| p.label.to_string());
        let desc = row
            .get("symbol_desc")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        let label = known_label.or(desc).unwrap_or_else(|| sym.clone());
        let icon_url = row
            .get("icon_link")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| s.starts_with("http"))
            .map(str::to_string);
        out.push(SourceSymbolItem {
            symbol: sym.clone(),
            provider_symbol: sym,
            label,
            asset_class: ac.to_string(),
            decimals: precision,
            source: "gate".to_string(),
            market_type: "tradfi".to_string(),
            has_live_ws: None,
            icon_url,
        });
    }
    out
}

pub fn parse_gate_spot_tickers(raw_tickers: &[Value], limit: usize) -> Vec<SourceSymbolItem> {
    struct Cand {
        pair: String,
        base: String,
        symbol: String,
        vol: f64,
        last: f64,
    }
    let mut candidates = Vec::new();
    for row in raw_tickers {
        let Some(raw_pair) = row.get("currency_pair").and_then(|v| v.as_str()) else {
            continue;
        };
        let pair = raw_pair.trim().to_ascii_uppercase();
        let Some(base) = pair.strip_suffix("_USDT") else {
            continue;
        };
        if base.len() < 2
            || base.len() > 12
            || !base.chars().all(|c| c.is_ascii_alphanumeric())
            || is_excluded_stablecoin(base)
            || is_leveraged_etf(base)
        {
            continue;
        }
        let vol = row
            .get("quote_volume")
            .and_then(|v| v.as_f64().or_else(|| v.as_str()?.parse().ok()))
            .unwrap_or(0.0);
        let last = row
            .get("last")
            .and_then(|v| v.as_f64().or_else(|| v.as_str()?.parse().ok()))
            .unwrap_or(0.0);
        if !vol.is_finite() || vol <= 0.0 || !last.is_finite() || last <= 0.0 {
            continue;
        }
        candidates.push(Cand {
            symbol: from_gate_spot_pair(&pair),
            base: base.to_string(),
            pair,
            vol,
            last,
        });
    }
    candidates.sort_by(|a, b| {
        b.vol
            .partial_cmp(&a.vol)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    candidates.truncate(limit.max(10));
    candidates
        .into_iter()
        .map(|c| {
            let known = all_known_pairs().iter().find(|p| p.symbol == c.symbol);
            SourceSymbolItem {
                symbol: c.symbol.clone(),
                provider_symbol: c.pair,
                label: known
                    .map(|p| p.label.to_string())
                    .unwrap_or_else(|| format!("{} / USDT", c.base)),
                asset_class: "crypto".to_string(),
                decimals: known
                    .map(|p| p.decimals)
                    .unwrap_or_else(|| infer_decimals_from_price(c.last, 2)),
                source: "gate".to_string(),
                market_type: "spot".to_string(),
                has_live_ws: None,
                icon_url: Some(format!(
                    "https://icon.gateimg.com/images/coin_icon/64/{}.png",
                    c.base.to_lowercase()
                )),
            }
        })
        .collect()
}

async fn scan_gate_symbols(state: &AppState) -> SourceCatalogResponse {
    let base = state.gate_api_base.trim_end_matches('/');
    let tradfi_url = format!("{base}/tradfi/symbols");
    let spot_url = format!("{base}/spot/tickers");

    let (tradfi_res, spot_res) = tokio::join!(
        state
            .http
            .get(&tradfi_url)
            .header("Accept", "application/json")
            .timeout(Duration::from_secs(8))
            .send(),
        state
            .http
            .get(&spot_url)
            .header("Accept", "application/json")
            .timeout(Duration::from_secs(8))
            .send(),
    );

    let mut tradfi_items = Vec::new();
    if let Ok(resp) = tradfi_res {
        if resp.status().is_success() {
            if let Ok(val) = resp.json::<Value>().await {
                if let Some(list) = val
                    .get("data")
                    .and_then(|d| d.get("list"))
                    .and_then(|l| l.as_array())
                {
                    tradfi_items = parse_gate_tradfi_symbols(list);
                }
            }
        }
    }

    let mut spot_items = Vec::new();
    if let Ok(resp) = spot_res {
        if resp.status().is_success() {
            if let Ok(val) = resp.json::<Value>().await {
                if let Some(arr) = val.as_array() {
                    spot_items = parse_gate_spot_tickers(arr, 100);
                }
            }
        }
    }

    let mut combined = tradfi_items;
    let mut seen: HashSet<String> = combined.iter().map(|i| i.symbol.clone()).collect();
    for s in spot_items {
        if seen.insert(s.symbol.clone()) {
            combined.push(s);
        }
    }

    let is_fallback = combined.is_empty();
    let mut symbols = if is_fallback {
        static_fallback_symbols("gate")
    } else {
        combined
    };
    sort_catalog_items(&mut symbols);
    register_catalog_into_runtime(&symbols);
    let counts_by_class = build_counts_by_class(&symbols);
    SourceCatalogResponse {
        source: "gate".to_string(),
        total: symbols.len(),
        counts_by_class,
        symbols,
        scanned_at: chrono::Utc::now().to_rfc3339(),
        cached: false,
        fallback: is_fallback.then_some(true),
    }
}

fn xyz_canonical_override(coin_upper: &str) -> Option<(&'static str, &'static str, &'static str, u32)> {
    match coin_upper {
        "XYZ:GOLD" => Some(("XAUUSD", "Gold (XAU/USDC)", "metal", 2)),
        "XYZ:SILVER" => Some(("XAGUSD", "Silver (XAG/USDC)", "metal", 3)),
        "XYZ:PLATINUM" => Some(("XPTUSD", "Platinum (XPT/USDC)", "metal", 2)),
        "XYZ:PALLADIUM" => Some(("XPDUSD", "Palladium (XPD/USDC)", "metal", 2)),
        "XYZ:COPPER" => Some(("XCU", "Copper (XCU/USDC)", "metal", 4)),
        "XYZ:ALUMINIUM" => Some(("XAL", "Aluminium (XAL/USDC)", "metal", 2)),
        "XYZ:EUR" => Some(("EURUSD", "EUR / USD", "forex", 5)),
        "XYZ:GBP" => Some(("GBPUSD", "GBP / USD", "forex", 5)),
        "XYZ:JPY" => Some(("USDJPY", "USD / JPY", "forex", 3)),
        "XYZ:KRW" => Some(("USDKRW", "USD / KRW", "forex", 2)),
        "XYZ:DXY" => Some(("USIDX", "US Dollar Index (DXY)", "index", 3)),
        "XYZ:XYZ100" => Some(("NAS100", "Nasdaq 100", "index", 2)),
        "XYZ:SP500" => Some(("US500", "S&P 500", "index", 2)),
        "XYZ:JP225" => Some(("JPN225", "Nikkei 225", "index", 2)),
        "XYZ:KR200" => Some(("KR200", "KOSPI 200", "index", 2)),
        "XYZ:NIFTY" => Some(("NIFTY", "Nifty 50 Index", "index", 2)),
        "XYZ:IBOV" => Some(("IBOV", "Ibovespa Index", "index", 2)),
        "XYZ:VIX" => Some(("VIX", "Volatility Index (VIX)", "index", 2)),
        "XYZ:CL" => Some(("XTIUSD", "WTI Crude Oil", "commodity", 2)),
        "XYZ:BRENTOIL" => Some(("XBRUSD", "Brent Crude Oil", "commodity", 2)),
        "XYZ:NATGAS" => Some(("NG", "Natural Gas", "commodity", 3)),
        "XYZ:WHEAT" => Some(("WHEAT", "Wheat", "commodity", 2)),
        "XYZ:CORN" => Some(("CORN", "Corn", "commodity", 2)),
        "XYZ:URANIUM" => Some(("URANIUM", "Uranium", "commodity", 2)),
        "XYZ:TTF" => Some(("TTF", "Dutch TTF Natural Gas", "commodity", 2)),
        _ => None,
    }
}

fn propr_icon_url(provider_symbol: &str) -> String {
    format!(
        "https://www.propr.xyz/api/asset-icon?asset={}",
        crate::http::guard::encode_uri_component(provider_symbol)
    )
}

async fn fetch_propr_universe_config(state: &AppState, cfg_url: &str) -> Option<Value> {
    let resp = state
        .http
        .get(cfg_url)
        .header("Accept", "application/json")
        .timeout(Duration::from_secs(8))
        .send()
        .await
        .ok()?;
    let st = resp.status().as_u16();
    let ct = resp
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();
    let srv = resp
        .headers()
        .get("server")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();
    let txt = resp.text().await.unwrap_or_default();
    if (200..300).contains(&st) {
        return serde_json::from_str::<Value>(&txt).ok();
    }
    if state.propr_api_base_override.is_none()
        && crate::propr::is_cloudflare_html_challenge(st, &ct, &srv, &txt)
    {
        let out = tokio::process::Command::new("curl")
            .args([
                "-fsSL",
                "--max-time",
                "8",
                "-H",
                "Accept: application/json",
                cfg_url,
            ])
            .output()
            .await
            .ok()?;
        if out.status.success() {
            return serde_json::from_slice::<Value>(&out.stdout).ok();
        }
    }
    None
}

async fn scan_propr_symbols(state: &AppState) -> SourceCatalogResponse {
    let hl_url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__hl_info", b.trim_end_matches('/')))
        .unwrap_or_else(|| HYPERLIQUID_INFO_URL.to_string());
    let cfg_url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__universe/config", b.trim_end_matches('/')))
        .unwrap_or_else(|| PROPR_UNIVERSE_CONFIG_URL.to_string());

    let (xyz_res, main_res, cfg_val) = tokio::join!(
        state
            .http
            .post(&hl_url)
            .json(&json!({ "type": "meta", "dex": "xyz" }))
            .timeout(Duration::from_secs(8))
            .send(),
        state
            .http
            .post(&hl_url)
            .json(&json!({ "type": "meta" }))
            .timeout(Duration::from_secs(8))
            .send(),
        fetch_propr_universe_config(state, &cfg_url),
    );

    let mut xyz_universe = Vec::new();
    if let Ok(resp) = xyz_res {
        if resp.status().is_success() {
            if let Ok(val) = resp.json::<Value>().await {
                if let Some(arr) = val.get("universe").and_then(|v| v.as_array()) {
                    xyz_universe = arr.clone();
                }
            }
        }
    }

    let mut main_universe = Vec::new();
    if let Ok(resp) = main_res {
        if resp.status().is_success() {
            if let Ok(val) = resp.json::<Value>().await {
                if let Some(arr) = val.get("universe").and_then(|v| v.as_array()) {
                    main_universe = arr.clone();
                }
            }
        }
    }

    let mut has_whitelist = false;
    let mut whitelisted = HashSet::new();
    let mut raw_names = HashMap::new();
    if let Some(val) = cfg_val {
        if let Some(arr) = val.get("data").and_then(|v| v.as_array()) {
            for entry in arr {
                let status = entry
                    .get("status")
                    .and_then(|s| s.as_str())
                    .unwrap_or("");
                if !status.eq_ignore_ascii_case("whitelisted") {
                    continue;
                }
                if let Some(asset) = entry.get("asset").and_then(|a| a.as_str()) {
                    let raw = asset.trim();
                    if !raw.is_empty() {
                        let upper = raw.to_ascii_uppercase();
                        whitelisted.insert(upper.clone());
                        raw_names.insert(upper, raw.to_string());
                    }
                }
            }
            has_whitelist = !whitelisted.is_empty();
        }
    }

    let is_known_unlisted_propr = |upper_coin: &str| -> bool {
        matches!(
            upper_coin,
            "XYZ:EUR"
                | "XYZ:GBP"
                | "XYZ:JPY"
                | "XYZ:DXY"
                | "XYZ:PLATINUM"
                | "XYZ:PALLADIUM"
                | "XYZ:ALUMINIUM"
                | "XYZ:JP225"
                | "XYZ:NATGAS"
                | "XYZ:WHEAT"
        )
    };
    let ws_marks = state.propr_ws.get_latest_marks();
    let mut seen_symbols = HashSet::new();
    let mut seen_assets = HashSet::new();
    let mut out = Vec::new();

    let mut push_item = |item: SourceSymbolItem| {
        let key = item.symbol.to_ascii_uppercase();
        if !seen_symbols.insert(key) {
            return;
        }
        seen_assets.insert(item.provider_symbol.to_ascii_uppercase());
        out.push(item);
    };

    for row in &xyz_universe {
        if row.get("isDelisted").and_then(|v| v.as_bool()) == Some(true) {
            continue;
        }
        let Some(coin_raw) = row.get("name").and_then(|v| v.as_str()) else {
            continue;
        };
        let coin = coin_raw.trim();
        let upper_coin = coin.to_ascii_uppercase();
        if coin.is_empty()
            || (has_whitelist && !whitelisted.contains(&upper_coin))
            || (!has_whitelist && is_known_unlisted_propr(&upper_coin))
        {
            continue;
        }
        let live_mark = ws_marks.get(coin).copied().filter(|p| *p > 0.0);
        let has_live_ws = live_mark.is_some();
        if let Some((sym, label, ac, dec)) = xyz_canonical_override(&upper_coin) {
            push_item(SourceSymbolItem {
                symbol: sym.to_string(),
                provider_symbol: coin.to_string(),
                label: label.to_string(),
                asset_class: ac.to_string(),
                decimals: dec,
                source: "propr".to_string(),
                market_type: "hip3".to_string(),
                has_live_ws: Some(has_live_ws),
                icon_url: Some(propr_icon_url(coin)),
            });
            continue;
        }
        let ticker = coin
            .split_once(':')
            .map(|(_, t)| t.to_ascii_uppercase())
            .unwrap_or_else(|| upper_coin.clone());
        let decimals = live_mark
            .map(|px| infer_decimals_from_price(px, 2))
            .unwrap_or(2);
        push_item(SourceSymbolItem {
            symbol: ticker.clone(),
            provider_symbol: coin.to_string(),
            label: format!("{ticker} (HIP-3)"),
            asset_class: "equity".to_string(),
            decimals,
            source: "propr".to_string(),
            market_type: "hip3".to_string(),
            has_live_ws: Some(has_live_ws),
            icon_url: Some(propr_icon_url(coin)),
        });
    }

    for row in &main_universe {
        if row.get("isDelisted").and_then(|v| v.as_bool()) == Some(true) {
            continue;
        }
        let Some(coin_raw) = row.get("name").and_then(|v| v.as_str()) else {
            continue;
        };
        let coin = coin_raw.trim();
        let upper_coin = coin.to_ascii_uppercase();
        if coin.is_empty() || (has_whitelist && !whitelisted.contains(&upper_coin)) {
            continue;
        }
        let live_mark = ws_marks.get(coin).copied().filter(|p| *p > 0.0);
        let has_live_ws = live_mark.is_some();
        let sym = format!("{upper_coin}USD");
        let known = all_known_pairs().iter().find(|p| p.symbol == sym);
        push_item(SourceSymbolItem {
            symbol: sym,
            provider_symbol: coin.to_string(),
            label: known
                .map(|p| p.label.to_string())
                .unwrap_or_else(|| format!("{coin} / USDC")),
            asset_class: "crypto".to_string(),
            decimals: known
                .map(|p| p.decimals)
                .unwrap_or_else(|| live_mark.map(|px| infer_decimals_from_price(px, 2)).unwrap_or(2)),
            source: "propr".to_string(),
            market_type: "perp".to_string(),
            has_live_ws: Some(has_live_ws),
            icon_url: Some(propr_icon_url(coin)),
        });
    }

    for (coin, &px) in &ws_marks {
        if !px.is_finite() || px <= 0.0 {
            continue;
        }
        let upper_coin = coin.to_ascii_uppercase();
        if has_whitelist && !whitelisted.contains(&upper_coin) {
            continue;
        }
        if let Some((prefix, ticker)) = coin.split_once(':') {
            if prefix.eq_ignore_ascii_case("xyz") {
                continue;
            }
            push_item(SourceSymbolItem {
                symbol: format!("{}:{}", prefix.to_ascii_uppercase(), ticker.to_ascii_uppercase()),
                provider_symbol: coin.clone(),
                label: format!("{} ({})", ticker.to_ascii_uppercase(), prefix.to_ascii_lowercase()),
                asset_class: "equity".to_string(),
                decimals: infer_decimals_from_price(px, 2),
                source: "propr".to_string(),
                market_type: "hip3".to_string(),
                has_live_ws: Some(true),
                icon_url: Some(propr_icon_url(coin)),
            });
        } else {
            push_item(SourceSymbolItem {
                symbol: format!("{upper_coin}USD"),
                provider_symbol: coin.clone(),
                label: format!("{coin} / USDC"),
                asset_class: "crypto".to_string(),
                decimals: infer_decimals_from_price(px, 2),
                source: "propr".to_string(),
                market_type: "perp".to_string(),
                has_live_ws: Some(true),
                icon_url: Some(propr_icon_url(coin)),
            });
        }
    }

    drop(push_item);
    if has_whitelist {
        let missing: Vec<String> = whitelisted
            .iter()
            .filter(|upper_asset| !seen_assets.contains(*upper_asset))
            .map(|upper_asset| raw_names.get(upper_asset).unwrap_or(upper_asset).clone())
            .collect();
        for raw_coin in missing {
            if let Some((prefix, ticker)) = raw_coin.split_once(':') {
                if prefix.eq_ignore_ascii_case("xyz") {
                    continue;
                }
                let sym = format!("{}:{}", prefix.to_ascii_uppercase(), ticker.to_ascii_uppercase());
                if seen_symbols.insert(sym.clone()) {
                    out.push(SourceSymbolItem {
                        symbol: sym,
                        provider_symbol: raw_coin.clone(),
                        label: format!("{} ({})", ticker.to_ascii_uppercase(), prefix.to_ascii_lowercase()),
                        asset_class: "crypto".to_string(),
                        decimals: 3,
                        source: "propr".to_string(),
                        market_type: "hip3".to_string(),
                        has_live_ws: Some(false),
                        icon_url: Some(propr_icon_url(&raw_coin)),
                    });
                }
            }
        }
    }

    let is_fallback = out.is_empty();
    let mut symbols = if is_fallback {
        static_fallback_symbols("propr")
    } else {
        out
    };
    sort_catalog_items(&mut symbols);
    register_catalog_into_runtime(&symbols);
    let counts_by_class = build_counts_by_class(&symbols);
    SourceCatalogResponse {
        source: "propr".to_string(),
        total: symbols.len(),
        counts_by_class,
        symbols,
        scanned_at: chrono::Utc::now().to_rfc3339(),
        cached: false,
        fallback: is_fallback.then_some(true),
    }
}

async fn scan_mt5_symbols(state: &AppState) -> SourceCatalogResponse {
    let mut items = static_fallback_symbols("mt5");
    let mut seen: HashSet<String> = items.iter().map(|i| i.symbol.clone()).collect();
    if let Some((ep, key)) = state.mt5_worker.active_endpoint() {
        let mw_symbols = state.mt5_worker.mcp_client().get_marketwatch_symbols(&ep, &key).await;
        for raw in mw_symbols {
            let clean = raw.trim().to_ascii_uppercase();
            if clean.is_empty() {
                continue;
            }
            let base = clean.split('.').next().unwrap_or(&clean);
            let stripped = base
                .strip_suffix("RAW")
                .or_else(|| base.strip_suffix("PRO"))
                .or_else(|| base.strip_suffix("ECN"))
                .or_else(|| base.strip_suffix('M'))
                .or_else(|| base.strip_suffix('#'))
                .unwrap_or(base);
            if seen.contains(stripped) || seen.contains(&clean) {
                continue;
            }
            seen.insert(clean.clone());
            let is_crypto = crate::market::schedule::is_crypto_symbol(stripped);
            let ac = asset_class_of(stripped, is_crypto);
            let decimals = infer_decimals_for_tradfi(stripped, ac);
            items.push(SourceSymbolItem {
                symbol: clean.clone(),
                provider_symbol: raw.trim().to_string(),
                label: clean,
                asset_class: ac.to_string(),
                decimals,
                source: "mt5".to_string(),
                market_type: "mt5".to_string(),
                has_live_ws: None,
                icon_url: None,
            });
        }
    }
    sort_catalog_items(&mut items);
    register_catalog_into_runtime(&items);
    let counts_by_class = build_counts_by_class(&items);
    SourceCatalogResponse {
        source: "mt5".to_string(),
        total: items.len(),
        counts_by_class,
        symbols: items,
        scanned_at: chrono::Utc::now().to_rfc3339(),
        cached: false,
        fallback: None,
    }
}

pub async fn get_source_symbol_catalog(
    state: &AppState,
    source: &str,
    force_refresh: bool,
) -> SourceCatalogResponse {
    let norm_src = match source.trim().to_ascii_lowercase().as_str() {
        "propr" => "propr",
        "mt5" => "mt5",
        _ => "gate",
    };
    let key = format!("catalog:{norm_src}");
    if !force_refresh {
        if let Some(hit) = state.forex_cache.get(&key) {
            if let Ok(mut parsed) = serde_json::from_value::<SourceCatalogResponse>(hit) {
                parsed.cached = true;
                return parsed;
            }
        }
    }

    let res = match norm_src {
        "propr" => scan_propr_symbols(state).await,
        "mt5" => scan_mt5_symbols(state).await,
        _ => scan_gate_symbols(state).await,
    };

    let ttl = if res.fallback == Some(true) {
        FALLBACK_TTL_MS
    } else {
        CATALOG_TTL_MS
    };
    if let Ok(val) = serde_json::to_value(&res) {
        state.forex_cache.set(key, val, ttl);
    }
    res
}

pub async fn ensure_source_catalog_loaded(state: &AppState, source: &str) {
    let norm_src = match source.trim().to_ascii_lowercase().as_str() {
        "propr" => "propr",
        "mt5" => "mt5",
        _ => "gate",
    };
    let key = format!("catalog:{norm_src}");
    if state.forex_cache.get(&key).is_some() {
        return;
    }
    let _ = get_source_symbol_catalog(state, norm_src, false).await;
}
