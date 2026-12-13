use crate::charts::{
    build_demo_position, render_growth_chart_png, render_position_chart_png, PositionChartLevels,
    PositionChartSvgOptions,
};
use crate::db::candle_db::CandleBar;
use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::market::instruments::resolve_symbol;
use crate::market::series_fetcher::{fetch_forex_series, FetchSeriesParams};
use crate::mt5::types::Mt5Position;
use crate::routes::mt5_trade_chart::synthesize_m30_bars;
use crate::state::AppState;
use crate::telegram::{
    format_account_snapshot_growth_message, format_grouped_position_status_chart_message,
    format_open_positions_summary_message, format_position_status_chart_message,
    format_test_message, format_trade_opened_message, get_live_worker_account_or_poll,
    mock_demo_account, mock_demo_history, mock_demo_positions, pack_mt5_history_to_overview_raw,
    resolve_telegram_route_params, send_telegram_message_to_all, send_telegram_photo_to_all,
};
use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::sync::Arc;
use std::time::Duration;

fn guard_tg(headers: &HeaderMap, peer: OptionalPeerIp) -> Result<(), Response> {
    let auth = verify_lan_access_req(headers, peer.0);
    if !auth.authorized {
        return Err(forbidden_response(Some(
            "Thao tác Telegram yêu cầu localhost hoặc LAN PIN.",
        )));
    }
    Ok(())
}

fn parse_body(raw: &Bytes) -> Value {
    if raw.is_empty() {
        json!({})
    } else {
        serde_json::from_slice(raw).unwrap_or_else(|_| json!({}))
    }
}

async fn fetch_bars_for_symbol_chart(
    state: &Arc<AppState>,
    symbol: &str,
    fallback_px: f64,
) -> (Vec<CandleBar>, String) {
    let canon = resolve_symbol(symbol).unwrap_or_else(|| symbol.to_ascii_uppercase());
    if let Ok(fetched) = fetch_forex_series(
        &state.forex_cache,
        &state.candle_db,
        &state.gate_rest,
        FetchSeriesParams {
            symbol: canon,
            timeframe: "m30".into(),
            lookback_days: Some(14),
            limit: Some(150),
            before_ts: None,
            source: Some("gate".into()),
            bypass_cache: false,
        },
    )
    .await
    {
        if fetched.bars.len() >= 15 {
            return (fetched.bars, "Gate TradFi · M30".into());
        }
    }
    let now_ms = chrono::Utc::now().timestamp_millis();
    (
        synthesize_m30_bars(fallback_px, fallback_px * 1.001, now_ms - 5_400_000, now_ms),
        "M30 Synthetic Preview".into(),
    )
}

pub async fn post_telegram_test(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if let Err(r) = guard_tg(&headers, peer) {
        return r;
    }
    let body = parse_body(&raw_body);
    let (config, chat_ids) = match resolve_telegram_route_params(&state, &body) {
        Ok(v) => v,
        Err(r) => return r,
    };
    let text = format_test_message(&config);
    let res = send_telegram_message_to_all(&state, &config.bot_token, &chat_ids, &text, None).await;
    if !res.success {
        let msg = if res.errors.is_empty() {
            "Failed to send test Telegram message".into()
        } else {
            res.errors.join("; ")
        };
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "TELEGRAM_SEND_FAILED", &msg);
    }
    Json(json!({
        "ok": true,
        "success": true,
        "message": format!("Test message sent to {} channel(s) successfully!", chat_ids.len())
    }))
    .into_response()
}

