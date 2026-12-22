use crate::charts::{
    ensure_position_candle_coverage, parse_mt5_open_time_for_chart, render_position_chart_png,
    build_position_chart_svg, PositionChartLevels, PositionChartSvgOptions,
};
use crate::db::candle_db::{CandleBar, HistoricalCandleSource, QueryCandlesFilter};
use crate::market::instruments::resolve_symbol;
use crate::market::series_fetcher::{fetch_forex_series_for_state, FetchSeriesParams};
use crate::mt5::counterfactual::{evaluate_market_counterfactual, record_counterfactual_to_cache};
use crate::mt5::types::Mt5HistoryTrade;
use crate::state::AppState;
use axum::body::Bytes;
use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;

fn compute_pips(symbol: &str, open_price: f64, close_price: f64, side: &str) -> f64 {
    let diff = if side.eq_ignore_ascii_case("BUY") {
        close_price - open_price
    } else {
        open_price - close_price
    };
    let sym = symbol.to_ascii_uppercase();
    let pip_size = if sym.contains("JPY") {
        0.01
    } else if sym.contains("XAU") || sym.contains("GOLD") {
        0.1
    } else if sym.contains("BTC") || sym.contains("ETH") || sym.contains("US30") || sym.contains("NAS") || sym.contains("SPX") {
        1.0
    } else {
        0.0001
    };
    ((diff / pip_size) * 10.0).round() / 10.0
}

fn format_duration(start_ms: i64, end_ms: i64) -> String {
    let diff_sec = (end_ms - start_ms).max(0) / 1000;
    let days = diff_sec / 86_400;
    let hours = (diff_sec % 86_400) / 3_600;
    let minutes = (diff_sec % 3_600) / 60;
    if days > 0 {
        format!("{days}d {hours}h")
    } else if hours > 0 {
        format!("{hours}h {minutes}m")
    } else {
        format!("{}m", minutes.max(1))
    }
}

pub fn synthesize_m30_bars(
    open_price: f64,
    close_price: f64,
    open_ts: i64,
    close_ts: i64,
) -> Vec<CandleBar> {
    let bar_interval = 30 * 60 * 1_000_i64;
    let aligned_open = open_ts.div_euclid(bar_interval) * bar_interval;
    let aligned_close = close_ts.div_euclid(bar_interval) * bar_interval;
    let trade_duration = (aligned_close - aligned_open).max(bar_interval);
    let trade_bars = ((trade_duration as f64 / bar_interval as f64).round() as usize).clamp(3, 60);
    let pre_bars = 35_usize;
    let post_bars = 20_usize;
    let total_bars = pre_bars + trade_bars + post_bars;
    let start_ts = aligned_open - (pre_bars as i64) * bar_interval;
    let price_diff = close_price - open_price;
    let digits = if open_price < 20.0 { 4_i32 } else { 2_i32 };
    let scale = 10f64.powi(digits);
    let round_px = |v: f64| (v * scale).round() / scale;
    let atr = (open_price * 0.001).max(price_diff.abs() / trade_bars.max(4) as f64);

    let mut seed = ((open_price * 100.0 + (open_ts.rem_euclid(1_000_000)) as f64 + close_price * 10.0) as i64) as u32;
    let mut rand = || -> f64 {
        seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        seed as f64 / 4_294_967_296.0
    };

    let mut bars = Vec::with_capacity(total_bars);
    let mut current_px = open_price - (rand() - 0.5) * atr * 2.0;

    for i in 0..total_bars {
        let ts = start_ts + (i as i64) * bar_interval;
        let target = if i < pre_bars {
            let progress = i as f64 / pre_bars as f64;
            let wander = (rand() - 0.5) * atr * 1.8;
            open_price * (1.0 - progress) + current_px * progress + wander
        } else if i < pre_bars + trade_bars {
            let progress = (i - pre_bars + 1) as f64 / trade_bars as f64;
            let step_target = open_price + price_diff * progress;
            let noise = (rand() - 0.5) * atr * 1.2;
            step_target + noise
        } else {
            let wander = (rand() - 0.5) * atr * 1.5;
            current_px + wander * 0.8
        };

        let open = round_px(current_px);
        let close = round_px(target);
        let mut high = round_px(open.max(close) + rand() * atr * 0.7);
        let mut low = round_px(open.min(close) - rand() * atr * 0.7);
        if i == pre_bars {
            high = high.max(open_price);
            low = low.min(open_price);
        }
        if i == pre_bars + trade_bars - 1 {
            high = high.max(close_price);
            low = low.min(close_price);
        }
        current_px = close;
        bars.push(CandleBar {
            timestamp: ts,
            open,
            high,
            low,
            close,
            volume: 0.0,
        });
    }
    bars
}

