use crate::db::signal_repo::{list_signal_state_events, SignalStateEvent};
use crate::market::calendar::parse_event_timestamp_ms;
use crate::mt5::types::Mt5HistoryTrade;
use crate::state::AppState;
use chrono::{DateTime, NaiveDate, NaiveDateTime};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, HashSet};

const HIGH_IMPACT_WINDOW_MS: i64 = 45 * 60 * 1000;
const SHADOW_CACHE_KEY: &str = "shadow:counterfactuals:v2";
const MAX_DETAILED_TRADES: usize = 10;
const MAX_NEWS_FACTS: usize = 10;
const SHADOW_BIASES: [&str; 6] = [
    "EarlyExit",
    "Revenge",
    "FOMO",
    "Disposition",
    "Anchoring",
    "ProtectiveExit",
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticEvidence {
    pub facts: Vec<String>,
    pub inferences: Vec<String>,
    pub insufficient_evidence: Vec<String>,
    pub matched_signal_count: usize,
    pub missing_snapshot_count: usize,
}

#[derive(Debug, Clone, PartialEq)]
pub struct DiagnosticSignalLink {
    pub signal_id: String,
    pub symbol: String,
    pub setup: String,
    pub score_total: i32,
    pub score_grade: String,
    pub mt5_ticket: Option<i64>,
    pub execution_source: Option<String>,
    pub execution_venue_order_id: Option<String>,
    pub slippage_points: Option<f64>,
    pub source_divergence_bps: Option<f64>,
    pub has_snapshot: bool,
    pub has_scorecard: bool,
    pub status: String,
}

pub struct DiagnosticInputs<'a> {
    pub provider: &'a str,
    pub trades: &'a [Mt5HistoryTrade],
    pub linked_signals: &'a [DiagnosticSignalLink],
    pub state_events: &'a [SignalStateEvent],
    pub nearby_high_impact_events: &'a [String],
    pub shadow_bias_summary: Option<&'a str>,
}

fn is_mt5_provider(provider: &str) -> bool {
    provider.trim().eq_ignore_ascii_case("mt5")
}

fn format_compact_decimal(value: f64) -> String {
    let s = format!("{value:.2}");
    if let Some(stripped) = s.strip_suffix('0') {
        if stripped.ends_with('.') {
            format!("{value:.1}")
        } else {
            stripped.to_string()
        }
    } else {
        s
    }
}

fn find_linked_signal<'a>(
    trade: &Mt5HistoryTrade,
    signals: &'a [DiagnosticSignalLink],
    provider: &str,
) -> Option<&'a DiagnosticSignalLink> {
    let comment_order_id = trade
        .comment
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());

    if let Some(order_id) = comment_order_id {
        if let Some(hit) = signals.iter().find(|s| {
            s.execution_venue_order_id
                .as_deref()
                .map(str::trim)
                == Some(order_id)
        }) {
            return Some(hit);
        }
    }

    if !is_mt5_provider(provider) {
        return None;
    }

    let mt5_order_id = (trade.ticket > 0).then(|| format!("mt5-{}", trade.ticket));
    if let Some(mt5_id) = mt5_order_id.as_deref() {
        if let Some(hit) = signals.iter().find(|s| {
            s.execution_source.as_deref() != Some("propr")
                && s.execution_venue_order_id.as_deref().map(str::trim) == Some(mt5_id)
        }) {
            return Some(hit);
        }
    }

    if trade.ticket > 0 {
        if let Some(hit) = signals.iter().find(|s| {
            s.execution_source.as_deref() != Some("propr") && s.mt5_ticket == Some(trade.ticket)
        }) {
            return Some(hit);
        }
    }

    None
}

fn select_focus_trades<'a>(trades: &'a [Mt5HistoryTrade]) -> (Vec<&'a Mt5HistoryTrade>, usize) {
    let losing: Vec<&Mt5HistoryTrade> = trades
        .iter()
        .filter(|t| t.profit + t.swap + t.commission < 0.0)
        .collect();
    let pool = if !losing.is_empty() {
        losing
    } else {
        trades.iter().collect()
    };
    let omitted = pool.len().saturating_sub(MAX_DETAILED_TRADES);
    (pool.into_iter().take(MAX_DETAILED_TRADES).collect(), omitted)
}

