use chrono::{DateTime, Datelike, Timelike, Weekday};

pub fn normalize_timeframe(tf: &str) -> String {
    let clean = tf.trim().to_lowercase();
    let bytes = clean.as_bytes();
    if bytes.len() >= 2 && bytes.iter().take(bytes.len() - 1).all(|b| b.is_ascii_digit()) {
        let last = bytes[bytes.len() - 1] as char;
        if matches!(last, 'm' | 'h' | 'd' | 'w') {
            let num = &clean[..clean.len() - 1];
            return format!("{}{}", last, num);
        }
    }
    clean
}

pub fn timeframe_ms(canon_tf: &str) -> i64 {
    match canon_tf {
        "m1" => 60_000,
        "m2" => 120_000,
        "m3" => 180_000,
        "m5" => 300_000,
        "m10" => 600_000,
        "m15" => 900_000,
        "m30" => 1_800_000,
        "m45" => 2_700_000,
        "h1" => 3_600_000,
        "h2" => 7_200_000,
        "h3" => 10_800_000,
        "h4" => 14_400_000,
        "h8" => 28_800_000,
        "h12" => 43_200_000,
        "d1" => 86_400_000,
        "w1" => 604_800_000,
        "mn" => 2_592_000_000,
        _ => 60_000,
    }
}

pub fn to_unix_millis(raw_ts: i64) -> i64 {
    if raw_ts > 100_000_000_000_000 {
        raw_ts / 1000
    } else if raw_ts < 100_000_000_000 {
        raw_ts * 1000
    } else {
        raw_ts
    }
}

pub fn sanitize_ohlc_values(open: f64, high: f64, low: f64, close: f64) -> Option<(f64, f64, f64, f64)> {
    if !open.is_finite()
        || !high.is_finite()
        || !low.is_finite()
        || !close.is_finite()
        || open <= 0.0
        || high <= 0.0
        || low <= 0.0
        || close <= 0.0
    {
        return None;
    }
    let real_high = high.max(open).max(close).max(low);
    let real_low = low.min(open).min(close).min(high);
    Some((open, real_high, real_low, close))
}

fn is_non_crypto_code(code: &str) -> bool {
    matches!(
        code,
        "USD" | "EUR" | "GBP" | "AUD" | "NZD" | "CAD" | "CHF" | "JPY" | "SGD" | "HKD"
            | "CNH" | "CNY" | "MXN" | "ZAR" | "TRY" | "SEK" | "NOK" | "DKK"
            | "PLN" | "CZK" | "HUF" | "INR" | "KRW" | "TWD" | "THB" | "BRL"
            | "ILS" | "COP" | "CLP" | "RON" | "PHP" | "IDR" | "MYR" | "RUB"
            | "AED" | "SAR" | "BGN" | "ISK"
            | "XAU" | "XAG" | "XPT" | "XPD" | "XTI" | "XBR" | "XCU"
            | "XAL" | "XNI" | "XPB"
    )
}

fn is_known_non_crypto_index(upper: &str) -> bool {
    matches!(
        upper,
        "CHCUSD"
            | "HSCHKD"
            | "SGCSGD"
            | "NAS100"
            | "US30"
            | "US500"
            | "US2000"
            | "GER40"
            | "UK100"
            | "JPN225"
            | "HK50"
            | "AUS200"
            | "FRA40"
            | "EUSTX50"
            | "KR200"
            | "USIDX"
            | "VIX"
            | "VOLX"
            | "TW88"
            | "SWI20"
            | "NETH25"
            | "ES35"
            | "SA40"
    )
}

fn is_known_crypto_ticker(upper: &str) -> bool {
    let base = ["_USDT", "_USDC", "USDT", "USDC", "USD"]
        .iter()
        .find_map(|sfx| upper.strip_suffix(sfx))
        .unwrap_or(upper);
    matches!(
        base,
        "BTC" | "ETH" | "SOL" | "BNB" | "XRP" | "DOGE" | "SUI" | "ADA" | "AVAX"
            | "LINK" | "HYPE" | "DOT" | "LTC" | "BCH" | "TON" | "TRX" | "NEAR"
            | "UNI" | "AAVE" | "APT" | "ARB" | "OP" | "SHIB" | "PEPE" | "XLM"
            | "ATOM" | "FIL" | "ICP" | "ETC" | "INJ" | "SEI" | "TIA" | "WIF"
            | "BONK"
    )
}

