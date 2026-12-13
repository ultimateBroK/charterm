use crate::market::cache::{now_ms, ForexCache};
use chrono::{DateTime, Datelike, Duration, NaiveDateTime, Utc};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

pub const DESK_MAJOR_CURRENCIES: &[&str] = &[
    "USD", "EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF", "CNY",
];

const CALENDAR_COUNTRIES: &str = "US,EU,DE,FR,IT,ES,GB,JP,CA,AU,NZ,CH,CN";
const MAX_STALE_ENTRIES: usize = 64;
const STALE_MAX_AGE_MS: i64 = 12 * 3_600_000;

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
    #[serde(default)]
    pub stored_at_ms: i64,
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

pub fn normalize_calendar_source(raw: Option<&str>) -> &'static str {
    match raw.map(str::trim).map(str::to_ascii_lowercase).as_deref() {
        Some("fxempire") => "fxempire",
        Some("biquote") => "biquote",
        _ => "tradingview",
    }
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

fn parse_event_timestamp_ms(raw: &str) -> Option<i64> {
    let trimmed = raw.trim();
    if let Ok(dt) = DateTime::parse_from_rfc3339(trimmed) {
        return Some(dt.timestamp_millis());
    }
    if let Ok(naive) = NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%dT%H:%M:%S") {
        return Some(naive.and_utc().timestamp_millis());
    }
    if let Ok(naive) = NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%d %H:%M:%S") {
        return Some(naive.and_utc().timestamp_millis());
    }
    None
}

fn normalize_event_at(raw: &str) -> Option<String> {
    let ms = parse_event_timestamp_ms(raw)?;
    DateTime::from_timestamp_millis(ms).map(|dt| dt.to_rfc3339())
}

fn clean_opt_str(v: Option<&serde_json::Value>) -> Option<String> {
    let val = v?;
    let s = if let Some(st) = val.as_str() {
        st.trim().to_string()
    } else {
        let n = val.as_f64()?;
        if !n.is_finite() {
            return None;
        }
        n.to_string()
    };
    let lower = s.to_ascii_lowercase();
    if s.is_empty() || matches!(lower.as_str(), "null" | "none" | "undefined" | "-" | "—") {
        None
    } else {
        Some(s)
    }
}

fn format_metric_with_unit(
    v: Option<&serde_json::Value>,
    unit: Option<&serde_json::Value>,
    scale_or_mult: Option<&serde_json::Value>,
) -> Option<String> {
    let num_str = clean_opt_str(v)?;
    let u = unit.and_then(|x| x.as_str()).map(str::trim).unwrap_or("");
    let u_lower = u.to_ascii_lowercase();
    if u_lower == "%" || u_lower == "percent" {
        return Some(format!("{num_str}%"));
    }
    let scale = scale_or_mult
        .and_then(|x| x.as_str())
        .map(str::trim)
        .map(str::to_ascii_lowercase)
        .unwrap_or_default();
    let suffix = match scale.as_str() {
        "thousands" | "k" => "K",
        "millions" | "m" => "M",
        "billions" | "b" => "B",
        _ => "",
    };
    let prefix = if u_lower == "$" || u_lower == "usd" {
        "$"
    } else {
        ""
    };
    Some(format!("{prefix}{num_str}{suffix}"))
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
        let Some(at) = item
            .get("date")
            .and_then(|v| v.as_str())
            .and_then(normalize_event_at)
        else {
            continue;
        };
        let currency = item
            .get("currency")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_ascii_uppercase)
            .unwrap_or_else(|| {
                country_to_currency(item.get("country").and_then(|v| v.as_str()).unwrap_or(""))
            });
        if currency.is_empty() {
            continue;
        }
        let imp = match item.get("importance").and_then(|v| v.as_i64()) {
            Some(1) => "high",
            Some(0) => "medium",
            Some(-1) => "low",
            _ => "unknown",
        };
        let unit = item.get("unit");
        let scale = item.get("scale");
        out.push(CalendarEvent {
            title: title.trim().to_string(),
            currency,
            at,
            impact: imp.to_string(),
            forecast: format_metric_with_unit(item.get("forecast"), unit, scale),
            previous: format_metric_with_unit(item.get("previous"), unit, scale),
            actual: format_metric_with_unit(item.get("actual"), unit, scale),
        });
    }
    out
}