pub fn summarize_diagnostic_inputs(inputs: DiagnosticInputs<'_>) -> DiagnosticEvidence {
    let mut facts = Vec::new();
    let mut inferences = Vec::new();
    let mut insufficient_evidence = Vec::new();
    let mut matched_signal_count = 0usize;
    let mut missing_snapshot_count = 0usize;

    let mut has_low_score_loss = false;
    let mut has_high_slippage = false;
    let mut has_source_divergence = false;

    let (focus_trades, omitted_count) = select_focus_trades(inputs.trades);

    for trade in focus_trades {
        let net = trade.profit + trade.swap + trade.commission;
        let is_loss = net < 0.0;
        let close_label = if trade.close_time.trim().is_empty() {
            "N/A"
        } else {
            trade.close_time.trim()
        };
        facts.push(format!(
            "#{} {} {} {:.2} lot | Net {:+.2} USD | đóng {}",
            trade.ticket, trade.symbol, trade.side, trade.volume, net, close_label
        ));

        if let Some(sig) = find_linked_signal(trade, inputs.linked_signals, inputs.provider) {
            matched_signal_count += 1;
            facts.push(format!(
                "#{} {} khớp signal `{}` ({}) · Scorecard {}/9 ({}) · trạng thái {}",
                trade.ticket,
                trade.symbol,
                sig.signal_id,
                sig.setup,
                sig.score_total,
                sig.score_grade,
                sig.status
            ));
            if is_loss && sig.score_total < 8 {
                has_low_score_loss = true;
            }
            if !sig.has_scorecard {
                insufficient_evidence.push(format!(
                    "#{} {}: signal `{}` thiếu scorecard_json chi tiết để kiểm tra từng tiêu chí A+.",
                    trade.ticket, trade.symbol, sig.signal_id
                ));
            }
            if !sig.has_snapshot {
                missing_snapshot_count += 1;
                insufficient_evidence.push(format!(
                    "#{} {}: thiếu entry snapshot (snapshot_json) tại điểm vào cho signal `{}`.",
                    trade.ticket, trade.symbol, sig.signal_id
                ));
            }
            if let Some(slip) = sig.slippage_points.filter(|v| v.is_finite()) {
                facts.push(format!(
                    "#{} {}: slippage thực tế {} points.",
                    trade.ticket,
                    trade.symbol,
                    format_compact_decimal(slip)
                ));
                if slip.abs() >= 2.0 {
                    has_high_slippage = true;
                }
            } else {
                insufficient_evidence.push(format!(
                    "#{} {}: thiếu dữ liệu spread/slippage thực tế cho signal `{}`.",
                    trade.ticket, trade.symbol, sig.signal_id
                ));
            }
            if let Some(div) = sig.source_divergence_bps.filter(|v| v.is_finite()) {
                facts.push(format!(
                    "#{} {}: source divergence {} bps.",
                    trade.ticket,
                    trade.symbol,
                    format_compact_decimal(div)
                ));
                if div.abs() >= 5.0 {
                    has_source_divergence = true;
                }
            }

            let evt_count = inputs
                .state_events
                .iter()
                .filter(|e| e.signal_id == sig.signal_id)
                .count();
            if evt_count > 0 {
                let latest = inputs
                    .state_events
                    .iter()
                    .rev()
                    .find(|e| e.signal_id == sig.signal_id)
                    .map(|e| e.to_status.as_str())
                    .unwrap_or("UNKNOWN");
                facts.push(format!(
                    "#{} {}: {} chuyển trạng thái signal (gần nhất: {}).",
                    trade.ticket, trade.symbol, evt_count, latest
                ));
            }
        } else {
            missing_snapshot_count += 1;
            insufficient_evidence.push(format!(
                "#{} {}: thiếu liên kết signal/scorecard trong trading_signals.",
                trade.ticket, trade.symbol
            ));
            insufficient_evidence.push(format!(
                "#{} {}: thiếu entry snapshot (snapshot_json) tại điểm vào.",
                trade.ticket, trade.symbol
            ));
            insufficient_evidence.push(format!(
                "#{} {}: thiếu dữ liệu spread/slippage thực tế.",
                trade.ticket, trade.symbol
            ));
        }
    }

    if omitted_count > 0 {
        facts.push(format!(
            "Còn {} lệnh khác không hiển thị chi tiết (giới hạn {} lệnh/lượt chẩn đoán).",
            omitted_count, MAX_DETAILED_TRADES
        ));
    }

    for ev in inputs.nearby_high_impact_events.iter().take(MAX_NEWS_FACTS) {
        facts.push(format!("Tin đỏ ±45m quanh điểm vào: {ev}"));
    }

    if let Some(summary) = inputs.shadow_bias_summary.map(str::trim).filter(|s| !s.is_empty()) {
        facts.push(format!("Shadow Audit: {summary}"));
    } else if !inputs.trades.is_empty() {
        insufficient_evidence.push(
            "Chưa có dữ liệu Shadow Audit (cache đối chứng) cho các lệnh đang rà soát."
                .to_string(),
        );
    }

    if has_low_score_loss {
        inferences.push(
            "Có lệnh thua khớp signal dưới chuẩn tự động (<8/9): xác suất thất bại cao hơn chuẩn A+."
                .to_string(),
        );
    }
    if has_high_slippage {
        inferences.push(
            "Slippage thực tế ≥ 2.0 points ở lệnh đã khớp: R:R thực bị suy giảm so với kế hoạch."
                .to_string(),
        );
    }
    if has_source_divergence {
        inferences.push(
            "Source divergence ≥ 5 bps giữa nguồn tín hiệu và sàn khớp có thể làm lệch thời điểm vào/cắt lệnh."
                .to_string(),
        );
    }
    if !inputs.nearby_high_impact_events.is_empty() {
        inferences.push(
            "Có tin đỏ (High Impact) trong ±45m quanh điểm vào: biến động mạnh/giãn spread quanh tin có thể góp phần gây thua lỗ."
                .to_string(),
        );
    }
    if let Some(summary) = inputs.shadow_bias_summary {
        let matched_biases: Vec<&str> = SHADOW_BIASES
            .iter()
            .copied()
            .filter(|b| summary.contains(b))
            .collect();
        if !matched_biases.is_empty() {
            inferences.push(format!(
                "Shadow Audit ghi nhận mẫu hành vi ({}): cần rà lại kỷ luật thoát/vào lệnh so với kế hoạch.",
                matched_biases.join(", ")
            ));
        }
    }

    DiagnosticEvidence {
        facts,
        inferences,
        insufficient_evidence,
        matched_signal_count,
        missing_snapshot_count,
    }
}

fn parse_trade_ts_ms(raw: &str) -> Option<i64> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    if let Some(ms) = parse_event_timestamp_ms(trimmed) {
        return Some(ms);
    }
    if let Ok(naive) = NaiveDateTime::parse_from_str(trimmed, "%Y.%m.%d %H:%M:%S") {
        return Some(naive.and_utc().timestamp_millis());
    }
    if let Ok(d) = NaiveDate::parse_from_str(trimmed, "%Y-%m-%d") {
        return d.and_hms_opt(0, 0, 0).map(|dt| dt.and_utc().timestamp_millis());
    }
    None
}

fn is_non_empty_json_blob(raw: Option<&str>) -> bool {
    raw.map(str::trim)
        .is_some_and(|s| !s.is_empty() && s != "null" && s != "{}" && s != "[]")
}

