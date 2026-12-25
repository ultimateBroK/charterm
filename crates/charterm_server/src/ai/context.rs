use crate::ai::memory::{get_asset_profile_brief, get_pattern_stats_brief, get_symbol_memory_brief};
use crate::ai::sanitizer::ChatUiMessage;
use crate::market::cache::ForexCache;
use crate::market::calendar::{
    build_desk_calendar, CalendarEndpoints, CalendarFilterParams, CalendarUpstreamResult,
};
use crate::market::instruments::{all_known_pairs, pair_info, resolve_symbol};
use crate::market::schedule::is_us_edt;
use crate::market::series_fetcher::{fetch_forex_series_for_state, FetchSeriesParams};
use crate::market::session::{build_desk_session, DeskSessionResponse};
use crate::state::AppState;
use charterm_core::support_resistance::{compute_local_atr, SrBar};
use chrono::{DateTime, Datelike, Duration, NaiveDate, Utc, Weekday};
use parking_lot::Mutex;
use serde_json::json;
use std::collections::HashMap;
use std::sync::Arc;

const NEWS_RACE_TIMEOUT_MS: u64 = 1_500;
const LOOKAHEAD_MS: i64 = 24 * 3_600_000;
const MAX_NEWS_EVENTS: usize = 3;

#[derive(Debug, Clone, Default)]
pub struct DynamicContextExtras {
    pub active_desk_line: Option<String>,
    pub price_snapshot: Option<String>,
    pub killzones_line: Option<String>,
    pub news_line: Option<String>,
    pub trade_memory_brief: Option<String>,
    pub pattern_stats_brief: Option<String>,
    pub asset_profile_brief: Option<String>,
    pub client_system: Option<String>,
}

fn last_sunday_of(year: i32, month: u32) -> DateTime<Utc> {
    let next_month_first = if month == 12 {
        NaiveDate::from_ymd_opt(year + 1, 1, 1).unwrap()
    } else {
        NaiveDate::from_ymd_opt(year, month + 1, 1).unwrap()
    };
    let last_day = next_month_first - Duration::days(1);
    let back = i64::from(last_day.weekday().num_days_from_sunday());
    (last_day - Duration::days(back))
        .and_hms_opt(0, 0, 0)
        .unwrap()
        .and_utc()
}

fn vn_weekday_label(weekday: Weekday) -> (&'static str, &'static str) {
    match weekday {
        Weekday::Sun => ("Chủ Nhật", "Sunday"),
        Weekday::Mon => ("Thứ Hai", "Monday"),
        Weekday::Tue => ("Thứ Ba", "Tuesday"),
        Weekday::Wed => ("Thứ Tư", "Wednesday"),
        Weekday::Thu => ("Thứ Năm", "Thursday"),
        Weekday::Fri => ("Thứ Sáu", "Friday"),
        Weekday::Sat => ("Thứ Bảy", "Saturday"),
    }
}

pub fn format_session_now_line(s: &DeskSessionResponse) -> Option<String> {
    if s.is_closed {
        let reason = s
            .closed_reason
            .as_deref()
            .filter(|r| !r.is_empty())
            .unwrap_or("cuối tuần/lễ");
        return Some(format!("🕐 Thị trường đóng cửa ({reason})"));
    }
    let mut parts = Vec::new();
    if !s.sessions.is_empty() {
        let labels = s
            .sessions
            .iter()
            .map(|x| x.label)
            .collect::<Vec<_>>()
            .join(", ");
        parts.push(format!("Phiên: {labels}"));
    }
    if !s.killzones.is_empty() {
        let labels = s
            .killzones
            .iter()
            .map(|x| x.label)
            .collect::<Vec<_>>()
            .join(", ");
        parts.push(format!("Killzone: {labels}"));
    }
    if s.silver_bullets.iter().any(|x| x.active) {
        parts.push("⚡ Silver Bullet ACTIVE".to_string());
    }
    if parts.is_empty() {
        None
    } else {
        Some(format!("🕐 {}", parts.join(" | ")))
    }
}

