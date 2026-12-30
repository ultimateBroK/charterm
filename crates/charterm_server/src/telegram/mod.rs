pub mod formatters;

use crate::http::guard::api_error;
use crate::mt5::types::{Mt5AccountSummary, Mt5HistoryTrade, Mt5Position};
use crate::mt5::worker::Mt5BackgroundWorker;
use crate::state::AppState;
use axum::http::StatusCode;
use axum::response::Response;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use std::time::Duration;

pub use formatters::{
    clamp_utf16, escape_html, format_account_snapshot_growth_message,
    format_grouped_position_status_chart_message, format_open_positions_summary_message,
    format_position_status_chart_message, format_test_message, format_trade_opened_message,
    pack_mt5_history_to_overview_raw, strip_html_for_plain, tg_emoji,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TelegramNotificationConfig {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default)]
    pub bot_token: String,
    #[serde(default)]
    pub chat_id: String,
    #[serde(default)]
    pub chat_ids: Vec<String>,
    #[serde(default)]
    pub active_chat_ids: Vec<String>,
    #[serde(default)]
    pub language: Option<String>,
    #[serde(default = "default_true")]
    pub show_volume: bool,
    #[serde(default = "default_true")]
    pub show_stop_loss: bool,
    #[serde(default = "default_true")]
    pub show_take_profit: bool,
    #[serde(default = "default_true")]
    pub show_trade_id: bool,
    #[serde(default = "default_true")]
    pub show_comment: bool,
    #[serde(default = "default_true")]
    pub use_local_timezone: bool,
    #[serde(default = "default_true")]
    pub reply_to_thread: bool,
}

impl Default for TelegramNotificationConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            bot_token: String::new(),
            chat_id: String::new(),
            chat_ids: Vec::new(),
            active_chat_ids: Vec::new(),
            language: Some("vi".into()),
            show_volume: true,
            show_stop_loss: true,
            show_take_profit: true,
            show_trade_id: true,
            show_comment: true,
            use_local_timezone: true,
            reply_to_thread: true,
        }
    }
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Default)]
pub struct SendTelegramOptions {
    pub reply_to_message_id: Option<i64>,
    pub message_thread_id: Option<i64>,
    pub ticket: Option<i64>,
}

#[derive(Debug, Clone, Default)]
pub struct TelegramDispatchResult {
    pub success: bool,
    pub message_id_map: HashMap<String, i64>,
    pub errors: Vec<String>,
}

pub fn get_telegram_chat_ids(config: &TelegramNotificationConfig) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    let push_trimmed = |raw: &str, seen: &mut HashSet<String>, out: &mut Vec<String>| {
        let t = raw.trim().to_string();
        if !t.is_empty() && seen.insert(t.clone()) {
            out.push(t);
        }
    };
    if !config.active_chat_ids.is_empty() {
        for c in &config.active_chat_ids {
            push_trimmed(c, &mut seen, &mut out);
        }
        return out;
    }
    if !config.chat_id.trim().is_empty() {
        push_trimmed(&config.chat_id, &mut seen, &mut out);
    }
    for c in &config.chat_ids {
        push_trimmed(c, &mut seen, &mut out);
    }
    out
}

pub fn mock_demo_account() -> Mt5AccountSummary {
    Mt5AccountSummary {
        login: 88_492_015,
        name: Some("Prop Firm Demo Account".into()),
        broker: "FTMO / Exness Real Server".into(),
        server: "FTMO-Demo".into(),
        currency: "USD".into(),
        balance: 100_000.0,
        equity: 102_450.8,
        margin: 1_850.0,
        free_margin: 100_600.8,
        margin_level: 553.78,
        floating_profit: 2_450.8,
        leverage: 100,
        is_live: false,
        initial_balance: Some(100_000.0),
        total_realized_profit: Some(2_450.8),
        last_updated: chrono::Utc::now().to_rfc3339(),
    }
}

