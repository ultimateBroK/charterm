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
    ("xyz:ALUMINIUM", "ALUMINIUM", "XAL", "Aluminium (XAL/USD)", 2),
    ("xyz:EUR", "EUR", "EURUSD", "Euro (EUR/USD)", 5),
    ("xyz:GBP", "GBP", "GBPUSD", "British Pound (GBP/USD)", 5),
    ("xyz:JPY", "JPY", "USDJPY", "USD / JPY", 3),
    ("xyz:DXY", "DXY", "USIDX", "US Dollar Index (DXY)", 3),
    ("BTC", "BTC", "BTCUSD", "Bitcoin (BTC/USDC)", 1),
    ("ETH", "ETH", "ETHUSD", "Ethereum (ETH/USDC)", 2),
    ("SOL", "SOL", "SOLUSD", "Solana (SOL/USDC)", 2),
    ("DOGE", "DOGE", "DOGEUSD", "Dogecoin (DOGE/USDC)", 5),
    ("XRP", "XRP", "XRPUSD", "XRP (XRP/USDC)", 4),
    ("AVAX", "AVAX", "AVAXUSD", "Avalanche (AVAX/USDC)", 2),
    ("LINK", "LINK", "LINKUSD", "Chainlink (LINK/USDC)", 3),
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

    if let Some(dyn_meta) = crate::market::instruments::get_dynamic_instrument(&upper) {
        if let Some(coin) = dyn_meta.propr_coin {
            let base = coin.split(':').next_back().unwrap_or(&coin).to_ascii_uppercase();
            return ProprAssetPreset {
                asset: coin.clone(),
                base,
                quote: "USDC".into(),
                label: dyn_meta.label,
                charterm_symbol: dyn_meta.symbol,
                price_decimals: dyn_meta.decimals as usize,
                hl_coin: coin,
            };
        }
    }

    if let Some(canon) = resolve_symbol(trimmed) {
        let cu = canon.to_ascii_uppercase();
        if let Some(dyn_meta) = crate::market::instruments::get_dynamic_instrument(&cu) {
            if let Some(coin) = dyn_meta.propr_coin {
                let base = coin.split(':').next_back().unwrap_or(&coin).to_ascii_uppercase();
                return ProprAssetPreset {
                    asset: coin.clone(),
                    base,
                    quote: "USDC".into(),
                    label: dyn_meta.label,
                    charterm_symbol: dyn_meta.symbol,
                    price_decimals: dyn_meta.decimals as usize,
                    hl_coin: coin,
                };
            }
        }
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

    if let Some((prefix, ticker)) = trimmed.split_once(':') {
        let p = prefix.trim().to_ascii_lowercase();
        let t = ticker.trim().to_ascii_uppercase();
        if !p.is_empty() && !t.is_empty() {
            let asset = format!("{p}:{t}");
            let csym = if p == "xyz" { t.clone() } else { asset.clone() };
            return ProprAssetPreset {
                asset: asset.clone(),
                base: t.clone(),
                quote: "USDC".into(),
                label: format!("{t} ({p})"),
                charterm_symbol: csym,
                price_decimals: 2,
                hl_coin: asset,
            };
        }
    }

    let base = upper
        .strip_suffix("USDT")
        .or_else(|| upper.strip_suffix("USDC"))
        .or_else(|| upper.strip_suffix("USD"))
        .unwrap_or(&upper)
        .to_string();
    ProprAssetPreset {
        asset: base.clone(),
        base,
        quote: "USDC".into(),
        label: upper.clone(),
        charterm_symbol: upper,
        price_decimals: 2,
        hl_coin: trimmed.to_string(),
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
        assert_eq!(resolve_propr_asset("AVAXUSD").asset, "AVAX");
        assert_eq!(resolve_propr_asset("XAL").asset, "xyz:ALUMINIUM");
        assert_eq!(resolve_propr_asset("para:drv").asset, "para:DRV");

        crate::market::instruments::register_dynamic_instruments(vec![
            crate::market::instruments::DynamicInstrumentMeta {
                symbol: "MSFT".into(),
                label: "Microsoft".into(),
                decimals: 2,
                asset_class: "equity".into(),
                gate_type: None,
                gate_symbol: None,
                propr_coin: Some("xyz:MSFT".into()),
            },
        ]);
        assert_eq!(resolve_propr_asset("MSFT").asset, "xyz:MSFT");
        assert_eq!(
            resolve_hyperliquid_coin_strict("MSFT").as_deref(),
            Some("xyz:MSFT")
        );
    }
}
