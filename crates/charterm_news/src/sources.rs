use std::collections::HashMap;
use std::fs;

use serde::{Deserialize, Serialize};

fn default_symbol_fallback() -> String {
    "FOREX".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SourceDef {
    pub key: String,
    pub name: String,
    pub url: String,
    #[serde(rename = "type")]
    pub source_type: String,
    pub partition: String,
    pub category: String,
    #[serde(default = "default_symbol_fallback", alias = "default_symbol")]
    pub default_symbol: String,
}

fn s(
    key: &str,
    name: &str,
    url: &str,
    source_type: &str,
    partition: &str,
    category: &str,
    default_symbol: &str,
) -> SourceDef {
    SourceDef {
        key: key.to_string(),
        name: name.to_string(),
        url: url.to_string(),
        source_type: source_type.to_string(),
        partition: partition.to_string(),
        category: category.to_string(),
        default_symbol: default_symbol.to_string(),
    }
}

pub fn default_sources() -> Vec<SourceDef> {
    vec![
        // --- PARTITION 1: ANALYSIS (and curated FX RSS feeds) ---
        s("kitco", "Kitco News", "https://news.google.com/rss/search?q=site:kitco.com/news&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "fundamental", "XAUUSD"),
        s("markets", "Markets.com News", "https://news.google.com/rss/search?q=site:markets.com/news&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "FOREX"),
        s("forex_com", "Forex.com Analysis", "https://news.google.com/rss/search?q=site:forex.com/en-sg/news-and-analysis/&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "FOREX"),
        s("crux_investor", "Crux Investor", "https://news.google.com/rss/search?q=site:cruxinvestor.com/articles&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "fundamental", "XAUUSD"),
        s("roboforex", "RoboForex Forecast", "https://news.google.com/rss/search?q=site:roboforex.com/beginners/analytics/forex-forecast/&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "FOREX"),
        s("dukascopy_fundamental", "Dukascopy Fundamental", "https://news.google.com/rss/search?q=site:dukascopy.com/swiss/english/marketwatch/market-news/Fundamental-Analysis/&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "fundamental", "FOREX"),
        s("dukascopy_technical", "Dukascopy Technical", "https://news.google.com/rss/search?q=site:dukascopy.com/swiss/english/marketwatch/market-news/Technical-Analysis/&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "FOREX"),
        s("tradingkey", "TradingKey Commodities", "https://news.google.com/rss/search?q=site:tradingkey.com/news/commodities&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "fundamental", "XAUUSD"),
        s("litefinance", "LiteFinance Blog", "https://news.google.com/rss/search?q=site:litefinance.org/blog/&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "FOREX"),
        s("fxleaders", "FX Leaders News", "https://news.google.com/rss/search?q=site:fxleaders.com/news/&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "FOREX"),
        s("dailyforex", "DailyForex Technical", "https://news.google.com/rss/search?q=site:dailyforex.com/forex-technical-analysis/&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "FOREX"),
        s("investing_xauusd", "Investing.com XAUUSD", "https://news.google.com/rss/search?q=site:investing.com/currencies/xau-usd-news&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "XAUUSD"),
        s("fxstreet_analysis", "FXStreet Analysis", "https://www.fxstreet.com/rss/analysis", "rss", "analysis", "technical", "XAUUSD"),
        s("fxstreet_news", "FXStreet News", "https://www.fxstreet.com/rss/news", "rss", "hot_news", "fundamental", "FOREX"),
        s("forexlive", "ForexLive Feed", "https://www.forexlive.com/feed", "rss", "hot_news", "fundamental", "FOREX"),
        s("economies_gold", "Economies.com Gold Analysis", "https://news.google.com/rss/search?q=site:economies.com/commodities/gold-analysis&hl=en-US&gl=US&ceid=US:en", "rss", "analysis", "technical", "XAUUSD"),
        // --- PARTITION 2: HOT_NEWS ---
        s("fastbull_express", "Fastbull Express News", "https://www.fastbull.com/vi/express-news", "fastbull", "hot_news", "fundamental", "FOREX"),
        s("investing_economy", "Investing.com Economy", "https://news.google.com/rss/search?q=site:investing.com/news/economy&hl=en-US&gl=US&ceid=US:en", "rss", "hot_news", "fundamental", "MACRO"),
        s("investing_forex", "Investing.com Forex", "https://news.google.com/rss/search?q=site:investing.com/news/forex-news&hl=en-US&gl=US&ceid=US:en", "rss", "hot_news", "fundamental", "FOREX"),
        s("investing_commodities", "Investing.com Commodities", "https://news.google.com/rss/search?q=site:investing.com/news/commodities-news&hl=en-US&gl=US&ceid=US:en", "rss", "hot_news", "fundamental", "XAUUSD"),
        s("investing_headlines", "Investing.com Headlines", "https://news.google.com/rss/search?q=site:investing.com/news/headlines&hl=en-US&gl=US&ceid=US:en", "rss", "hot_news", "fundamental", "BREAKING"),
        s("telegram_vnwallstreet", "Telegram @vnwallstreet", "https://t.me/s/vnwallstreet", "telegram", "hot_news", "fundamental", "FOREX"),
        s("telegram_tintucvnws", "Telegram @tintucvnws", "https://t.me/s/tintucvnws", "telegram", "hot_news", "fundamental", "FOREX"),
    ]
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SourceMapEntry {
    pub name: String,
    pub url: String,
    #[serde(rename = "type")]
    pub source_type: String,
    pub partition: String,
    pub category: String,
    #[serde(default = "default_symbol_fallback", alias = "default_symbol")]
    pub default_symbol: String,
}

const MAX_SOURCES_FILE_BYTES: u64 = 2 * 1024 * 1024;

pub fn load_sources_override(path: &str) -> Result<Vec<SourceDef>, String> {
    let meta = fs::metadata(path).map_err(|e| format!("Failed reading {}: {}", path, e))?;
    if !meta.is_file() {
        return Err(format!("Sources path is not a regular file: {}", path));
    }
    if meta.len() > MAX_SOURCES_FILE_BYTES {
        return Err(format!("Sources file exceeds 2 MiB limit: {}", path));
    }
    let raw = fs::read_to_string(path).map_err(|e| format!("Failed reading {}: {}", path, e))?;
    let trimmed = raw.trim_start();
    if trimmed.starts_with('[') {
        serde_json::from_str::<Vec<SourceDef>>(&raw)
            .map_err(|e| format!("Invalid sources array JSON {}: {}", path, e))
    } else {
        let map = serde_json::from_str::<HashMap<String, SourceMapEntry>>(&raw)
            .map_err(|e| format!("Invalid sources map JSON {}: {}", path, e))?;
        let mut out: Vec<SourceDef> = map
            .into_iter()
            .map(|(k, v)| SourceDef {
                key: k,
                name: v.name,
                url: v.url,
                source_type: v.source_type,
                partition: v.partition,
                category: v.category,
                default_symbol: v.default_symbol,
            })
            .collect();
        out.sort_by(|a, b| a.key.cmp(&b.key));
        Ok(out)
    }
}