pub fn mock_demo_positions() -> Vec<Mt5Position> {
    let now = chrono::Utc::now().timestamp_millis();
    let t1 = chrono::DateTime::from_timestamp_millis(now - 3 * 3_600_000)
        .unwrap_or_else(chrono::Utc::now)
        .to_rfc3339();
    let t2 = chrono::DateTime::from_timestamp_millis(now - 3_600_000)
        .unwrap_or_else(chrono::Utc::now)
        .to_rfc3339();
    vec![
        Mt5Position {
            ticket: 1_049_281,
            symbol: "XAUUSD".into(),
            side: "BUY".into(),
            volume: 1.5,
            open_price: 2412.5,
            current_price: 2428.8,
            sl: 2400.0,
            tp: 2450.0,
            profit: 2445.0,
            swap: -5.2,
            commission: -15.0,
            open_time: t1,
            comment: Some("Gold Scalp EA".into()),
        },
        Mt5Position {
            ticket: 1_049_285,
            symbol: "EURUSD".into(),
            side: "SELL".into(),
            volume: 2.0,
            open_price: 1.0890,
            current_price: 1.0880,
            sl: 1.0940,
            tp: 1.0820,
            profit: 200.0,
            swap: 2.1,
            commission: -14.0,
            open_time: t2,
            comment: Some("Imbalance Zone Sell".into()),
        },
    ]
}

pub fn mock_demo_history() -> Vec<Mt5HistoryTrade> {
    vec![Mt5HistoryTrade {
        ticket: 1_049_102,
        symbol: "EURUSD".into(),
        side: "SELL".into(),
        volume: 0.5,
        open_price: 1.0890,
        close_price: 1.0897,
        sl: None,
        tp: None,
        profit: -35.64,
        swap: 0.0,
        commission: -5.0,
        open_time: Some("2026-10-15T14:10:00.000Z".into()),
        close_time: "2026-10-15T14:32:00.000Z".into(),
        comment: Some("Session Scalp".into()),
    }]
}

fn fnv1a_hex(s: &str) -> String {
    let mut h: u64 = 0xcbf29ce484222325;
    for b in s.as_bytes() {
        h ^= u64::from(*b);
        h = h.wrapping_mul(0x100000001b3);
    }
    format!("{h:016x}")
}

fn get_recent_dispatch(state: &AppState, key: &str) -> Option<i64> {
    let now_ms = chrono::Utc::now().timestamp_millis();
    let mut map = state.telegram_recent_dispatches.lock();
    if map.len() > 200 {
        map.retain(|_, (_, ts)| now_ms - *ts <= 60_000);
    }
    if let Some(&(msg_id, ts)) = map.get(key) {
        if now_ms - ts <= 20_000 {
            return Some(msg_id);
        }
        map.remove(key);
    }
    None
}

fn record_recent_dispatch(state: &AppState, key: String, msg_id: i64) {
    let now_ms = chrono::Utc::now().timestamp_millis();
    state.telegram_recent_dispatches.lock().insert(key, (msg_id, now_ms));
}

fn is_reply_error(err: &str) -> bool {
    let l = err.to_ascii_lowercase();
    l.contains("message to be replied not found")
        || l.contains("replied message not found")
        || l.contains("message not found")
        || l.contains("thread not found")
        || l.contains("reply_parameters")
        || l.contains("reply to message")
}

fn is_entity_parse_error(err: &str) -> bool {
    let l = err.to_ascii_lowercase();
    l.contains("can't parse entities") || l.contains("failed to parse entities") || l.contains("entity")
}

async fn post_telegram_json(
    state: &AppState,
    bot_token: &str,
    method: &str,
    payload: &Value,
) -> Result<i64, String> {
    let base = state.telegram_api_base.trim_end_matches('/');
    let url = format!("{base}/bot{bot_token}/{method}");
    let resp = state
        .http
        .post(&url)
        .json(payload)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = resp.status();
    let json_val: Value = resp
        .json()
        .await
        .unwrap_or_else(|e| json!({ "ok": false, "description": e.to_string() }));
    if status.is_success() && json_val.get("ok").and_then(|v| v.as_bool()) == Some(true) {
        let msg_id = json_val["result"]["message_id"].as_i64().unwrap_or(1);
        return Ok(msg_id);
    }
    let desc = json_val["description"]
        .as_str()
        .or_else(|| json_val["error"].as_str())
        .unwrap_or("Telegram API error")
        .to_string();
    Err(desc)
}

