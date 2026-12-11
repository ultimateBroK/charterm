mod curl_http;
mod parser;
mod sources;

use std::cmp::Reverse;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;

use curl_http::CurlClient;
use parser::{
    deduplicate_articles, extract_html_article_excerpt, format_iso_utc, parse_fastbull_html,
    parse_rss_xml, parse_telegram_html, ParsedArticle, WebArticle,
};
use sources::{default_sources, load_sources_override, SourceDef};

#[derive(Debug, Clone, PartialEq)]
pub struct CliOptions {
    pub partition: String,
    pub sources: String,
    pub category: String,
    pub symbol: String,
    pub keyword: String,
    pub max_age_hours: f64,
    pub limit: usize,
    pub sources_file: Option<String>,
    pub no_enrich: bool,
    pub show_help: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SourceStatus {
    source_key: String,
    name: String,
    partition: String,
    status: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    status_code: Option<u16>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
    articles: Vec<WebArticle>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct WebAnalysisResult {
    fetched_at: String,
    partition_filter: String,
    total_articles: usize,
    active_sources_count: usize,
    failed_sources_count: usize,
    articles: Vec<WebArticle>,
    source_statuses: Vec<SourceStatus>,
}

fn current_epoch_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

const USAGE: &str = "Usage: charterm_news [--partition all|analysis|hot_news] [--sources KEY,...] [--category all|technical|fundamental] [--symbol SYM] [--keyword TERMS] [--max-age-hours HOURS] [--limit N] [--sources-file PATH] [--no-enrich] [--help]";

pub fn parse_args_from(args: &[String]) -> Result<CliOptions, String> {
    let mut opts = CliOptions {
        partition: "all".to_string(),
        sources: "all".to_string(),
        category: "all".to_string(),
        symbol: String::new(),
        keyword: String::new(),
        max_age_hours: 48.0,
        limit: 40,
        sources_file: std::env::var("CHARTERM_NEWS_SOURCES_FILE")
            .ok()
            .filter(|v| !v.trim().is_empty()),
        no_enrich: false,
        show_help: false,
    };

    let mut i = 1usize;
    while i < args.len() {
        let arg = &args[i];
        let (flag, inline_val) = match arg.split_once('=') {
            Some((k, v)) => (k, Some(v)),
            None => (arg.as_str(), None),
        };
        let mut take_val = |flag_name: &str| -> Result<String, String> {
            if let Some(v) = inline_val {
                Ok(v.to_string())
            } else if i + 1 < args.len() {
                i += 1;
                Ok(args[i].clone())
            } else {
                Err(format!("Missing value for {}", flag_name))
            }
        };

        match flag {
            "--help" | "-h" => {
                opts.show_help = true;
                return Ok(opts);
            }
            "--partition" => {
                let v = take_val(flag)?;
                if !matches!(v.as_str(), "all" | "analysis" | "hot_news") {
                    return Err(format!("Invalid --partition value: {}", v));
                }
                opts.partition = v;
            }
            "--sources" => {
                opts.sources = take_val(flag)?;
            }
            "--category" => {
                let v = take_val(flag)?;
                if !matches!(v.as_str(), "all" | "technical" | "fundamental") {
                    return Err(format!("Invalid --category value: {}", v));
                }
                opts.category = v;
            }
            "--symbol" => {
                opts.symbol = take_val(flag)?;
            }
            "--keyword" => {
                opts.keyword = take_val(flag)?;
            }
            "--max-age-hours" => {
                let v = take_val(flag)?;
                let parsed = v
                    .parse::<f64>()
                    .map_err(|_| format!("Invalid --max-age-hours value: {}", v))?;
                if !parsed.is_finite() || parsed < 0.0 {
                    return Err(format!("Invalid --max-age-hours value: {}", v));
                }
                opts.max_age_hours = parsed;
            }
            "--limit" => {
                let v = take_val(flag)?;
                let parsed = v
                    .parse::<usize>()
                    .map_err(|_| format!("Invalid --limit value: {}", v))?;
                opts.limit = parsed;
            }
            "--sources-file" => {
                let v = take_val(flag)?;
                if !v.trim().is_empty() {
                    opts.sources_file = Some(v);
                }
            }
            "--no-enrich" => {
                opts.no_enrich = true;
            }
            other => {
                return Err(format!("Unknown argument: {}", other));
            }
        }
        i += 1;
    }

    Ok(opts)
}

pub fn select_sources<'a>(
    all: &'a [SourceDef],
    partition: &str,
    sources_arg: &str,
) -> Vec<&'a SourceDef> {
    let part_filtered: Vec<&'a SourceDef> = if partition != "all" {
        all.iter().filter(|s| s.partition == partition).collect()
    } else {
        all.iter().collect()
    };

    let trimmed = sources_arg.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("all") {
        return part_filtered;
    }

    let requested: Vec<String> = trimmed
        .split(',')
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .collect();
    if requested.is_empty() {
        return part_filtered;
    }

    part_filtered
        .into_iter()
        .filter(|src| {
            let k_lower = src.key.to_ascii_lowercase();
            let k_no_prefix = k_lower.strip_prefix("telegram_").unwrap_or(&k_lower);
            requested.iter().any(|r| {
                r == &k_lower
                    || r == k_no_prefix
                    || k_lower.contains(r.as_str())
                    || r.contains(k_lower.as_str())
                    || r.contains(k_no_prefix)
            })
        })
        .collect()
}

