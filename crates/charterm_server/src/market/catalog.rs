use crate::market::cache::ForexCache;
use crate::market::instruments::{all_known_pairs, to_gate_tradfi_symbol};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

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
}

fn asset_class_of(symbol: &str, is_crypto: bool) -> &'static str {
    if is_crypto {
        "crypto"
    } else if symbol.starts_with("XAU")
        || symbol.starts_with("XAG")
        || symbol.starts_with("XPT")
        || symbol.starts_with("XPD")
    {
        "metal"
    } else if symbol.starts_with("XTI") || symbol.starts_with("XBR") {
        "commodity"
    } else if matches!(
        symbol,
        "NAS100" | "US30" | "US500" | "GER40" | "UK100" | "JPN225" | "USIDX"
    ) {
        "index"
    } else {
        "forex"
    }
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

    let mut counts_by_class: HashMap<String, usize> = [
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

    let symbols: Vec<SourceSymbolItem> = all_known_pairs()
        .iter()
        .map(|p| {
            let ac = asset_class_of(p.symbol, p.is_crypto);
            *counts_by_class.entry(ac.to_string()).or_insert(0) += 1;
            let provider_symbol = p
                .gate_spot_pair
                .map(str::to_string)
                .unwrap_or_else(|| to_gate_tradfi_symbol(p.symbol));
            let market_type = if p.is_crypto { "spot" } else { "tradfi" };
            SourceSymbolItem {
                symbol: p.symbol.to_string(),
                provider_symbol,
                label: p.label.to_string(),
                asset_class: ac.to_string(),
                decimals: p.decimals,
                source: source.to_string(),
                market_type: market_type.to_string(),
            }
        })
        .collect();

    let res = SourceCatalogResponse {
        source: source.to_string(),
        total: symbols.len(),
        counts_by_class,
        symbols,
        scanned_at: chrono::Utc::now().to_rfc3339(),
        cached: false,
    };
    if let Ok(val) = serde_json::to_value(&res) {
        cache.set(key, val, 120_000);
    }
    res
}