fn build_send_photo_multipart(
    boundary: &str,
    chat_id: &str,
    png_bytes: &[u8],
    caption: Option<&str>,
    parse_mode_html: bool,
    reply_to: Option<i64>,
    thread_id: Option<i64>,
) -> Vec<u8> {
    let mut body = Vec::with_capacity(png_bytes.len() + 1024);
    let mut push_field = |name: &str, val: &str| {
        body.extend_from_slice(format!("--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{val}\r\n").as_bytes());
    };
    push_field("chat_id", chat_id);
    if let Some(cap) = caption {
        push_field("caption", cap);
    }
    if parse_mode_html {
        push_field("parse_mode", "HTML");
    }
    if let Some(tid) = thread_id {
        push_field("message_thread_id", &tid.to_string());
    }
    if let Some(rid) = reply_to {
        let rp = json!({ "message_id": rid, "allow_sending_without_reply": true }).to_string();
        push_field("reply_parameters", &rp);
    }
    body.extend_from_slice(
        format!("--{boundary}\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"chart.png\"\r\nContent-Type: image/png\r\n\r\n").as_bytes(),
    );
    body.extend_from_slice(png_bytes);
    body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());
    body
}

#[allow(clippy::too_many_arguments)]
async fn post_telegram_photo_once(
    state: &AppState,
    bot_token: &str,
    chat_id: &str,
    png_bytes: &[u8],
    caption: Option<&str>,
    parse_mode_html: bool,
    reply_to: Option<i64>,
    thread_id: Option<i64>,
) -> Result<i64, String> {
    let boundary = format!("----charterm-tg-{}", chrono::Utc::now().timestamp_nanos_opt().unwrap_or(1));
    let payload = build_send_photo_multipart(
        &boundary,
        chat_id,
        png_bytes,
        caption,
        parse_mode_html,
        reply_to,
        thread_id,
    );
    let base = state.telegram_api_base.trim_end_matches('/');
    let url = format!("{base}/bot{bot_token}/sendPhoto");
    let resp = state
        .http
        .post(&url)
        .header("content-type", format!("multipart/form-data; boundary={boundary}"))
        .body(payload)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = resp.status();
    let json_val: Value = resp
        .json()
        .await
        .unwrap_or_else(|e| json!({ "ok": false, "description": e.to_string() }));
    if status.is_success() && json_val.get("ok").and_then(|v| v.as_bool()) == Some(true) {
        return Ok(json_val["result"]["message_id"].as_i64().unwrap_or(1));
    }
    let desc = json_val["description"]
        .as_str()
        .unwrap_or("Telegram sendPhoto failed")
        .to_string();
    Err(desc)
}