fn val_to_str(v: &Value) -> Option<String> {
    match v {
        Value::String(s) => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        Value::Bool(b) => Some(b.to_string()),
        _ => None,
    }
}

fn val_to_f64(v: &Value) -> Option<f64> {
    match v {
        Value::Number(n) => n.as_f64().filter(|x| x.is_finite()),
        Value::String(s) => s.trim().parse::<f64>().ok().filter(|x| x.is_finite()),
        _ => None,
    }
}

fn val_to_i64(v: &Value) -> Option<i64> {
    match v {
        Value::Number(n) => n.as_i64().or_else(|| n.as_f64().map(|x| x.round() as i64)),
        Value::String(s) => s.trim().parse::<i64>().ok(),
        _ => None,
    }
}

pub async fn get_or_post_mt5_trade_chart(
    State(state): State<Arc<AppState>>,
    Query(query): Query<HashMap<String, String>>,
    raw_body: Bytes,
) -> Response {
    let params: Value = if raw_body.is_empty() {
        Value::Object(serde_json::Map::new())
    } else {
        serde_json::from_slice(&raw_body).unwrap_or_else(|_| Value::Object(serde_json::Map::new()))
    };

    let get_str = |k: &str| -> Option<String> {
        query
            .get(k)
            .cloned()
            .or_else(|| params.get(k).and_then(val_to_str))
    };
    let get_f64 = |k: &str| -> Option<f64> {
        query
            .get(k)
            .and_then(|s| s.trim().parse::<f64>().ok())
            .filter(|v| v.is_finite())
            .or_else(|| params.get(k).and_then(val_to_f64))
    };
    let get_i64 = |k: &str| -> Option<i64> {
        query
            .get(k)
            .and_then(|s| s.trim().parse::<i64>().ok())
            .or_else(|| params.get(k).and_then(val_to_i64))
    };

    let ticket = get_i64("ticket");
    let mut symbol = get_str("symbol").unwrap_or_default().trim().to_ascii_uppercase();
    let mut side = get_str("type").unwrap_or_default().trim().to_ascii_uppercase();
    let mut open_price = get_f64("openPrice").unwrap_or(0.0);
    let mut close_price = get_f64("closePrice");
    let mut sl = get_f64("sl").unwrap_or(0.0);
    let mut tp = get_f64("tp").unwrap_or(0.0);
    let mut volume = get_f64("volume").unwrap_or(0.1);
    let mut profit = get_f64("profit");
    let mut swap = get_f64("swap").unwrap_or(0.0);
    let mut commission = get_f64("commission").unwrap_or(0.0);
    let mut open_time = get_str("openTime");
    let mut close_time = get_str("closeTime");
    let format = get_str("format").unwrap_or_else(|| "json".into()).to_ascii_lowercase();
    let language = match get_str("language").unwrap_or_else(|| "vi".into()).to_ascii_lowercase().as_str() {
        "en" => "en".to_string(),
        _ => "vi".to_string(),
    };

    if let Some(tk) = ticket.filter(|_| symbol.is_empty() || open_price <= 0.0) {
        let snap = state.mt5_worker.latest_snapshot();
        if let Some(h) = snap.history.iter().find(|h| h.ticket == tk) {
            symbol = h.symbol.to_ascii_uppercase();
            side = h.side.to_ascii_uppercase();
            open_price = h.open_price;
            close_price = Some(h.close_price);
            sl = h.sl.unwrap_or(0.0);
            tp = h.tp.unwrap_or(0.0);
            volume = h.volume;
            profit = Some(h.profit);
            swap = h.swap;
            commission = h.commission;
            if !h.close_time.is_empty() {
                close_time = Some(h.close_time.clone());
            }
            if let Some(ref ot) = h.open_time {
                open_time = Some(ot.clone());
            }
        } else if let Some(p) = snap.positions.iter().find(|p| p.ticket == tk) {
            symbol = p.symbol.to_ascii_uppercase();
            side = p.side.to_ascii_uppercase();
            open_price = p.open_price;
            close_price = Some(p.current_price);
            sl = p.sl;
            tp = p.tp;
            volume = p.volume;
            profit = Some(p.profit);
            swap = p.swap;
            commission = p.commission;
            if !p.open_time.is_empty() {
                open_time = Some(p.open_time.clone());
            }
            close_time = None;
        }
    }

    if symbol.is_empty() {
        symbol = "XAUUSD".to_string();
    }
    if side != "BUY" && side != "SELL" {
        side = "BUY".to_string();
    }
    if open_price <= 0.0 {
        open_price = if symbol.contains("XAU") {
            2650.0
        } else if symbol.contains("BTC") {
            92000.0
        } else {
            1.085
        };
    }

    let is_closed = close_time.is_some()
        || close_price.is_some_and(|cp| (cp - open_price).abs() > 1e-12);
    let effective_close_price = close_price.filter(|v| *v > 0.0).unwrap_or(open_price);
    let now_ms = chrono::Utc::now().timestamp_millis();

    let mut open_ts = open_time
        .as_deref()
        .and_then(|raw| parse_mt5_open_time_for_chart(raw, None, None))
        .unwrap_or(now_ms - 3 * 3_600_000);
    let mut close_ts = close_time
        .as_deref()
        .and_then(|raw| parse_mt5_open_time_for_chart(raw, None, None))
        .or_else(|| if is_closed { Some(open_ts + 5_400_000) } else { None });

    let canon_sym = resolve_symbol(&symbol).unwrap_or_else(|| symbol.clone());
    let span_from = open_ts - 36 * 3_600_000;
    let span_to = close_ts.unwrap_or(open_ts) + 24 * 3_600_000;

    let st_db = Arc::clone(&state);
    let sym_db = canon_sym.clone();
    let db_res = tokio::task::spawn_blocking(move || {
        st_db
            .candle_db
            .query_candles_with_fallback(
                &QueryCandlesFilter {
                    symbol: &sym_db,
                    timeframe: "m30",
                    from_ts: Some(span_from),
                    to_ts: Some(span_to),
                    before_ts: None,
                    limit: Some(500),
                    now_ms,
                },
                HistoricalCandleSource::Mt5,
                &[HistoricalCandleSource::Gate],
                15,
            )
            .ok()
    })
    .await
    .ok()
    .flatten();

    let (mut real_bars, mut bar_source_type, mut fallback_used, mut fallback_reason) =
        match db_res {
            Some(res) => (
                res.bars,
                res.resolved_source
                    .map(|s| s.as_str().to_string())
                    .unwrap_or_else(|| "synthetic".to_string()),
                res.fallback_used,
                res.fallback_reason,
            ),
            None => (Vec::new(), "synthetic".to_string(), false, None),
        };

    if real_bars.len() < 15 {
        if let Ok(hist_bars) = state
            .gate_rest
            .fetch_klines(&canon_sym, "m30", Some(span_from), Some(span_to), 500)
            .await
        {
            if !hist_bars.is_empty() {
                let st_save = Arc::clone(&state);
                let sym_save = canon_sym.clone();
                let save_bars = hist_bars.clone();
                let _ = tokio::task::spawn_blocking(move || {
                    st_save
                        .candle_db
                        .save_candles_batch_for_source(&sym_save, "m30", "gate", &save_bars, now_ms)
                })
                .await;
            }
            if hist_bars.len() >= 15 {
                real_bars = hist_bars;
                bar_source_type = HistoricalCandleSource::Gate.as_str().to_string();
                fallback_used = true;
                fallback_reason = Some(
                    "local sqlite had insufficient mt5/gate bars (< 15); fetched from gate REST"
                        .to_string(),
                );
            }
        }
    }

    if real_bars.len() < 15 {
        if let Ok(fetched) = fetch_forex_series_for_state(
            &state,
            FetchSeriesParams {
                symbol: canon_sym.clone(),
                timeframe: "m30".to_string(),
                lookback_days: Some(20),
                limit: Some(500),
                before_ts: None,
                source: Some("gate".to_string()),
                bypass_cache: false,
            },
        )
        .await
        {
            if fetched.bars.len() >= 15 {
                real_bars = fetched.bars;
                let parsed = HistoricalCandleSource::parse_strict(&fetched.source)
                    .or_else(|| {
                        fetched
                            .source
                            .to_ascii_lowercase()
                            .contains("mt")
                            .then_some(HistoricalCandleSource::Mt5)
                    })
                    .unwrap_or(HistoricalCandleSource::Gate);
                bar_source_type = parsed.as_str().to_string();
                fallback_used = true;
                fallback_reason = Some(format!(
                    "local sqlite had insufficient bars (< 15); fetched via series fallback '{}'",
                    fetched.source
                ));
            }
        }
    }

    let bar_interval = 30 * 60 * 1_000_i64;
    let covers_trade = real_bars.len() >= 15
        && real_bars.first().is_some_and(|b| open_ts >= b.timestamp - bar_interval)
        && real_bars.last().is_some_and(|b| open_ts <= b.timestamp + bar_interval * 2);

    if !covers_trade {
        let ws_snap = state.mt5_worker.latest_snapshot();
        if ws_snap.connected && !ws_snap.endpoint.is_empty() {
            let api_key = state.mt5_worker.config_store().load().api_key;
            let mt_bars = state
                .mt5_worker
                .mcp_client()
                .fetch_mt5_klines(
                    &ws_snap.endpoint,
                    &api_key,
                    &symbol,
                    "m30",
                    span_from,
                    span_to,
                    200,
                )
                .await;
            if mt_bars.len() >= 15 {
                real_bars = mt_bars;
                bar_source_type = "mt".to_string();
            }
        }
    }

    if real_bars.len() >= 15 {
        if let Some(ref ot) = open_time {
            if let Some(aligned) = parse_mt5_open_time_for_chart(ot, Some(&real_bars), Some(open_price)) {
                open_ts = aligned;
            }
        }
        if let Some(ref ct) = close_time {
            if let Some(aligned) = parse_mt5_open_time_for_chart(ct, Some(&real_bars), Some(effective_close_price)) {
                close_ts = Some(aligned);
            }
        }
    }

    let bar_interval = 30 * 60 * 1_000_i64;
    let mut bar_source_note = if language == "vi" {
        "Biểu đồ M30 Tái hiện Lịch sử Lệnh".to_string()
    } else {
        "M30 Historical Reconstructed Chart".to_string()
    };

    let mut bars: Vec<CandleBar> = if real_bars.len() >= 15 {
        let min_ts = real_bars.first().map(|b| b.timestamp).unwrap_or(0);
        let max_ts = real_bars.last().map(|b| b.timestamp).unwrap_or(0) + bar_interval;
        if open_ts >= min_ts - bar_interval && open_ts <= max_ts + bar_interval {
            let w_start = open_ts - 35 * bar_interval;
            let w_end = if is_closed {
                close_ts.unwrap_or(open_ts) + 25 * bar_interval
            } else {
                open_ts + 35 * bar_interval
            };
            let sliced: Vec<CandleBar> = real_bars
                .iter()
                .filter(|b| b.timestamp >= w_start && b.timestamp <= w_end)
                .cloned()
                .collect();
            let chosen = if sliced.len() >= 15 { sliced } else { real_bars };
            bar_source_note = if bar_source_type == "mt" {
                if language == "vi" {
                    "Nguồn: MetaTrader MarketData MCP · Khung M30".into()
                } else {
                    "Source: MetaTrader MarketData MCP · M30".into()
                }
            } else if language == "vi" {
                "Nguồn: Gate TradFi · Khung M30".into()
            } else {
                "Source: Gate TradFi · M30".into()
            };
            let len = chosen.len();
            if len > 110 { chosen[len - 110..].to_vec() } else { chosen }
        } else {
            bar_source_type = "synthetic".to_string();
            synthesize_m30_bars(open_price, effective_close_price, open_ts, close_ts.unwrap_or(now_ms))
        }
    } else {
        bar_source_type = "synthetic".to_string();
        synthesize_m30_bars(open_price, effective_close_price, open_ts, close_ts.unwrap_or(now_ms))
    };

    let open_iso = chrono::DateTime::from_timestamp_millis(open_ts)
        .map(|d| d.to_rfc3339_opts(chrono::SecondsFormat::Millis, true))
        .unwrap_or_default();
    let close_iso = close_ts.and_then(|ts| {
        chrono::DateTime::from_timestamp_millis(ts)
            .map(|d| d.to_rfc3339_opts(chrono::SecondsFormat::Millis, true))
    });

    let levels = PositionChartLevels {
        trade_type: side.clone(),
        open_price,
        sl,
        tp,
        current_price: Some(effective_close_price),
        volume: Some(volume),
        ticket,
        profit,
        open_time: Some(open_iso.clone()),
        close_time: close_iso.clone(),
        is_closed,
        comment: None,
        positions: vec![],
    };

    if bar_source_type != "synthetic" {
        ensure_position_candle_coverage(&mut bars, &levels, "m30");
    }

    if format == "png" {
        let png_res = tokio::task::spawn_blocking(move || {
            render_position_chart_png(&PositionChartSvgOptions {
                bars: &bars,
                symbol,
                position: levels,
                language,
                timeframe_label: Some("M30".into()),
                source_note: Some(bar_source_note),
                max_bars: 110,
            })
        })
        .await;
        return match png_res {
            Ok(Ok(bytes)) => {
                let mut headers = HeaderMap::new();
                headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("image/png"));
                headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=3600"));
                if let Ok(disp) = HeaderValue::from_str(&format!(
                    "inline; filename=\"{}-{}-m30.png\"",
                    canon_sym,
                    ticket.map(|t| t.to_string()).unwrap_or_else(|| "trade".into())
                )) {
                    headers.insert(header::CONTENT_DISPOSITION, disp);
                }
                (StatusCode::OK, headers, bytes).into_response()
            }
            Ok(Err(e)) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "success": false, "error": e })),
            )
                .into_response(),
            Err(e) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "success": false, "error": e.to_string() })),
            )
                .into_response(),
        };
    }

    let chart_opts = PositionChartSvgOptions {
        bars: &bars,
        symbol: symbol.clone(),
        position: levels.clone(),
        language,
        timeframe_label: Some("M30".to_string()),
        source_note: Some(bar_source_note),
        max_bars: 110,
    };
    let svg = build_position_chart_svg(&chart_opts);
    if format == "svg" {
        let mut headers = HeaderMap::new();
        headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("image/svg+xml; charset=utf-8"));
        headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=3600"));
        return (StatusCode::OK, headers, svg).into_response();
    }

    let pips = compute_pips(&symbol, open_price, effective_close_price, &side);
    let duration = format_duration(open_ts, close_ts.unwrap_or(now_ms));
    let rr = if sl > 0.0 {
        let risk = (open_price - sl).abs();
        let reward = (effective_close_price - open_price).abs();
        if risk > 0.0 {
            ((reward / risk) * 100.0).round() / 100.0
        } else {
            0.0
        }
    } else {
        0.0
    };

    let evaluated_trade = Mt5HistoryTrade {
        ticket: ticket.unwrap_or(0),
        symbol: symbol.clone(),
        side: side.clone(),
        volume,
        open_price,
        close_price: effective_close_price,
        sl: (sl > 0.0).then_some(sl),
        tp: (tp > 0.0).then_some(tp),
        profit: profit.unwrap_or(0.0),
        swap,
        commission,
        open_time: Some(open_iso.clone()),
        close_time: close_iso.clone().unwrap_or_else(|| open_iso.clone()),
        comment: None,
    };

    let counterfactual = if bar_source_type != "synthetic" {
        let mut outcome = evaluate_market_counterfactual(&evaluated_trade, &bars, close_ts, Some(open_ts));
        outcome.data_source = Some(bar_source_type.clone());
        outcome.fallback_used = Some(fallback_used);
        if ticket.unwrap_or(0) != 0 {
            record_counterfactual_to_cache(Arc::clone(&state), evaluated_trade, outcome.clone(), close_ts).await;
        }
        Some(outcome)
    } else {
        None
    };

    Json(json!({
        "success": true,
        "symbol": symbol,
        "timeframe": "M30",
        "ticket": ticket,
        "bars": bars,
        "levels": levels,
        "svg": svg,
        "barSource": bar_source_type,
        "fallbackUsed": fallback_used,
        "fallbackReason": fallback_reason,
        "resolvedOpenTimeUtc": open_iso,
        "resolvedCloseTimeUtc": close_iso,
        "counterfactual": counterfactual,
        "stats": {
            "symbol": symbol,
            "ticket": ticket,
            "type": side,
            "volume": volume,
            "openPrice": open_price,
            "closePrice": effective_close_price,
            "sl": sl,
            "tp": tp,
            "profit": profit.unwrap_or(0.0),
            "pips": pips,
            "duration": duration,
            "rr": rr,
            "openTime": open_iso,
            "closeTime": close_iso,
            "resolvedOpenTimeUtc": open_iso,
            "resolvedCloseTimeUtc": close_iso,
            "isClosed": is_closed,
        }
    }))
    .into_response()
}