pub fn format_dynamic_context_block(now: DateTime<Utc>, extras: DynamicContextExtras) -> String {
    let utc7 = now + Duration::hours(7);
    let (day_vn, day_en) = vn_weekday_label(utc7.weekday());

    let dst_start = last_sunday_of(now.year(), 3);
    let dst_end = last_sunday_of(now.year(), 10);
    let is_summer = now >= dst_start && now < dst_end;
    let offset_hours = if is_summer { 3 } else { 2 };
    let label = if is_summer {
        "UTC+3 (Mùa hè / DST)"
    } else {
        "UTC+2 (Mùa đông / non-DST)"
    };
    let mt5 = now + Duration::hours(offset_hours);

    let session_info = build_desk_session(None, now);
    let market_summary = if session_info.is_closed {
        let reason = session_info
            .closed_reason
            .as_deref()
            .unwrap_or("Đang đóng cửa");
        format!(
            "THÔNG TIN NGÀY VÀ TRẠNG THÁI THỊ TRƯỜNG:\n- Hôm nay: {day_vn} ({day_en}), ngày {} (UTC+7).\n- Trạng thái Forex / Vàng (XAUUSD) / Chỉ số: 🔴 {reason}. Crypto (BTCUSD/ETHUSD) vẫn chạy 24/7.",
            utc7.format("%d/%m/%Y")
        )
    } else {
        let edt = is_us_edt(now);
        let closing_hint = if utc7.weekday() == Weekday::Fri {
            if edt {
                " (Lưu ý thứ Sáu — đóng cửa cuối tuần lúc 04:00 sáng Thứ Bảy UTC+7)"
            } else {
                " (Lưu ý thứ Sáu — đóng cửa cuối tuần lúc 05:00 sáng Thứ Bảy UTC+7)"
            }
        } else {
            ""
        };
        format!(
            "THÔNG TIN NGÀY VÀ TRẠNG THÁI THỊ TRƯỜNG:\n- Hôm nay: {day_vn} ({day_en}), ngày {} (UTC+7).\n- Trạng thái Forex / Vàng (XAUUSD) / Chỉ số: 🟢 ĐANG MỞ CỬA GIAO DỊCH BÌNH THƯỜNG{closing_hint}.",
            utc7.format("%d/%m/%Y")
        )
    };

    let mut sections = vec![
        format!(
            "Thời điểm hiện tại: {} UTC ({} UTC+7) [{day_vn}]. Đơn vị ngày hiển thị chuẩn: DD/MM/YYYY.",
            now.format("%d/%m/%Y %H:%M"),
            utc7.format("%d/%m/%Y %H:%M"),
        ),
        format!(
            "Giờ MT5 server hiện tại: {} {label}. Để đổi MT5 → UTC: trừ {offset_hours}h. Để đổi MT5 → UTC+7: cộng {}h.",
            mt5.format("%d/%m/%Y %H:%M"),
            7 - offset_hours,
        ),
        market_summary,
    ];

    for s in [
        extras.active_desk_line,
        extras.killzones_line,
        extras.news_line,
        extras.price_snapshot,
        extras.trade_memory_brief,
        extras.pattern_stats_brief,
        extras.asset_profile_brief,
        extras.client_system,
    ]
    .into_iter()
    .flatten()
    {
        if !s.trim().is_empty() {
            sections.push(s.trim().to_string());
        }
    }

    sections.join("\n\n")
}

pub fn extract_symbol_from_text(text: &str) -> Option<String> {
    let lower = text.to_ascii_lowercase();
    if lower.contains("vàng") || lower.contains("vang") || lower.contains("gold") {
        return Some("XAUUSD".to_string());
    }
    if lower.contains("bạc") || lower.contains("silver") {
        return Some("XAGUSD".to_string());
    }
    if lower.contains("dầu") || lower.contains("crude") || lower.contains("wti") {
        return Some("XTIUSD".to_string());
    }
    if lower.contains("brent") {
        return Some("XBRUSD".to_string());
    }
    if lower.contains("bitcoin") {
        return Some("BTCUSD".to_string());
    }
    if lower.contains("ethereum") {
        return Some("ETHUSD".to_string());
    }

    for token in text.split(|c: char| !c.is_ascii_alphanumeric() && c != '/' && c != '-') {
        if token.len() < 3 {
            continue;
        }
        if let Some(sym) = resolve_symbol(token) {
            return Some(sym);
        }
    }

    let upper = text.to_ascii_uppercase();
    for pair in all_known_pairs() {
        if upper.contains(pair.symbol) {
            return Some(pair.symbol.to_string());
        }
    }
    None
}