fn load_linked_signals(
    state: &AppState,
    trades: &[Mt5HistoryTrade],
    provider: &str,
) -> Result<Vec<DiagnosticSignalLink>, String> {
    let is_mt5 = is_mt5_provider(provider);
    let tickets: HashSet<i64> = if is_mt5 {
        trades
            .iter()
            .map(|t| t.ticket)
            .filter(|t| *t > 0)
            .collect()
    } else {
        HashSet::new()
    };
    let mut order_ids: HashSet<String> = HashSet::new();
    for t in trades {
        if let Some(c) = t.comment.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            order_ids.insert(c.to_string());
        }
        if is_mt5 && t.ticket > 0 {
            order_ids.insert(format!("mt5-{}", t.ticket));
        }
    }
    if tickets.is_empty() && order_ids.is_empty() {
        return Ok(Vec::new());
    }

    let mut clauses = Vec::new();
    let mut sql_args: Vec<rusqlite::types::Value> = Vec::new();
    if !tickets.is_empty() {
        let ph = vec!["?"; tickets.len()].join(", ");
        clauses.push(format!(
            "(COALESCE(execution_source, 'mt5') != 'propr' AND mt5_ticket IN ({ph}))"
        ));
        for tk in &tickets {
            sql_args.push(rusqlite::types::Value::Integer(*tk));
        }
    }
    if !order_ids.is_empty() {
        let ph = vec!["?"; order_ids.len()].join(", ");
        clauses.push(format!("execution_venue_order_id IN ({ph})"));
        for oid in &order_ids {
            sql_args.push(rusqlite::types::Value::Text(oid.clone()));
        }
    }

    let sql = format!(
        "SELECT id, symbol, setup, score_total, score_grade, scorecard_json,
                mt5_ticket, execution_source, execution_venue_order_id,
                slippage_points, source_divergence_bps, status, snapshot_json
         FROM trading_signals
         WHERE {}",
        clauses.join(" OR ")
    );

    state.main_db.with_conn(|conn| {
        let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
        let params_refs: Vec<&dyn rusqlite::ToSql> =
            sql_args.iter().map(|v| v as &dyn rusqlite::ToSql).collect();
        let rows = stmt
            .query_map(params_refs.as_slice(), |row| {
                let scorecard_json: Option<String> = row.get(5)?;
                let snapshot_json: Option<String> = row.get(12)?;
                Ok(DiagnosticSignalLink {
                    signal_id: row.get(0)?,
                    symbol: row.get(1)?,
                    setup: row.get(2)?,
                    score_total: row.get(3)?,
                    score_grade: row.get(4)?,
                    mt5_ticket: row.get(6)?,
                    execution_source: row.get(7)?,
                    execution_venue_order_id: row.get(8)?,
                    slippage_points: row.get(9)?,
                    source_divergence_bps: row.get(10)?,
                    status: row.get(11)?,
                    has_scorecard: is_non_empty_json_blob(scorecard_json.as_deref()),
                    has_snapshot: is_non_empty_json_blob(snapshot_json.as_deref()),
                })
            })
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    })
}

fn currencies_for_symbol(symbol: &str) -> Vec<&'static str> {
    let up = symbol.trim().to_ascii_uppercase();
    if up.contains("XAU")
        || up.contains("XAG")
        || up.contains("BTC")
        || up.contains("ETH")
        || up.contains("XTI")
        || up.contains("XBR")
        || up.contains("NAS")
        || up.contains("US30")
        || up.contains("US500")
    {
        return vec!["USD"];
    }
    if up.contains("GER40") {
        return vec!["EUR"];
    }
    if up.contains("UK100") {
        return vec!["GBP"];
    }
    if up.contains("JPN225") {
        return vec!["JPY"];
    }
    let known = ["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF", "CNY"];
    let mut out = Vec::new();
    for c in known {
        if up.contains(c) {
            out.push(c);
        }
    }
    out
}

fn load_nearby_high_impact_events(
    state: &AppState,
    trades: &[Mt5HistoryTrade],
) -> (Vec<String>, bool) {
    let cache_guard = state.calendar_stale.lock();
    if cache_guard.is_empty() {
        return (Vec::new(), false);
    }

    let mut all_high_events: Vec<(i64, String, String, String)> = Vec::new();
    let mut seen_event_keys: HashSet<(String, String)> = HashSet::new();
    let mut saw_any_event = false;

    for bucket in cache_guard.values() {
        if !bucket.events.is_empty() {
            saw_any_event = true;
        }
        for ev in &bucket.events {
            if !ev.impact.eq_ignore_ascii_case("high") {
                continue;
            }
            let Some(ev_ms) = parse_event_timestamp_ms(&ev.at) else {
                continue;
            };
            let key = (ev.title.clone(), ev.at.clone());
            if seen_event_keys.insert(key) {
                let hhmm = DateTime::from_timestamp_millis(ev_ms)
                    .map(|dt| dt.format("%H:%M UTC").to_string())
                    .unwrap_or_else(|| ev.at.clone());
                all_high_events.push((ev_ms, ev.currency.to_ascii_uppercase(), ev.title.clone(), hhmm));
            }
        }
    }
    drop(cache_guard);

    if !saw_any_event {
        return (Vec::new(), false);
    }

    let mut matched = Vec::new();
    let mut seen_out = HashSet::new();
    for trade in trades {
        let Some(trade_ms) = trade
            .open_time
            .as_deref()
            .and_then(parse_trade_ts_ms)
            .or_else(|| parse_trade_ts_ms(&trade.close_time))
        else {
            continue;
        };
        let relevant_ccy = currencies_for_symbol(&trade.symbol);
        for (ev_ms, ev_ccy, title, hhmm) in &all_high_events {
            if (*ev_ms - trade_ms).abs() > HIGH_IMPACT_WINDOW_MS {
                continue;
            }
            let ccy_ok = relevant_ccy.is_empty()
                || ev_ccy.is_empty()
                || relevant_ccy.contains(&ev_ccy.as_str());
            if !ccy_ok {
                continue;
            }
            let label = format!("{title} ({ev_ccy}, High Impact) @ {hhmm}");
            if seen_out.insert(label.clone()) {
                matched.push(label);
            }
        }
    }

    (matched, true)
}

