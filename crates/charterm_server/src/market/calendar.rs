use crate::market::cache::{now_ms, ForexCache};
use chrono::{DateTime, Datelike, Duration, Utc};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

pub const DESK_MAJOR_CURRENCIES: &[&str] = &[
    "USD", "EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF", "CNY",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarEvent {
    pub title: String,
    pub currency: String,
    pub at: String,
    pub impact: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forecast: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub previous: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub actual: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarUpstreamResult {
    pub events: Vec<CalendarEvent>,
    pub from: String,
    pub to: String,
    pub source: String,
    pub cached: bool,
    pub stale: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskCalendarResponse {
    pub events: Vec<CalendarEvent>,
    pub scope: String,
    pub scope_label: String,
    pub from: String,
    pub to: String,
    pub high_impact_count: usize,
    pub week_offset: i32,
    pub cached: bool,
    pub fetched_at: String,
    pub source: String,
    pub stale: bool,
}

#[derive(Clone)]
pub struct CalendarEndpoints {
    pub tradingview: String,
    pub biquote: String,
    pub fxempire: String,
}

impl Default for CalendarEndpoints {
    fn default() -> Self {
        Self {
            tradingview: "https://economic-calendar.tradingview.com/events".to_string(),
            biquote: "https://biquote.io/api/calendar".to_string(),
            fxempire: "https://www.fxempire.com/api/v1/en/economic-calendar".to_string(),
        }
    }
}

pub struct CalendarFilterParams<'a> {
    pub scope: Option<&'a str>,
    pub currencies: &'a [String],
    pub min_impact: Option<&'a str>,
    pub limit: Option<usize>,
    pub preferred_source: Option<&'a str>,
    pub bypass_cache: bool,
    pub week_offset: i32,
}

pub fn parse_calendar_scope(raw: Option<&str>) -> String {
    match raw.unwrap_or("next_24h").trim().to_ascii_lowercase().as_str() {
        "week" | "today" | "tomorrow" | "next_24h" | "upcoming_high" => {
            raw.unwrap_or("next_24h").trim().to_ascii_lowercase()
        }
        _ => "next_24h".to_string(),
    }
}

fn impact_rank(impact: &str) -> u8 {
    match impact {
        "high" => 3,
        "medium" => 2,
        "low" => 1,
        _ => 0,
    }
}

fn normalize_impact_num(n: Option<i64>) -> String {
    match n {
        Some(3) => "high".to_string(),
        Some(2) => "medium".to_string(),
        Some(1) => "low".to_string(),
        _ => "unknown".to_string(),
    }
}

fn clean_opt_str(v: Option<&serde_json::Value>) -> Option<String> {
    let val = v?;
    let s = if let Some(st) = val.as_str() {
        st.trim().to_string()
    } else {
        val.as_f64()?.to_string()
    };
    let lower = s.to_ascii_lowercase();
    if s.is_empty() || matches!(lower.as_str(), "null" | "none" | "undefined" | "-" | "—") {
        None
    } else {
        Some(s)
    }
}

fn week_window(week_offset: i32, now: DateTime<Utc>) -> (DateTime<Utc>, DateTime<Utc>) {
    let days_from_sun = now.weekday().num_days_from_sunday() as i64;
    let sunday = (now - Duration::days(days_from_sun))
        .date_naive()
        .and_hms_opt(0, 0, 0)
        .expect("valid hms")
        .and_utc()
        + Duration::weeks(i64::from(week_offset.clamp(-4, 4)));
    (
        sunday - Duration::hours(12),
        sunday + Duration::days(7) + Duration::hours(12),
    )
}

fn parse_tradingview_json(val: &serde_json::Value) -> Vec<CalendarEvent> {
    let Some(arr) = val
        .get("result")
        .and_then(|v| v.as_array())
        .or_else(|| val.as_array())
    else {
        return Vec::new();
    };
    let mut out = Vec::with_capacity(arr.len());
    for item in arr {
        let Some(title) = item.get("title").and_then(|v| v.as_str()) else {
            continue;
        };
        let Some(at) = item.get("date").and_then(|v| v.as_str()) else {
            continue;
        };
        let currency = item
            .get("currency")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_ascii_uppercase();
        if currency.is_empty() {
            continue;
        }
        let imp = match item.get("importance").and_then(|v| v.as_i64()) {
            Some(1) => "high",
            Some(0) => "medium",
            Some(-1) => "low",
            _ => "unknown",
        };
        out.push(CalendarEvent {
            title: title.trim().to_string(),
            currency,
            at: at.to_string(),
            impact: imp.to_string(),
            forecast: clean_opt_str(item.get("forecast")),
            previous: clean_opt_str(item.get("previous")),
            actual: clean_opt_str(item.get("actual")),
        });
    }
    out
}

fn country_to_currency(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "us" | "usa" | "united states" => "USD".to_string(),
        "eu" | "eurozone" | "euro area" | "de" | "fr" | "it" | "es" => "EUR".to_string(),
        "uk" | "gb" | "united kingdom" => "GBP".to_string(),
        "jp" | "japan" => "JPY".to_string(),
        "ca" | "canada" => "CAD".to_string(),
        "au" | "australia" => "AUD".to_string(),
        "nz" | "new zealand" => "NZD".to_string(),
        "ch" | "switzerland" => "CHF".to_string(),
        "cn" | "china" => "CNY".to_string(),
        other => other.to_ascii_uppercase(),
    }
}

fn parse_fxempire_json(val: &serde_json::Value) -> Vec<CalendarEvent> {
    let mut out = Vec::new();
    let Some(days) = val.get("calendar").and_then(|v| v.as_array()) else {
        return out;
    };
    for day in days {
        let Some(events) = day.get("events").and_then(|v| v.as_array()) else {
            continue;
        };
        for ev in events {
            let Some(title) = ev.get("name").and_then(|v| v.as_str()) else {
                continue;
            };
            let Some(at) = ev.get("date").and_then(|v| v.as_str()) else {
                continue;
            };
            let currency = ev
                .get("country")
                .and_then(|v| v.as_str())
                .map(country_to_currency)
                .unwrap_or_default();
            out.push(CalendarEvent {
                title: title.trim().to_string(),
                currency,
                at: at.to_string(),
                impact: normalize_impact_num(ev.get("impact").and_then(|v| v.as_i64())),
                forecast: clean_opt_str(ev.get("forecast")),
                previous: clean_opt_str(ev.get("previous")),
                actual: clean_opt_str(ev.get("actual")),
            });
        }
    }
    out
}

fn parse_biquote_json(val: &serde_json::Value) -> Vec<CalendarEvent> {
    let Some(arr) = val
        .get("data")
        .and_then(|v| v.as_array())
        .or_else(|| val.as_array())
    else {
        return Vec::new();
    };
    let mut out = Vec::with_capacity(arr.len());
    for item in arr {
        let Some(title) = item
            .get("title")
            .or_else(|| item.get("name"))
            .and_then(|v| v.as_str())
        else {
            continue;
        };
        let Some(at) = item
            .get("date")
            .or_else(|| item.get("time"))
            .and_then(|v| v.as_str())
        else {
            continue;
        };
        let currency = item
            .get("currency")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_ascii_uppercase();
        let imp = item
            .get("impact")
            .and_then(|v| v.as_str())
            .map(|s| s.trim().to_ascii_lowercase())
            .unwrap_or_else(|| "unknown".to_string());
        out.push(CalendarEvent {
            title: title.trim().to_string(),
            currency,
            at: at.to_string(),
            impact: imp,
            forecast: clean_opt_str(item.get("forecast")),
            previous: clean_opt_str(item.get("previous")),
            actual: clean_opt_str(item.get("actual")),
        });
    }
    out
}

async fn fetch_single_calendar_source(
    http: &reqwest::Client,
    endpoints: &CalendarEndpoints,
    source: &str,
    from: DateTime<Utc>,
    to: DateTime<Utc>,
) -> Result<Vec<CalendarEvent>, String> {
    match source {
        "tradingview" => {
            let resp = http
                .get(&endpoints.tradingview)
                .query(&[("from", from.to_rfc3339()), ("to", to.to_rfc3339())])
                .header("Origin", "https://www.tradingview.com")
                .header("Referer", "https://www.tradingview.com/")
                .send()
                .await
                .map_err(|e| format!("tradingview failed: {e}"))?;
            if !resp.status().is_success() {
                return Err(format!("tradingview HTTP {}", resp.status()));
            }
            let json: serde_json::Value =
                resp.json().await.map_err(|e| format!("tv json: {e}"))?;
            Ok(parse_tradingview_json(&json))
        }
        "fxempire" => {
            let resp = http
                .get(&endpoints.fxempire)
                .query(&[
                    ("dateFrom", from.format("%Y-%m-%d").to_string()),
                    ("dateTo", to.format("%Y-%m-%d").to_string()),
                    ("page", "1".to_string()),
                ])
                .header("Referer", "https://www.fxempire.com/en/economic-calendar")
                .send()
                .await
                .map_err(|e| format!("fxempire failed: {e}"))?;
            if !resp.status().is_success() {
                return Err(format!("fxempire HTTP {}", resp.status()));
            }
            let json: serde_json::Value =
                resp.json().await.map_err(|e| format!("fxe json: {e}"))?;
            Ok(parse_fxempire_json(&json))
        }
        _ => {
            let resp = http
                .get(&endpoints.biquote)
                .send()
                .await
                .map_err(|e| format!("biquote failed: {e}"))?;
            if !resp.status().is_success() {
                return Err(format!("biquote HTTP {}", resp.status()));
            }
            let json: serde_json::Value =
                resp.json().await.map_err(|e| format!("biq json: {e}"))?;
            Ok(parse_biquote_json(&json))
        }
    }
}

pub async fn build_desk_calendar(
    http: &reqwest::Client,
    cache: &ForexCache,
    stale_store: &Mutex<HashMap<String, CalendarUpstreamResult>>,
    endpoints: &CalendarEndpoints,
    params: CalendarFilterParams<'_>,
) -> Result<DeskCalendarResponse, String> {
    let week_offset = params.week_offset.clamp(-4, 4);
    let scope = if week_offset != 0 {
        "week".to_string()
    } else {
        parse_calendar_scope(params.scope)
    };
    let eff_limit = params
        .limit
        .unwrap_or(if week_offset != 0 { 200 } else { 60 })
        .clamp(1, 500);
    let pref = params
        .preferred_source
        .unwrap_or("tradingview")
        .trim()
        .to_ascii_lowercase();
    let cache_key = format!("calendar:{pref}:{week_offset}");
    let now = Utc::now();
    let (from_dt, to_dt) = week_window(week_offset, now);

    let mut upstream: Option<CalendarUpstreamResult> = if !params.bypass_cache {
        cache
            .get(&cache_key)
            .and_then(|v| serde_json::from_value::<CalendarUpstreamResult>(v).ok())
            .map(|mut r| {
                r.cached = true;
                r
            })
    } else {
        None
    };

    if upstream.is_none() {
        let mut order = vec!["tradingview", "fxempire", "biquote"];
        if let Some(pos) = order.iter().position(|s| *s == pref) {
            let chosen = order.remove(pos);
            order.insert(0, chosen);
        }
        let mut errors = Vec::new();
        for src in order {
            match fetch_single_calendar_source(http, endpoints, src, from_dt, to_dt).await {
                Ok(events) => {
                    let res = CalendarUpstreamResult {
                        events,
                        from: from_dt.to_rfc3339(),
                        to: to_dt.to_rfc3339(),
                        source: src.to_string(),
                        cached: false,
                        stale: false,
                    };
                    if let Ok(val) = serde_json::to_value(&res) {
                        cache.set(cache_key.clone(), val, 10 * 60_000);
                    }
                    stale_store.lock().insert(cache_key.clone(), res.clone());
                    upstream = Some(res);
                    break;
                }
                Err(e) => errors.push(e),
            }
        }
        if upstream.is_none() {
            if let Some(mut stale) = stale_store.lock().get(&cache_key).cloned() {
                stale.stale = true;
                stale.cached = true;
                upstream = Some(stale);
            } else {
                return Err(format!("Calendar upstreams failed: {}", errors.join(" | ")));
            }
        }
    }

    let week = upstream.expect("upstream resolved");
    let requested_ccys: Vec<String> = params
        .currencies
        .iter()
        .map(|c| c.trim().to_ascii_uppercase())
        .filter(|c| DESK_MAJOR_CURRENCIES.contains(&c.as_str()))
        .collect();
    let min_rank = params
        .min_impact
        .map(|m| impact_rank(&m.trim().to_ascii_lowercase()))
        .unwrap_or(0);

    let mut filtered: Vec<CalendarEvent> = week
        .events
        .into_iter()
        .filter(|e| DESK_MAJOR_CURRENCIES.contains(&e.currency.as_str()))
        .filter(|e| requested_ccys.is_empty() || requested_ccys.contains(&e.currency))
        .filter(|e| min_rank == 0 || impact_rank(&e.impact) >= min_rank)
        .collect();

    let utc_start = now
        .date_naive()
        .and_hms_opt(0, 0, 0)
        .expect("hms")
        .and_utc()
        .timestamp_millis();
    let now_ms_val = now_ms();
    let event_in_range = |ev: &CalendarEvent, s: i64, e: i64| -> bool {
        DateTime::parse_from_rfc3339(&ev.at)
            .map(|d| {
                let ts = d.timestamp_millis();
                ts >= s && ts < e
            })
            .unwrap_or(false)
    };
    filtered = match scope.as_str() {
        "today" => {
            let s = utc_start - 7 * 3_600_000;
            let e = utc_start + 31 * 3_600_000;
            filtered
                .into_iter()
                .filter(|ev| event_in_range(ev, s, e))
                .collect()
        }
        "tomorrow" => {
            let s = utc_start + 17 * 3_600_000;
            let e = utc_start + 55 * 3_600_000;
            filtered
                .into_iter()
                .filter(|ev| event_in_range(ev, s, e))
                .collect()
        }
        "next_24h" => {
            let s = utc_start - 7 * 3_600_000;
            let e = now_ms_val + 24 * 3_600_000;
            filtered
                .into_iter()
                .filter(|ev| event_in_range(ev, s, e))
                .collect()
        }
        "upcoming_high" => {
            let s = utc_start - 7 * 3_600_000;
            filtered
                .into_iter()
                .filter(|ev| {
                    ev.impact == "high"
                        && DateTime::parse_from_rfc3339(&ev.at)
                            .map(|d| d.timestamp_millis() >= s)
                            .unwrap_or(false)
                })
                .take(20)
                .collect()
        }
        _ => filtered,
    };

    filtered.truncate(eff_limit);
    let high_impact_count = filtered.iter().filter(|e| e.impact == "high").count();

    Ok(DeskCalendarResponse {
        events: filtered,
        scope_label: scope.clone(),
        scope,
        from: week.from,
        to: week.to,
        high_impact_count,
        week_offset,
        cached: week.cached,
        fetched_at: Utc::now().to_rfc3339(),
        source: week.source,
        stale: week.stale,
    })
}
