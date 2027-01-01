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
            | "VOLX"
            | "CHCUSD"
            | "HSCHKD"
            | "SGCSGD"
            | "TW88"
            | "SWI20"
            | "NETH25"
            | "ES35"
            | "SA40"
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
    let key = format!("catalog:v3:{source}");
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
    tradfi_contracts(raw_list, false)
}

pub(crate) fn tradfi_contracts(raw_list: &[Value], include_variants:bool) -> Vec<SourceSymbolItem> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for row in raw_list {
        if !include_variants && row.get("is_base").and_then(|v| v.as_bool()) == Some(false) {
            continue;
        }
        let Some(raw_sym) = row.get("symbol").and_then(|v| v.as_str()) else {
            continue;
        };
        let sym = raw_sym.trim().to_ascii_uppercase();
        if sym.is_empty() || !seen.insert(sym.clone()) {
            continue;
        }
        let is_explicit_crypto = all_known_pairs()
            .iter()
            .any(|p| p.symbol == sym && p.is_crypto)
            || crate::market::schedule::is_explicit_crypto_symbol(&sym);
        let inferred_ac = asset_class_of(&sym, is_explicit_crypto);
        let ac = match row.get("category_id").and_then(|v| v.as_i64()) {
            Some(1) => "metal",
            Some(2) => "equity",
            Some(3) => "index",
            Some(5) => "commodity",
            Some(13) => "crypto",
            Some(4) => {
                if is_explicit_crypto {
                    "crypto"
                } else if matches!(inferred_ac, "metal" | "commodity" | "index") {
                    inferred_ac
                } else {
                    "forex"
                }
            }
            _ => inferred_ac,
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

pub(crate) fn decimals_from_tick_size(raw: Option<&str>) -> u32 {
    let Some(text) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return 2;
    };
    let Some((_, frac)) = text.split_once('.') else {
        return 0;
    };
    (frac.trim_end_matches('0').len() as u32).min(8)
}

fn futures_label(sym: &str, ac: &str) -> String {
    let base = sym.strip_suffix("_USDT").unwrap_or(sym);
    let known = match sym {
        "XAU_USDT" => Some("Gold Perp"),
        "XAG_USDT" => Some("Silver Perp"),
        "XPT_USDT" => Some("Platinum Perp"),
        "XPD_USDT" => Some("Palladium Perp"),
        "XCU_USDT" => Some("Copper Perp"),
        "EURUSD_USDT" => Some("EUR / USD Perp"),
        "GBPUSD_USDT" => Some("GBP / USD Perp"),
        "NAS100_USDT" => Some("Nasdaq 100 Perp"),
        "SPX500_USDT" => Some("S&P 500 Perp"),
        "US30_USDT" => Some("Dow Jones 30 Perp"),
        "GER40_USDT" => Some("DAX 40 Perp"),
        "UK100_USDT" => Some("FTSE 100 Perp"),
        "JPN225_USDT" => Some("Nikkei 225 Perp"),
        "HK50_USDT" => Some("Hang Seng 50 Perp"),
        "CL_USDT" => Some("WTI Crude Oil Perp"),
        "BZ_USDT" => Some("Brent Crude Oil Perp"),
        "NG_USDT" => Some("Natural Gas Perp"),
        "BTC_USDT" => Some("Bitcoin Perp"),
        "ETH_USDT" => Some("Ethereum Perp"),
        "SOL_USDT" => Some("Solana Perp"),
        _ => None,
    };
    if let Some(label) = known {
        return label.to_string();
    }
    match ac {
        "equity" => format!("{base} Stock Perp"),
        "index" => format!("{base} Index Perp"),
        "metal" => format!("{base} Metal Perp"),
        "forex" => format!("{base} FX Perp"),
        "commodity" => format!("{base} Commodity Perp"),
        _ => format!("{base} / USDT Perp"),
    }
}

pub(crate) fn futures_contracts(raw_list: &[Value]) -> Vec<SourceSymbolItem> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for row in raw_list {
        if row.get("in_delisting").and_then(|v| v.as_bool()) == Some(true) {
            continue;
        }
        if let Some(status) = row.get("status").and_then(|v| v.as_str()) {
            if !status.is_empty() && !status.eq_ignore_ascii_case("trading") {
                continue;
            }
        }
        let Some(raw_sym) = row.get("name").and_then(|v| v.as_str()) else {
            continue;
        };
        let sym = raw_sym.trim().to_ascii_uppercase();
        if sym.is_empty() || !sym.ends_with("_USDT") || !seen.insert(sym.clone()) {
            continue;
        }
        let ac = match row
            .get("contract_type")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .unwrap_or("")
            .to_ascii_lowercase()
            .as_str()
        {
            "metals" => "metal",
            "forex" => "forex",
            "indices" => "index",
            "commodities" => "commodity",
            "stocks" => "equity",
            _ => "crypto",
        };
        let decimals = decimals_from_tick_size(
            row.get("order_price_round").and_then(|v| v.as_str()),
        );
        let base_lower = sym
            .strip_suffix("_USDT")
            .unwrap_or(&sym)
            .to_ascii_lowercase();
        let icon_url = (ac == "crypto").then(|| {
            format!("https://icon.gateimg.com/images/coin_icon/64/{base_lower}.png")
        });
        out.push(SourceSymbolItem {
            label: futures_label(&sym, ac),
            symbol: sym.clone(),
            provider_symbol: sym,
            asset_class: ac.to_string(),
            decimals,
            source: "gate".to_string(),
            market_type: "perp".to_string(),
            has_live_ws: Some(true),
            icon_url,
        });
    }
    out.sort_by(|a, b| {
        let ca = asset_class_rank(&a.asset_class);
        let cb = asset_class_rank(&b.asset_class);
        if ca != cb {
            return ca.cmp(&cb);
        }
        let pa = futures_priority(&a.symbol);
        let pb = futures_priority(&b.symbol);
        if pa != pb {
            return pa.cmp(&pb);
        }
        a.symbol.cmp(&b.symbol)
    });
    out
}

