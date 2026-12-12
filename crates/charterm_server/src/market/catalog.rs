use crate::market::cache::ForexCache;
use crate::market::instruments::all_known_pairs;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogItem {
    pub symbol: String,
    pub label: String,
    pub category: String,
    pub decimals: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceCatalogResponse {
    pub source: String,
    pub total: usize,
    pub items: Vec<CatalogItem>,
    pub fetched_at: String,
}

fn categorize(symbol: &str, is_crypto: bool) -> &'static str {
    if is_crypto {
        "crypto"
    } else if symbol.starts_with("XAU")
        || symbol.starts_with("XAG")
        || symbol.starts_with("XPT")
        || symbol.starts_with("XPD")
    {
        "metals"
    } else if symbol.starts_with("XTI") || symbol.starts_with("XBR") {
        "commodities"
    } else if matches!(
        symbol,
        "NAS100" | "US30" | "SPX500" | "GER40" | "UK100" | "JPN225" | "USIDX"
    ) {
        "indices"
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
            if let Ok(parsed) = serde_json::from_value::<SourceCatalogResponse>(hit) {
                return parsed;
            }
        }
    }
    let items: Vec<CatalogItem> = all_known_pairs()
        .iter()
        .map(|p| CatalogItem {
            symbol: p.symbol.to_string(),
            label: p.label.to_string(),
            category: categorize(p.symbol, p.is_crypto).to_string(),
            decimals: p.decimals,
        })
        .collect();
    let res = SourceCatalogResponse {
        source: source.to_string(),
        total: items.len(),
        items,
        fetched_at: chrono::Utc::now().to_rfc3339(),
    };
    if let Ok(val) = serde_json::to_value(&res) {
        cache.set(key, val, 120_000);
    }
    res
}