pub async fn post_telegram_test_chart(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if let Err(r) = guard_tg(&headers, peer) {
        return r;
    }
    let body = parse_body(&raw_body);
    let (config, chat_ids) = match resolve_telegram_route_params(&state, &body) {
        Ok(v) => v,
        Err(r) => return r,
    };
    let symbol = body["symbol"]
        .as_str()
        .unwrap_or("XAUUSD")
        .trim()
        .to_ascii_uppercase();
    let trade_type = if body["type"].as_str() == Some("SELL") {
        "SELL"
    } else {
        "BUY"
    };
    let fallback_anchor = body["openPrice"]
        .as_f64()
        .filter(|v| *v > 0.0)
        .unwrap_or_else(|| if symbol.contains("XAU") { 2650.0 } else if symbol.contains("BTC") { 92_000.0 } else { 1.085 });

    let (bars, source_note) = fetch_bars_for_symbol_chart(&state, &symbol, fallback_anchor).await;
    let anchor = body["openPrice"]
        .as_f64()
        .filter(|v| *v > 0.0)
        .or_else(|| bars.last().map(|b| b.close))
        .unwrap_or(fallback_anchor);

    let demo = build_demo_position(
        &symbol,
        anchor,
        trade_type,
        body["volume"].as_f64(),
        body["openPrice"].as_f64(),
        body["sl"].as_f64(),
        body["tp"].as_f64(),
        1_000_001,
    );
    let lang = config.language.clone().unwrap_or_else(|| "vi".into());
    let sym_c = symbol.clone();
    let demo_c = demo.clone();
    let png = match tokio::task::spawn_blocking(move || {
        render_position_chart_png(&PositionChartSvgOptions {
            bars: &bars,
            symbol: sym_c,
            position: demo_c,
            language: lang,
            timeframe_label: Some("M30".into()),
            source_note: Some(source_note),
            max_bars: 110,
        })
    })
    .await
    {
        Ok(Ok(bytes)) => bytes,
        Ok(Err(e)) => return api_error(StatusCode::INTERNAL_SERVER_ERROR, "RENDER_FAILED", &e),
        Err(e) => return api_error(StatusCode::INTERNAL_SERVER_ERROR, "TASK_ERR", &e.to_string()),
    };

    let demo_pos = Mt5Position {
        ticket: demo.ticket.unwrap_or(0),
        symbol: symbol.clone(),
        side: demo.trade_type.clone(),
        volume: demo.volume.unwrap_or(0.1),
        open_price: demo.open_price,
        current_price: demo.current_price.unwrap_or(demo.open_price),
        sl: demo.sl,
        tp: demo.tp,
        profit: demo.profit.unwrap_or(0.0),
        swap: 0.0,
        commission: 0.0,
        open_time: chrono::Utc::now().to_rfc3339(),
        comment: Some("DEMO".into()),
    };
    let caption = format_trade_opened_message(&config, &demo_pos);
    let res = send_telegram_photo_to_all(&state, &config.bot_token, &chat_ids, &png, Some(&caption), None).await;
    if !res.success {
        let msg = if res.errors.is_empty() {
            "Failed to send demo chart photo".into()
        } else {
            res.errors.join("; ")
        };
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "TELEGRAM_SEND_FAILED", &msg);
    }
    let pairs: Vec<(String, i64)> = res.message_id_map.into_iter().collect();
    Json(json!({
        "ok": true,
        "success": true,
        "message": format!("Đã gửi ảnh chart demo {symbol} (BUY/SELL demo) tới {} kênh Telegram!", chat_ids.len()),
        "symbol": symbol,
        "messageIdMap": pairs
    }))
    .into_response()
}

pub async fn post_telegram_send_positions(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if let Err(r) = guard_tg(&headers, peer) {
        return r;
    }
    let body = parse_body(&raw_body);
    let (config, chat_ids) = match resolve_telegram_route_params(&state, &body) {
        Ok(v) => v,
        Err(r) => return r,
    };
    let (account, positions, _) = match get_live_worker_account_or_poll(&state.mt5_worker, &config).await {
        Ok(v) => v,
        Err(r) => return r,
    };
    let msg = format_open_positions_summary_message(&config, &account, &positions);
    let res = send_telegram_message_to_all(&state, &config.bot_token, &chat_ids, &msg, None).await;
    if !res.success {
        let err_msg = if res.errors.is_empty() {
            "Failed to send open positions summary".into()
        } else {
            res.errors.join("; ")
        };
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "TELEGRAM_SEND_FAILED", &err_msg);
    }
    Json(json!({
        "ok": true,
        "success": true,
        "message": format!("Open positions summary sent to {} channel(s)!", chat_ids.len())
    }))
    .into_response()
}

pub async fn post_telegram_send_direct_positions(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if let Err(r) = guard_tg(&headers, peer) {
        return r;
    }
    let body = parse_body(&raw_body);
    let (config, chat_ids) = match resolve_telegram_route_params(&state, &body) {
        Ok(v) => v,
        Err(r) => return r,
    };
    let (account, positions, _) = match get_live_worker_account_or_poll(&state.mt5_worker, &config).await {
        Ok(v) => v,
        Err(r) => return r,
    };
    if positions.is_empty() {
        return Json(json!({
            "ok": true,
            "success": true,
            "message": if config.language.as_deref() == Some("en") { "No open positions available to push." } else { "Không có vị thế nào đang mở để đẩy thông báo." }
        }))
        .into_response();
    }

    let mut success_count = 0_usize;
    let mut errors = Vec::new();
    for (idx, pos) in positions.iter().enumerate() {
        if idx > 0 {
            tokio::time::sleep(Duration::from_millis(1200)).await;
        }
        let same_sym: Vec<Mt5Position> = positions.iter().filter(|p| p.symbol == pos.symbol).cloned().collect();
        let msg = format_position_status_chart_message(
            &config,
            pos,
            Some(idx + 1),
            Some(positions.len()),
            Some(&account),
            Some(&same_sym),
            Some(&positions),
        );
        let res = send_telegram_message_to_all(&state, &config.bot_token, &chat_ids, &msg, Some(pos.ticket)).await;
        if res.success {
            success_count += 1;
        } else if !res.errors.is_empty() {
            errors.push(format!("Ticket #{}: {}", pos.ticket, res.errors.join("; ")));
        }
    }
    if success_count == 0 && !errors.is_empty() {
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "TELEGRAM_SEND_FAILED", &errors.join(" | "));
    }
    Json(json!({
        "ok": true,
        "success": true,
        "message": format!("Direct trade alerts pushed for {success_count}/{} position(s) to {} Telegram channel(s)!", positions.len(), chat_ids.len())
    }))
    .into_response()
}