pub async fn load_upcoming_high_impact_news_line(
    http: &reqwest::Client,
    cache: &ForexCache,
    stale_store: &Mutex<HashMap<String, CalendarUpstreamResult>>,
    endpoints: &CalendarEndpoints,
    now: DateTime<Utc>,
) -> Option<String> {
    let params = CalendarFilterParams {
        scope: Some("next_24h"),
        currencies: &[],
        min_impact: Some("high"),
        limit: Some(15),
        preferred_source: Some("biquote"),
        bypass_cache: false,
        week_offset: 0,
    };

    let fut = build_desk_calendar(http, cache, stale_store, endpoints, params);
    let res = tokio::time::timeout(std::time::Duration::from_millis(NEWS_RACE_TIMEOUT_MS), fut)
        .await
        .ok()?
        .ok()?;

    let now_ms = now.timestamp_millis();
    let mut upcoming: Vec<(i64, String, String)> = res
        .events
        .into_iter()
        .filter(|e| e.impact.eq_ignore_ascii_case("high"))
        .filter_map(|e| {
            let ms = DateTime::parse_from_rfc3339(&e.at)
                .ok()
                .map(|dt| dt.timestamp_millis())?;
            if ms >= now_ms && ms <= now_ms + LOOKAHEAD_MS {
                Some((ms, e.title, e.currency))
            } else {
                None
            }
        })
        .collect();

    if upcoming.is_empty() {
        return None;
    }

    upcoming.sort_by_key(|(ms, _, _)| *ms);
    upcoming.truncate(MAX_NEWS_EVENTS);

    let formatted: Vec<String> = upcoming
        .into_iter()
        .filter_map(|(ms, title, ccy)| {
            let dt = DateTime::from_timestamp_millis(ms)?;
            let vn = dt + Duration::hours(7);
            Some(format!("{title} ({ccy}) {} UTC+7", vn.format("%H:%M")))
        })
        .collect();

    if formatted.is_empty() {
        None
    } else {
        Some(format!("⚠️ Tin HIGH-impact (24h tới): {}", formatted.join(" | ")))
    }
}

