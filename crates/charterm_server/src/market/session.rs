use crate::market::instruments::resolve_symbol;
use crate::market::schedule::{is_crypto_symbol, is_symbol_hard_closed, is_us_edt};
use chrono::{DateTime, Datelike, Duration, Timelike, Utc};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskActiveWindow {
    pub id: &'static str,
    pub label: &'static str,
    pub kind: &'static str,
    pub start_min: u32,
    pub end_min: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SilverBulletWindow {
    pub id: &'static str,
    pub label: &'static str,
    pub active: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskSessionResponse {
    pub now_utc: String,
    pub minute_of_day: u32,
    pub is_closed: bool,
    pub market_status: &'static str,
    pub closed_reason: Option<String>,
    pub closed_reason_en: Option<String>,
    pub holiday_notice: Option<String>,
    pub holiday_notice_en: Option<String>,
    #[serde(rename = "reopenTimeVN")]
    pub reopen_time_vn: Option<String>,
    pub reopen_countdown_vi: Option<String>,
    pub reopen_countdown_en: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub symbol: Option<String>,
    pub sessions: Vec<DeskActiveWindow>,
    pub killzones: Vec<DeskActiveWindow>,
    pub silver_bullets: Vec<SilverBulletWindow>,
    pub fetched_at: String,
}

fn window_active(minute: u32, start: u32, end: u32) -> bool {
    if start < end {
        minute >= start && minute < end
    } else {
        minute >= start || minute < end
    }
}

fn find_next_open(sym: &str, from_ms: i64) -> Option<DateTime<Utc>> {
    let mut probe = from_ms + 60_000;
    for _ in 0..(96 * 12) {
        if !is_symbol_hard_closed(sym, probe) {
            return DateTime::from_timestamp_millis(probe);
        }
        probe += 300_000;
    }
    None
}

fn format_countdown(diff_ms: i64) -> (String, String) {
    let total_mins = (diff_ms.max(0) + 59_999) / 60_000;
    let hours = total_mins / 60;
    let mins = total_mins % 60;
    if hours > 0 {
        (format!("{hours}g {mins}p"), format!("{hours}h {mins}m"))
    } else {
        (format!("{mins} phút"), format!("{mins} min"))
    }
}

pub fn build_desk_session(symbol: Option<&str>, now: DateTime<Utc>) -> DeskSessionResponse {
    let resolved_sym = symbol.and_then(resolve_symbol);
    let check_sym = resolved_sym.as_deref().unwrap_or("XAUUSD");
    let now_ms = now.timestamp_millis();
    let minute = now.hour() * 60 + now.minute();
    let edt = is_us_edt(now);
    let ny_shift = if edt { 0 } else { 60 };

    let all_sessions = [
        DeskActiveWindow {
            id: "sydney",
            label: "Sydney",
            kind: "session",
            start_min: 22 * 60,
            end_min: 7 * 60,
        },
        DeskActiveWindow {
            id: "tokyo",
            label: "Tokyo",
            kind: "session",
            start_min: 0,
            end_min: 9 * 60,
        },
        DeskActiveWindow {
            id: "london",
            label: "London",
            kind: "session",
            start_min: 8 * 60,
            end_min: 17 * 60,
        },
        DeskActiveWindow {
            id: "newyork",
            label: "New York",
            kind: "session",
            start_min: 13 * 60,
            end_min: 22 * 60,
        },
    ];
    let all_killzones = [
        DeskActiveWindow {
            id: "asia_kz",
            label: "Asian Range",
            kind: "killzone",
            start_min: 0,
            end_min: 4 * 60,
        },
        DeskActiveWindow {
            id: "london_kz",
            label: "London Open KZ",
            kind: "killzone",
            start_min: 7 * 60,
            end_min: 10 * 60,
        },
        DeskActiveWindow {
            id: "ny_am_kz",
            label: "NY AM Killzone",
            kind: "killzone",
            start_min: 12 * 60 + ny_shift,
            end_min: 15 * 60 + ny_shift,
        },
        DeskActiveWindow {
            id: "london_close_kz",
            label: "London Close KZ",
            kind: "killzone",
            start_min: 15 * 60 + ny_shift,
            end_min: 17 * 60 + ny_shift,
        },
    ];
    let silver_bullets = vec![
        SilverBulletWindow {
            id: "sb_london",
            label: "London Silver Bullet",
            active: window_active(minute, 7 * 60, 8 * 60),
        },
        SilverBulletWindow {
            id: "sb_ny_am",
            label: "NY AM Silver Bullet",
            active: window_active(minute, 14 * 60 + ny_shift, 15 * 60 + ny_shift),
        },
        SilverBulletWindow {
            id: "sb_ny_pm",
            label: "NY PM Silver Bullet",
            active: window_active(minute, 18 * 60 + ny_shift, 19 * 60 + ny_shift),
        },
    ];

    let md = (now.month(), now.day());
    let holiday_notice = if md == (12, 25) || md == (1, 1) {
        Some((
            "Nghỉ lễ toàn cầu — thị trường đóng cửa",
            "Global Market Holiday — closed",
        ))
    } else if md == (12, 24) || md == (12, 31) {
        Some((
            "Lịch giao dịch rút gọn trước lễ",
            "Holiday shortened trading hours",
        ))
    } else {
        None
    };

    let crypto = is_crypto_symbol(check_sym);
    let hard_closed = !crypto && is_symbol_hard_closed(check_sym, now_ms);
    let is_holiday_closed = !crypto && (md == (12, 25) || md == (1, 1));
    let is_closed = hard_closed || is_holiday_closed;

    let (market_status, closed_reason, closed_reason_en) = if is_holiday_closed {
        (
            "holiday_closed",
            Some("Nghỉ lễ thị trường quốc tế".to_string()),
            Some("International market holiday".to_string()),
        )
    } else if hard_closed {
        let is_weekend = matches!(now.weekday(), chrono::Weekday::Sat | chrono::Weekday::Sun)
            || (now.weekday() == chrono::Weekday::Fri && now.hour() >= 21);
        if is_weekend {
            (
                "weekend_closed",
                Some("Thị trường đóng cửa cuối tuần".to_string()),
                Some("Weekend market closure".to_string()),
            )
        } else {
            (
                "daily_break",
                Some("Nghỉ rollover hàng ngày (CME / Metals)".to_string()),
                Some("Daily maintenance / rollover break".to_string()),
            )
        }
    } else if holiday_notice.is_some() {
        ("holiday_early_close", None, None)
    } else {
        ("open", None, None)
    };

    let (reopen_time_vn, reopen_countdown_vi, reopen_countdown_en) = if is_closed {
        if let Some(reopen) = find_next_open(check_sym, now_ms) {
            let vn = reopen + Duration::hours(7);
            let (vi, en) = format_countdown(reopen.timestamp_millis() - now_ms);
            (
                Some(vn.format("%H:%M %d/%m (UTC+7)").to_string()),
                Some(vi),
                Some(en),
            )
        } else {
            (None, None, None)
        }
    } else {
        (None, None, None)
    };

    DeskSessionResponse {
        now_utc: now.to_rfc3339(),
        minute_of_day: minute,
        is_closed,
        market_status,
        closed_reason,
        closed_reason_en,
        holiday_notice: holiday_notice.map(|h| h.0.to_string()),
        holiday_notice_en: holiday_notice.map(|h| h.1.to_string()),
        reopen_time_vn,
        reopen_countdown_vi,
        reopen_countdown_en,
        symbol: resolved_sym,
        sessions: all_sessions
            .into_iter()
            .filter(|w| window_active(minute, w.start_min, w.end_min))
            .collect(),
        killzones: all_killzones
            .into_iter()
            .filter(|w| window_active(minute, w.start_min, w.end_min))
            .collect(),
        silver_bullets,
        fetched_at: now.to_rfc3339(),
    }
}