pub fn is_explicit_crypto_symbol(sym: &str) -> bool {
    if crate::market::instruments::is_registered_tradfi(sym) {
        return false;
    }
    if crate::market::instruments::is_registered_crypto(sym) {
        return true;
    }
    let u = sym
        .trim()
        .to_uppercase()
        .replace(|c: char| !c.is_ascii_alphanumeric() && c != '_', "");
    if is_known_non_crypto_index(&u)
        || (u.len() == 6 && is_non_crypto_code(&u[..3]) && is_non_crypto_code(&u[3..]))
    {
        return false;
    }
    is_known_crypto_ticker(&u)
        || u.ends_with("USDT")
        || u.ends_with("_USDT")
        || u.ends_with("USDC")
        || u.ends_with("_USDC")
}

pub fn is_crypto_symbol(sym: &str) -> bool {
    if crate::market::instruments::is_registered_tradfi(sym) {
        return false;
    }
    if crate::market::instruments::is_registered_crypto(sym) {
        return true;
    }
    let u = sym.trim().to_uppercase().replace(|c: char| !c.is_ascii_alphanumeric() && c != '_', "");
    if is_known_non_crypto_index(&u)
        || (u.len() == 6 && is_non_crypto_code(&u[..3]) && is_non_crypto_code(&u[3..]))
    {
        return false;
    }
    if is_known_crypto_ticker(&u)
        || u.ends_with("USDT")
        || u.ends_with("_USDT")
        || u.ends_with("USDC")
        || u.ends_with("_USDC")
    {
        return true;
    }
    if let Some(base) = u.strip_suffix("USD") {
        if base.len() >= 3 && !is_non_crypto_code(base) {
            return true;
        }
    }
    false
}

#[derive(Clone, Copy)]
enum ScheduleKind {
    Crypto247,
    CmeGlobex235,
    Ger40,
    Uk100,
    Forex245,
}

fn classify_schedule(sym: &str) -> ScheduleKind {
    if is_crypto_symbol(sym) {
        return ScheduleKind::Crypto247;
    }
    let u = sym.trim().to_uppercase();
    if u.starts_with("GER40") || u.starts_with("GER") {
        return ScheduleKind::Ger40;
    }
    if u.starts_with("UK100") {
        return ScheduleKind::Uk100;
    }
    if u.starts_with("XAU")
        || u.starts_with("XAG")
        || u.starts_with("XPT")
        || u.starts_with("XPD")
        || u.contains("GOLD")
        || u.contains("SILVER")
        || u.starts_with("XTI")
        || u.starts_with("XBR")
        || u == "NG"
        || u.contains("OIL")
        || u.contains("NAS")
        || u.contains("XYZ100")
        || u.contains("US30")
        || u.contains("US500")
        || u.contains("US2000")
        || u.contains("SPX")
        || u.contains("JPN")
        || u.contains("JP225")
        || u.contains("USIDX")
        || u.contains("DXY")
    {
        return ScheduleKind::CmeGlobex235;
    }
    ScheduleKind::Forex245
}

pub fn is_us_edt(utc: DateTime<chrono::Utc>) -> bool {
    let year = utc.year();
    let march_start = chrono::NaiveDate::from_ymd_opt(year, 3, 8).unwrap();
    let march_dst_day = 8 + ((7 - march_start.weekday().num_days_from_sunday()) % 7);
    let dst_start = chrono::NaiveDate::from_ymd_opt(year, 3, march_dst_day)
        .unwrap()
        .and_hms_opt(7, 0, 0)
        .unwrap()
        .and_utc();

    let nov_start = chrono::NaiveDate::from_ymd_opt(year, 11, 1).unwrap();
    let nov_dst_day = 1 + ((7 - nov_start.weekday().num_days_from_sunday()) % 7);
    let dst_end = chrono::NaiveDate::from_ymd_opt(year, 11, nov_dst_day)
        .unwrap()
        .and_hms_opt(6, 0, 0)
        .unwrap()
        .and_utc();

    utc >= dst_start && utc < dst_end
}