fn futures_priority(sym: &str) -> u32 {
    match sym {
        "XAU_USDT" | "EURUSD_USDT" | "NAS100_USDT" | "CL_USDT" | "NVDA_USDT" | "BTC_USDT" => 1,
        "XAG_USDT" | "GBPUSD_USDT" | "SPX500_USDT" | "BZ_USDT" | "TSLA_USDT" | "ETH_USDT" => 2,
        "XPT_USDT" | "US30_USDT" | "NG_USDT" | "AAPL_USDT" | "SOL_USDT" => 3,
        "XPD_USDT" | "GER40_USDT" | "MSFT_USDT" | "XRP_USDT" => 4,
        "XCU_USDT" | "UK100_USDT" | "ORCL_USDT" | "DOGE_USDT" => 5,
        "PAXG_USDT" | "JPN225_USDT" | "HK50_USDT" | "BNB_USDT" => 6,
        _ => 9999,
    }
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

const GATE_LAST_GOOD_TTL_MS: i64 = 2 * 60 * 60_000;
const GATE_SPOT_LAST_GOOD_KEY: &str = "catalog:gate:spot-last-good";
const GATE_TRADFI_LAST_GOOD_KEY: &str = "catalog:gate:tradfi-last-good";

async fn fetch_gate_json_with_retry(
    client: &reqwest::Client,
    url: &str,
    label: &str,
) -> Option<Value> {
    let mut last_err = String::new();
    for attempt in 0..2 {
        match client
            .get(url)
            .header("Accept", "application/json")
            .timeout(Duration::from_secs(15))
            .send()
            .await
        {
            Ok(resp) => {
                let status = resp.status();
                if status.is_success() {
                    match resp.json::<Value>().await {
                        Ok(val) => return Some(val),
                        Err(e) => last_err = format!("json parse error: {e}"),
                    }
                } else {
                    last_err = format!("HTTP {status}");
                }
            }
            Err(e) => last_err = format!("request error: {e}"),
        }
        if attempt == 0 {
            tokio::time::sleep(Duration::from_millis(250)).await;
        }
    }
    eprintln!("[catalog] Gate {label} fetch failed ({url}): {last_err}");
    None
}

async fn scan_gate_symbols(state: &AppState) -> SourceCatalogResponse {
    let base = state.gate_api_base.trim_end_matches('/');
    let tradfi_url = format!("{base}/tradfi/symbols");
    let spot_url = format!("{base}/spot/tickers");

    let (tradfi_val, spot_val) = tokio::join!(
        fetch_gate_json_with_retry(&state.http, &tradfi_url, "tradfi/symbols"),
        fetch_gate_json_with_retry(&state.http, &spot_url, "spot/tickers"),
    );

    let mut tradfi_items = Vec::new();
    if let Some(val) = tradfi_val {
        if let Some(list) = val
            .get("data")
            .and_then(|d| d.get("list"))
            .and_then(|l| l.as_array())
        {
            tradfi_items = parse_gate_tradfi_symbols(list);
        }
    }
    let tradfi_ok = !tradfi_items.is_empty();
    if tradfi_ok {
        if let Ok(v) = serde_json::to_value(&tradfi_items) {
            state
                .forex_cache
                .set(GATE_TRADFI_LAST_GOOD_KEY.to_string(), v, GATE_LAST_GOOD_TTL_MS);
        }
    } else if let Some(hit) = state.forex_cache.get(GATE_TRADFI_LAST_GOOD_KEY) {
        if let Ok(cached) = serde_json::from_value::<Vec<SourceSymbolItem>>(hit) {
            tradfi_items = cached;
        }
    }

    let mut spot_items = Vec::new();
    if let Some(val) = spot_val {
        if let Some(arr) = val.as_array() {
            spot_items = parse_gate_spot_tickers(arr, 100);
        }
    }
    let spot_ok = !spot_items.is_empty();
    if spot_ok {
        if let Ok(v) = serde_json::to_value(&spot_items) {
            state
                .forex_cache
                .set(GATE_SPOT_LAST_GOOD_KEY.to_string(), v, GATE_LAST_GOOD_TTL_MS);
        }
    } else if let Some(hit) = state.forex_cache.get(GATE_SPOT_LAST_GOOD_KEY) {
        if let Ok(cached) = serde_json::from_value::<Vec<SourceSymbolItem>>(hit) {
            spot_items = cached;
        }
    }
    if spot_items.is_empty() {
        spot_items = static_fallback_symbols("gate")
            .into_iter()
            .filter(|i| i.asset_class == "crypto")
            .collect();
    }

    let mut combined = tradfi_items;
    let mut seen: HashSet<String> = combined.iter().map(|i| i.symbol.clone()).collect();
    for s in spot_items {
        if seen.insert(s.symbol.clone()) {
            combined.push(s);
        }
    }

    let is_fallback = combined.is_empty();
    let is_partial = !tradfi_ok || !spot_ok;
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
        fallback: (is_fallback || is_partial).then_some(true),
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
    crate::propr::fetch_public_json_resilient(state, cfg_url, "GET", None).await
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

    let xyz_payload = json!({ "type": "meta", "dex": "xyz" });
    let main_payload = json!({ "type": "meta" });
    let (xyz_val, main_val, cfg_val) = tokio::join!(
        crate::propr::fetch_public_json_resilient(state, &hl_url, "POST", Some(&xyz_payload)),
        crate::propr::fetch_public_json_resilient(state, &hl_url, "POST", Some(&main_payload)),
        fetch_propr_universe_config(state, &cfg_url),
    );

    let xyz_universe = xyz_val
        .as_ref()
        .and_then(|val| val.get("universe"))
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let main_universe = main_val
        .as_ref()
        .and_then(|val| val.get("universe"))
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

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
    let key = format!("catalog:v3:{norm_src}");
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
    let key = format!("catalog:v3:{norm_src}");
    if state.forex_cache.get(&key).is_some() {
        return;
    }
    let _ = get_source_symbol_catalog(state, norm_src, false).await;
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use axum::{routing::get, Json, Router};
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;
    use tokio::net::TcpListener;

    #[test]
    fn gate_tradfi_crypto_pairs_classify_as_crypto_not_forex_and_indices_stay_index() {
        let items = parse_gate_tradfi_symbols(&[
            json!({ "symbol": "BTCUSD", "symbol_desc": "Bitcoin", "category_id": 13, "price_precision": 2, "is_base": true }),
            json!({ "symbol": "ETHUSD", "symbol_desc": "Ethereum", "category_id": 13, "price_precision": 2, "is_base": true }),
            json!({ "symbol": "CHCUSD", "symbol_desc": "China A50", "category_id": 3, "price_precision": 2, "is_base": true }),
            json!({ "symbol": "HSCHKD", "symbol_desc": "China H-Shares", "category_id": 3, "price_precision": 2, "is_base": true }),
            json!({ "symbol": "SGCSGD", "symbol_desc": "STI 30", "category_id": 3, "price_precision": 2, "is_base": true }),
            json!({ "symbol": "EURUSD", "symbol_desc": "EUR / USD", "category_id": 4, "price_precision": 5, "is_base": true }),
            json!({ "symbol": "USDCHF", "symbol_desc": "USD / CHF", "category_id": 4, "price_precision": 5, "is_base": true }),
            json!({ "symbol": "USDCAD", "symbol_desc": "USD / CAD", "category_id": 4, "price_precision": 5, "is_base": true }),
            json!({ "symbol": "USDCNH", "symbol_desc": "USD / CNH", "category_id": 4, "price_precision": 5, "is_base": true }),
            json!({ "symbol": "USDTWD", "symbol_desc": "USD / TWD", "category_id": 4, "price_precision": 3, "is_base": true }),
            json!({ "symbol": "USDTRY", "symbol_desc": "USD / TRY", "category_id": 4, "price_precision": 4, "is_base": true }),
            json!({ "symbol": "NVDA", "symbol_desc": "NVIDIA Corp", "category_id": 2, "price_precision": 2, "is_base": true }),
            json!({ "symbol": "SOLV", "symbol_desc": "Solventum Corp", "category_id": 2, "price_precision": 2, "is_base": true }),
        ]);

        assert_eq!(items.iter().find(|i| i.symbol == "BTCUSD").unwrap().asset_class, "crypto");
        assert_eq!(items.iter().find(|i| i.symbol == "ETHUSD").unwrap().asset_class, "crypto");
        assert_eq!(items.iter().find(|i| i.symbol == "CHCUSD").unwrap().asset_class, "index");
        assert_eq!(items.iter().find(|i| i.symbol == "HSCHKD").unwrap().asset_class, "index");
        assert_eq!(items.iter().find(|i| i.symbol == "SGCSGD").unwrap().asset_class, "index");
        assert_eq!(items.iter().find(|i| i.symbol == "EURUSD").unwrap().asset_class, "forex");
        assert_eq!(items.iter().find(|i| i.symbol == "USDCHF").unwrap().asset_class, "forex");
        assert_eq!(items.iter().find(|i| i.symbol == "USDCAD").unwrap().asset_class, "forex");
        assert_eq!(items.iter().find(|i| i.symbol == "USDCNH").unwrap().asset_class, "forex");
        assert_eq!(items.iter().find(|i| i.symbol == "USDTWD").unwrap().asset_class, "forex");
        assert_eq!(items.iter().find(|i| i.symbol == "USDTRY").unwrap().asset_class, "forex");
        assert_eq!(items.iter().find(|i| i.symbol == "NVDA").unwrap().asset_class, "equity");
        assert_eq!(items.iter().find(|i| i.symbol == "SOLV").unwrap().asset_class, "equity");
    }

    #[tokio::test]
    async fn gate_spot_failure_falls_back_without_dropping_crypto_and_recovers_on_retry() {
        let spot_calls = Arc::new(AtomicUsize::new(0));
        let spot_calls_clone = spot_calls.clone();
        let app = Router::new()
            .route(
                "/tradfi/symbols",
                get(|| async {
                    Json(json!({
                        "data": {
                            "list": [
                                { "symbol": "XAUUSD", "symbol_desc": "Gold", "category_id": 1, "price_precision": 2, "is_base": true },
                                { "symbol": "BTCUSD", "symbol_desc": "Bitcoin", "category_id": 13, "price_precision": 2, "is_base": true },
                                { "symbol": "CHCUSD", "symbol_desc": "China A50", "category_id": 3, "price_precision": 2, "is_base": true }
                            ]
                        }
                    }))
                }),
            )
            .route(
                "/spot/tickers",
                get(move || {
                    let n = spot_calls_clone.fetch_add(1, Ordering::SeqCst);
                    async move {
                        if n < 2 {
                            (
                                axum::http::StatusCode::SERVICE_UNAVAILABLE,
                                Json(json!({ "error": "upstream down" })),
                            )
                        } else {
                            (
                                axum::http::StatusCode::OK,
                                Json(json!([
                                    { "currency_pair": "SOL_USDT", "last": "140.5", "quote_volume": "95000000" },
                                    { "currency_pair": "HYPE_USDT", "last": "28.4", "quote_volume": "42000000" }
                                ])),
                            )
                        }
                    }
                }),
            );
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

        let dir = std::env::temp_dir().join(format!("charterm_catalog_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let drizzle_dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let mut state = AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            dir.clone(),
            dir.clone(),
            dir.clone(),
        );
        state.gate_api_base = format!("http://{addr}");

        // First scan: spot fails both initial + retry -> fallback crypto preserved, fallback flag set (short TTL)
        let first = get_source_symbol_catalog(&state, "gate", true).await;
        assert_eq!(first.fallback, Some(true));
        assert!(first.symbols.iter().any(|s| s.symbol == "SOLUSD" && s.asset_class == "crypto"));
        assert_eq!(first.symbols.iter().find(|s| s.symbol == "CHCUSD").unwrap().asset_class, "index");

        // Second scan (force_refresh): spot succeeds -> full live spot list restored & fallback cleared
        let second = get_source_symbol_catalog(&state, "gate", true).await;
        assert_eq!(second.fallback, None);
        assert!(second.symbols.iter().any(|s| s.symbol == "HYPEUSD" && s.market_type == "spot"));
        assert_eq!(second.symbols.iter().find(|s| s.symbol == "CHCUSD").unwrap().asset_class, "index");

        let _ = std::fs::remove_dir_all(&dir);
    }
}
