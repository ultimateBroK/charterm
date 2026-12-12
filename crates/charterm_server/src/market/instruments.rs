use serde::{Deserialize, Serialize};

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
    pub gate_spot_pair: Option<&'static str>,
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

pub fn resolve_symbol(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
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
    let stripped = if PAIRS.iter().any(|p| p.symbol == clean) {
        clean.as_str()
    } else if clean.len() > 6 && (clean.ends_with('M') || clean.ends_with('C') || clean.ends_with('I')) {
        let prefix = &clean[..clean.len() - 1];
        if PAIRS.iter().any(|p| p.symbol == prefix) {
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
            gate_spot_pair: found.gate_spot_pair,
        };
    }
    let decimals = if canonical.contains("JPY") {
        3
    } else if canonical.starts_with("XAU") || canonical.starts_with("XPT") || canonical.starts_with("XPD") {
        2
    } else {
        5
    };
    PairInfo {
        label: canonical.clone(),
        symbol: canonical,
        decimals,
        is_crypto: false,
        gate_spot_pair: None,
    }
}

pub fn all_known_pairs() -> &'static [PairMeta] {
    PAIRS
}

pub fn to_gate_tradfi_symbol(symbol: &str) -> String {
    resolve_symbol(symbol).unwrap_or_else(|| symbol.trim().to_uppercase())
}

pub fn round_dec(val: f64, decimals: u32) -> f64 {
    let factor = 10f64.powi(decimals.min(10) as i32);
    let r = (val * factor).round() / factor;
    if r == 0.0 { 0.0 } else { r }
}