pub fn ny_rollover_utc_hour(ts_ms: i64) -> u32 {
    DateTime::from_timestamp_millis(ts_ms)
        .map(|dt| if is_us_edt(dt) { 21 } else { 22 })
        .unwrap_or(22)
}

pub fn is_canonical_session_bar(ts_ms: i64, timeframe: &str, symbol: &str) -> bool {
    let canon_tf = normalize_timeframe(timeframe);
    let Some(dt) = DateTime::from_timestamp_millis(ts_ms) else {
        return true;
    };
    let utc_hour = dt.hour();
    let crypto = is_crypto_symbol(symbol);
    match canon_tf.as_str() {
        "h4" => {
            if crypto {
                utc_hour.is_multiple_of(4)
            } else {
                let rollover = ny_rollover_utc_hour(ts_ms);
                (utc_hour + 24 - rollover).is_multiple_of(4)
            }
        }
        "d1" => {
            if crypto {
                utc_hour == 0
            } else {
                utc_hour == ny_rollover_utc_hour(ts_ms)
            }
        }
        _ => true,
    }
}

fn last_sunday_day(year: i32, month: u32) -> u32 {
    let last = chrono::NaiveDate::from_ymd_opt(year, month, 31).unwrap();
    31 - last.weekday().num_days_from_sunday()
}

fn is_eu_dst(utc: DateTime<chrono::Utc>) -> bool {
    let year = utc.year();
    let dst_start = chrono::NaiveDate::from_ymd_opt(year, 3, last_sunday_day(year, 3))
        .unwrap()
        .and_hms_opt(1, 0, 0)
        .unwrap()
        .and_utc();
    let dst_end = chrono::NaiveDate::from_ymd_opt(year, 10, last_sunday_day(year, 10))
        .unwrap()
        .and_hms_opt(1, 0, 0)
        .unwrap()
        .and_utc();
    utc >= dst_start && utc < dst_end
}

fn local_weekday_and_minute(at_ms: i64, utc_offset_hours: i64) -> Option<(Weekday, u32)> {
    let dt = DateTime::from_timestamp_millis(at_ms + utc_offset_hours * 3_600_000)?;
    Some((dt.weekday(), dt.hour() * 60 + dt.minute()))
}

pub fn is_symbol_hard_closed(symbol: &str, at_ms: i64) -> bool {
    let Some(utc) = DateTime::from_timestamp_millis(at_ms) else {
        return false;
    };
    match classify_schedule(symbol) {
        ScheduleKind::Crypto247 => false,
        ScheduleKind::Forex245 => {
            let off = if is_us_edt(utc) { -4 } else { -5 };
            let Some((day, m)) = local_weekday_and_minute(at_ms, off) else {
                return false;
            };
            match day {
                Weekday::Sat => true,
                Weekday::Fri => m >= 1020,
                Weekday::Sun => m < 1020,
                _ => false,
            }
        }
        ScheduleKind::CmeGlobex235 => {
            let off = if is_us_edt(utc) { -4 } else { -5 };
            let Some((day, m)) = local_weekday_and_minute(at_ms, off) else {
                return false;
            };
            match day {
                Weekday::Sat => true,
                Weekday::Fri => m >= 1020,
                Weekday::Sun => m < 1080,
                Weekday::Mon | Weekday::Tue | Weekday::Wed | Weekday::Thu => (1020..1080).contains(&m),
            }
        }
        ScheduleKind::Ger40 => {
            let off = if is_eu_dst(utc) { 2 } else { 1 };
            let Some((day, m)) = local_weekday_and_minute(at_ms, off) else {
                return false;
            };
            match day {
                Weekday::Sat | Weekday::Sun => true,
                _ => !(135..1320).contains(&m),
            }
        }
        ScheduleKind::Uk100 => {
            let off = if is_eu_dst(utc) { 1 } else { 0 };
            let Some((day, m)) = local_weekday_and_minute(at_ms, off) else {
                return false;
            };
            match day {
                Weekday::Sat | Weekday::Sun => true,
                _ => !(60..1260).contains(&m),
            }
        }
    }
}