fn load_shadow_bias_summary(
    state: &AppState,
    trades: &[Mt5HistoryTrade],
    provider: &str,
) -> Option<String> {
    if !is_mt5_provider(provider) {
        return None;
    }
    let raw = state.main_db.kv_get(SHADOW_CACHE_KEY).ok()??;
    let parsed: HashMap<String, serde_json::Value> = serde_json::from_str(&raw).ok()?;
    let mut counts: BTreeMap<String, (usize, f64)> = BTreeMap::new();
    let mut matched_any = false;

    for trade in trades {
        let key = trade.ticket.to_string();
        let Some(entry) = parsed.get(&key) else {
            continue;
        };
        let Some(verdict) = entry["outcome"]["verdict"].as_str().map(str::trim).filter(|s| !s.is_empty()) else {
            continue;
        };
        let delta = entry["outcome"]["deltaPnl"].as_f64().unwrap_or(0.0);
        let slot = counts.entry(verdict.to_string()).or_insert((0, 0.0));
        slot.0 += 1;
        slot.1 += delta;
        matched_any = true;
    }

    if !matched_any {
        return None;
    }

    let parts: Vec<String> = counts
        .into_iter()
        .map(|(verdict, (cnt, delta))| format!("{verdict}: {cnt} lệnh (Δ {delta:+.2} USD)"))
        .collect();
    Some(parts.join(" · "))
}

pub fn build_trade_diagnostic_evidence(
    state: &AppState,
    trades: &[&Mt5HistoryTrade],
    symbol_filter: Option<&str>,
    cutoff_ms: i64,
    provider: &str,
) -> DiagnosticEvidence {
    let filter_upper = symbol_filter
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_ascii_uppercase);

    let scoped_trades: Vec<Mt5HistoryTrade> = trades
        .iter()
        .copied()
        .filter(|t| {
            let sym_ok = filter_upper
                .as_deref()
                .is_none_or(|f| t.symbol.to_ascii_uppercase().contains(f));
            if !sym_ok {
                return false;
            }
            if cutoff_ms <= 0 {
                return true;
            }
            parse_trade_ts_ms(&t.close_time)
                .or_else(|| t.open_time.as_deref().and_then(parse_trade_ts_ms))
                .is_some_and(|ts| ts >= cutoff_ms)
        })
        .cloned()
        .collect();

    if scoped_trades.is_empty() {
        return DiagnosticEvidence {
            facts: Vec::new(),
            inferences: Vec::new(),
            insufficient_evidence: vec!["Không có lệnh phù hợp trong phạm vi chẩn đoán.".to_string()],
            matched_signal_count: 0,
            missing_snapshot_count: 0,
        };
    }

    let (focus_trade_refs, omitted_count) = select_focus_trades(&scoped_trades);
    let focus_trades: Vec<Mt5HistoryTrade> = focus_trade_refs.into_iter().cloned().collect();
    let total_scoped = scoped_trades.len();
    let total_losses = scoped_trades
        .iter()
        .filter(|t| t.profit + t.swap + t.commission < 0.0)
        .count();

    let (linked_signals, signal_query_err) = match load_linked_signals(state, &focus_trades, provider) {
        Ok(list) => (list, None),
        Err(err) => (Vec::new(), Some(err)),
    };

    let mut state_events = Vec::new();
    for sig in &linked_signals {
        if let Ok(mut evts) = list_signal_state_events(&state.main_db, &sig.signal_id) {
            state_events.append(&mut evts);
        }
    }

    let (nearby_high_impact_events, calendar_cache_available) =
        load_nearby_high_impact_events(state, &focus_trades);
    let shadow_bias_summary = load_shadow_bias_summary(state, &focus_trades, provider);

    let mut ev = summarize_diagnostic_inputs(DiagnosticInputs {
        provider,
        trades: &focus_trades,
        linked_signals: &linked_signals,
        state_events: &state_events,
        nearby_high_impact_events: &nearby_high_impact_events,
        shadow_bias_summary: shadow_bias_summary.as_deref(),
    });

    if total_scoped > focus_trades.len() || omitted_count > 0 {
        let detail = if omitted_count > 0 {
            format!(
                "Phạm vi rà soát: {total_scoped} lệnh ({total_losses} lệnh thua); chẩn đoán chi tiết {} lệnh trọng tâm ({omitted_count} lệnh ngoài giới hạn).",
                focus_trades.len()
            )
        } else {
            format!(
                "Phạm vi rà soát: {total_scoped} lệnh ({total_losses} lệnh thua); chẩn đoán tập trung vào {} lệnh thua.",
                focus_trades.len()
            )
        };
        ev.facts.insert(0, detail);
    }

    if let Some(err) = signal_query_err {
        ev.insufficient_evidence.push(format!(
            "Không thể truy vấn liên kết trading_signals ({err})."
        ));
    }
    if !calendar_cache_available {
        ev.insufficient_evidence.push(
            "Không có cache lịch kinh tế (calendar) để kiểm tra tin đỏ ±45m quanh điểm vào."
                .to_string(),
        );
    }

    ev
}