pub fn filter_and_rank_articles(
    articles: Vec<ParsedArticle>,
    opts: &CliOptions,
    now_secs: i64,
) -> Vec<WebArticle> {
    let mut filtered = articles;

    if opts.max_age_hours > 0.0 {
        let recent: Vec<ParsedArticle> = filtered
            .iter()
            .filter(|a| {
                let age_secs = now_secs.saturating_sub(a.fetched_epoch_secs);
                (age_secs as f64 / 3600.0) <= opts.max_age_hours
            })
            .cloned()
            .collect();
        if !recent.is_empty() {
            filtered = recent;
        }
    }

    if opts.category != "all" {
        let cat_filtered: Vec<ParsedArticle> = filtered
            .iter()
            .filter(|a| a.article.category == opts.category)
            .cloned()
            .collect();
        if !cat_filtered.is_empty() {
            filtered = cat_filtered;
        }
    }

    if !opts.symbol.trim().is_empty() {
        let sym = opts.symbol.trim().to_uppercase();
        let gold_aliases = ["GOLD", "VÀNG", "XAU", "KIM LOẠI", "METAL"];
        let sym_filtered: Vec<ParsedArticle> = filtered
            .iter()
            .filter(|p| {
                let a = &p.article;
                let title_u = a.title.to_uppercase();
                let snip_u = a.snippet.to_uppercase();
                let full_u = a
                    .full_content
                    .as_deref()
                    .unwrap_or("")
                    .to_uppercase();
                if matches!(sym.as_str(), "XAUUSD" | "GOLD" | "VÀNG") {
                    matches!(a.symbol.as_str(), "XAUUSD" | "GOLD")
                        || gold_aliases.iter().any(|k| {
                            title_u.contains(k) || snip_u.contains(k) || full_u.contains(k)
                        })
                } else {
                    a.symbol == sym
                        || title_u.contains(&sym)
                        || snip_u.contains(&sym)
                        || full_u.contains(&sym)
                }
            })
            .cloned()
            .collect();
        if !sym_filtered.is_empty() {
            filtered = sym_filtered;
        }
    }

    if !opts.keyword.trim().is_empty() {
        let kw_terms: Vec<String> = opts
            .keyword
            .split_whitespace()
            .map(|t| t.trim().to_lowercase())
            .filter(|t| !t.is_empty())
            .collect();
        if !kw_terms.is_empty() {
            filtered.retain(|p| {
                let a = &p.article;
                let searchable = format!(
                    "{} {} {}",
                    a.title,
                    a.snippet,
                    a.full_content.as_deref().unwrap_or("")
                )
                .to_lowercase();
                kw_terms.iter().all(|term| searchable.contains(term.as_str()))
            });
        }
    }

    filtered.sort_by_key(|a| Reverse(a.fetched_epoch_secs));
    let deduped = deduplicate_articles(filtered.into_iter().map(|p| p.article).collect(), 0.60);
    deduped.into_iter().take(opts.limit).collect()
}

