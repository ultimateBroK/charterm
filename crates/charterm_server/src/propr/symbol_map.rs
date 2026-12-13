use crate::market::instruments::resolve_symbol;

#[derive(Debug, Clone)]
pub struct ProprAssetPreset {
    pub asset: String,
    pub base: String,
    pub quote: String,
    pub label: String,
    pub charterm_symbol: String,
    pub price_decimals: usize,
    pub hl_coin: String,
}

const PRESETS: &[(&str, &str, &str, &str, usize)] = &[
    ("xyz:GOLD", "GOLD", "XAUUSD", "Gold (XAU/USDC)", 2),
    ("xyz:SILVER", "SILVER", "XAGUSD", "Silver (XAG/USDC)", 3),
    ("xyz:PLATINUM", "PLATINUM", "XPTUSD", "Platinum (XPT/USD)", 2),
    ("xyz:PALLADIUM", "PALLADIUM", "XPDUSD", "Palladium (XPD/USD)", 2),
    ("xyz:COPPER", "COPPER", "XCU", "Copper (XCU/USD)", 4),
    ("xyz:EUR", "EUR", "EURUSD", "Euro (EUR/USD)", 5),
    ("xyz:GBP", "GBP", "GBPUSD", "British Pound (GBP/USD)", 5),
    ("xyz:JPY", "JPY", "USDJPY", "USD / JPY", 3),
    ("xyz:DXY", "DXY", "USIDX", "US Dollar Index (DXY)", 3),
    ("BTC", "BTC", "BTCUSD", "Bitcoin (BTC/USDC)", 1),
    ("ETH", "ETH", "ETHUSD", "Ethereum (ETH/USDC)", 2),
    ("SOL", "SOL", "SOLUSD", "Solana (SOL/USDC)", 2),
    ("DOGE", "DOGE", "DOGEUSD", "Dogecoin (DOGE/USDC)", 5),
    ("XRP", "XRP", "XRPUSD", "XRP (XRP/USDC)", 4),
    ("xyz:XYZ100", "XYZ100", "NAS100", "Nasdaq 100 (NAS100)", 2),
    ("xyz:SP500", "SP500", "US500", "S&P 500 (US500)", 2),
    ("xyz:JP225", "JP225", "JPN225", "Nikkei 225 (JPN225)", 2),
    ("xyz:KR200", "KR200", "KR200", "KOSPI 200 (KR200)", 2),
    ("xyz:CL", "CL", "XTIUSD", "WTI Crude Oil (XTIUSD)", 2),
    ("xyz:BRENTOIL", "BRENTOIL", "XBRUSD", "Brent Crude Oil (XBRUSD)", 2),
    ("xyz:NATGAS", "NATGAS", "NG", "Natural Gas (NG)", 3),
    ("xyz:WHEAT", "WHEAT", "WHEAT", "Wheat", 2),
    ("xyz:NVDA", "NVDA", "NVDA", "NVIDIA (NVDA)", 2),
    ("xyz:TSLA", "TSLA", "TSLA", "Tesla (TSLA)", 2),
    ("xyz:AAPL", "AAPL", "AAPL", "Apple (AAPL)", 2),
];

pub fn resolve_propr_asset(raw: &str) -> ProprAssetPreset {
    let trimmed = raw.trim();
    let upper = trimmed.to_ascii_uppercase();
    for &(asset, base, csym, label, dec) in PRESETS {
        if upper == asset.to_ascii_uppercase() || upper == base || upper == csym {
            return ProprAssetPreset {
                asset: asset.into(),
                base: base.into(),
                quote: "USDC".into(),
                label: label.into(),
                charterm_symbol: csym.into(),
                price_decimals: dec,
                hl_coin: asset.into(),
            };
        }
    }

    if let Some(canon) = resolve_symbol(trimmed) {
        let cu = canon.to_ascii_uppercase();
        for &(asset, base, csym, label, dec) in PRESETS {
            if cu == csym {
                return ProprAssetPreset {
                    asset: asset.into(),
                    base: base.into(),
                    quote: "USDC".into(),
                    label: label.into(),
                    charterm_symbol: csym.into(),
                    price_decimals: dec,
                    hl_coin: asset.into(),
                };
            }
        }
    }

    let stripped = upper.strip_prefix("XYZ:").unwrap_or(&upper);
    let base = stripped
        .strip_suffix("USDT")
        .or_else(|| stripped.strip_suffix("USDC"))
        .or_else(|| stripped.strip_suffix("USD"))
        .unwrap_or(stripped)
        .to_string();
    let asset = if trimmed.to_ascii_lowercase().starts_with("xyz:") {
        format!("xyz:{base}")
    } else {
        base.clone()
    };
    let csym: String = stripped.into();
    ProprAssetPreset {
        asset: asset.clone(),
        base,
        quote: "USDC".into(),
        label: upper,
        charterm_symbol: csym,
        price_decimals: 2,
        hl_coin: asset,
    }
}

pub fn resolve_hyperliquid_coin_strict(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let upper = trimmed.to_ascii_uppercase();
    if let Some(dyn_meta) = crate::market::instruments::get_dynamic_instrument(&upper) {
        if let Some(coin) = dyn_meta.propr_coin {
            return Some(coin);
        }
    }
    for &(asset, base, csym, _, _) in PRESETS {
        if upper == asset.to_ascii_uppercase() || upper == base || upper == csym {
            return Some(asset.to_string());
        }
    }
    if let Some(canon) = resolve_symbol(trimmed) {
        let cu = canon.to_ascii_uppercase();
        if let Some(dyn_meta) = crate::market::instruments::get_dynamic_instrument(&cu) {
            if let Some(coin) = dyn_meta.propr_coin {
                return Some(coin);
            }
        }
        for &(asset, base, csym, _, _) in PRESETS {
            if cu == csym || cu == base {
                return Some(asset.to_string());
            }
        }
    }
    if let Some((prefix, ticker)) = trimmed.split_once(':') {
        if !prefix.is_empty() && !ticker.is_empty() {
            return Some(format!("{}:{}", prefix.to_ascii_lowercase(), ticker.to_ascii_uppercase()));
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_resolve_propr_asset_mappings() {
        assert_eq!(resolve_propr_asset("XAUUSD").asset, "xyz:GOLD");
        assert_eq!(resolve_propr_asset("EURUSD").asset, "xyz:EUR");
        assert_eq!(resolve_propr_asset("BTCUSDT").asset, "BTC");
        assert_eq!(resolve_propr_asset("DXY").asset, "xyz:DXY");
    }
}