pub async fn post_telegram_send_position_charts(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if let Err(r) = guard_tg(&headers, peer) {
        return r;
    }
    let body = parse_body(&raw_body);
    let (config, chat_ids) = match resolve_telegram_route_params(&state, &body) {
        Ok(v) => v,
        Err(r) => return r,
    };
    let is_demo = body.get("demo").and_then(|v| v.as_bool()) == Some(true);
    let (account, positions) = if is_demo {
        let mut anchored = Vec::new();
        for p in mock_demo_positions() {
            let canon = resolve_symbol(&p.symbol).unwrap_or_else(|| p.symbol.to_ascii_uppercase());
            let live_close = fetch_forex_series(
                &state.forex_cache,
                &state.candle_db,
                &state.gate_rest,
                FetchSeriesParams {
                    symbol: canon,
                    timeframe: "m30".into(),
                    lookback_days: Some(14),
                    limit: Some(150),
                    before_ts: None,
                    source: Some("gate".into()),
                    bypass_cache: false,
                },
            )
            .await
            .ok()
            .filter(|d| d.bars.len() >= 15)
            .and_then(|d| d.bars.last().map(|b| b.close))
            .filter(|c| c.is_finite() && *c > 0.0);

            if let Some(last) = live_close {
                let d = build_demo_position(&p.symbol, last, &p.side, Some(p.volume), None, None, None, p.ticket);
                anchored.push(Mt5Position {
                    ticket: d.ticket.unwrap_or(p.ticket),
                    symbol: p.symbol,
                    side: d.trade_type,
                    volume: d.volume.unwrap_or(p.volume),
                    open_price: d.open_price,
                    current_price: d.current_price.unwrap_or(last),
                    sl: d.sl,
                    tp: d.tp,
                    profit: d.profit.unwrap_or(0.0),
                    swap: 0.0,
                    commission: 0.0,
                    open_time: p.open_time,
                    comment: p.comment,
                });
            } else {
                anchored.push(p);
            }
        }
        let mut acc = mock_demo_account();
        let float_sum: f64 = anchored.iter().map(|p| p.profit).sum();
        acc.floating_profit = float_sum;
        acc.equity = acc.balance + float_sum;
        (acc, anchored)
    } else {
        let (acc, pos, _) = match get_live_worker_account_or_poll(&state.mt5_worker, &config).await {
            Ok(v) => v,
            Err(r) => return r,
        };
        (acc, pos)
    };
    if positions.is_empty() {
        return Json(json!({
            "ok": true,
            "success": true,
            "message": if config.language.as_deref() == Some("en") { "No open positions available to chart." } else { "Hiện tại không có vị thế MT5 nào đang mở để vẽ chart." },
            "sent": 0,
            "skipped": 0
        }))
        .into_response();
    }

    let mut groups: BTreeMap<String, Vec<Mt5Position>> = BTreeMap::new();
    for p in &positions {
        groups.entry(p.symbol.clone()).or_default().push(p.clone());
    }
    let total_groups = groups.len();
    let lang = config.language.clone().unwrap_or_else(|| "vi".into());
    let mut sent = 0_usize;
    let mut skipped = 0_usize;
    let mut errors = Vec::new();

    for (g_idx, (symbol, sym_pos)) in groups.into_iter().enumerate() {
        let valid: Vec<Mt5Position> = sym_pos.iter().filter(|p| p.open_price > 0.0).cloned().collect();
        if valid.is_empty() {
            skipped += sym_pos.len();
            continue;
        }
        let anchor = valid[0].open_price;
        let (bars, src_note) = fetch_bars_for_symbol_chart(&state, &symbol, anchor).await;
        let sub_levels: Vec<PositionChartLevels> = valid
            .iter()
            .map(|p| PositionChartLevels {
                trade_type: p.side.clone(),
                open_price: p.open_price,
                sl: p.sl,
                tp: p.tp,
                current_price: Some(p.current_price),
                volume: Some(p.volume),
                ticket: Some(p.ticket),
                profit: Some(p.profit),
                open_time: Some(p.open_time.clone()),
                close_time: None,
                is_closed: false,
                comment: p.comment.clone(),
                positions: vec![],
            })
            .collect();
        let main_lvl = PositionChartLevels {
            positions: if sub_levels.len() > 1 { sub_levels.clone() } else { vec![] },
            ..sub_levels[0].clone()
        };
        let sym_c = symbol.clone();
        let lang_c = lang.clone();
        let png_res = tokio::task::spawn_blocking(move || {
            render_position_chart_png(&PositionChartSvgOptions {
                bars: &bars,
                symbol: sym_c,
                position: main_lvl,
                language: lang_c,
                timeframe_label: Some("M30".into()),
                source_note: Some(src_note),
                max_bars: 110,
            })
        })
        .await;
        let Ok(Ok(png)) = png_res else {
            skipped += valid.len();
            continue;
        };
        let caption = format_grouped_position_status_chart_message(
            &config,
            &symbol,
            &valid,
            Some(g_idx + 1),
            Some(total_groups),
            Some(&account),
            Some(&positions),
        );
        let res = send_telegram_photo_to_all(&state, &config.bot_token, &chat_ids, &png, Some(&caption), Some(valid[0].ticket)).await;
        if res.success {
            sent += valid.len();
        } else {
            skipped += valid.len();
            if !res.errors.is_empty() {
                errors.push(format!("{symbol}: {}", res.errors.join("; ")));
            }
        }
        if g_idx + 1 < total_groups {
            tokio::time::sleep(Duration::from_millis(600)).await;
        }
    }
    if sent == 0 && !errors.is_empty() {
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "TELEGRAM_SEND_FAILED", &errors.join(" | "));
    }
    Json(json!({
        "ok": true,
        "success": true,
        "sent": sent,
        "skipped": skipped,
        "message": format!("Sent charts for {sent} position(s) across {total_groups} group(s) (skipped {skipped}).")
    }))
    .into_response()
}