fn fetch_single_source(curl: &CurlClient, src: &SourceDef, now_secs: i64) -> (SourceStatus, Vec<ParsedArticle>) {
    let timeout_ms = if src.source_type == "fastbull" {
        4_000
    } else {
        6_000
    };
    let mut err_msg = String::new();
    let mut status_code: Option<u16> = None;
    let mut parsed_items: Vec<ParsedArticle> = Vec::new();

    match curl.get(&src.url, timeout_ms) {
        Ok((code, body)) => {
            status_code = Some(code);
            if code >= 400 {
                err_msg = format!("HTTP status {}", code);
            } else {
                match src.source_type.as_str() {
                    "telegram" => {
                        let html = String::from_utf8_lossy(&body);
                        parsed_items = parse_telegram_html(&html, src, now_secs);
                    }
                    "fastbull" => {
                        let html = String::from_utf8_lossy(&body);
                        parsed_items = parse_fastbull_html(&html, src, now_secs);
                    }
                    _ => {
                        parsed_items = parse_rss_xml(&body, src, now_secs);
                    }
                }
                if parsed_items.is_empty() {
                    err_msg = format!("HTTP status {} - No articles parsed", code);
                }
            }
        }
        Err(e) => {
            err_msg = e;
        }
    }

    if !parsed_items.is_empty() {
        let articles_for_status: Vec<WebArticle> = parsed_items.iter().map(|p| p.article.clone()).collect();
        let status = SourceStatus {
            source_key: src.key.clone(),
            name: src.name.clone(),
            partition: src.partition.clone(),
            status: "success",
            status_code: Some(status_code.unwrap_or(200)),
            error: None,
            articles: articles_for_status,
        };
        (status, parsed_items)
    } else {
        let status = SourceStatus {
            source_key: src.key.clone(),
            name: src.name.clone(),
            partition: src.partition.clone(),
            status: "error",
            status_code,
            error: Some(err_msg),
            articles: Vec::new(),
        };
        (status, Vec::new())
    }
}

fn should_enrich_url(url: &str) -> bool {
    (url.starts_with("http://") || url.starts_with("https://"))
        && !url.contains("news.google.com")
        && !url.contains("t.me/")
        && !url.contains("fastbull.com/")
}

fn enrich_articles_parallel(curl: &CurlClient, articles: Vec<WebArticle>) -> Vec<WebArticle> {
    if articles.is_empty() {
        return articles;
    }
    let workers = articles.len().clamp(1, 8);
    let indexed: Vec<(usize, WebArticle)> = articles.into_iter().enumerate().collect();
    let chunk_size = indexed.len().div_ceil(workers).max(1);
    let mut results: Vec<(usize, WebArticle)> = Vec::with_capacity(indexed.len());

    std::thread::scope(|scope| {
        let mut handles = Vec::new();
        for chunk in indexed.chunks(chunk_size) {
            handles.push(scope.spawn(move || {
                let mut out = Vec::with_capacity(chunk.len());
                for (idx, mut art) in chunk.iter().cloned() {
                    if should_enrich_url(&art.url) {
                        if let Ok((code, body)) = curl.get(&art.url, 4_000) {
                            if code < 400 {
                                let html = String::from_utf8_lossy(&body);
                                if let Some((full, snippet)) = extract_html_article_excerpt(&html, 1500) {
                                    art.full_content = Some(full);
                                    if !snippet.is_empty() {
                                        art.snippet = snippet;
                                    }
                                }
                            }
                        }
                    }
                    out.push((idx, art));
                }
                out
            }));
        }
        for h in handles {
            if let Ok(part) = h.join() {
                results.extend(part);
            }
        }
    });

    results.sort_by_key(|(idx, _)| *idx);
    results.into_iter().map(|(_, a)| a).collect()
}

fn run_cli(opts: CliOptions) -> Result<WebAnalysisResult, String> {
    let now_secs = current_epoch_secs();
    let all_sources = match opts.sources_file.as_deref() {
        Some(path) => load_sources_override(path)?,
        None => default_sources(),
    };
    let targets = select_sources(&all_sources, &opts.partition, &opts.sources);

    if targets.is_empty() {
        return Ok(WebAnalysisResult {
            fetched_at: format_iso_utc(now_secs),
            partition_filter: opts.partition,
            total_articles: 0,
            active_sources_count: 0,
            failed_sources_count: 0,
            articles: Vec::new(),
            source_statuses: Vec::new(),
        });
    }

    let curl = CurlClient::load()?;
    let workers = targets.len().clamp(1, 20);
    let chunk_size = targets.len().div_ceil(workers).max(1);

    let mut source_statuses: Vec<SourceStatus> = Vec::with_capacity(targets.len());
    let mut all_parsed: Vec<ParsedArticle> = Vec::new();

    std::thread::scope(|scope| {
        let mut handles = Vec::new();
        for chunk in targets.chunks(chunk_size) {
            let curl_ref = &curl;
            handles.push(scope.spawn(move || {
                let mut local = Vec::with_capacity(chunk.len());
                for src in chunk {
                    local.push(fetch_single_source(curl_ref, src, now_secs));
                }
                local
            }));
        }
        for h in handles {
            if let Ok(items) = h.join() {
                for (st, arts) in items {
                    if st.status == "success" {
                        all_parsed.extend(arts);
                    }
                    source_statuses.push(st);
                }
            }
        }
    });

    let active_sources_count = source_statuses
        .iter()
        .filter(|s| s.status == "success" && !s.articles.is_empty())
        .count();
    let failed_sources_count = source_statuses
        .iter()
        .filter(|s| s.status == "error" || s.articles.is_empty())
        .count();

    let ranked = filter_and_rank_articles(all_parsed, &opts, now_secs);
    let final_articles = if opts.no_enrich {
        ranked
    } else {
        enrich_articles_parallel(&curl, ranked)
    };

    Ok(WebAnalysisResult {
        fetched_at: format_iso_utc(current_epoch_secs()),
        partition_filter: opts.partition,
        total_articles: final_articles.len(),
        active_sources_count,
        failed_sources_count,
        articles: final_articles,
        source_statuses,
    })
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let opts = match parse_args_from(&args) {
        Ok(o) => o,
        Err(e) => {
            eprintln!("charterm_news argument error: {}\n{}", e, USAGE);
            std::process::exit(2);
        }
    };
    if opts.show_help {
        println!("{}", USAGE);
        return;
    }
    match run_cli(opts) {
        Ok(res) => match serde_json::to_string_pretty(&res) {
            Ok(json) => println!("{}", json),
            Err(e) => {
                eprintln!("charterm_news serialization error: {}", e);
                std::process::exit(1);
            }
        },
        Err(e) => {
            eprintln!("charterm_news error: {}", e);
            std::process::exit(1);
        }
    }
}