pub async fn send_telegram_message(
    state: &Arc<AppState>,
    bot_token: &str,
    chat_id: &str,
    text: &str,
    options: &SendTelegramOptions,
) -> (bool, Option<i64>, Option<String>) {
    if bot_token.trim().is_empty() || chat_id.trim().is_empty() {
        return (false, None, Some("Bot token or Chat ID missing".into()));
    }
    let ticket_prefix = options.ticket.map(|t| format!("{t}:")).unwrap_or_default();
    let dedup_key = format!("sendMessage:{chat_id}:{ticket_prefix}{}", fnv1a_hex(text));
    if let Some(cached_id) = get_recent_dispatch(state, &dedup_key) {
        return (true, Some(cached_id), None);
    }

    let make_payload = |body_text: &str, html: bool, reply: Option<i64>, thread: Option<i64>| -> Value {
        let mut obj = json!({ "chat_id": chat_id, "text": body_text });
        let map = obj.as_object_mut().expect("json object");
        if html {
            map.insert("parse_mode".into(), json!("HTML"));
        }
        if let Some(r) = reply {
            map.insert("reply_parameters".into(), json!({ "message_id": r, "allow_sending_without_reply": true }));
        }
        if let Some(t) = thread {
            map.insert("message_thread_id".into(), json!(t));
        }
        obj
    };

    let first_err = match post_telegram_json(
        state,
        bot_token,
        "sendMessage",
        &make_payload(text, true, options.reply_to_message_id, options.message_thread_id),
    )
    .await
    {
        Ok(id) => {
            record_recent_dispatch(state, dedup_key, id);
            return (true, Some(id), None);
        }
        Err(e) => e,
    };

    let mut cur_reply = options.reply_to_message_id;
    let mut cur_thread = options.message_thread_id;
    let mut cur_err = first_err;

    if cur_reply.is_some() && is_reply_error(&cur_err) {
        cur_reply = None;
        cur_thread = None;
        match post_telegram_json(state, bot_token, "sendMessage", &make_payload(text, true, None, None)).await {
            Ok(id) => {
                record_recent_dispatch(state, dedup_key, id);
                return (true, Some(id), None);
            }
            Err(e) => cur_err = e,
        }
    }

    if is_entity_parse_error(&cur_err) {
        let plain = strip_html_for_plain(text);
        match post_telegram_json(state, bot_token, "sendMessage", &make_payload(&plain, false, cur_reply, cur_thread)).await {
            Ok(id) => {
                record_recent_dispatch(state, dedup_key, id);
                return (true, Some(id), None);
            }
            Err(e2) if cur_reply.is_some() && is_reply_error(&e2) => {
                match post_telegram_json(state, bot_token, "sendMessage", &make_payload(&plain, false, None, None)).await {
                    Ok(id) => {
                        record_recent_dispatch(state, dedup_key, id);
                        return (true, Some(id), None);
                    }
                    Err(e3) => return (false, None, Some(e3)),
                }
            }
            Err(e2) => return (false, None, Some(e2)),
        }
    }

    (false, None, Some(cur_err))
}

pub async fn send_telegram_photo(
    state: &Arc<AppState>,
    bot_token: &str,
    chat_id: &str,
    png: &[u8],
    caption: Option<&str>,
    options: &SendTelegramOptions,
) -> (bool, Option<i64>, Option<String>) {
    if bot_token.trim().is_empty() || chat_id.trim().is_empty() {
        return (false, None, Some("Bot token or Chat ID missing".into()));
    }
    let clamped = caption.map(|c| clamp_utf16(c, 1024));
    let cap_ref = clamped.as_deref();
    let ticket_prefix = options.ticket.map(|t| format!("{t}:")).unwrap_or_default();
    let dedup_key = format!(
        "sendPhoto:{chat_id}:{ticket_prefix}{}",
        fnv1a_hex(cap_ref.unwrap_or(""))
    );
    if let Some(cached_id) = get_recent_dispatch(state, &dedup_key) {
        return (true, Some(cached_id), None);
    }

    let first_err = match post_telegram_photo_once(
        state,
        bot_token,
        chat_id,
        png,
        cap_ref,
        true,
        options.reply_to_message_id,
        options.message_thread_id,
    )
    .await
    {
        Ok(id) => {
            record_recent_dispatch(state, dedup_key, id);
            return (true, Some(id), None);
        }
        Err(e) => e,
    };

    let mut cur_reply = options.reply_to_message_id;
    let mut cur_thread = options.message_thread_id;
    let mut cur_err = first_err;

    if cur_reply.is_some() && is_reply_error(&cur_err) {
        cur_reply = None;
        cur_thread = None;
        match post_telegram_photo_once(state, bot_token, chat_id, png, cap_ref, true, None, None).await {
            Ok(id) => {
                record_recent_dispatch(state, dedup_key, id);
                return (true, Some(id), None);
            }
            Err(e) => cur_err = e,
        }
    }

    if is_entity_parse_error(&cur_err) {
        let plain = cap_ref.map(|c| clamp_utf16(&strip_html_for_plain(c), 1024));
        match post_telegram_photo_once(
            state,
            bot_token,
            chat_id,
            png,
            plain.as_deref(),
            false,
            cur_reply,
            cur_thread,
        )
        .await
        {
            Ok(id) => {
                record_recent_dispatch(state, dedup_key, id);
                return (true, Some(id), None);
            }
            Err(e2) if cur_reply.is_some() && is_reply_error(&e2) => {
                match post_telegram_photo_once(state, bot_token, chat_id, png, plain.as_deref(), false, None, None).await {
                    Ok(id) => {
                        record_recent_dispatch(state, dedup_key, id);
                        return (true, Some(id), None);
                    }
                    Err(e3) => return (false, None, Some(e3)),
                }
            }
            Err(e2) => return (false, None, Some(e2)),
        }
    }

    (false, None, Some(cur_err))
}