pub async fn build_live_price_snapshot(
    state: &Arc<AppState>,
    user_text: &str,
    default_symbol: Option<&str>,
    direct_plan: Option<&str>,
) -> Option<String> {
    let sym = direct_plan.map(str::to_owned)
        .or_else(|| extract_symbol_from_text(user_text))
        .or_else(|| default_symbol.and_then(resolve_symbol))?;

    let mt5_ep = state.mt5_worker.active_endpoint();
    let mt5_fut = async {
        match &mt5_ep {
            Some((ep, key)) => {
                state
                    .mt5_worker
                    .mcp_client()
                    .fetch_live_tick(ep, key, &sym)
                    .await
            }
            None => None,
        }
    };
    let series_fut = fetch_forex_series_for_state(
        state,
        FetchSeriesParams {
            symbol: sym.clone(),
            timeframe: "m15".to_string(),
            // Prime the exact M15 cache key used by market_plan with a fresh read.
            lookback_days: Some(if direct_plan.is_some() {
                crate::market::pa_config::desk_analyze_lookback("m15")
            } else { 1 }),
            limit: Some(if direct_plan.is_some() { 250 } else { 96 }),
            before_ts: None,
            source: None,
            bypass_cache: true,
        },
    );

    let (mt5_tick, series_res) = tokio::join!(mt5_fut, series_fut);
    let mut series = series_res.ok()?;
    // Preserve the 24-hour snapshot window even when the plan needs more history.
    if direct_plan.is_some() {
        let cutoff = Utc::now().timestamp_millis() - 86_400_000;
        series.bars.retain(|bar| bar.timestamp >= cutoff);
    }
    let last_bar = series.bars.last()?;
    let live_price = mt5_tick
        .as_ref()
        .map(|(_, px)| *px)
        .filter(|px| px.is_finite() && *px > 0.0)
        .unwrap_or(last_bar.close);
    let source = if mt5_tick.is_some() {
        "MT5"
    } else {
        series.source.as_str()
    };

    let info = pair_info(&sym);
    let dec = info.decimals as usize;

    let highest = series
        .bars
        .iter()
        .map(|b| b.high)
        .fold(live_price, f64::max);
    let lowest = series
        .bars
        .iter()
        .map(|b| b.low)
        .fold(live_price, f64::min);

    let atr = compute_local_atr(
        &series
            .bars
            .iter()
            .map(|b| SrBar {
                open: b.open,
                high: b.high,
                low: b.low,
                close: b.close,
            })
            .collect::<Vec<_>>(),
        14,
    );
    let range = (last_bar.high - last_bar.low).max(1e-9);
    let close_pos = ((live_price - last_bar.low) / range).clamp(0.0, 1.0);
    let close_third = if close_pos >= 0.66 {
        "1/3 đỉnh (Phe Mua)"
    } else if close_pos <= 0.34 {
        "1/3 đáy (Phe Bán)"
    } else {
        "1/3 giữa (Lưỡng lự)"
    };
    let rel_atr = if atr > 0.0 { range / atr } else { 1.0 };
    let impulse = if rel_atr > 1.2 {
        "Displacement (>1.2 ATR)".to_string()
    } else if rel_atr < 0.5 {
        "Nén (<0.5 ATR)".to_string()
    } else {
        format!("Bình thường ({rel_atr:.2}x ATR)")
    };

    let prev_close = series
        .bars
        .iter()
        .rev()
        .nth(4)
        .map(|b| b.close)
        .unwrap_or(last_bar.open);
    let dir_vi = if live_price > prev_close {
        "Tăng ngắn hạn (Close > 4 nến M15 trước)"
    } else if live_price < prev_close {
        "Giảm ngắn hạn (Close < 4 nến M15 trước)"
    } else {
        "Đi ngang"
    };

    Some(format!(
        "[REAL-TIME PRICE ACTION & SHORT-TERM TREND SNAPSHOT - {sym}]\n\
- Giá hiện tại (Live Quote): {live_price:.dec$} [Nguồn: {}]\n\
- Biến độ nến M15 gần nhất: Open={:.dec$}, High={:.dec$}, Low={:.dec$}, Close={live_price:.dec$}\n\
- Cực trị trong chuỗi nến gần nhất: High cao nhất={highest:.dec$}, Low thấp nhất={lowest:.dec$}\n\
- Đánh giá xu hướng ngắn hạn M15: {dir_vi}\n\
- Giải phẫu nến M15: Đóng cửa {close_third}, Xung lực={impulse}\n\
- HƯỚNG DẪN AI: Khi đánh giá kế hoạch giao dịch (Buy/Sell, Entry, TP, SL) cho {sym}, BẮT BUỘC kết hợp xu hướng M15 ở trên và so sánh các mốc giá với Giá hiện tại ({live_price:.dec$}). Nếu giá đã chạy qua vùng Entry hoặc chạm TP/SL trong chuỗi nến gần nhất, phải thông báo rõ kế hoạch đã đóng/qua điểm vào.",
        source.to_ascii_uppercase(),
        last_bar.open,
        last_bar.high.max(live_price),
        last_bar.low.min(live_price),
    ))
}