#[cfg(test)]
mod cli {
    use super::*;
    use crate::sources::default_sources;

    #[test]
    fn parses_cli_args_with_defaults_and_overrides() {
        let args = vec![
            "charterm_news".to_string(),
            "--partition".to_string(),
            "hot_news".to_string(),
            "--symbol".to_string(),
            "XAUUSD".to_string(),
            "--limit".to_string(),
            "0".to_string(),
            "--max-age-hours".to_string(),
            "24".to_string(),
            "--no-enrich".to_string(),
        ];
        let opts = parse_args_from(&args).expect("valid args");
        assert_eq!(opts.partition, "hot_news");
        assert_eq!(opts.symbol, "XAUUSD");
        assert_eq!(opts.limit, 0);
        assert_eq!(opts.max_age_hours, 24.0);
        assert!(opts.no_enrich);

        let help_opts = parse_args_from(&["charterm_news".into(), "--help".into()]).unwrap();
        assert!(help_opts.show_help);

        let bad_part = parse_args_from(&["charterm_news".into(), "--partition".into(), "invalid".into()]);
        assert!(bad_part.is_err());
    }

    #[test]
    fn matches_sources_with_fuzzy_and_telegram_prefix() {
        let all = default_sources();
        assert_eq!(all.len(), 23);
        let selected = select_sources(&all, "hot_news", "vnwallstreet,fxstreet_news");
        let keys: Vec<&str> = selected.iter().map(|s| s.key.as_str()).collect();
        assert!(keys.contains(&"telegram_vnwallstreet"));
        assert!(keys.contains(&"fxstreet_news"));
        assert!(!keys.contains(&"kitco"));
    }

    #[test]
    fn filters_ranks_and_deduplicates_articles() {
        let now = 1_782_916_200i64;
        let opts = CliOptions {
            partition: "all".to_string(),
            sources: "all".to_string(),
            category: "all".to_string(),
            symbol: "GOLD".to_string(),
            keyword: "fed rate".to_string(),
            max_age_hours: 48.0,
            limit: 5,
            sources_file: None,
            no_enrich: true,
            show_help: false,
        };
        let make = |title: &str, age_h: i64, sym: &str| ParsedArticle {
            fetched_epoch_secs: now - age_h * 3600,
            article: WebArticle {
                title: title.to_string(),
                full_content: Some(title.to_string()),
                url: "https://example.com".to_string(),
                resolved_url: None,
                source: "Kitco".to_string(),
                source_key: "kitco".to_string(),
                partition: "analysis".to_string(),
                category: "fundamental".to_string(),
                symbol: sym.to_string(),
                snippet: title.to_string(),
                fetched_at: parser::format_iso_utc(now - age_h * 3600),
            },
        };
        let raw = vec![
            make("Gold surges on Fed rate cut bets", 2, "XAUUSD"),
            make("Gold surges on Fed rate cut bets today", 4, "XAUUSD"),
            make("Oil drops on inventory build", 1, "WTIUSD"),
            make("Stale Gold Fed rate report", 90, "XAUUSD"),
        ];
        let out = filter_and_rank_articles(raw, &opts, now);
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].title, "Gold surges on Fed rate cut bets");

        let zero_limit = CliOptions { limit: 0, ..opts };
        assert!(filter_and_rank_articles(vec![make("Gold surges on Fed rate", 1, "XAUUSD")], &zero_limit, now).is_empty());
    }
}