pub fn format_diagnostic_evidence_md(ev: &DiagnosticEvidence) -> String {
    let mut lines = vec!["### ◈ Chẩn Đoán Lệnh (Grounded)".to_string(), String::new()];

    lines.push("**DỮ KIỆN ĐÃ KIỂM CHỨNG**".to_string());
    if ev.facts.is_empty() {
        lines.push("- Không có dữ kiện kiểm chứng.".to_string());
    } else {
        for f in &ev.facts {
            lines.push(format!("- {f}"));
        }
    }

    lines.push(String::new());
    lines.push("**SUY LUẬN**".to_string());
    if ev.inferences.is_empty() {
        lines.push("- Chưa đủ dữ kiện liên kết để rút ra suy luận nguyên nhân.".to_string());
    } else {
        for inf in &ev.inferences {
            lines.push(format!("- {inf}"));
        }
    }

    lines.push(String::new());
    lines.push("**CHƯA ĐỦ BẰNG CHỨNG**".to_string());
    if ev.insufficient_evidence.is_empty() {
        lines.push("- Đầy đủ dữ kiện cơ bản.".to_string());
    } else {
        for gap in &ev.insufficient_evidence {
            lines.push(format!("- {gap}"));
        }
    }

    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use crate::market::calendar::{CalendarEvent, CalendarUpstreamResult};
    use serde_json::json;
    use std::path::Path;

    fn sample_losing_trade(ticket: i64, symbol: &str, profit: f64) -> Mt5HistoryTrade {
        Mt5HistoryTrade {
            ticket,
            symbol: symbol.to_string(),
            side: "BUY".to_string(),
            volume: 0.1,
            open_price: 2650.0,
            close_price: 2645.75,
            sl: Some(2645.0),
            tp: Some(2660.0),
            profit,
            swap: 0.0,
            commission: 0.0,
            open_time: Some("2026-12-23T12:15:00Z".to_string()),
            close_time: "2026-12-23T12:45:00Z".to_string(),
            comment: None,
        }
    }

    fn sample_linked_signal(
        ticket: i64,
        symbol: &str,
        score_total: i32,
        slippage_points: Option<f64>,
        has_snapshot: bool,
    ) -> DiagnosticSignalLink {
        DiagnosticSignalLink {
            signal_id: format!("sig_{ticket}"),
            symbol: symbol.to_string(),
            setup: "trend_pullback".to_string(),
            score_total,
            score_grade: if score_total >= 8 {
                "A+"
            } else if score_total >= 7 {
                "A"
            } else {
                "B"
            }
            .to_string(),
            mt5_ticket: Some(ticket),
            execution_source: Some("mt5".to_string()),
            execution_venue_order_id: Some(format!("mt5-{ticket}")),
            slippage_points,
            source_divergence_bps: None,
            has_snapshot,
            has_scorecard: true,
            status: "SL_HIT".to_string(),
        }
    }

    #[test]
    fn separates_facts_from_insufficient_evidence_when_snapshots_or_tickets_missing() {
        let trades = vec![sample_losing_trade(1001, "XAUUSD", -42.5)];
        let ev = summarize_diagnostic_inputs(DiagnosticInputs {
            provider: "mt5",
            trades: &trades,
            linked_signals: &[],
            state_events: &[],
            nearby_high_impact_events: &[],
            shadow_bias_summary: None,
        });
        assert!(ev.facts.iter().any(|f| f.contains("XAUUSD") && f.contains("-42.50")));
        assert!(ev
            .insufficient_evidence
            .iter()
            .any(|m| m.to_lowercase().contains("signal") || m.to_lowercase().contains("scorecard")));
        assert!(ev
            .insufficient_evidence
            .iter()
            .any(|m| m.to_lowercase().contains("snapshot")));
        assert!(ev
            .insufficient_evidence
            .iter()
            .any(|m| m.to_lowercase().contains("spread") || m.to_lowercase().contains("slippage")));
        assert!(ev.inferences.is_empty());
        assert_eq!(ev.matched_signal_count, 0);
        assert_eq!(ev.missing_snapshot_count, 1);
    }

    #[test]
    fn reports_linked_slippage_and_news_window_as_facts_not_guesses() {
        let trades = vec![sample_losing_trade(1002, "XAUUSD", -60.0)];
        let signals = vec![sample_linked_signal(1002, "XAUUSD", 7, Some(3.2), true)];
        let events = vec!["US CPI YoY (High Impact) @ 12:30 UTC".to_string()];
        let ev = summarize_diagnostic_inputs(DiagnosticInputs {
            provider: "mt5",
            trades: &trades,
            linked_signals: &signals,
            state_events: &[],
            nearby_high_impact_events: &events,
            shadow_bias_summary: Some("EarlyExit: 2 trades (-1.1R)"),
        });
        assert!(ev.facts.iter().any(|f| f.contains("7/9")));
        assert!(ev.facts.iter().any(|f| f.contains("3.2")));
        assert!(ev.facts.iter().any(|f| f.contains("US CPI YoY")));
        assert!(!ev.inferences.is_empty());
        assert_eq!(ev.matched_signal_count, 1);
        assert_eq!(ev.missing_snapshot_count, 0);
        let md = format_diagnostic_evidence_md(&ev);
        assert!(md.contains("DỮ KIỆN ĐÃ KIỂM CHỨNG"));
        assert!(md.contains("SUY LUẬN"));
        assert!(md.contains("CHƯA ĐỦ BẰNG CHỨNG"));
    }

    #[test]
    fn build_trade_diagnostic_evidence_reads_db_calendar_and_shadow_cache() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let state = AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        );

        state
            .main_db
            .with_conn(|conn| {
                conn.execute(
                    "INSERT INTO trading_signals (
                        id, symbol, timeframe, htf_timeframe, stance, setup, setup_name_vi, setup_name_en,
                        execution_model, confirmed_bar_time, entry_price, entry_min, entry_max,
                        stop_loss, active_stop_loss, take_profit_1, take_profit_2, rr_ratio,
                        lot_size, risk_usd, risk_percent, account_balance,
                        score_total, score_grade, scorecard_json, status,
                        dispatched_to_telegram, dispatched_to_mt5, mt5_ticket,
                        execution_source, execution_venue_order_id, slippage_points, source_divergence_bps,
                        snapshot_json, created_at, source
                    ) VALUES (
                        'sig_2001', 'XAUUSD', 'm15', 'h1', 'BUY', 'trend_pullback', 'Hồi xu hướng', 'Trend Pullback',
                        'confirmation', 1766491200000, 2650.0, 2649.0, 2651.0,
                        2645.0, 2645.0, 2660.0, 2670.0, 2.0,
                        0.1, 50.0, 0.5, 10000.0,
                        7, 'A', '{\"items\":[]}', 'SL_HIT',
                        0, 1, 2001,
                        'mt5', 'mt5-2001', 2.5, 6.0,
                        NULL, '2026-12-23T12:00:00Z', 'live'
                    )",
                    [],
                )
                .map_err(|e| e.to_string())?;
                conn.execute(
                    "INSERT INTO signal_state_events (
                        id, signal_id, from_status, to_status, reason, bar_time_ms, source, created_at_ms
                    ) VALUES (
                        'evt_1', 'sig_2001', 'ACTIVE', 'SL_HIT', 'sl', 1766493900000, 'live', 1766493900000
                    )",
                    [],
                )
                .map_err(|e| e.to_string())?;
                Ok(())
            })
            .unwrap();

        state.calendar_stale.lock().insert(
            "biquote:week".to_string(),
            CalendarUpstreamResult {
                events: vec![CalendarEvent {
                    title: "US CPI YoY".to_string(),
                    currency: "USD".to_string(),
                    at: "2026-12-23T12:30:00Z".to_string(),
                    impact: "high".to_string(),
                    forecast: None,
                    previous: None,
                    actual: None,
                }],
                from: "2026-12-23".to_string(),
                to: "2026-12-24".to_string(),
                source: "biquote".to_string(),
                cached: true,
                stale: true,
                stored_at_ms: 0,
            },
        );

        let shadow_payload = json!({
            "2001": {
                "version": 2,
                "outcome": {
                    "verdict": "EarlyExit",
                    "deltaPnl": -35.0
                }
            }
        });
        state
            .main_db
            .kv_set(SHADOW_CACHE_KEY, &shadow_payload.to_string(), "2026-12-23T13:00:00Z")
            .unwrap();

        let trade = sample_losing_trade(2001, "XAUUSD", -50.0);
        let ev = build_trade_diagnostic_evidence(&state, &[&trade], None, 0, "mt5");

        assert_eq!(ev.matched_signal_count, 1);
        assert_eq!(ev.missing_snapshot_count, 1);
        assert!(ev.facts.iter().any(|f| f.contains("7/9")));
        assert!(ev.facts.iter().any(|f| f.contains("2.5")));
        assert!(ev.facts.iter().any(|f| f.contains("6.0 bps")));
        assert!(ev.facts.iter().any(|f| f.contains("1 chuyển trạng thái signal")));
        assert!(ev.facts.iter().any(|f| f.contains("US CPI YoY")));
        assert!(ev.facts.iter().any(|f| f.contains("EarlyExit: 1 lệnh")));
        assert!(ev.insufficient_evidence.iter().any(|m| m.contains("snapshot")));
        assert!(!ev.insufficient_evidence.iter().any(|m| m.contains("cache lịch kinh tế")));
        assert!(!ev.inferences.is_empty());
    }

    #[test]
    fn propr_synthetic_ticket_does_not_collide_with_mt5_ticket() {
        let mut propr_trade = sample_losing_trade(1, "BTCUSD", -25.0);
        propr_trade.comment = Some("propr-order-xyz".to_string());
        let mt5_sig = DiagnosticSignalLink {
            signal_id: "sig_mt5_1".to_string(),
            symbol: "XAUUSD".to_string(),
            setup: "trend_pullback".to_string(),
            score_total: 8,
            score_grade: "A+".to_string(),
            mt5_ticket: Some(1),
            execution_source: Some("mt5".to_string()),
            execution_venue_order_id: Some("mt5-1".to_string()),
            slippage_points: Some(1.0),
            source_divergence_bps: None,
            has_snapshot: true,
            has_scorecard: true,
            status: "SL_HIT".to_string(),
        };
        let propr_sig = DiagnosticSignalLink {
            signal_id: "sig_propr_99".to_string(),
            symbol: "BTCUSD".to_string(),
            setup: "breakout_retest".to_string(),
            score_total: 9,
            score_grade: "A+".to_string(),
            mt5_ticket: None,
            execution_source: Some("propr".to_string()),
            execution_venue_order_id: Some("propr-order-xyz".to_string()),
            slippage_points: Some(0.5),
            source_divergence_bps: None,
            has_snapshot: true,
            has_scorecard: true,
            status: "SL_HIT".to_string(),
        };
        let ev = summarize_diagnostic_inputs(DiagnosticInputs {
            provider: "propr",
            trades: &[propr_trade],
            linked_signals: &[mt5_sig, propr_sig],
            state_events: &[],
            nearby_high_impact_events: &[],
            shadow_bias_summary: None,
        });
        assert_eq!(ev.matched_signal_count, 1);
        assert!(ev.facts.iter().any(|f| f.contains("sig_propr_99")));
        assert!(!ev.facts.iter().any(|f| f.contains("sig_mt5_1")));
    }

    #[test]
    fn propr_provider_skips_mt5_ticket_and_shadow_lookups_in_db() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let state = AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        );

        state
            .main_db
            .with_conn(|conn| {
                conn.execute(
                    "INSERT INTO trading_signals (
                        id, symbol, timeframe, htf_timeframe, stance, setup, setup_name_vi, setup_name_en,
                        execution_model, confirmed_bar_time, entry_price, entry_min, entry_max,
                        stop_loss, active_stop_loss, take_profit_1, take_profit_2, rr_ratio,
                        lot_size, risk_usd, risk_percent, account_balance,
                        score_total, score_grade, scorecard_json, status,
                        dispatched_to_telegram, dispatched_to_mt5, mt5_ticket,
                        execution_source, execution_venue_order_id, slippage_points, source_divergence_bps,
                        snapshot_json, created_at, source
                    ) VALUES (
                        'sig_mt5_collision', 'XAUUSD', 'm15', 'h1', 'BUY', 'trend_pullback', 'Hồi xu hướng', 'Trend Pullback',
                        'confirmation', 1766491200000, 2650.0, 2649.0, 2651.0,
                        2645.0, 2645.0, 2660.0, 2670.0, 2.0,
                        0.1, 50.0, 0.5, 10000.0,
                        6, 'B', '{\"items\":[1]}', 'SL_HIT',
                        0, 1, 1,
                        'mt5', 'mt5-1', 4.0, 7.0,
                        '{\"version\":1}', '2026-12-23T12:00:00Z', 'live'
                    )",
                    [],
                )
                .map_err(|e| e.to_string())?;
                Ok(())
            })
            .unwrap();

        let shadow_payload = json!({
            "1": {
                "version": 2,
                "outcome": {
                    "verdict": "EarlyExit",
                    "deltaPnl": -99.0
                }
            }
        });
        state
            .main_db
            .kv_set(SHADOW_CACHE_KEY, &shadow_payload.to_string(), "2026-12-23T13:00:00Z")
            .unwrap();

        // Synthetic Propr trade ticket=1 with no matching Propr venue order id.
        let mut propr_trade = sample_losing_trade(1, "BTCUSD", -40.0);
        propr_trade.comment = None;
        let ev = build_trade_diagnostic_evidence(&state, &[&propr_trade], None, 0, "propr");
        assert_eq!(ev.matched_signal_count, 0);
        assert!(!ev.facts.iter().any(|f| f.contains("sig_mt5_collision")));
        assert!(!ev.facts.iter().any(|f| f.contains("EarlyExit")));
        assert!(!ev.facts.iter().any(|f| f.contains("Shadow Audit:")));
        assert!(ev.inferences.is_empty());
        assert!(ev.insufficient_evidence.iter().any(|m| m.contains("Shadow Audit")));
    }

    #[test]
    fn empty_json_snapshot_blobs_count_as_missing_snapshot() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let state = AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        );

        state
            .main_db
            .with_conn(|conn| {
                for (idx, (ticket, snap)) in [
                    (5001i64, "{}"),
                    (5002i64, "[]"),
                    (5003i64, "null"),
                ]
                .into_iter()
                .enumerate()
                {
                    conn.execute(
                        "INSERT INTO trading_signals (
                            id, symbol, timeframe, htf_timeframe, stance, setup, setup_name_vi, setup_name_en,
                            execution_model, confirmed_bar_time, entry_price, entry_min, entry_max,
                            stop_loss, active_stop_loss, take_profit_1, take_profit_2, rr_ratio,
                            lot_size, risk_usd, risk_percent, account_balance,
                            score_total, score_grade, scorecard_json, status,
                            dispatched_to_telegram, dispatched_to_mt5, mt5_ticket,
                            execution_source, execution_venue_order_id, slippage_points, source_divergence_bps,
                            snapshot_json, created_at, source
                        ) VALUES (
                            ?1, 'XAUUSD', 'm15', 'h1', 'BUY', 'trend_pullback', 'Hồi xu hướng', 'Trend Pullback',
                            'confirmation', ?2, 2650.0, 2649.0, 2651.0,
                            2645.0, 2645.0, 2660.0, 2670.0, 2.0,
                            0.1, 50.0, 0.5, 10000.0,
                            8, 'A+', '{\"items\":[1]}', 'SL_HIT',
                            0, 1, ?3,
                            'mt5', ?4, 0.5, NULL,
                            ?5, '2026-12-23T12:00:00Z', 'live'
                        )",
                        rusqlite::params![
                            format!("sig_empty_{ticket}"),
                            1766491200000i64 + idx as i64 * 60_000,
                            ticket,
                            format!("mt5-{ticket}"),
                            snap,
                        ],
                    )
                    .map_err(|e| e.to_string())?;
                }
                Ok(())
            })
            .unwrap();

        let t1 = sample_losing_trade(5001, "XAUUSD", -20.0);
        let t2 = sample_losing_trade(5002, "XAUUSD", -20.0);
        let t3 = sample_losing_trade(5003, "XAUUSD", -20.0);
        let ev = build_trade_diagnostic_evidence(&state, &[&t1, &t2, &t3], None, 0, "mt5");
        assert_eq!(ev.matched_signal_count, 3);
        assert_eq!(ev.missing_snapshot_count, 3);
        for tk in [5001, 5002, 5003] {
            assert!(
                ev.insufficient_evidence
                    .iter()
                    .any(|m| m.contains(&format!("#{tk}")) && m.contains("snapshot_json")),
                "expected missing snapshot_json for #{tk}"
            );
        }
    }

    #[test]
    fn flags_unavailable_calendar_cache_explicitly() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let state = AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        );
        let trade = sample_losing_trade(3001, "XAUUSD", -30.0);
        let ev = build_trade_diagnostic_evidence(&state, &[&trade], None, 0, "mt5");
        assert!(ev
            .insufficient_evidence
            .iter()
            .any(|m| m.contains("cache lịch kinh tế")));
    }

    #[test]
    fn winning_and_omitted_trade_news_or_shadow_bias_never_leak_into_loss_diagnostics() {
        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let state = AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        );

        state
            .main_db
            .with_conn(|conn| {
                conn.execute(
                    "INSERT INTO trading_signals (
                        id, symbol, timeframe, htf_timeframe, stance, setup, setup_name_vi, setup_name_en,
                        execution_model, confirmed_bar_time, entry_price, entry_min, entry_max,
                        stop_loss, active_stop_loss, take_profit_1, take_profit_2, rr_ratio,
                        lot_size, risk_usd, risk_percent, account_balance,
                        score_total, score_grade, scorecard_json, status,
                        dispatched_to_telegram, dispatched_to_mt5, mt5_ticket,
                        execution_source, execution_venue_order_id, slippage_points, source_divergence_bps,
                        snapshot_json, created_at, source
                    ) VALUES (
                        'sig_win_4001', 'XAUUSD', 'm15', 'h1', 'BUY', 'trend_pullback', 'Hồi xu hướng', 'Trend Pullback',
                        'confirmation', 1766491200000, 2650.0, 2649.0, 2651.0,
                        2645.0, 2645.0, 2660.0, 2670.0, 2.0,
                        0.1, 50.0, 0.5, 10000.0,
                        5, 'B', '{\"items\":[]}', 'TP2_HIT',
                        0, 1, 4001,
                        'mt5', 'mt5-4001', 4.5, 9.0,
                        '{\"version\":1}', '2026-12-23T12:00:00Z', 'live'
                    )",
                    [],
                )
                .map_err(|e| e.to_string())?;
                Ok(())
            })
            .unwrap();

        state.calendar_stale.lock().insert(
            "biquote:week".to_string(),
            CalendarUpstreamResult {
                events: vec![CalendarEvent {
                    title: "US NFP".to_string(),
                    currency: "USD".to_string(),
                    at: "2026-12-23T12:30:00Z".to_string(),
                    impact: "high".to_string(),
                    forecast: None,
                    previous: None,
                    actual: None,
                }],
                from: "2026-12-23".to_string(),
                to: "2026-12-24".to_string(),
                source: "biquote".to_string(),
                cached: true,
                stale: true,
                stored_at_ms: 0,
            },
        );

        let shadow_payload = json!({
            "4001": {
                "version": 2,
                "outcome": {
                    "verdict": "EarlyExit",
                    "deltaPnl": -40.0
                }
            },
            "4099": {
                "version": 2,
                "outcome": {
                    "verdict": "Revenge",
                    "deltaPnl": -20.0
                }
            }
        });
        state
            .main_db
            .kv_set(SHADOW_CACHE_KEY, &shadow_payload.to_string(), "2026-12-23T13:00:00Z")
            .unwrap();

        // Winning trade sits right inside US NFP window with low-score signal + EarlyExit shadow verdict.
        let win_trade = Mt5HistoryTrade {
            ticket: 4001,
            symbol: "XAUUSD".to_string(),
            side: "BUY".to_string(),
            volume: 0.1,
            open_price: 2650.0,
            close_price: 2662.0,
            sl: Some(2645.0),
            tp: Some(2662.0),
            profit: 120.0,
            swap: 0.0,
            commission: 0.0,
            open_time: Some("2026-12-23T12:15:00Z".to_string()),
            close_time: "2026-12-23T12:55:00Z".to_string(),
            comment: None,
        };
        // Losing trade is far from news, unlinked, and absent from Shadow Audit.
        let loss_trade = Mt5HistoryTrade {
            ticket: 4002,
            symbol: "XAUUSD".to_string(),
            side: "SELL".to_string(),
            volume: 0.1,
            open_price: 2650.0,
            close_price: 2655.5,
            sl: Some(2655.0),
            tp: Some(2640.0),
            profit: -55.0,
            swap: 0.0,
            commission: 0.0,
            open_time: Some("2026-12-23T03:00:00Z".to_string()),
            close_time: "2026-12-23T03:30:00Z".to_string(),
            comment: None,
        };

        let ev = build_trade_diagnostic_evidence(&state, &[&win_trade, &loss_trade], None, 0, "mt5");

        assert!(ev.facts.iter().any(|f| f.contains("2 lệnh") && f.contains("1 lệnh thua")));
        assert!(ev.facts.iter().any(|f| f.contains("#4002") && f.contains("-55.00")));
        assert!(!ev.facts.iter().any(|f| f.contains("US NFP")));
        assert!(!ev.facts.iter().any(|f| f.contains("EarlyExit")));
        assert!(!ev.facts.iter().any(|f| f.contains("sig_win_4001")));
        assert!(ev.inferences.is_empty());
        assert_eq!(ev.matched_signal_count, 0);
        assert_eq!(ev.missing_snapshot_count, 1);
        assert!(ev
            .insufficient_evidence
            .iter()
            .any(|m| m.contains("Shadow Audit")));

        // Verify omitted losing trade beyond MAX_DETAILED_TRADES also cannot leak into facts/inferences.
        let mut many_losses: Vec<Mt5HistoryTrade> = (4010..4020)
            .map(|tk| Mt5HistoryTrade {
                ticket: tk,
                open_time: Some("2026-12-23T03:00:00Z".to_string()),
                close_time: "2026-12-23T03:30:00Z".to_string(),
                ..loss_trade.clone()
            })
            .collect();
        many_losses.push(Mt5HistoryTrade {
            ticket: 4099,
            open_time: Some("2026-12-23T12:15:00Z".to_string()),
            close_time: "2026-12-23T12:45:00Z".to_string(),
            ..loss_trade.clone()
        });
        let refs: Vec<&Mt5HistoryTrade> = many_losses.iter().collect();
        let ev_many = build_trade_diagnostic_evidence(&state, &refs, None, 0, "mt5");
        assert!(ev_many.facts.iter().any(|f| f.contains("11 lệnh") && f.contains("11 lệnh thua") && f.contains("1 lệnh ngoài giới hạn")));
        assert!(!ev_many.facts.iter().any(|f| f.contains("US NFP")));
        assert!(!ev_many.facts.iter().any(|f| f.contains("Revenge")));
        assert!(ev_many.inferences.is_empty());
    }
}
