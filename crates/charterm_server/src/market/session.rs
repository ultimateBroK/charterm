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

fn is_global_holiday_date(month: u32, day: u32) -> bool {
    matches!((month, day), (12, 25) | (1, 1))
}

/// Evaluates full-day global holidays on the NY trading date (session rolls at 17:00 NY),
/// so e.g. 2026-12-31 18:00 NY (23:00 UTC) belongs to the 2027-01-01 New Year's holiday.
fn is_global_holiday_for_trading_day(sym: &str, dt: DateTime<Utc>) -> bool {
    let upper = sym.trim().to_uppercase();
    if upper.starts_with("GER40") || upper.starts_with("GER") || upper.starts_with("UK100") {
        return is_global_holiday_date(dt.month(), dt.day());
    }
    let ny = dt - Duration::hours(if is_us_edt(dt) { 4 } else { 5 });
    let trading_date = if ny.hour() * 60 + ny.minute() >= 1020 {
        ny.date_naive() + Duration::days(1)
    } else {
        ny.date_naive()
    };
    is_global_holiday_date(trading_date.month(), trading_date.day())
}

fn is_global_holiday(dt: DateTime<Utc>) -> bool {
    is_global_holiday_date(dt.month(), dt.day())
}

fn window_active(minute: u32, start: u32, end: u32) -> bool {
    if start < end {
        minute >= start && minute < end
    } else {
        minute >= start || minute < end
    }
}

fn et_window_to_utc(start_et: u32, end_et: u32, edt: bool) -> (u32, u32) {
    let shift = if edt { 4 * 60 } else { 5 * 60 };
    ((start_et + shift) % 1440, (end_et + shift) % 1440)
}

fn find_next_open(sym: &str, from_ms: i64) -> Option<DateTime<Utc>> {
    let mut probe = from_ms + 60_000;
    for _ in 0..(96 * 24) {
        if let Some(dt) = DateTime::from_timestamp_millis(probe) {
            if !is_symbol_hard_closed(sym, probe) && !is_global_holiday_for_trading_day(sym, dt) {
                let mut exact = probe;
                for _ in 0..4 {
                    let candidate = exact - 60_000;
                    if candidate <= from_ms {
                        break;
                    }
                    let Some(cand_dt) = DateTime::from_timestamp_millis(candidate) else {
                        break;
                    };
                    if is_symbol_hard_closed(sym, candidate)
                        || is_global_holiday_for_trading_day(sym, cand_dt)
                    {
                        break;
                    }
                    exact = candidate;
                }
                return DateTime::from_timestamp_millis(exact);
            }
        }
        probe += 300_000;
    }
    None
}

fn format_countdown(diff_ms: i64) -> (String, String) {
    let total_mins = (diff_ms.max(0) + 59_999) / 60_000;
    let days = total_mins / 1440;
    let hours = (total_mins % 1440) / 60;
    let mins = total_mins % 60;
    if days > 0 {
        (
            format!("{days} ngày {hours}g {mins}p"),
            format!("{days}d {hours}h {mins}m"),
        )
    } else if hours > 0 {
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
    let ny_now = now - Duration::hours(if edt { 4 } else { 5 });
    let ny_min = ny_now.hour() * 60 + ny_now.minute();

    let all_sessions = [
        DeskActiveWindow { id: "sydney", label: "Sydney", kind: "session", start_min: 21 * 60, end_min: 6 * 60 },
        DeskActiveWindow { id: "tokyo", label: "Tokyo", kind: "session", start_min: 0, end_min: 9 * 60 },
        DeskActiveWindow { id: "london", label: "London", kind: "session", start_min: 7 * 60, end_min: 16 * 60 },
        DeskActiveWindow { id: "new_york", label: "New York", kind: "session", start_min: 13 * 60, end_min: 22 * 60 },
    ];

    let kz_defs: [(&'static str, &'static str, u32, u32); 6] = [
        ("asia", "Asia", 20 * 60, 24 * 60),
        ("london_kz", "London Open", 2 * 60, 5 * 60),
        ("ny_am", "NY AM", 8 * 60 + 30, 11 * 60),
        ("london_close", "London Close", 10 * 60, 12 * 60),
        ("ny_lunch", "NY Lunch", 12 * 60, 13 * 60),
        ("ny_pm", "NY PM", 13 * 60 + 30, 16 * 60),
    ];

    let md = (now.month(), now.day());
    let crypto = is_crypto_symbol(check_sym);
    let hard_closed = !crypto && is_symbol_hard_closed(check_sym, now_ms);
    let is_holiday_closed = !crypto && is_global_holiday_for_trading_day(check_sym, now);
    let is_closed = hard_closed || is_holiday_closed;

    let holiday_notice = if is_holiday_closed || (!crypto && is_global_holiday(now)) {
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

    let (sessions, killzones, silver_bullets) = if is_closed {
        (
            Vec::new(),
            Vec::new(),
            vec![
                SilverBulletWindow { id: "london_sb", label: "London Silver Bullet", active: false },
                SilverBulletWindow { id: "ny_am_sb", label: "NY AM Silver Bullet", active: false },
                SilverBulletWindow { id: "ny_pm_sb", label: "NY PM Silver Bullet", active: false },
            ],
        )
    } else {
        let sess = all_sessions
            .into_iter()
            .filter(|w| window_active(minute, w.start_min, w.end_min))
            .collect();
        let kz = kz_defs
            .into_iter()
            .filter(|&(_, _, s, e)| ny_min >= s && ny_min < e)
            .map(|(id, label, s, e)| {
                let (us, ue) = et_window_to_utc(s, e, edt);
                DeskActiveWindow {
                    id,
                    label,
                    kind: "killzone",
                    start_min: us,
                    end_min: ue,
                }
            })
            .collect();
        let sb = vec![
            SilverBulletWindow { id: "london_sb", label: "London Silver Bullet", active: (3 * 60..4 * 60).contains(&ny_min) },
            SilverBulletWindow { id: "ny_am_sb", label: "NY AM Silver Bullet", active: (10 * 60..11 * 60).contains(&ny_min) },
            SilverBulletWindow { id: "ny_pm_sb", label: "NY PM Silver Bullet", active: (14 * 60..15 * 60).contains(&ny_min) },
        ];
        (sess, kz, sb)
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
        sessions,
        killzones,
        silver_bullets,
        fetched_at: now.to_rfc3339(),
    }
}