pub fn is_candle_interval_hard_closed(symbol: &str, bar_start_ms: i64, step_ms: i64) -> bool {
    if is_crypto_symbol(symbol) || step_ms > 14_400_000 {
        return false;
    }
    if !is_symbol_hard_closed(symbol, bar_start_ms) {
        return false;
    }
    if step_ms <= 60_000 {
        return true;
    }
    let bar_end_probe_ms = bar_start_ms + step_ms - 60_000;
    if bar_end_probe_ms > bar_start_ms && !is_symbol_hard_closed(symbol, bar_end_probe_ms) {
        return false;
    }
    let probe_step_ms = if step_ms <= 3_600_000 { 900_000 } else { 3_600_000 };
    let mut probe = bar_start_ms + probe_step_ms;
    while probe < bar_end_probe_ms {
        if !is_symbol_hard_closed(symbol, probe) {
            return false;
        }
        probe += probe_step_ms;
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dst_boundaries_never_panic_across_decade_and_leap_years() {
        let nth_sunday = |year: i32, month: u32, n: usize| -> chrono::NaiveDate {
            (1..=31)
                .filter_map(|d| chrono::NaiveDate::from_ymd_opt(year, month, d))
                .filter(|dt| dt.weekday() == Weekday::Sun)
                .nth(n - 1)
                .unwrap()
        };
        let last_sunday = |year: i32, month: u32| -> chrono::NaiveDate {
            (1..=31)
                .filter_map(|d| chrono::NaiveDate::from_ymd_opt(year, month, d))
                .filter(|dt| dt.weekday() == Weekday::Sun)
                .next_back()
                .unwrap()
        };
        let one_sec = chrono::Duration::seconds(1);

        for year in 2020..=2035 {
            let jan = chrono::NaiveDate::from_ymd_opt(year, 1, 15)
                .unwrap()
                .and_hms_opt(12, 0, 0)
                .unwrap()
                .and_utc();
            let jul = chrono::NaiveDate::from_ymd_opt(year, 7, 15)
                .unwrap()
                .and_hms_opt(12, 0, 0)
                .unwrap()
                .and_utc();
            assert!(!is_us_edt(jan), "Jan should be EST in {year}");
            assert!(is_us_edt(jul), "Jul should be EDT in {year}");
            assert!(!is_eu_dst(jan), "Jan should be CET in {year}");
            assert!(is_eu_dst(jul), "Jul should be CEST in {year}");
            assert!((25..=31).contains(&last_sunday_day(year, 3)));
            assert!((25..=31).contains(&last_sunday_day(year, 10)));

            let us_dst_start = nth_sunday(year, 3, 2).and_hms_opt(7, 0, 0).unwrap().and_utc();
            let us_dst_end = nth_sunday(year, 11, 1).and_hms_opt(6, 0, 0).unwrap().and_utc();
            assert!(!is_us_edt(us_dst_start - one_sec), "US DST should start at {us_dst_start}");
            assert!(is_us_edt(us_dst_start), "US DST should be active at {us_dst_start}");
            assert!(is_us_edt(us_dst_end - one_sec), "US DST should still be active before {us_dst_end}");
            assert!(!is_us_edt(us_dst_end), "US DST should end at {us_dst_end}");

            let eu_dst_start = last_sunday(year, 3).and_hms_opt(1, 0, 0).unwrap().and_utc();
            let eu_dst_end = last_sunday(year, 10).and_hms_opt(1, 0, 0).unwrap().and_utc();
            assert!(!is_eu_dst(eu_dst_start - one_sec), "EU DST should start at {eu_dst_start}");
            assert!(is_eu_dst(eu_dst_start), "EU DST should be active at {eu_dst_start}");
            assert!(is_eu_dst(eu_dst_end - one_sec), "EU DST should still be active before {eu_dst_end}");
            assert!(!is_eu_dst(eu_dst_end), "EU DST should end at {eu_dst_end}");
        }
    }
}