pub async fn post_telegram_send_account_growth(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    peer: OptionalPeerIp,
    raw_body: Bytes,
) -> Response {
    if let Err(r) = guard_tg(&headers, peer) {
        return r;
    }
    let body = parse_body(&raw_body);
    let (config, chat_ids) = match resolve_telegram_route_params(&state, &body) {
        Ok(v) => v,
        Err(r) => return r,
    };
    let is_demo = body.get("demo").and_then(|v| v.as_bool()) == Some(true);
    let (account, positions, history) = if is_demo {
        (mock_demo_account(), mock_demo_positions(), mock_demo_history())
    } else {
        match get_live_worker_account_or_poll(&state.mt5_worker, &config).await {
            Ok(v) => v,
            Err(r) => return r,
        }
    };

    let overview = pack_mt5_history_to_overview_raw(&history, &account, &positions);
    let caption = format_account_snapshot_growth_message(&config, &account, overview.as_ref(), &positions, &history);
    let login_s = account.login.to_string();
    let broker_s = account.broker.clone();
    let eq_pts: Vec<f64> = overview
        .as_ref()
        .map(|ov| ov.cumulative_points.iter().map(|p| p.cumulative_pnl).collect())
        .filter(|v: &Vec<f64>| !v.is_empty())
        .unwrap_or_else(|| vec![0.0]);
    let (net_pnl, wr, pf) = overview
        .as_ref()
        .map(|ov| (ov.net_pnl, ov.win_rate_percent, ov.profit_factor))
        .unwrap_or((0.0, 0.0, 1.0));
    let lang = config.language.clone().unwrap_or_else(|| "vi".into());
    let bal = account.balance;
    let eq = account.equity;

    let res = match tokio::task::spawn_blocking(move || {
        render_growth_chart_png(&login_s, &broker_s, bal, eq, net_pnl, wr, pf, &eq_pts, &lang)
    })
    .await
    {
        Ok(Ok(png)) => {
            send_telegram_photo_to_all(&state, &config.bot_token, &chat_ids, &png, Some(&caption), None).await
        }
        _ => send_telegram_message_to_all(&state, &config.bot_token, &chat_ids, &caption, None).await,
    };

    if !res.success {
        let msg = if res.errors.is_empty() {
            "Failed to send account growth chart photo".into()
        } else {
            res.errors.join("; ")
        };
        return api_error(StatusCode::INTERNAL_SERVER_ERROR, "TELEGRAM_SEND_FAILED", &msg);
    }
    Json(json!({
        "ok": true,
        "success": true,
        "message": if config.language.as_deref() == Some("en") {
            format!("Account snapshot & growth report sent to {} Telegram channel(s)!", chat_ids.len())
        } else {
            format!("Đã gửi báo cáo toàn diện & biểu đồ tăng trưởng tới {} kênh Telegram!", chat_ids.len())
        }
    }))
    .into_response()
}
