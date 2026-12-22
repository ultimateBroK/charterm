use crate::db::candle_db::{CandleBar, HistoricalCandleSource, QueryCandlesFilter};
use crate::market::instruments::{resolve_symbol, round_dec};
use crate::market::pa_config::get_symbol_spec;
use crate::mt5::types::Mt5HistoryTrade;
use crate::state::AppState;
use chrono::{Datelike, NaiveDate, NaiveDateTime, TimeZone, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use std::time::Instant;

const COUNTERFACTUAL_CACHE_KEY: &str = "shadow:counterfactuals:v2";
const COUNTERFACTUAL_VERSION: u32 = 2;
const PROVISIONAL_TTL_MS: i64 = 5 * 60 * 1000;
const POST_EXIT_WINDOW_MS: i64 = 24 * 60 * 60 * 1000;
const PRE_OPEN_WINDOW_MS: i64 = 36 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES: usize = 2000;
const MAX_REMOTE_SPAN_MS: i64 = 14 * 24 * 60 * 60 * 1000;
const MERGE_GAP_MS: i64 = 72 * 60 * 60 * 1000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketCounterfactualOutcome {
    pub outcome: String,
    pub shadow_exit_price: f64,
    pub shadow_pnl: f64,
    pub delta_pnl: f64,
    pub verdict: String,
    pub verdict_label_vi: String,
    pub verdict_label_en: String,
    pub explanation_vi: String,
    pub explanation_en: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hit_bar_timestamp: Option<i64>,
    pub max_favorable_price: f64,
    pub max_adverse_price: f64,
    pub pips_difference: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub data_source: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fallback_used: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CachedCounterfactualEntry {
    version: u32,
    fingerprint: String,
    cached_at: i64,
    finalized: bool,
    outcome: MarketCounterfactualOutcome,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchCounterfactualStats {
    pub total: usize,
    pub verified: usize,
    pub cached: usize,
    pub computed: usize,
    pub unverifiable: usize,
    pub duration_ms: u128,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchCounterfactualResult {
    pub counterfactuals: HashMap<String, MarketCounterfactualOutcome>,
    pub unverifiable_tickets: Vec<i64>,
    pub stats: BatchCounterfactualStats,
}

pub fn normalize_mt5_symbol(sym: &str) -> String {
    let mut s = sym
        .trim()
        .to_ascii_uppercase()
        .replace(['/', '-', '_', ' '], "");
    if let Some(dot) = s.rfind('.') {
        let suffix = &s[dot + 1..];
        if !suffix.is_empty() && suffix.bytes().all(|b| b.is_ascii_alphanumeric()) {
            s.truncate(dot);
        }
    }
    if s.ends_with("USDT") && s.len() > 4 {
        s.truncate(s.len() - 1);
    }
    if let Some(canon) = resolve_symbol(&s) {
        return canon;
    }
    if s.len() == 7 && s.as_bytes()[6].is_ascii_alphanumeric() {
        let base = &s[..6];
        if let Some(canon) = resolve_symbol(base) {
            return canon;
        }
        return base.to_string();
    }
    s
}

pub fn default_eet_offset_hours(approx_utc_ms: i64) -> f64 {
    let year = chrono::DateTime::from_timestamp_millis(approx_utc_ms)
        .map(|dt| dt.year())
        .unwrap_or(2026);
    let last_sun = |month: u32| -> i64 {
        for day in (25..=31).rev() {
            if let Some(d) = NaiveDate::from_ymd_opt(year, month, day) {
                if d.weekday() == chrono::Weekday::Sun {
                    return d
                        .and_hms_opt(1, 0, 0)
                        .map(|ndt| Utc.from_utc_datetime(&ndt).timestamp_millis())
                        .unwrap_or(0);
                }
            }
        }
        0
    };
    let dst_start = last_sun(3);
    let dst_end = last_sun(10);
    if approx_utc_ms >= dst_start && approx_utc_ms < dst_end {
        3.0
    } else {
        2.0
    }
}

pub fn parse_trade_date_ms(raw: &str, server_offset_hours: Option<f64>) -> i64 {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return 0;
    }
    if let Ok(num) = trimmed.parse::<f64>() {
        if num.is_finite() && num > 1_000_000_000.0 {
            return if num < 10_000_000_000.0 {
                (num * 1000.0) as i64
            } else {
                num as i64
            };
        }
    }
    if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(trimmed) {
        return dt.timestamp_millis();
    }
    let norm = if trimmed.len() >= 10
        && trimmed.as_bytes()[4] == b'.'
        && trimmed.as_bytes()[7] == b'.'
    {
        let mut s = trimmed.to_string();
        s.replace_range(4..5, "-");
        s.replace_range(7..8, "-");
        s
    } else {
        trimmed.to_string()
    };
    for fmt in [
        "%Y-%m-%d %H:%M:%S%.f",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%Y-%m-%dT%H:%M:%S%.f",
        "%Y-%m-%dT%H:%M:%S",
    ] {
        if let Ok(ndt) = NaiveDateTime::parse_from_str(&norm, fmt) {
            let naive_utc_ms = Utc.from_utc_datetime(&ndt).timestamp_millis();
            let offset_hrs = server_offset_hours
                .filter(|v| v.is_finite())
                .unwrap_or_else(|| default_eet_offset_hours(naive_utc_ms));
            let offset_ms = (offset_hrs * 3_600_000.0).round() as i64;
            return naive_utc_ms - offset_ms;
        }
    }
    0
}

pub fn parse_mt5_open_time_to_utc_ms(raw: &str) -> Option<i64> {
    let ms = parse_trade_date_ms(raw, None);
    (ms > 0).then_some(ms)
}

pub fn estimate_pnl_at_price(trade: &Mt5HistoryTrade, target_price: f64) -> f64 {
    let actual_delta = (trade.close_price - trade.open_price).abs();
    let pnl_per_unit = if actual_delta > 0.0001 && trade.profit.abs() > 0.01 {
        trade.profit.abs() / actual_delta
    } else {
        let sym = trade.symbol.to_ascii_uppercase();
        let vol = if trade.volume > 0.0 { trade.volume } else { 0.1 };
        if sym.contains("XAU") || sym.contains("GOLD") {
            vol * 100.0
        } else if sym.contains("BTC") {
            vol
        } else if sym.contains("JPY") {
            (vol * 100_000.0) / trade.open_price.max(1.0)
        } else {
            vol * 100_000.0
        }
    };
    let price_diff = if trade.side.eq_ignore_ascii_case("BUY") {
        target_price - trade.open_price
    } else {
        trade.open_price - target_price
    };
    round_dec(price_diff * pnl_per_unit, 2)
}

fn build_disciplined(
    actual_pnl: f64,
    close_price: f64,
    vi: &str,
    en: &str,
) -> MarketCounterfactualOutcome {
    MarketCounterfactualOutcome {
        outcome: "NEITHER_HIT".into(),
        shadow_exit_price: close_price,
        shadow_pnl: actual_pnl,
        delta_pnl: 0.0,
        verdict: "Disciplined".into(),
        verdict_label_vi: "Tuân thủ kế hoạch".into(),
        verdict_label_en: "Disciplined Execution".into(),
        explanation_vi: vi.into(),
        explanation_en: en.into(),
        hit_bar_timestamp: None,
        max_favorable_price: close_price,
        max_adverse_price: close_price,
        pips_difference: 0.0,
        data_source: None,
        fallback_used: None,
    }
}

pub fn evaluate_market_counterfactual(
    trade: &Mt5HistoryTrade,
    bars: &[CandleBar],
    close_ts_utc_ms: Option<i64>,
    open_ts_utc_ms: Option<i64>,
) -> MarketCounterfactualOutcome {
    let open_px = trade.open_price;
    let close_px = trade.close_price;
    let sl = trade.sl.filter(|v| v.is_finite() && *v > 0.0);
    let tp = trade.tp.filter(|v| v.is_finite() && *v > 0.0);
    let costs = trade.swap + trade.commission;
    let actual_pnl = round_dec(trade.profit + costs, 2);

    if !open_px.is_finite()
        || !close_px.is_finite()
        || bars.is_empty()
        || (sl.is_none() && tp.is_none())
    {
        return build_disciplined(
            actual_pnl,
            close_px,
            "Lệnh không có mức SL/TP xác định hoặc không có dữ liệu nến hậu thoát lệnh.",
            "Trade had no predefined SL/TP or no post-exit candlestick data available.",
        );
    }

    let norm_sym = normalize_mt5_symbol(&trade.symbol);
    let pip_size = if resolve_symbol(&norm_sym).is_some() {
        get_symbol_spec(&norm_sym).2
    } else if norm_sym.contains("JPY") {
        0.01
    } else if norm_sym.contains("XAU") || norm_sym.contains("GOLD") {
        0.1
    } else if norm_sym.contains("BTC") || norm_sym.contains("ETH") || norm_sym.contains("US30") || norm_sym.contains("NAS") {
        1.0
    } else {
        0.0001
    };
    let is_buy = trade.side.eq_ignore_ascii_case("BUY");

    if let Some(sl_v) = sl {
        let sl_tol = (pip_size * 3.0).max((open_px - sl_v).abs() * 0.05);
        let closed_at_sl = if is_buy {
            (sl_v < open_px && close_px <= sl_v + sl_tol)
                || (close_px - sl_v).abs() <= pip_size * 3.0
        } else {
            (sl_v > open_px && close_px >= sl_v - sl_tol)
                || (close_px - sl_v).abs() <= pip_size * 3.0
        };
        if closed_at_sl {
            return build_disciplined(
                actual_pnl,
                close_px,
                "Lệnh khớp dừng lỗ (SL) đúng kế hoạch ban đầu.",
                "Trade closed at planned stop loss (SL) according to execution rules.",
            );
        }
    }

    if let Some(tp_v) = tp {
        let tp_tol = (pip_size * 3.0).max((tp_v - open_px).abs() * 0.05);
        let closed_at_tp = if is_buy {
            (tp_v > open_px && close_px >= tp_v - tp_tol)
                || (close_px - tp_v).abs() <= pip_size * 3.0
        } else {
            (tp_v < open_px && close_px <= tp_v + tp_tol)
                || (close_px - tp_v).abs() <= pip_size * 3.0
        };
        if closed_at_tp {
            return build_disciplined(
                actual_pnl,
                close_px,
                "Lệnh chốt lời (TP) đầy đủ đúng mục tiêu ban đầu.",
                "Trade closed at planned take profit (TP) target according to plan.",
            );
        }
    }

    let cutoff_ms =
        close_ts_utc_ms.unwrap_or_else(|| parse_trade_date_ms(&trade.close_time, None));
    let open_ms = open_ts_utc_ms
        .or_else(|| {
            trade
                .open_time
                .as_deref()
                .map(|t| parse_trade_date_ms(t, None))
        })
        .unwrap_or(0);

    let mut post_exit: Vec<&CandleBar> = if cutoff_ms > 0 {
        bars.iter()
            .filter(|b| b.timestamp >= cutoff_ms - 15 * 60_000)
            .collect()
    } else {
        bars.iter().collect()
    };

    if open_ms > 0
        && cutoff_ms > open_ms
        && post_exit.len() > 1
        && post_exit[0].timestamp < open_ms
    {
        let filtered: Vec<&CandleBar> = post_exit
            .iter()
            .copied()
            .filter(|b| b.timestamp >= open_ms)
            .collect();
        if !filtered.is_empty() {
            post_exit = filtered;
        }
    }

    let candidate: Vec<&CandleBar> = if post_exit.is_empty() {
        bars.iter().collect()
    } else {
        post_exit
    };

    let mut max_fav = close_px;
    let mut max_adv = close_px;
    let mut outcome = "NEITHER_HIT".to_string();
    let mut hit_ts: Option<i64> = None;
    let mut shadow_exit = close_px;

    for bar in candidate {
        if is_buy {
            max_fav = max_fav.max(bar.high);
            max_adv = max_adv.min(bar.low);
            let hit_sl = sl.is_some_and(|v| bar.low <= v);
            let hit_tp = tp.is_some_and(|v| bar.high >= v);
            if hit_sl && hit_tp {
                let (s_v, t_v) = (sl.unwrap(), tp.unwrap());
                if (bar.open - t_v).abs() <= (bar.open - s_v).abs() {
                    outcome = "HIT_TP_FIRST".into();
                    shadow_exit = t_v;
                } else {
                    outcome = "HIT_SL_FIRST".into();
                    shadow_exit = s_v;
                }
                hit_ts = Some(bar.timestamp);
                break;
            } else if hit_sl {
                outcome = "HIT_SL_FIRST".into();
                shadow_exit = sl.unwrap();
                hit_ts = Some(bar.timestamp);
                break;
            } else if hit_tp {
                outcome = "HIT_TP_FIRST".into();
                shadow_exit = tp.unwrap();
                hit_ts = Some(bar.timestamp);
                break;
            }
        } else {
            max_fav = max_fav.min(bar.low);
            max_adv = max_adv.max(bar.high);
            let hit_sl = sl.is_some_and(|v| bar.high >= v);
            let hit_tp = tp.is_some_and(|v| bar.low <= v);
            if hit_sl && hit_tp {
                let (s_v, t_v) = (sl.unwrap(), tp.unwrap());
                if (bar.open - t_v).abs() <= (bar.open - s_v).abs() {
                    outcome = "HIT_TP_FIRST".into();
                    shadow_exit = t_v;
                } else {
                    outcome = "HIT_SL_FIRST".into();
                    shadow_exit = s_v;
                }
                hit_ts = Some(bar.timestamp);
                break;
            } else if hit_sl {
                outcome = "HIT_SL_FIRST".into();
                shadow_exit = sl.unwrap();
                hit_ts = Some(bar.timestamp);
                break;
            } else if hit_tp {
                outcome = "HIT_TP_FIRST".into();
                shadow_exit = tp.unwrap();
                hit_ts = Some(bar.timestamp);
                break;
            }
        }
    }

    let mut shadow_pnl = actual_pnl;
    let mut verdict = "Disciplined".to_string();
    let mut label_vi = "Tuân thủ kỷ luật".to_string();
    let mut label_en = "Disciplined Execution".to_string();
    let mut exp_vi = "Lệnh khớp đúng kế hoạch hoặc đóng sát giá mục tiêu.".to_string();
    let mut exp_en = "Trade executed according to plan or exited near target.".to_string();

    if outcome == "HIT_SL_FIRST" {
        let cand_pnl = round_dec(estimate_pnl_at_price(trade, shadow_exit) + costs, 2);
        if actual_pnl > cand_pnl + 0.05 {
            shadow_pnl = cand_pnl;
            verdict = "ProtectiveExit".into();
            label_vi = "Chốt Bảo Toàn Vốn (Tránh Dính SL)".into();
            label_en = "Protective Exit (Saved From SL)".into();
            let saved = round_dec(actual_pnl - shadow_pnl, 2);
            exp_vi = format!(
                "Thực tế sau khi bạn đóng lệnh, thị trường đảo chiều chạm SL {shadow_exit}. Bảo toàn vốn, tránh lỗ -${:.2} (tốt hơn Shadow +${:.2}).",
                shadow_pnl.abs(),
                saved
            );
            exp_en = format!(
                "After you exited, price reversed to SL at {shadow_exit}, saving -${:.2} (Outperformed Shadow by +${:.2}).",
                shadow_pnl.abs(),
                saved
            );
        } else {
            outcome = "NEITHER_HIT".into();
            shadow_exit = close_px;
            hit_ts = None;
        }
    } else if outcome == "HIT_TP_FIRST" {
        let cand_pnl = round_dec(estimate_pnl_at_price(trade, shadow_exit) + costs, 2);
        if cand_pnl > actual_pnl + 0.05 {
            shadow_pnl = cand_pnl;
            verdict = "EarlyExit".into();
            label_vi = "Chốt Non (Bỏ Lỡ TP)".into();
            label_en = "Early Exit (Missed TP)".into();
            let missed = round_dec(shadow_pnl - actual_pnl, 2);
            exp_vi = format!(
                "Sau khi thoát, giá đi đúng hướng chạm TP {shadow_exit}. Giữ đúng kế hoạch mang lại thêm +${:.2}.",
                missed
            );
            exp_en = format!(
                "After exit, price reached planned TP {shadow_exit}, capturing an extra +${:.2}.",
                missed
            );
        } else {
            outcome = "NEITHER_HIT".into();
            shadow_exit = close_px;
            hit_ts = None;
        }
    } else {
        shadow_exit = close_px;
    }

    let actual_diff = if is_buy {
        close_px - open_px
    } else {
        open_px - close_px
    };
    let shadow_diff = if is_buy {
        shadow_exit - open_px
    } else {
        open_px - shadow_exit
    };
    let pips_difference = round_dec((actual_diff - shadow_diff) / pip_size, 1);

    MarketCounterfactualOutcome {
        outcome,
        shadow_exit_price: shadow_exit,
        shadow_pnl,
        delta_pnl: round_dec(actual_pnl - shadow_pnl, 2),
        verdict,
        verdict_label_vi: label_vi,
        verdict_label_en: label_en,
        explanation_vi: exp_vi,
        explanation_en: exp_en,
        hit_bar_timestamp: hit_ts,
        max_favorable_price: max_fav,
        max_adverse_price: max_adv,
        pips_difference,
        data_source: None,
        fallback_used: None,
    }
}

fn fingerprint_trade(t: &Mt5HistoryTrade) -> String {
    format!(
        "{}|{}|{}|{:.6}|{:.6}|{:.6}|{:.6}|{:.2}|{:.2}|{:.2}|{}|{}",
        t.ticket,
        t.symbol.trim().to_ascii_uppercase(),
        t.side,
        t.open_price,
        t.close_price,
        t.sl.unwrap_or(0.0),
        t.tp.unwrap_or(0.0),
        t.profit,
        t.swap,
        t.commission,
        t.open_time.as_deref().unwrap_or(""),
        t.close_time
    )
}

fn slice_bars(bars: &[CandleBar], from_ts: i64, to_ts: i64) -> &[CandleBar] {
    if bars.is_empty() || to_ts < from_ts {
        return &[];
    }
    let start = bars.partition_point(|b| b.timestamp < from_ts);
    let end = bars.partition_point(|b| b.timestamp <= to_ts);
    if start >= end {
        &[]
    } else {
        &bars[start..end]
    }
}

fn has_trade_coverage(bars: &[CandleBar], open_ts: i64, close_ts: i64, now_ms: i64) -> bool {
    let win = slice_bars(
        bars,
        open_ts - PRE_OPEN_WINDOW_MS,
        close_ts + POST_EXIT_WINDOW_MS,
    );
    if win.len() < 3 {
        return false;
    }
    let close_win = slice_bars(bars, close_ts - 4 * 3_600_000, close_ts + 4 * 3_600_000);
    if close_win.is_empty() {
        return false;
    }
    if close_ts + 2 * 3_600_000 < now_ms {
        if let Some(last) = win.last() {
            if last.timestamp < close_ts - 30 * 60_000 {
                return false;
            }
        }
    }
    true
}

fn merge_sorted_bars(existing: &mut Vec<CandleBar>, incoming: Vec<CandleBar>) {
    if incoming.is_empty() {
        return;
    }
    let mut by_ts: HashMap<i64, CandleBar> = HashMap::new();
    for b in existing.drain(..) {
        by_ts.insert(b.timestamp, b);
    }
    for b in incoming {
        by_ts.insert(b.timestamp, b);
    }
    let mut merged: Vec<CandleBar> = by_ts.into_values().collect();
    merged.sort_by_key(|b| b.timestamp);
    *existing = merged;
}

pub async fn evaluate_batch_counterfactuals(
    state: Arc<AppState>,
    trades: &[Mt5HistoryTrade],
    server_offset_hours: Option<f64>,
    force_refresh: bool,
) -> BatchCounterfactualResult {
    let started = Instant::now();
    let now_ms = chrono::Utc::now().timestamp_millis();

    let st_cache = Arc::clone(&state);
    let mut cache: HashMap<i64, CachedCounterfactualEntry> = tokio::task::spawn_blocking(move || {
        if let Ok(Some(raw)) = st_cache.main_db.kv_get(COUNTERFACTUAL_CACHE_KEY) {
            serde_json::from_str::<HashMap<String, CachedCounterfactualEntry>>(&raw)
                .unwrap_or_default()
                .into_iter()
                .filter_map(|(k, v)| {
                    k.parse::<i64>()
                        .ok()
                        .filter(|_| v.version == COUNTERFACTUAL_VERSION)
                        .map(|t| (t, v))
                })
                .collect()
        } else {
            HashMap::new()
        }
    })
    .await
    .unwrap_or_default();

    let mut out_map: HashMap<String, MarketCounterfactualOutcome> = HashMap::new();
    let mut unverifiable = Vec::new();
    let mut cached_cnt = 0usize;
    let mut computed_cnt = 0usize;

    struct PendingEval<'a> {
        trade: &'a Mt5HistoryTrade,
        canon_sym: String,
        open_ts: i64,
        close_ts: i64,
        fp: String,
    }
    let mut pending: Vec<PendingEval<'_>> = Vec::new();

    for t in trades {
        if !t.open_price.is_finite() || !t.close_price.is_finite() {
            unverifiable.push(t.ticket);
            continue;
        }
        let close_ts_raw = parse_trade_date_ms(&t.close_time, server_offset_hours);
        let open_ts_raw = t
            .open_time
            .as_deref()
            .map(|s| parse_trade_date_ms(s, server_offset_hours))
            .filter(|&v| v > 0)
            .unwrap_or(0);
        let (eff_open, eff_close) = match (open_ts_raw > 0, close_ts_raw > 0) {
            (true, true) => (open_ts_raw, close_ts_raw.max(open_ts_raw)),
            (false, true) => ((close_ts_raw - 90 * 60_000).max(0), close_ts_raw),
            (true, false) => (open_ts_raw, now_ms.min(open_ts_raw + 90 * 60_000)),
            (false, false) => (now_ms - 3 * 3_600_000, now_ms - 90 * 60_000),
        };
        let fp = fingerprint_trade(t);

        if !force_refresh {
            if let Some(entry) = cache.get(&t.ticket) {
                if entry.fingerprint == fp
                    && (entry.finalized || now_ms - entry.cached_at < PROVISIONAL_TTL_MS)
                {
                    out_map.insert(t.ticket.to_string(), entry.outcome.clone());
                    cached_cnt += 1;
                    continue;
                }
            }
        }

        let canon_sym = normalize_mt5_symbol(&t.symbol);
        if t.sl.filter(|v| v.is_finite() && *v > 0.0).is_none()
            && t.tp.filter(|v| v.is_finite() && *v > 0.0).is_none()
        {
            let outcome = evaluate_market_counterfactual(t, &[], Some(eff_close), Some(eff_open));
            cache.insert(
                t.ticket,
                CachedCounterfactualEntry {
                    version: COUNTERFACTUAL_VERSION,
                    fingerprint: fp,
                    cached_at: now_ms,
                    finalized: true,
                    outcome: outcome.clone(),
                },
            );
            out_map.insert(t.ticket.to_string(), outcome);
            computed_cnt += 1;
            continue;
        }

        pending.push(PendingEval {
            trade: t,
            canon_sym,
            open_ts: eff_open,
            close_ts: eff_close,
            fp,
        });
    }

    // Separate per-timeframe candle storage & bounded time-window queries in spawn_blocking
    let mut bounds_by_sym: HashMap<String, (i64, i64)> = HashMap::new();
    for item in &pending {
        let f = item.open_ts - PRE_OPEN_WINDOW_MS;
        let t = (item.close_ts + POST_EXIT_WINDOW_MS).min(now_ms);
        bounds_by_sym
            .entry(item.canon_sym.clone())
            .and_modify(|(min_f, max_t)| {
                *min_f = (*min_f).min(f);
                *max_t = (*max_t).max(t);
            })
            .or_insert((f, t));
    }

    let st_read = Arc::clone(&state);
    let (mut m30_by_sym, m15_by_sym, mut m30_meta_by_sym, m15_meta_by_sym): (
        HashMap<String, Vec<CandleBar>>,
        HashMap<String, Vec<CandleBar>>,
        HashMap<String, (Option<HistoricalCandleSource>, bool)>,
        HashMap<String, (Option<HistoricalCandleSource>, bool)>,
    ) = tokio::task::spawn_blocking(move || {
        let mut m30 = HashMap::new();
        let mut m15 = HashMap::new();
        let mut m30_meta = HashMap::new();
        let mut m15_meta = HashMap::new();
        for (sym, (f, t)) in bounds_by_sym {
            let r30 = st_read
                .candle_db
                .query_candles_with_fallback(
                    &QueryCandlesFilter {
                        symbol: &sym,
                        timeframe: "m30",
                        from_ts: Some(f),
                        to_ts: Some(t),
                        before_ts: None,
                        limit: Some(5000),
                        now_ms,
                    },
                    HistoricalCandleSource::Mt5,
                    &[HistoricalCandleSource::Gate],
                    1,
                )
                .ok();
            let (b30, meta30) = match r30 {
                Some(res) => (res.bars, (res.resolved_source, res.fallback_used)),
                None => (Vec::new(), (None, false)),
            };
            let r15 = st_read
                .candle_db
                .query_candles_with_fallback(
                    &QueryCandlesFilter {
                        symbol: &sym,
                        timeframe: "m15",
                        from_ts: Some(f),
                        to_ts: Some(t),
                        before_ts: None,
                        limit: Some(5000),
                        now_ms,
                    },
                    HistoricalCandleSource::Mt5,
                    &[HistoricalCandleSource::Gate],
                    1,
                )
                .ok();
            let (b15, meta15) = match r15 {
                Some(res) => (res.bars, (res.resolved_source, res.fallback_used)),
                None => (Vec::new(), (None, false)),
            };
            m30.insert(sym.clone(), b30);
            m15.insert(sym.clone(), b15);
            m30_meta.insert(sym.clone(), meta30);
            m15_meta.insert(sym, meta15);
        }
        (m30, m15, m30_meta, m15_meta)
    })
    .await
    .unwrap_or_default();

    let mut missing_by_sym: HashMap<String, Vec<(i64, i64)>> = HashMap::new();
    for item in &pending {
        let b30 = m30_by_sym.get(&item.canon_sym).map(Vec::as_slice).unwrap_or(&[]);
        let b15 = m15_by_sym.get(&item.canon_sym).map(Vec::as_slice).unwrap_or(&[]);
        if !has_trade_coverage(b30, item.open_ts, item.close_ts, now_ms)
            && !has_trade_coverage(b15, item.open_ts, item.close_ts, now_ms)
        {
            missing_by_sym
                .entry(item.canon_sym.clone())
                .or_default()
                .push((
                    item.open_ts - PRE_OPEN_WINDOW_MS,
                    (item.close_ts + POST_EXIT_WINDOW_MS).min(now_ms),
                ));
        }
    }

    for (sym, mut intervals) in missing_by_sym {
        intervals.sort_by_key(|(f, _)| *f);
        let mut merged_spans: Vec<(i64, i64)> = Vec::new();
        for (f, t) in intervals {
            if let Some(last) = merged_spans.last_mut() {
                if f <= last.1 + MERGE_GAP_MS && t - last.0 <= MAX_REMOTE_SPAN_MS {
                    last.1 = last.1.max(t);
                    continue;
                }
            }
            merged_spans.push((f, t));
        }
        for (f, t) in merged_spans.into_iter().take(4) {
            if let Ok(remote) = state
                .gate_rest
                .fetch_klines(&sym, "m30", Some(f), Some(t), 900)
                .await
            {
                if !remote.is_empty() {
                    let st_save = Arc::clone(&state);
                    let sym_save = sym.clone();
                    let remote_save = remote.clone();
                    let _ = tokio::task::spawn_blocking(move || {
                        let _ = st_save
                            .candle_db
                            .save_candles_batch_for_source(&sym_save, "m30", "gate", &remote_save, now_ms);
                    })
                    .await;
                    let can_merge = matches!(
                        m30_meta_by_sym.get(&sym).and_then(|(s, _)| *s),
                        None | Some(HistoricalCandleSource::Gate)
                    );
                    if can_merge {
                        merge_sorted_bars(m30_by_sym.entry(sym.clone()).or_default(), remote);
                        m30_meta_by_sym.insert(sym.clone(), (Some(HistoricalCandleSource::Gate), true));
                    }
                }
            }
        }
    }

    for item in pending {
        let b30 = m30_by_sym.get(&item.canon_sym).map(Vec::as_slice).unwrap_or(&[]);
        let b15 = m15_by_sym.get(&item.canon_sym).map(Vec::as_slice).unwrap_or(&[]);
        let chosen: Option<(&[CandleBar], Option<(Option<HistoricalCandleSource>, bool)>)> =
            if has_trade_coverage(b30, item.open_ts, item.close_ts, now_ms) {
                Some((b30, m30_meta_by_sym.get(&item.canon_sym).copied()))
            } else if has_trade_coverage(b15, item.open_ts, item.close_ts, now_ms) {
                Some((b15, m15_meta_by_sym.get(&item.canon_sym).copied()))
            } else {
                None
            };
        let Some((sym_bars, meta_opt)) = chosen else {
            unverifiable.push(item.trade.ticket);
            continue;
        };
        let window = slice_bars(
            sym_bars,
            item.open_ts - PRE_OPEN_WINDOW_MS,
            item.close_ts + POST_EXIT_WINDOW_MS,
        );
        let mut outcome = evaluate_market_counterfactual(
            item.trade,
            window,
            Some(item.close_ts),
            Some(item.open_ts),
        );
        if let Some((resolved, fb_used)) = meta_opt {
            outcome.data_source = resolved.map(|s| s.as_str().to_string());
            outcome.fallback_used = Some(fb_used);
        }
        let finalized =
            outcome.outcome != "NEITHER_HIT" || (now_ms - item.close_ts >= POST_EXIT_WINDOW_MS);
        cache.insert(
            item.trade.ticket,
            CachedCounterfactualEntry {
                version: COUNTERFACTUAL_VERSION,
                fingerprint: item.fp,
                cached_at: now_ms,
                finalized,
                outcome: outcome.clone(),
            },
        );
        out_map.insert(item.trade.ticket.to_string(), outcome);
        computed_cnt += 1;
    }

    if computed_cnt > 0 {
        if cache.len() > MAX_CACHE_ENTRIES {
            let mut entries: Vec<(i64, CachedCounterfactualEntry)> = cache.into_iter().collect();
            entries.sort_by_key(|a| std::cmp::Reverse(a.1.cached_at));
            entries.truncate(MAX_CACHE_ENTRIES);
            cache = entries.into_iter().collect();
        }
        let string_keyed: HashMap<String, CachedCounterfactualEntry> =
            cache.into_iter().map(|(k, v)| (k.to_string(), v)).collect();
        if let Ok(json_str) = serde_json::to_string(&string_keyed) {
            let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
            let st_write = Arc::clone(&state);
            let _ = tokio::task::spawn_blocking(move || {
                let _ = st_write.main_db.kv_set(COUNTERFACTUAL_CACHE_KEY, &json_str, &now_iso);
            })
            .await;
        }
    }

    let verified = out_map.len();
    let unv_len = unverifiable.len();
    BatchCounterfactualResult {
        counterfactuals: out_map,
        unverifiable_tickets: unverifiable,
        stats: BatchCounterfactualStats {
            total: trades.len(),
            verified,
            cached: cached_cnt,
            computed: computed_cnt,
            unverifiable: unv_len,
            duration_ms: started.elapsed().as_millis(),
        },
    }
}

pub async fn record_counterfactual_to_cache(
    state: Arc<AppState>,
    trade: Mt5HistoryTrade,
    outcome: MarketCounterfactualOutcome,
    close_ts_ms: Option<i64>,
) {
    if trade.ticket == 0 {
        return;
    }
    let now_ms = chrono::Utc::now().timestamp_millis();
    let eff_close = close_ts_ms.unwrap_or_else(|| parse_trade_date_ms(&trade.close_time, None));
    let finalized = outcome.outcome != "NEITHER_HIT"
        || (eff_close > 0 && now_ms - eff_close >= POST_EXIT_WINDOW_MS);
    let fp = fingerprint_trade(&trade);

    let _ = tokio::task::spawn_blocking(move || {
        let mut cache: HashMap<i64, CachedCounterfactualEntry> = state
            .main_db
            .kv_get(COUNTERFACTUAL_CACHE_KEY)
            .ok()
            .flatten()
            .and_then(|raw| serde_json::from_str::<HashMap<String, CachedCounterfactualEntry>>(&raw).ok())
            .unwrap_or_default()
            .into_iter()
            .filter_map(|(k, v)| {
                k.parse::<i64>()
                    .ok()
                    .filter(|_| v.version == COUNTERFACTUAL_VERSION)
                    .map(|t| (t, v))
            })
            .collect();

        cache.insert(
            trade.ticket,
            CachedCounterfactualEntry {
                version: COUNTERFACTUAL_VERSION,
                fingerprint: fp,
                cached_at: now_ms,
                finalized,
                outcome,
            },
        );

        if cache.len() > MAX_CACHE_ENTRIES {
            let mut entries: Vec<(i64, CachedCounterfactualEntry)> = cache.into_iter().collect();
            entries.sort_by_key(|a| std::cmp::Reverse(a.1.cached_at));
            entries.truncate(MAX_CACHE_ENTRIES);
            cache = entries.into_iter().collect();
        }
        let string_keyed: HashMap<String, CachedCounterfactualEntry> =
            cache.into_iter().map(|(k, v)| (k.to_string(), v)).collect();
        if let Ok(json_str) = serde_json::to_string(&string_keyed) {
            let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
            let _ = state.main_db.kv_set(COUNTERFACTUAL_CACHE_KEY, &json_str, &now_iso);
        }
    })
    .await;
}