pub async fn send_telegram_message_to_all(
    state: &Arc<AppState>,
    bot_token: &str,
    chat_ids: &[String],
    text: &str,
    ticket: Option<i64>,
) -> TelegramDispatchResult {
    let unique = deduplicate_chat_ids(chat_ids);
    if bot_token.trim().is_empty() || unique.is_empty() {
        return TelegramDispatchResult {
            success: false,
            message_id_map: HashMap::new(),
            errors: vec!["Bot token or Chat IDs missing".into()],
        };
    }
    let mut result = TelegramDispatchResult::default();
    for (idx, cid) in unique.iter().enumerate() {
        if idx > 0 {
            tokio::time::sleep(Duration::from_millis(1100)).await;
        }
        let (ok, mid, err) = send_telegram_message(
            state,
            bot_token,
            cid,
            text,
            &SendTelegramOptions { ticket, ..Default::default() },
        )
        .await;
        if ok {
            result.success = true;
            if let Some(id) = mid {
                result.message_id_map.insert(cid.clone(), id);
            }
        } else if let Some(e) = err {
            result.errors.push(format!("Chat {cid}: {e}"));
        }
    }
    result
}

pub async fn send_telegram_photo_to_all(
    state: &Arc<AppState>,
    bot_token: &str,
    chat_ids: &[String],
    png: &[u8],
    caption: Option<&str>,
    ticket: Option<i64>,
) -> TelegramDispatchResult {
    let unique = deduplicate_chat_ids(chat_ids);
    if bot_token.trim().is_empty() || unique.is_empty() {
        return TelegramDispatchResult {
            success: false,
            message_id_map: HashMap::new(),
            errors: vec!["Bot token or Chat IDs missing".into()],
        };
    }
    let mut result = TelegramDispatchResult::default();
    for (idx, cid) in unique.iter().enumerate() {
        if idx > 0 {
            tokio::time::sleep(Duration::from_millis(1100)).await;
        }
        let (ok, mid, err) = send_telegram_photo(
            state,
            bot_token,
            cid,
            png,
            caption,
            &SendTelegramOptions { ticket, ..Default::default() },
        )
        .await;
        if ok {
            result.success = true;
            if let Some(id) = mid {
                result.message_id_map.insert(cid.clone(), id);
            }
        } else if let Some(e) = err {
            result.errors.push(format!("Chat {cid}: {e}"));
        }
    }
    result
}

fn deduplicate_chat_ids(chat_ids: &[String]) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for c in chat_ids {
        let trimmed = c.trim().to_string();
        if !trimmed.is_empty() && seen.insert(trimmed.clone()) {
            out.push(trimmed);
        }
    }
    out
}

pub fn resolve_telegram_route_params(
    state: &AppState,
    body: &Value,
) -> Result<(TelegramNotificationConfig, Vec<String>), Response> {
    let server_cfg = state
        .mt5_worker
        .config_store()
        .load()
        .telegram_config
        .and_then(|v| serde_json::from_value::<TelegramNotificationConfig>(v).ok())
        .unwrap_or_default();

    let raw_obj = body.get("config").unwrap_or(body);
    let mut merged = serde_json::to_value(&server_cfg).unwrap_or_else(|_| json!({}));
    if let (Some(base), Some(over)) = (merged.as_object_mut(), raw_obj.as_object()) {
        for (k, v) in over {
            base.insert(k.clone(), v.clone());
        }
    }
    let config: TelegramNotificationConfig = serde_json::from_value(merged).unwrap_or(server_cfg);

    let mut chat_ids = if let Some(arr) = body.get("targetChatIds").and_then(|v| v.as_array()) {
        arr.iter()
            .filter_map(|v| v.as_str().map(str::trim).map(String::from))
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
    } else if let Some(single) = body
        .get("targetChatId")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "all")
    {
        vec![single.to_string()]
    } else {
        get_telegram_chat_ids(&config)
    };
    chat_ids = deduplicate_chat_ids(&chat_ids);

    if config.bot_token.trim().is_empty() || chat_ids.is_empty() {
        let is_vi = config.language.as_deref().unwrap_or("vi") == "vi";
        let msg = if is_vi {
            "Vui lòng nhập Telegram Bot Token và ít nhất 1 Chat ID hợp lệ."
        } else {
            "Bot token and Chat ID are required."
        };
        return Err(api_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", msg));
    }

    Ok((config, chat_ids))
}