pub async fn assemble_dynamic_request_context(
    state: &Arc<AppState>,
    last_user_text: &str,
    default_symbol: Option<&str>,
    default_timeframe: Option<&str>,
    client_system: Option<&str>,
    prefetched_analysis: Option<&str>,
    direct_plan: Option<&str>,
) -> String {
    let now = Utc::now();
    let resolved_default = default_symbol
        .and_then(resolve_symbol)
        .or_else(|| default_symbol.map(|s| s.trim().to_ascii_uppercase()).filter(|s| !s.is_empty()));

    let active_desk_line = resolved_default.as_ref().map(|sym| {
        let tf_part = default_timeframe
            .filter(|t| !t.trim().is_empty())
            .map(|t| format!(" | Khung: {}", t.trim().to_ascii_uppercase()))
            .unwrap_or_default();
        format!(
            "Symbol đang chọn trên Desk: {sym}{tf_part} (nếu người dùng không nêu tên cặp cụ thể, ưu tiên phân tích {sym})."
        )
    });

    let (price_snapshot, news_line) = tokio::join!(
        build_live_price_snapshot(state, last_user_text, default_symbol, direct_plan),
        load_upcoming_high_impact_news_line(
            &state.http,
            &state.forex_cache,
            &state.calendar_stale,
            &state.calendar_endpoints,
            now,
        )
    );

    let detected_sym = extract_symbol_from_text(last_user_text)
        .or_else(|| default_symbol.and_then(resolve_symbol));

    let trade_memory_brief = match &detected_sym {
        Some(sym) => {
            let st = Arc::clone(state);
            let sym_clone = sym.clone();
            tokio::task::spawn_blocking(move || get_symbol_memory_brief(&st, &sym_clone))
                .await
                .ok()
                .filter(|s| !s.is_empty())
        }
        None => None,
    };
    let pattern_stats_brief = detected_sym
        .as_deref()
        .map(get_pattern_stats_brief)
        .filter(|s| !s.is_empty());
    let asset_profile_brief = detected_sym
        .as_deref()
        .map(get_asset_profile_brief)
        .filter(|s| !s.is_empty());

    let mut sections = Vec::new();
    let dynamic_context = format_dynamic_context_block(
        now,
        DynamicContextExtras {
            active_desk_line,
            price_snapshot,
            killzones_line: format_session_now_line(&build_desk_session(None, now)),
            news_line,
            trade_memory_brief,
            pattern_stats_brief,
            asset_profile_brief,
            client_system: client_system.map(str::to_string),
        },
    );
    if !dynamic_context.trim().is_empty() {
        sections.push(dynamic_context);
    }
    if let Some(extra) = prefetched_analysis {
        if !extra.trim().is_empty() {
            sections.push(extra.trim().to_string());
        }
    }

    if sections.is_empty() {
        String::new()
    } else {
        format!("\n\n[CONTEXT: REQUEST_METADATA]\n{}\n[/CONTEXT]", sections.join("\n\n"))
    }
}

pub fn inject_trailing_request_context(messages: &mut [ChatUiMessage], trailing_context: &str) {
    if trailing_context.trim().is_empty() {
        return;
    }
    let Some(last_user) = messages.iter_mut().rev().find(|m| m.role == "user") else {
        return;
    };

    if let Some(text_part) = last_user
        .parts
        .iter_mut()
        .find(|p| p["type"].as_str() == Some("text"))
    {
        let existing = text_part["text"].as_str().unwrap_or("");
        let merged = format!("{existing}{trailing_context}");
        text_part["text"] = json!(merged);
        return;
    }

    if let Some(c) = &last_user.content {
        let merged = format!("{c}{trailing_context}");
        last_user.content = Some(merged.clone());
        last_user
            .parts
            .insert(0, json!({ "type": "text", "text": merged }));
        return;
    }

    last_user
        .parts
        .push(json!({ "type": "text", "text": trailing_context.trim_start() }));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mt5_dst_offset_computes_utc3_summer_and_utc2_winter() {
        let summer = DateTime::parse_from_rfc3339("2026-07-15T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let winter = DateTime::parse_from_rfc3339("2026-12-13T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let s_ctx = format_dynamic_context_block(summer, DynamicContextExtras::default());
        let w_ctx = format_dynamic_context_block(winter, DynamicContextExtras::default());
        assert!(s_ctx.contains("UTC+3 (Mùa hè / DST)"));
        assert!(w_ctx.contains("UTC+2 (Mùa đông / non-DST)"));
    }

    #[tokio::test]
    async fn upcoming_news_line_fails_open_on_timeout_within_2s() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            for _ in 0..3 {
                if let Ok((_sock, _)) = listener.accept().await {
                    tokio::time::sleep(std::time::Duration::from_secs(5)).await;
                }
            }
        });
        let eps = CalendarEndpoints {
            biquote: format!("http://{addr}/slow2"),
            fxempire: format!("http://{addr}/slow3"),
        };
        let http = reqwest::Client::builder().no_proxy().build().unwrap();
        let cache = ForexCache::new();
        let stale = Mutex::new(HashMap::new());
        let t0 = std::time::Instant::now();
        let line =
            load_upcoming_high_impact_news_line(&http, &cache, &stale, &eps, Utc::now()).await;
        assert!(line.is_none());
        assert!(t0.elapsed() < std::time::Duration::from_secs(2));
    }
}
