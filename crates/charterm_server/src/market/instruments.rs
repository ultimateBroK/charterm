use parking_lot::RwLock;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::OnceLock;

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct PairMeta {
    pub symbol: &'static str,
    pub label: &'static str,
    pub decimals: u32,
    pub is_crypto: bool,
    pub gate_spot_pair: Option<&'static str>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PairInfo {
    pub symbol: String,
    pub label: String,
    pub decimals: u32,
    pub is_crypto: bool,
    pub gate_spot_pair: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DynamicInstrumentMeta {
    pub symbol: String,
    pub label: String,
    pub decimals: u32,
    pub asset_class: String,
    pub gate_type: Option<String>,
    pub gate_symbol: Option<String>,
    pub propr_coin: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GateMarketType {
    TradFi,
    Spot,
}

static DYNAMIC_INSTRUMENTS: OnceLock<RwLock<HashMap<String, DynamicInstrumentMeta>>> =
    OnceLock::new();

fn dynamic_registry() -> &'static RwLock<HashMap<String, DynamicInstrumentMeta>> {
    DYNAMIC_INSTRUMENTS.get_or_init(|| RwLock::new(HashMap::new()))
}

pub fn register_dynamic_instruments(items: Vec<DynamicInstrumentMeta>) {
    if items.is_empty() {
        return;
    }
    let mut reg = dynamic_registry().write();
    for mut item in items {
        let key = item.symbol.trim().to_uppercase();
        if key.is_empty() {
            continue;
        }
        item.symbol = key.clone();
        if let Some(existing) = reg.get(&key) {
            if item.gate_type.is_none() {
                item.gate_type = existing.gate_type.clone();
            }
            if item.gate_symbol.is_none() {
                item.gate_symbol = existing.gate_symbol.clone();
            }
            if item.propr_coin.is_none() {
                item.propr_coin = existing.propr_coin.clone();
            }
        }
        reg.insert(key, item);
    }
}

pub fn get_dynamic_instrument(symbol: &str) -> Option<DynamicInstrumentMeta> {
    let key = symbol.trim().to_uppercase();
    if key.is_empty() {
        return None;
    }
    dynamic_registry().read().get(&key).cloned()
}

pub const DEFAULT_WATCHLIST: &[&str] = &[
    "XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "XAGUSD", "BTCUSD",
];

pub const MAX_WATCHLIST: usize = 12;

static PAIRS: &[PairMeta] = &[
    PairMeta { symbol: "EURUSD", label: "EUR / USD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "GBPUSD", label: "GBP / USD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "USDJPY", label: "USD / JPY", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "USDCHF", label: "USD / CHF", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "AUDUSD", label: "AUD / USD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "USDCAD", label: "USD / CAD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "NZDUSD", label: "NZD / USD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "EURGBP", label: "EUR / GBP", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "EURJPY", label: "EUR / JPY", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "GBPJPY", label: "GBP / JPY", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "EURCHF", label: "EUR / CHF", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "GBPCHF", label: "GBP / CHF", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "AUDJPY", label: "AUD / JPY", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "CADJPY", label: "CAD / JPY", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "NZDJPY", label: "NZD / JPY", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "CHFJPY", label: "CHF / JPY", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "EURAUD", label: "EUR / AUD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "EURCAD", label: "EUR / CAD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "EURNZD", label: "EUR / NZD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "GBPAUD", label: "GBP / AUD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "GBPCAD", label: "GBP / CAD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "GBPNZD", label: "GBP / NZD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "AUDCAD", label: "AUD / CAD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "AUDCHF", label: "AUD / CHF", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "AUDNZD", label: "AUD / NZD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "NZDCAD", label: "NZD / CAD", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "NZDCHF", label: "NZD / CHF", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "CADCHF", label: "CAD / CHF", decimals: 5, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "XAUUSD", label: "Gold / USD", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "XAGUSD", label: "Silver / USD", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "XPTUSD", label: "Platinum / USD", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "XPDUSD", label: "Palladium / USD", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "XTIUSD", label: "WTI Crude Oil", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "XBRUSD", label: "Brent Crude Oil", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "NAS100", label: "Nasdaq 100", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "US30", label: "Dow Jones 30", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "US500", label: "S&P 500", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "GER40", label: "DAX 40", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "UK100", label: "FTSE 100", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "JPN225", label: "Nikkei 225", decimals: 2, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "USIDX", label: "US Dollar Index", decimals: 3, is_crypto: false, gate_spot_pair: None },
    PairMeta { symbol: "BTCUSD", label: "Bitcoin / USD", decimals: 2, is_crypto: true, gate_spot_pair: Some("BTC_USDT") },
    PairMeta { symbol: "ETHUSD", label: "Ethereum / USD", decimals: 2, is_crypto: true, gate_spot_pair: Some("ETH_USDT") },
    PairMeta { symbol: "SOLUSD", label: "Solana / USD", decimals: 2, is_crypto: true, gate_spot_pair: Some("SOL_USDT") },
    PairMeta { symbol: "XRPUSD", label: "Ripple / USD", decimals: 4, is_crypto: true, gate_spot_pair: Some("XRP_USDT") },
    PairMeta { symbol: "DOGEUSD", label: "Dogecoin / USD", decimals: 5, is_crypto: true, gate_spot_pair: Some("DOGE_USDT") },
];

pub fn is_registered_crypto(symbol: &str) -> bool {
    let upper = symbol.trim().to_uppercase();
    if let Some(p) = PAIRS.iter().find(|p| p.symbol == upper) {
        return p.is_crypto;
    }
    if let Some(dyn_meta) = get_dynamic_instrument(&upper) {
        return dyn_meta.asset_class == "crypto"
            || dyn_meta.gate_type.as_deref() == Some("spot");
    }
    false
}

pub fn is_registered_tradfi(symbol: &str) -> bool {
    let upper = symbol.trim().to_uppercase();
    if let Some(p) = PAIRS.iter().find(|p| p.symbol == upper) {
        return !p.is_crypto;
    }
    if let Some(dyn_meta) = get_dynamic_instrument(&upper) {
        return dyn_meta.asset_class != "crypto"
            && dyn_meta.gate_type.as_deref() != Some("spot");
    }
    false
}

pub fn from_gate_spot_pair(pair: &str) -> String {
    let upper = pair.trim().to_uppercase();
    let mut parts = upper.splitn(2, '_');
    let base = parts.next().unwrap_or("");
    let quote = parts.next().unwrap_or("");
    if quote == "USDT" || quote == "USD" {
        format!("{base}USD")
    } else {
        format!("{base}{quote}")
    }
}

pub fn to_gate_spot_pair(symbol: &str) -> String {
    let upper = symbol.trim().to_uppercase();
    if let Some(dyn_meta) = get_dynamic_instrument(&upper) {
        if dyn_meta.gate_type.as_deref() == Some("spot") {
            if let Some(gs) = dyn_meta.gate_symbol {
                return gs;
            }
        }
    }
    if let Some(p) = PAIRS.iter().find(|p| p.symbol == upper) {
        if let Some(sp) = p.gate_spot_pair {
            return sp.to_string();
        }
    }
    let clean: String = upper
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect();
    if clean.contains('_') {
        return clean;
    }
    if let Some(base) = clean.strip_suffix("USDT") {
        return format!("{base}_USDT");
    }
    if let Some(base) = clean.strip_suffix("USD") {
        if !base.is_empty() {
            return format!("{base}_USDT");
        }
    }
    format!("{clean}_USDT")
}

pub fn resolve_symbol(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let upper_raw = trimmed.to_uppercase();

    // 1. Exact match in static PAIRS or dynamic registry (preserves tickers like ETHFIUSD, SUIUSD, NVDA)
    if PAIRS.iter().any(|p| p.symbol == upper_raw) {
        return Some(upper_raw);
    }
    if let Some(dyn_meta) = get_dynamic_instrument(&upper_raw) {
        return Some(dyn_meta.symbol);
    }
    // Explicit HIP-3 syntax (e.g. xyz:GOLD, para:DRV)
    if let Some((prefix, ticker)) = upper_raw.split_once(':') {
        if !prefix.is_empty()
            && prefix.len() <= 12
            && prefix.chars().all(|c| c.is_ascii_alphanumeric())
            && !ticker.is_empty()
            && ticker.len() <= 20
            && ticker
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        {
            return Some(upper_raw);
        }
    }
    // Gate Spot format like SUI_USDT -> SUIUSD
    if let Some(base) = upper_raw.strip_suffix("_USDT") {
        if !base.is_empty() && base.chars().all(|c| c.is_ascii_alphanumeric()) {
            return Some(from_gate_spot_pair(&upper_raw));
        }
    }

    let before_dot = trimmed.split('.').next().unwrap_or(trimmed);
    let clean: String = before_dot
        .to_uppercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect();
    if clean.is_empty() {
        return None;
    }
    let is_known = |s: &str| {
        PAIRS.iter().any(|p| p.symbol == s) || get_dynamic_instrument(s).is_some()
    };
    let stripped = if is_known(&clean) {
        clean.as_str()
    } else if let Some(prefix) = ["RAW", "PRO", "ECN"].iter().find_map(|sfx| {
        clean
            .strip_suffix(sfx)
            .filter(|p| p.len() >= 6 && (is_known(p) || p.chars().all(|c| c.is_ascii_alphabetic())))
    }) {
        prefix
    } else if clean.len() > 6
        && (clean.ends_with('M') || clean.ends_with('C') || clean.ends_with('I'))
    {
        let prefix = &clean[..clean.len() - 1];
        if is_known(prefix) {
            prefix
        } else {
            clean.as_str()
        }
    } else {
        clean.as_str()
    };

    let aliased = match stripped {
        "GOLD" | "XAU" => "XAUUSD",
        "SILVER" | "XAG" => "XAGUSD",
        "WTI" | "USOIL" => "XTIUSD",
        "BRENT" | "UKOIL" => "XBRUSD",
        "US100" | "USTEC" | "NDX" => "NAS100",
        "SPX500" | "SP500" => "US500",
        "DAX" | "DE40" => "GER40",
        "FTSE" => "UK100",
        "JP225" | "NIKKEI" => "JPN225",
        "DXY" => "USIDX",
        "BTC" | "BTCUSDT" => "BTCUSD",
        "ETH" | "ETHUSDT" => "ETHUSD",
        "SOL" | "SOLUSDT" => "SOLUSD",
        "XRP" | "XRPUSDT" => "XRPUSD",
        "DOGE" | "DOGEUSDT" => "DOGEUSD",
        other => other,
    };
    Some(aliased.to_string())
}

pub fn pair_info(symbol: &str) -> PairInfo {
    let canonical = resolve_symbol(symbol).unwrap_or_else(|| "XAUUSD".to_string());
    if let Some(found) = PAIRS.iter().find(|p| p.symbol == canonical) {
        return PairInfo {
            symbol: found.symbol.to_string(),
            label: found.label.to_string(),
            decimals: found.decimals,
            is_crypto: found.is_crypto,
            gate_spot_pair: found.gate_spot_pair.map(str::to_string),
        };
    }
    if let Some(dyn_meta) = get_dynamic_instrument(&canonical) {
        let is_crypto = dyn_meta.asset_class == "crypto"
            || dyn_meta.gate_type.as_deref() == Some("spot");
        let gate_spot_pair = if is_crypto {
            dyn_meta
                .gate_symbol
                .clone()
                .or_else(|| Some(to_gate_spot_pair(&dyn_meta.symbol)))
        } else {
            None
        };
        return PairInfo {
            symbol: dyn_meta.symbol,
            label: dyn_meta.label,
            decimals: dyn_meta.decimals,
            is_crypto,
            gate_spot_pair,
        };
    }
    let is_crypto = crate::market::schedule::is_crypto_symbol(&canonical);
    let decimals = if is_crypto {
        2
    } else if canonical.contains("JPY") {
        3
    } else if canonical.starts_with("XAU")
        || canonical.starts_with("XPT")
        || canonical.starts_with("XPD")
    {
        2
    } else if canonical.starts_with("XAG") {
        3
    } else if canonical.len() == 6 && canonical.chars().all(|c| c.is_ascii_alphabetic()) {
        5
    } else {
        2
    };
    PairInfo {
        gate_spot_pair: if is_crypto {
            Some(to_gate_spot_pair(&canonical))
        } else {
            None
        },
        label: canonical.clone(),
        symbol: canonical,
        decimals,
        is_crypto,
    }
}

pub fn all_known_pairs() -> &'static [PairMeta] {
    PAIRS
}

pub fn to_gate_tradfi_symbol(symbol: &str) -> String {
    let canonical = resolve_symbol(symbol).unwrap_or_else(|| symbol.trim().to_uppercase());
    if let Some(dyn_meta) = get_dynamic_instrument(&canonical) {
        if dyn_meta.gate_type.as_deref() == Some("tradfi") {
            if let Some(gs) = dyn_meta.gate_symbol {
                return gs;
            }
        }
    }
    canonical
}

pub fn canonicalize_gate_symbol(symbol: &str) -> Option<(GateMarketType, String)> {
    let canonical = resolve_symbol(symbol)?;
    if let Some(p) = PAIRS.iter().find(|p| p.symbol == canonical) {
        if p.is_crypto {
            return Some((
                GateMarketType::Spot,
                p.gate_spot_pair
                    .map(str::to_string)
                    .unwrap_or_else(|| to_gate_spot_pair(&canonical)),
            ));
        }
    }
    if let Some(dyn_meta) = get_dynamic_instrument(&canonical) {
        if let (Some(gt), Some(gs)) = (dyn_meta.gate_type.as_deref(), dyn_meta.gate_symbol) {
            return Some((
                if gt == "spot" {
                    GateMarketType::Spot
                } else {
                    GateMarketType::TradFi
                },
                gs,
            ));
        }
    }
    let info = pair_info(&canonical);
    if info.is_crypto {
        Some((
            GateMarketType::Spot,
            info.gate_spot_pair
                .unwrap_or_else(|| to_gate_spot_pair(&canonical)),
        ))
    } else {
        Some((GateMarketType::TradFi, to_gate_tradfi_symbol(&canonical)))
    }
}

pub fn round_dec(val: f64, decimals: u32) -> f64 {
    let factor = 10f64.powi(decimals.min(10) as i32);
    let r = (val * factor).round() / factor;
    if r == 0.0 { 0.0 } else { r }
}