pub async fn get_live_worker_account_or_poll(
    worker: &Mt5BackgroundWorker,
    config: &TelegramNotificationConfig,
) -> Result<(Mt5AccountSummary, Vec<Mt5Position>, Vec<Mt5HistoryTrade>), Response> {
    let mut snap = worker.latest_snapshot();
    if snap.account.is_none() {
        let _ = worker.poll_once().await;
        snap = worker.latest_snapshot();
    }
    if let Some(acc) = snap.account {
        return Ok((acc, snap.positions, snap.history));
    }
    let is_vi = config.language.as_deref().unwrap_or("vi") == "vi";
    let msg = if is_vi {
        "Không kết nối được với MT5 MCP Terminal (http://127.0.0.1:22345/mcp). Vui lòng đảm bảo ứng dụng MT5 đang mở và MCP Server đang hoạt động."
    } else {
        "Unable to connect to MT5 MCP Terminal (http://127.0.0.1:22345/mcp). Please verify MT5 terminal & MCP Server are running."
    };
    Err(api_error(StatusCode::SERVICE_UNAVAILABLE, "UPSTREAM_UNAVAILABLE", msg))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::candle_db::CandleDb;
    use crate::db::main_db::MainDb;
    use axum::{extract::State as AxumState, routing::post, Json, Router};
    use std::path::Path;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use tokio::net::TcpListener;

    #[test]
    fn test_escape_html_tg_emoji_and_chat_ids() {
        assert_eq!(escape_html("<script>&\"'"), "&lt;script&gt;&amp;&quot;&#39;");
        assert_eq!(tg_emoji("🚀", None), "🚀");
        assert_eq!(
            tg_emoji("🚀", Some("5368324170671202286")),
            "<tg-emoji emoji-id=\"5368324170671202286\">🚀</tg-emoji>"
        );

        let mut cfg = TelegramNotificationConfig {
            chat_id: "100".into(),
            chat_ids: vec!["100".into(), "200".into(), "200".into()],
            active_chat_ids: vec!["200".into(), " 300 ".into(), "200".into()],
            ..Default::default()
        };
        assert_eq!(get_telegram_chat_ids(&cfg), vec!["200".to_string(), "300".to_string()]);
        cfg.active_chat_ids.clear();
        assert_eq!(get_telegram_chat_ids(&cfg), vec!["100".to_string(), "200".to_string()]);
    }

    #[test]
    fn test_grouped_caption_fits_8_positions_within_1024_utf16() {
        let cfg = TelegramNotificationConfig {
            language: Some("vi".into()),
            ..Default::default()
        };
        let positions: Vec<Mt5Position> = (0..8)
            .map(|i| Mt5Position {
                ticket: 1000 + i,
                symbol: "XAUUSD".into(),
                side: if i % 2 == 0 { "BUY" } else { "SELL" }.into(),
                volume: 0.25,
                open_price: 2650.0 + i as f64,
                current_price: 2655.0,
                sl: 2640.0,
                tp: 2680.0,
                profit: 45.0 * (i + 1) as f64,
                swap: -1.0,
                commission: -2.0,
                open_time: "2026-12-11T12:00:00Z".into(),
                comment: None,
            })
            .collect();
        let msg = format_grouped_position_status_chart_message(
            &cfg,
            "XAUUSD",
            &positions,
            Some(1),
            Some(2),
            None,
            Some(&positions),
        );
        let utf16_len = msg.encode_utf16().count();
        assert!(utf16_len <= 1024, "utf16_len={utf16_len} > 1024:\n{msg}");
        assert!(msg.contains("XAUUSD"));
    }

    #[tokio::test]
    async fn test_telegram_dispatch_retry_entity_fallback_and_ticket_dedup() {
        let send_calls = Arc::new(AtomicUsize::new(0));
        let photo_calls = Arc::new(AtomicUsize::new(0));
        let sc = Arc::clone(&send_calls);
        let pc = Arc::clone(&photo_calls);

        let app = Router::new()
            .route(
                "/botTOKEN/sendMessage",
                post({
                    move |AxumState(_): AxumState<Arc<AtomicUsize>>, Json(body): Json<Value>| {
                        let n = sc.fetch_add(1, Ordering::SeqCst);
                        async move {
                            if n == 0 && body.get("reply_parameters").is_some() {
                                (
                                    axum::http::StatusCode::BAD_REQUEST,
                                    Json(json!({ "ok": false, "description": "Bad Request: message to be replied not found" })),
                                )
                            } else if body.get("parse_mode").and_then(|v| v.as_str()) == Some("HTML")
                                && body.get("text").and_then(|v| v.as_str()).unwrap_or("").contains("<bad>")
                            {
                                (
                                    axum::http::StatusCode::BAD_REQUEST,
                                    Json(json!({ "ok": false, "description": "Bad Request: can't parse entities" })),
                                )
                            } else {
                                (
                                    axum::http::StatusCode::OK,
                                    Json(json!({ "ok": true, "result": { "message_id": 700 + n } })),
                                )
                            }
                        }
                    }
                }),
            )
            .route(
                "/botTOKEN/sendPhoto",
                post({
                    move |raw: axum::body::Bytes| {
                        let n = pc.fetch_add(1, Ordering::SeqCst);
                        async move {
                            let s = String::from_utf8_lossy(&raw);
                            assert!(s.contains("filename=\"chart.png\""));
                            if n == 0 && s.contains("reply_parameters") {
                                (
                                    axum::http::StatusCode::BAD_REQUEST,
                                    Json(json!({ "ok": false, "description": "Bad Request: message to be replied not found" })),
                                )
                            } else {
                                (
                                    axum::http::StatusCode::OK,
                                    Json(json!({ "ok": true, "result": { "message_id": 800 + n } })),
                                )
                            }
                        }
                    }
                }),
            )
            .with_state(Arc::new(AtomicUsize::new(0)));

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

        let drizzle_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let tmp = std::env::temp_dir();
        let mut st = AppState::for_test(
            MainDb::open_in_memory(&drizzle_dir).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            tmp.clone(),
            tmp.clone(),
            tmp,
        );
        st.telegram_api_base = format!("http://{addr}");
        let state = Arc::new(st);

        let (ok, msg_id, _) = send_telegram_message(
            &state,
            "TOKEN",
            "chat1",
            "Hello <bad>tag",
            &SendTelegramOptions {
                reply_to_message_id: Some(99),
                ticket: Some(111),
                ..Default::default()
            },
        )
        .await;
        assert!(ok, "expected fallback sendMessage to succeed");
        assert!(msg_id.is_some());

        let before = send_calls.load(Ordering::SeqCst);
        let (ok2, _, _) = send_telegram_message(
            &state,
            "TOKEN",
            "chat1",
            "Hello <bad>tag",
            &SendTelegramOptions { ticket: Some(111), ..Default::default() },
        )
        .await;
        assert!(ok2);
        assert_eq!(send_calls.load(Ordering::SeqCst), before);

        let (ok3, _, _) = send_telegram_message(
            &state,
            "TOKEN",
            "chat1",
            "Hello <bad>tag",
            &SendTelegramOptions { ticket: Some(222), ..Default::default() },
        )
        .await;
        assert!(ok3);
        assert!(send_calls.load(Ordering::SeqCst) > before);

        let (pok, _, _) = send_telegram_photo(
            &state,
            "TOKEN",
            "chat1",
            b"\x89PNG\r\n\x1a\n",
            Some("Caption <b>hi</b>"),
            &SendTelegramOptions { reply_to_message_id: Some(55), ticket: Some(333), ..Default::default() },
        )
        .await;
        assert!(pok);
        assert_eq!(photo_calls.load(Ordering::SeqCst), 2);
    }
}