fn parse_fxempire_json(val: &serde_json::Value) -> (Vec<CalendarEvent>, bool) {
    let mut out = Vec::new();
    let is_last = val.get("last").and_then(|v| v.as_bool()).unwrap_or(true);
    let Some(days) = val.get("calendar").and_then(|v| v.as_array()) else {
        return (out, true);
    };
    for day in days {
        let Some(events) = day.get("events").and_then(|v| v.as_array()) else {
            continue;
        };
        for ev in events {
            let Some(title) = ev.get("name").and_then(|v| v.as_str()) else {
                continue;
            };
            let Some(at) = ev
                .get("date")
                .and_then(|v| v.as_str())
                .and_then(normalize_event_at)
            else {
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
                at,
                impact: normalize_impact_num(ev.get("impact").and_then(|v| v.as_i64())),
                forecast: clean_opt_str(ev.get("forecast")),
                previous: clean_opt_str(ev.get("previous")),
                actual: clean_opt_str(ev.get("actual")),
            });
        }
    }
    (out, is_last)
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
            .get("time")
            .or_else(|| item.get("date"))
            .and_then(|v| v.as_str())
            .and_then(normalize_event_at)
        else {
            continue;
        };
        let currency = item
            .get("currency")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_ascii_uppercase)
            .unwrap_or_else(|| {
                country_to_currency(
                    item.get("countryCode")
                        .and_then(|v| v.as_str())
                        .unwrap_or(""),
                )
            });
        let imp = item
            .get("importance")
            .or_else(|| item.get("impact"))
            .and_then(|v| v.as_str())
            .map(|s| s.trim().to_ascii_lowercase())
            .map(|s| if s == "med" { "medium".to_string() } else { s })
            .unwrap_or_else(|| "unknown".to_string());
        let unit = item.get("unit");
        let mult = item.get("multiplier");
        out.push(CalendarEvent {
            title: title.trim().to_string(),
            currency,
            at,
            impact: imp,
            forecast: format_metric_with_unit(item.get("forecast"), unit, mult),
            previous: format_metric_with_unit(item.get("previous"), unit, mult),
            actual: format_metric_with_unit(item.get("actual"), unit, mult),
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
                .query(&[
                    ("from", from.to_rfc3339()),
                    ("to", to.to_rfc3339()),
                    ("countries", CALENDAR_COUNTRIES.to_string()),
                ])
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
            let mut all = Vec::new();
            let from_s = from.format("%Y-%m-%d").to_string();
            let to_s = to.format("%Y-%m-%d").to_string();
            for page in 1..=16 {
                let resp = http
                    .get(&endpoints.fxempire)
                    .query(&[
                        ("dateFrom", from_s.clone()),
                        ("dateTo", to_s.clone()),
                        ("page", page.to_string()),
                    ])
                    .header("Referer", "https://www.fxempire.com/en/economic-calendar")
                    .send()
                    .await
                    .map_err(|e| format!("fxempire failed: {e}"))?;
                if !resp.status().is_success() {
                    if !all.is_empty() {
                        break;
                    }
                    return Err(format!("fxempire HTTP {}", resp.status()));
                }
                let json: serde_json::Value =
                    resp.json().await.map_err(|e| format!("fxe json: {e}"))?;
                let (page_events, is_last) = parse_fxempire_json(&json);
                let empty = page_events.is_empty();
                all.extend(page_events);
                if is_last || empty {
                    break;
                }
            }
            Ok(all)
        }
        _ => {
            let resp = http
                .get(&endpoints.biquote)
                .query(&[
                    ("from", from.format("%Y-%m-%d").to_string()),
                    ("to", to.format("%Y-%m-%d").to_string()),
                    ("countries", CALENDAR_COUNTRIES.to_string()),
                    ("limit", "300".to_string()),
                ])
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
    let pref = normalize_calendar_source(params.preferred_source);
    let now = Utc::now();
    let (from_dt, to_dt) = week_window(week_offset, now);
    let window_key = format!(
        "{}:{}",
        from_dt.format("%Y-%m-%d"),
        to_dt.format("%Y-%m-%d")
    );
    let cache_key = format!("calendar:{pref}:{window_key}");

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
                Ok(mut events) if !events.is_empty() => {
                    events.sort_by_key(|ev| parse_event_timestamp_ms(&ev.at).unwrap_or(0));
                    let res = CalendarUpstreamResult {
                        events,
                        from: from_dt.to_rfc3339(),
                        to: to_dt.to_rfc3339(),
                        source: src.to_string(),
                        cached: false,
                        stale: false,
                        stored_at_ms: now_ms(),
                    };
                    if let Ok(val) = serde_json::to_value(&res) {
                        cache.set(cache_key.clone(), val, 10 * 60_000);
                    }
                    let mut guard = stale_store.lock();
                    if guard.len() >= MAX_STALE_ENTRIES && !guard.contains_key(&cache_key) {
                        if let Some(oldest_k) = guard
                            .iter()
                            .min_by_key(|(_, v)| v.stored_at_ms)
                            .map(|(k, _)| k.clone())
                        {
                            guard.remove(&oldest_k);
                        }
                    }
                    guard.insert(cache_key.clone(), res.clone());
                    upstream = Some(res);
                    break;
                }
                Ok(_) => errors.push(format!("{src} returned 0 events")),
                Err(e) => errors.push(e),
            }
        }
        if upstream.is_none() {
            let stale_opt = stale_store.lock().get(&cache_key).cloned();
            if let Some(mut stale) = stale_opt {
                if now_ms() - stale.stored_at_ms <= STALE_MAX_AGE_MS {
                    stale.stale = true;
                    stale.cached = true;
                    upstream = Some(stale);
                }
            }
            if upstream.is_none() {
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
        parse_event_timestamp_ms(&ev.at)
            .map(|ts| ts >= s && ts < e)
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
                        && parse_event_timestamp_ms(&ev.at)
                            .map(|ts| ts >= s)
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
