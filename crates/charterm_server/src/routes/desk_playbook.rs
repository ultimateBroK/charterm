use crate::db::candle_db::{CandleBar, QueryCandlesFilter};
use crate::db::signal_repo::{
    cancel_pending_signal_in_db, evaluate_live_signal_in_db, get_tracked_signal_by_id,
    list_tracked_signals, resolve_candles_for_signal_snapshot, sync_playbook_signal_lifecycle,
    update_signal_snapshot_in_db, ListTrackedSignalsFilter, SyncPlaybookSignalInput,
};
use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::market::calendar::{build_desk_calendar, CalendarEvent, CalendarFilterParams};
use crate::market::instruments::resolve_symbol;
use crate::market::pa_config::{currencies_for_pair, parse_exec_model};
use crate::market::playbook::{run_playbook_pipeline, PlaybookPipelineInput};
use crate::market::schedule::{is_crypto_symbol, normalize_timeframe, timeframe_ms, to_unix_millis};
use crate::market::series_fetcher::{fetch_forex_series_for_state, FetchSeriesParams};
use crate::market::signal_lifecycle::{
    compute_signal_r_multiples, is_terminal_status, LiveBarLike, TrackedSignalRecord,
};
use crate::market::signal_snapshot::{
    build_milestone_snapshot, from_compact_candle_tuples, merge_snapshot_into_bundle,
    ohlc_bars_to_trading_candles, parse_snapshot_bundle, parse_timestamp_any, resample_ohlc_bars,
    select_panoramic_timeframe, slice_panoramic_window, TradingCandle,
    SNAPSHOT_MAX_AUTO_BARS, SNAPSHOT_MAX_MANUAL_BARS, SNAPSHOT_MILESTONE_ORDER, SNAPSHOT_POST_BARS,
    SNAPSHOT_PRE_BARS,
};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::price_action::ExecModel;
use chrono::DateTime;
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap};
use std::sync::Arc;
use std::time::Duration;

const PLAYBOOK_CACHE_TTL_MS: i64 = 10_000;
const CALENDAR_COLD_BUDGET_MS: u64 = 400;

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    #[serde(alias = "htf")]
    pub htf_timeframe: Option<String>,
    #[serde(alias = "model")]
    pub execution_model: Option<String>,
    #[serde(alias = "balance")]
    pub account_balance: Option<f64>,
    #[serde(alias = "risk")]
    pub risk_percent: Option<f64>,
    pub mode: Option<String>,
    pub include_backtest: Option<String>,
    pub source: Option<String>,
    pub refresh: Option<String>,
    pub bypass_cache: Option<String>,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookSignalsQuery {
    pub action: Option<String>,
    pub id: Option<String>,
    pub timeframe: Option<String>,
    #[serde(alias = "tf")]
    pub tf_alias: Option<String>,
    pub milestone: Option<String>,
    pub symbol: Option<String>,
    pub symbols: Option<String>,
    pub setup: Option<String>,
    #[serde(alias = "model")]
    pub execution_model: Option<String>,
    pub source: Option<String>,
    pub status_group: Option<String>,
    pub status: Option<String>,
    pub limit: Option<usize>,
}

fn sanitize_playbook_symbols(raw: Option<&Vec<Value>>) -> Vec<String> {
    let mut out = Vec::new();
    if let Some(arr) = raw {
        for item in arr {
            if let Some(s) = item.as_str() {
                if let Some(sym) = resolve_symbol(s) {
                    if !out.contains(&sym) {
                        out.push(sym);
                    }
                }
            }
        }
    }
    if out.is_empty() {
        out.push("XAUUSD".to_string());
    }
    out
}

fn merge_bars_chronological(
    hist: Vec<CandleBar>,
    recent: Vec<CandleBar>,
    max_bars: usize,
) -> Vec<CandleBar> {
    let mut by_ts: BTreeMap<i64, CandleBar> = BTreeMap::new();
    for b in hist.into_iter().chain(recent) {
        if b.timestamp > 0 && b.close.is_finite() {
            by_ts.insert(b.timestamp, b);
        }
    }
    let mut out: Vec<CandleBar> = by_ts.into_values().collect();
    if out.len() > max_bars {
        out = out.split_off(out.len() - max_bars);
    }
    out
}

fn merge_trading_candles(base: Vec<TradingCandle>, extra: Vec<TradingCandle>) -> Vec<TradingCandle> {
    let mut by_time: BTreeMap<i64, TradingCandle> = BTreeMap::new();
    for c in base.into_iter().chain(extra) {
        if c.time > 0 && c.close.is_finite() {
            by_time.insert(c.time, c);
        }
    }
    by_time.into_values().collect()
}

async fn fetch_playbook_news_events(
    state: &AppState,
    currencies: &[String],
    bypass: bool,
) -> Vec<CalendarEvent> {
    let res = tokio::time::timeout(
        Duration::from_millis(CALENDAR_COLD_BUDGET_MS),
        build_desk_calendar(
            &state.http,
            &state.forex_cache,
            &state.calendar_stale,
            &state.calendar_endpoints,
            CalendarFilterParams {
                scope: Some("next_24h"),
                currencies,
                min_impact: Some("high"),
                limit: Some(60),
                preferred_source: Some("tradingview"),
                bypass_cache: bypass,
                week_offset: 0,
            },
        ),
    )
    .await;

    if let Ok(Ok(cal)) = res {
        return cal.events;
    }

    // Stale fallback (lock dropped immediately)
    let guard = state.calendar_stale.lock();
    guard
        .values()
        .max_by_key(|v| v.stored_at_ms)
        .map(|v| v.events.clone())
        .unwrap_or_default()
}

pub async fn get_desk_playbook(
    State(state): State<Arc<AppState>>,
    Query(q): Query<PlaybookQuery>,
) -> Response {
    let raw_sym = q.symbol.as_deref().unwrap_or("XAUUSD");
    let Some(symbol) = resolve_symbol(raw_sym) else {
        return api_error(
            StatusCode::BAD_REQUEST,
            "INVALID_SYMBOL",
            &format!("Unsupported symbol: {raw_sym}"),
        );
    };
    let tf = normalize_timeframe(q.timeframe.as_deref().unwrap_or("m5"));
    let htf = normalize_timeframe(q.htf_timeframe.as_deref().unwrap_or("h4"));
    let exec_model = parse_exec_model(q.execution_model.as_deref(), ExecModel::LimitCe);
    let model_str = match exec_model {
        ExecModel::Confirmation => "confirmation",
        ExecModel::Retest => "retest",
        ExecModel::LimitCe => "limit_ce",
    };
    let account_balance = q
        .account_balance
        .filter(|v| v.is_finite() && *v > 0.0)
        .unwrap_or(10_000.0);
    let risk_percent = q
        .risk_percent
        .filter(|v| v.is_finite() && *v > 0.0)
        .unwrap_or(0.5);
    let is_compact = q
        .mode
        .as_deref()
        .is_some_and(|m| m.eq_ignore_ascii_case("compact"))
        || q.include_backtest
            .as_deref()
            .is_some_and(|v| matches!(v.to_ascii_lowercase().as_str(), "false" | "0"));
    let include_backtest = !is_compact;
    let source_key = q.source.as_deref().unwrap_or("default");
    let bypass = matches!(q.bypass_cache.as_deref(), Some("1") | Some("true"))
        || matches!(q.refresh.as_deref(), Some("1") | Some("true"));

    let cache_key = format!(
        "playbook_v2:{symbol}:{tf}:{htf}:{model_str}:{account_balance}:{risk_percent}:{include_backtest}:{source_key}"
    );
    if !bypass {
        if let Some(cached) = state.forex_cache.get(&cache_key) {
            let mut resp = (StatusCode::OK, Json(cached)).into_response();
            resp.headers_mut().insert(
                header::CACHE_CONTROL,
                HeaderValue::from_static("private, max-age=10"),
            );
            return resp;
        }
    }

    let currs = currencies_for_pair(&symbol);
    let ltf_fut = fetch_forex_series_for_state(
        &state,
        FetchSeriesParams {
            symbol: symbol.clone(),
            timeframe: tf.clone(),
            lookback_days: None,
            limit: Some(250),
            before_ts: None,
            source: q.source.clone(),
            bypass_cache: bypass,
        },
    );
    let htf_fut = fetch_forex_series_for_state(
        &state,
        FetchSeriesParams {
            symbol: symbol.clone(),
            timeframe: htf.clone(),
            lookback_days: None,
            limit: Some(120),
            before_ts: None,
            source: q.source.clone(),
            bypass_cache: bypass,
        },
    );
    let cal_fut = fetch_playbook_news_events(&state, &currs, bypass);

    let (ltf_res, htf_res, calendar_events) = tokio::join!(ltf_fut, htf_fut, cal_fut);
    let ltf_series = match ltf_res {
        Ok(s) => s,
        Err(err) => return api_error(StatusCode::BAD_GATEWAY, "SERIES_FETCH_FAILED", &err),
    };
    let htf_bars = htf_res.map(|s| s.bars).unwrap_or_default();

    let st_clone = state.clone();
    let sym_clone = symbol.clone();
    let tf_clone = tf.clone();
    let htf_clone = htf.clone();
    let report_res = tokio::task::spawn_blocking(move || -> Result<Value, String> {
        let now_ms = chrono::Utc::now().timestamp_millis();
        let (backtest_ltf_bars, backtest_htf_bars) = if include_backtest {
            let hist_ltf = st_clone
                .candle_db
                .query_historical_candles(&QueryCandlesFilter {
                    symbol: &sym_clone,
                    timeframe: &tf_clone,
                    from_ts: None,
                    to_ts: None,
                    before_ts: None,
                    limit: Some(2500),
                    now_ms,
                })
                .unwrap_or_default();
            let hist_htf = st_clone
                .candle_db
                .query_historical_candles(&QueryCandlesFilter {
                    symbol: &sym_clone,
                    timeframe: &htf_clone,
                    from_ts: None,
                    to_ts: None,
                    before_ts: None,
                    limit: Some(600),
                    now_ms,
                })
                .unwrap_or_default();
            (
                merge_bars_chronological(hist_ltf, ltf_series.bars.clone(), 2500),
                merge_bars_chronological(hist_htf, htf_bars.clone(), 600),
            )
        } else {
            (Vec::new(), Vec::new())
        };

        let mut report = run_playbook_pipeline(PlaybookPipelineInput {
            symbol: sym_clone.clone(),
            timeframe: tf_clone.clone(),
            htf_timeframe: htf_clone,
            ltf_bars: ltf_series.bars.clone(),
            htf_bars,
            backtest_ltf_bars,
            backtest_htf_bars,
            include_backtest,
            execution_model: exec_model,
            account_balance,
            risk_percent,
            calendar_events,
            now_ms,
        });

        if let Ok(sync_res) = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
            symbol: &sym_clone,
            timeframe: &tf_clone,
            signal: &report.signal,
            ltf_bars: &ltf_series.bars,
            live_bar: None,
            now_ms,
            main_db: &st_clone.main_db,
            candle_db: Some(&st_clone.candle_db),
        }) {
            report.tracked_signal = sync_res.display_signal;
        }
        if let Ok(listed) = list_tracked_signals(
            &st_clone.main_db,
            &ListTrackedSignalsFilter {
                symbol: Some(sym_clone),
                timeframe: Some(tf_clone),
                limit: Some(30),
                ..Default::default()
            },
        ) {
            report.live_stats = Some(listed.stats);
        }

        serde_json::to_value(&report).map_err(|e| e.to_string())
    })
    .await;

    let report_val = match report_res {
        Ok(Ok(val)) => val,
        Ok(Err(err)) => return api_error(StatusCode::INTERNAL_SERVER_ERROR, "PLAYBOOK_ERR", &err),
        Err(err) => {
            return api_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "TASK_JOIN_ERR",
                &err.to_string(),
            )
        }
    };

    let body = json!({ "success": true, "data": report_val });
    if !bypass {
        state.forex_cache.set(cache_key, body.clone(), PLAYBOOK_CACHE_TTL_MS);
    }

    let mut resp = (StatusCode::OK, Json(body)).into_response();
    resp.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static(if bypass {
            "no-store, no-cache, must-revalidate"
        } else {
            "private, max-age=10"
        }),
    );
    resp
}

async fn resolve_snapshot_candles_with_fallback(
    state: &Arc<AppState>,
    signal: &TrackedSignalRecord,
    target_tf: &str,
    anchor_start_ms: i64,
    anchor_end_ms: i64,
    ref_entry: f64,
) -> Vec<TradingCandle> {
    let st = state.clone();
    let sig_c = signal.clone();
    let tf_c = target_tf.to_string();
    let local = tokio::task::spawn_blocking(move || {
        resolve_candles_for_signal_snapshot(
            Some(&st.candle_db),
            &sig_c.symbol,
            &sig_c.timeframe,
            &tf_c,
            anchor_start_ms,
            anchor_end_ms,
            Some(ref_entry),
            &[],
            None,
        )
    })
    .await
    .unwrap_or_default();
    let tf_ms = timeframe_ms(&normalize_timeframe(target_tf)).max(60_000);
    let has_start_coverage = local
        .first()
        .is_some_and(|c| c.time * 1000 <= anchor_start_ms + tf_ms);
    let has_end_coverage = local
        .last()
        .is_some_and(|c| c.time * 1000 >= anchor_end_ms - tf_ms * 2);
    if local.len() >= 16 && has_start_coverage && has_end_coverage {
        return local;
    }

    let now_ms = chrono::Utc::now().timestamp_millis();
    let before_ts = if now_ms - anchor_end_ms > 12 * tf_ms {
        Some(anchor_end_ms + ((SNAPSHOT_POST_BARS + 6) as i64) * tf_ms)
    } else {
        None
    };
    let span_days = (((now_ms - anchor_start_ms) as f64) / 86_400_000.0)
        .ceil()
        .clamp(4.0, 60.0) as i64
        + 3;

    if let Ok(direct) = fetch_forex_series_for_state(
        state,
        FetchSeriesParams {
            symbol: signal.symbol.clone(),
            timeframe: target_tf.to_string(),
            lookback_days: Some(span_days.min(60)),
            limit: Some(180),
            before_ts,
            source: None,
            bypass_cache: false,
        },
    )
    .await
    {
        let conv = ohlc_bars_to_trading_candles(&direct.bars, Some(ref_entry));
        if !conv.is_empty() {
            return merge_trading_candles(local, conv);
        }
    }

    let base_tf = normalize_timeframe(&signal.timeframe);
    if normalize_timeframe(target_tf) != base_tf {
        if let Ok(base_res) = fetch_forex_series_for_state(
            state,
            FetchSeriesParams {
                symbol: signal.symbol.clone(),
                timeframe: base_tf,
                lookback_days: Some(span_days.min(60)),
                limit: Some(250),
                before_ts,
                source: None,
                bypass_cache: false,
            },
        )
        .await
        {
            let resampled = resample_ohlc_bars(&base_res.bars, target_tf, &signal.symbol);
            let conv = ohlc_bars_to_trading_candles(&resampled, Some(ref_entry));
            if !conv.is_empty() {
                return merge_trading_candles(local, conv);
            }
        }
    }
    local
}

pub async fn get_desk_playbook_signals(
    State(state): State<Arc<AppState>>,
    Query(q): Query<PlaybookSignalsQuery>,
) -> Response {
    if q.action.as_deref() == Some("snapshot") {
        let sig_id = q.id.as_deref().unwrap_or("").trim().to_string();
        if sig_id.is_empty() {
            return api_error(
                StatusCode::BAD_REQUEST,
                "MISSING_ID",
                "Missing required signal id",
            );
        }
        let st = state.clone();
        let id_for_db = sig_id.clone();
        let record_opt = tokio::task::spawn_blocking(move || {
            get_tracked_signal_by_id(&st.main_db, &id_for_db)
        })
        .await;
        let mut record = match record_opt {
            Ok(Ok(Some(r))) => r,
            Ok(Ok(None)) => {
                return api_error(StatusCode::NOT_FOUND, "SIGNAL_NOT_FOUND", "Signal not found")
            }
            Ok(Err(err)) => return api_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERR", &err),
            Err(err) => {
                return api_error(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "TASK_JOIN_ERR",
                    &err.to_string(),
                )
            }
        };

        let req_tf = q
            .timeframe
            .as_deref()
            .or(q.tf_alias.as_deref())
            .unwrap_or("auto")
            .trim()
            .to_lowercase();
        let req_milestone = q.milestone.as_deref().unwrap_or("auto").trim().to_string();
        let mut bundle = parse_snapshot_bundle(record.snapshot_json.as_deref());
        let ref_entry = record.entry_filled_price.unwrap_or(record.entry_price);
        let hold_start_ms = record.entry_filled_at.unwrap_or(record.confirmed_bar_time);
        let (_, rr_tp1, _) = compute_signal_r_multiples(&record);
        let now_ms = chrono::Utc::now().timestamp_millis();

        // Lazy backfill missing milestone captures
        if record.source != "shadow" {
            let mut missing = Vec::new();
            if let Some(tp1_at) = record.tp1_hit_at {
                if !bundle.as_ref().is_some_and(|b| b.captures.contains_key("TP1_HIT")) {
                    missing.push((
                        "TP1_HIT".to_string(),
                        tp1_at,
                        record.take_profit1,
                        rr_tp1,
                        if record.status == "TP1_HIT" { 0 } else { 2 },
                    ));
                }
            }
            if matches!(record.status.as_str(), "TP2_HIT" | "BE_HIT" | "SL_HIT")
                && !bundle.as_ref().is_some_and(|b| b.captures.contains_key(&record.status))
            {
                let hit_ms = record
                    .hit_time
                    .as_deref()
                    .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                    .map(|dt| dt.timestamp_millis())
                    .filter(|t| *t > 0)
                    .unwrap_or(now_ms);
                let fb_px = match record.status.as_str() {
                    "TP2_HIT" => record.take_profit2,
                    "BE_HIT" => ref_entry,
                    _ => record.stop_loss,
                };
                missing.push((
                    record.status.clone(),
                    hit_ms,
                    record.hit_price.unwrap_or(fb_px),
                    record.realized_rr.unwrap_or(if record.status == "SL_HIT" { -1.0 } else { 0.0 }),
                    SNAPSHOT_POST_BARS,
                ));
            }
            if !missing.is_empty() {
                let mut changed = false;
                for (ms_name, cap_at, cap_px, cap_rr, post_b) in missing {
                    let pan =
                        select_panoramic_timeframe(&record.timeframe, record.confirmed_bar_time, cap_at);
                    let candles = resolve_snapshot_candles_with_fallback(
                        &state,
                        &record,
                        &pan.timeframe,
                        record.confirmed_bar_time,
                        cap_at,
                        ref_entry,
                    )
                    .await;
                    if let Some(cap) = build_milestone_snapshot(
                        &ms_name,
                        cap_at,
                        &record.timeframe,
                        &pan.timeframe,
                        pan.auto_upgraded,
                        record.confirmed_bar_time,
                        hold_start_ms,
                        cap_px,
                        cap_rr,
                        &candles,
                        Some(post_b),
                    ) {
                        bundle = Some(merge_snapshot_into_bundle(bundle, cap));
                        changed = true;
                    }
                }
                if changed {
                    if let Some(ref b) = bundle {
                        if let Ok(json_str) = serde_json::to_string(b) {
                            record.snapshot_json = Some(json_str.clone());
                            let st = state.clone();
                            let rid = record.id.clone();
                            let _ = tokio::task::spawn_blocking(move || {
                                update_signal_snapshot_in_db(&st.main_db, &rid, &json_str)
                            })
                            .await;
                        }
                    }
                }
            }
        }

        let is_explicit_live = req_milestone.eq_ignore_ascii_case("live");
        let requested_ms = SNAPSHOT_MILESTONE_ORDER
            .iter()
            .find(|m| **m == req_milestone.as_str())
            .copied();
        let active_milestone: Option<String> = if is_explicit_live {
            None
        } else if let Some(req_m) = requested_ms {
            if bundle.as_ref().is_some_and(|b| b.captures.contains_key(req_m)) {
                Some(req_m.to_string())
            } else {
                bundle.as_ref().map(|b| b.latest_milestone.clone())
            }
        } else {
            bundle.as_ref().map(|b| b.latest_milestone.clone())
        };
        let active_capture = active_milestone
            .as_deref()
            .and_then(|m| bundle.as_ref().and_then(|b| b.captures.get(m)));

        let hit_end_ms = record
            .hit_time
            .as_deref()
            .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
            .map(|dt| dt.timestamp_millis())
            .filter(|t| *t > 0)
            .unwrap_or(now_ms);
        let anchor_end_ms = if let Some(cap) = active_capture {
            cap.captured_at
        } else if is_terminal_status(&record.status) {
            hit_end_ms
        } else {
            now_ms
        };
        let panoramic =
            select_panoramic_timeframe(&record.timeframe, record.confirmed_bar_time, anchor_end_ms);
        let is_manual_tf = !req_tf.is_empty() && req_tf != "auto";
        let resolved_tf = if is_manual_tf {
            normalize_timeframe(&req_tf)
        } else {
            panoramic.timeframe.clone()
        };

        if let Some(cap) = active_capture {
            if !is_manual_tf || resolved_tf == cap.timeframe {
                let candles = from_compact_candle_tuples(&cap.bars);
                let mut resp = (
                    StatusCode::OK,
                    Json(json!({
                        "success": true,
                        "data": {
                            "signalId": record.id,
                            "symbol": record.symbol,
                            "baseTimeframe": panoramic.base_timeframe,
                            "timeframe": cap.timeframe,
                            "autoTimeframe": panoramic.timeframe,
                            "autoUpgraded": cap.auto_upgraded,
                            "availableTimeframes": panoramic.available_timeframes,
                            "activeMilestone": active_milestone,
                            "isLiveView": false,
                            "isPersistedCapture": true,
                            "truncatedStart": false,
                            "candles": candles,
                            "bundle": bundle,
                        }
                    })),
                )
                    .into_response();
                resp.headers_mut()
                    .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
                return resp;
            }
        }

        let is_frozen_end = active_capture.is_some() || is_terminal_status(&record.status);
        let all_candles = resolve_snapshot_candles_with_fallback(
            &state,
            &record,
            &resolved_tf,
            record.confirmed_bar_time,
            anchor_end_ms,
            ref_entry,
        )
        .await;
        let post_bars = if active_milestone.as_deref() == Some("TP1_HIT") {
            2
        } else {
            SNAPSHOT_POST_BARS
        };
        let max_bars = if is_manual_tf {
            SNAPSHOT_MAX_MANUAL_BARS
        } else {
            SNAPSHOT_MAX_AUTO_BARS
        };
        let sliced = slice_panoramic_window(
            &all_candles,
            record.confirmed_bar_time,
            Some(anchor_end_ms),
            is_frozen_end,
            Some(&resolved_tf),
            SNAPSHOT_PRE_BARS,
            post_bars,
            max_bars,
        );

        let mut resp = (
            StatusCode::OK,
            Json(json!({
                "success": true,
                "data": {
                    "signalId": record.id,
                    "symbol": record.symbol,
                    "baseTimeframe": panoramic.base_timeframe,
                    "timeframe": resolved_tf,
                    "autoTimeframe": panoramic.timeframe,
                    "autoUpgraded": !is_manual_tf && panoramic.auto_upgraded,
                    "availableTimeframes": panoramic.available_timeframes,
                    "activeMilestone": active_milestone,
                    "isLiveView": !is_frozen_end,
                    "isPersistedCapture": false,
                    "truncatedStart": sliced.truncated_start,
                    "candles": sliced.candles,
                    "bundle": bundle,
                }
            })),
        )
            .into_response();
        resp.headers_mut()
            .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
        return resp;
    }

    let symbols: Vec<String> = q
        .symbols
        .as_deref()
        .map(|s| {
            s.split(',')
                .map(|part| part.trim().to_uppercase())
                .filter(|part| !part.is_empty())
                .collect()
        })
        .unwrap_or_default();
    let filter = ListTrackedSignalsFilter {
        symbol: q.symbol,
        symbols,
        timeframe: q.timeframe.or(q.tf_alias),
        setup: q.setup,
        execution_model: q.execution_model,
        source: q.source.or_else(|| Some("live".to_string())),
        status_group: q.status_group.or_else(|| Some("all".to_string())),
        status: q.status,
        limit: q.limit,
    };

    let st = state.clone();
    match tokio::task::spawn_blocking(move || list_tracked_signals(&st.main_db, &filter)).await {
        Ok(Ok(data)) => {
            let mut resp = (StatusCode::OK, Json(json!({ "success": true, "data": data }))).into_response();
            resp.headers_mut()
                .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
            resp
        }
        Ok(Err(err)) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERR", &err),
        Err(err) => api_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "TASK_JOIN_ERR",
            &err.to_string(),
        ),
    }
}

fn parse_post_filter(body: &Value) -> ListTrackedSignalsFilter {
    let symbols: Vec<String> = body
        .get("symbolsFilter")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str())
                .filter_map(resolve_symbol)
                .collect()
        })
        .unwrap_or_default();
    ListTrackedSignalsFilter {
        symbol: body.get("symbolFilter").and_then(|v| v.as_str()).map(String::from),
        symbols,
        timeframe: body.get("timeframeFilter").and_then(|v| v.as_str()).map(String::from),
        setup: body.get("setupFilter").and_then(|v| v.as_str()).map(String::from),
        execution_model: body
            .get("modelFilter")
            .or_else(|| body.get("executionModelFilter"))
            .and_then(|v| v.as_str())
            .map(String::from),
        source: body
            .get("sourceFilter")
            .and_then(|v| v.as_str())
            .map(String::from)
            .or_else(|| Some("live".to_string())),
        status_group: body
            .get("statusGroup")
            .and_then(|v| v.as_str())
            .map(String::from)
            .or_else(|| Some("all".to_string())),
        status: body.get("status").and_then(|v| v.as_str()).map(String::from),
        limit: None,
    }
}

pub async fn post_desk_playbook_signals(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để thao tác tín hiệu Playbook.",
        ));
    }
    let action = body.get("action").and_then(|v| v.as_str()).unwrap_or("");
    match action {
        "cancel" => {
            let id = body
                .get("id")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            if id.is_empty() {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "MISSING_ID",
                    "Missing signal id",
                );
            }
            let filter = parse_post_filter(&body);
            let st = state.clone();
            let now_ms = chrono::Utc::now().timestamp_millis();
            match tokio::task::spawn_blocking(move || -> Result<Value, String> {
                let sig = cancel_pending_signal_in_db(&st.main_db, &id, now_ms)?;
                let listed = list_tracked_signals(&st.main_db, &filter)?;
                Ok(json!({
                    "signal": sig,
                    "signals": listed.signals,
                    "stats": listed.stats,
                }))
            })
            .await
            {
                Ok(Ok(data)) => {
                    state.forex_cache.purge(Some("playbook_v2:"));
                    (StatusCode::OK, Json(json!({ "success": true, "data": data }))).into_response()
                }
                Ok(Err(err)) => api_error(StatusCode::BAD_REQUEST, "CANCEL_FAILED", &err),
                Err(err) => api_error(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "TASK_JOIN_ERR",
                    &err.to_string(),
                ),
            }
        }
        "evaluate_live" => {
            let raw_bar = body.get("liveBar");
            let Some(lb_obj) = raw_bar.and_then(|v| v.as_object()) else {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_LIVE_BAR",
                    "Valid liveBar OHLC payload is required",
                );
            };
            let close = lb_obj.get("close").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let high = lb_obj.get("high").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let low = lb_obj.get("low").and_then(|v| v.as_f64()).unwrap_or(0.0);
            if !(close.is_finite() && high.is_finite() && low.is_finite() && close > 0.0 && high > 0.0 && low > 0.0) {
                return api_error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_LIVE_BAR",
                    "Valid liveBar OHLC payload is required",
                );
            }
            let open = lb_obj
                .get("open")
                .and_then(|v| v.as_f64())
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or(close);
            let bar_ts = lb_obj
                .get("timestamp")
                .or_else(|| lb_obj.get("time"))
                .and_then(parse_timestamp_any);
            let live_bar = LiveBarLike {
                timestamp: bar_ts,
                time: bar_ts,
                open,
                high,
                low,
                close,
            };

            let id = body.get("id").and_then(|v| v.as_str()).map(String::from);
            let symbol = body
                .get("symbol")
                .and_then(|v| v.as_str())
                .map(|s| resolve_symbol(s).unwrap_or_else(|| s.to_uppercase()));
            let tf = body
                .get("timeframe")
                .or_else(|| body.get("tf"))
                .and_then(|v| v.as_str())
                .map(normalize_timeframe);
            let event_time_ms = body
                .get("eventTimeMs")
                .and_then(|v| v.as_f64())
                .filter(|v| v.is_finite() && *v > 0.0)
                .map(|v| v.round() as i64)
                .unwrap_or_else(|| chrono::Utc::now().timestamp_millis());

            if let (Some(ref sym), Some(ref tf_str)) = (&symbol, &tf) {
                if let Some((hub_ts, hub_close)) = state.feed_hub.active_candle_close(sym, tf_str) {
                    if hub_close > 0.0 {
                        let ev_ms = bar_ts.unwrap_or(0);
                        let step_ms = timeframe_ms(tf_str).max(60_000);
                        let max_dev = if is_crypto_symbol(sym) { 0.10 } else { 0.015 };
                        let diverges = [open, high, low, close]
                            .into_iter()
                            .any(|px| (px - hub_close).abs() / hub_close > max_dev);
                        if (ev_ms == 0 || (to_unix_millis(ev_ms) - hub_ts).abs() <= step_ms * 2)
                            && diverges
                        {
                            return api_error(
                                StatusCode::BAD_REQUEST,
                                "LIVE_BAR_DIVERGENT",
                                &format!("Live bar OHLC diverges abnormally from active hub quote ({hub_close})"),
                            );
                        }
                    }
                }
            }

            let stats_scope_filter = ListTrackedSignalsFilter {
                symbol: Some(symbol.clone().unwrap_or_else(|| "ALL".to_string())),
                timeframe: Some(tf.clone().unwrap_or_else(|| "all".to_string())),
                ..Default::default()
            };
            let st = state.clone();
            match tokio::task::spawn_blocking(move || -> Result<Option<Value>, String> {
                let Some(sig) = evaluate_live_signal_in_db(
                    &st.main_db,
                    Some(&st.candle_db),
                    id.as_deref(),
                    symbol.as_deref(),
                    tf.as_deref(),
                    &live_bar,
                    event_time_ms,
                )? else {
                    return Ok(None);
                };
                let listed = list_tracked_signals(&st.main_db, &stats_scope_filter)?;
                Ok(Some(json!({ "signal": sig, "stats": listed.stats })))
            })
            .await
            {
                Ok(Ok(Some(data))) => {
                    state.forex_cache.purge(Some("playbook_v2:"));
                    (StatusCode::OK, Json(json!({ "success": true, "data": data }))).into_response()
                }
                Ok(Ok(None)) => api_error(
                    StatusCode::NOT_FOUND,
                    "SIGNAL_NOT_FOUND",
                    "No matching open signal to evaluate",
                ),
                Ok(Err(err)) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERR", &err),
                Err(err) => api_error(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "TASK_JOIN_ERR",
                    &err.to_string(),
                ),
            }
        }
        "scan_all" => {
            let scan_symbols = sanitize_playbook_symbols(body.get("symbols").and_then(|v| v.as_array()));
            let tf = normalize_timeframe(
                body.get("timeframe")
                    .or_else(|| body.get("tf"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("m5"),
            );
            let htf = normalize_timeframe(
                body.get("htfTimeframe")
                    .or_else(|| body.get("htf"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("h4"),
            );
            let exec_model = parse_exec_model(
                body.get("executionModel").and_then(|v| v.as_str()),
                ExecModel::LimitCe,
            );
            let account_balance = body
                .get("accountBalance")
                .and_then(|v| v.as_f64())
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or(10_000.0);
            let risk_percent = body
                .get("riskPercent")
                .and_then(|v| v.as_f64())
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or(0.5);
            let filter = parse_post_filter(&body);
            let scan_source = body
                .get("source")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from);

            let mut cal_cache: HashMap<Vec<String>, Vec<CalendarEvent>> = HashMap::new();
            let mut per_sym_cal = Vec::with_capacity(scan_symbols.len());
            for sym in &scan_symbols {
                let mut currs = currencies_for_pair(sym);
                currs.sort();
                let cal_events = if let Some(ev) = cal_cache.get(&currs) {
                    ev.clone()
                } else {
                    let ev = fetch_playbook_news_events(&state, &currs, false).await;
                    cal_cache.insert(currs, ev.clone());
                    ev
                };
                per_sym_cal.push((sym.clone(), cal_events));
            }

            let futs = per_sym_cal.into_iter().map(|(sym, cal_events)| {
                let st = &state;
                let tf_c = tf.clone();
                let htf_c = htf.clone();
                let src_c = scan_source.clone();
                async move {
                    let ltf_fresh = fetch_forex_series_for_state(
                        st,
                        FetchSeriesParams {
                            symbol: sym.clone(),
                            timeframe: tf_c.clone(),
                            lookback_days: None,
                            limit: Some(250),
                            before_ts: None,
                            source: src_c.clone(),
                            bypass_cache: true,
                        },
                    )
                    .await;
                    let ltf_res = match ltf_fresh {
                        Ok(v) => Ok(v),
                        Err(_) => {
                            fetch_forex_series_for_state(
                                st,
                                FetchSeriesParams {
                                    symbol: sym.clone(),
                                    timeframe: tf_c,
                                    lookback_days: None,
                                    limit: Some(250),
                                    before_ts: None,
                                    source: src_c.clone(),
                                    bypass_cache: false,
                                },
                            )
                            .await
                        }
                    };
                    let htf_fresh = fetch_forex_series_for_state(
                        st,
                        FetchSeriesParams {
                            symbol: sym.clone(),
                            timeframe: htf_c.clone(),
                            lookback_days: None,
                            limit: Some(120),
                            before_ts: None,
                            source: src_c.clone(),
                            bypass_cache: true,
                        },
                    )
                    .await;
                    let htf_res = match htf_fresh {
                        Ok(v) => Ok(v),
                        Err(_) => {
                            fetch_forex_series_for_state(
                                st,
                                FetchSeriesParams {
                                    symbol: sym.clone(),
                                    timeframe: htf_c,
                                    lookback_days: None,
                                    limit: Some(120),
                                    before_ts: None,
                                    source: src_c,
                                    bypass_cache: false,
                                },
                            )
                            .await
                        }
                    };
                    ltf_res.ok().map(|ltf_s| {
                        (sym, ltf_s.bars, htf_res.map(|h| h.bars).unwrap_or_default(), cal_events)
                    })
                }
            });
            let series_inputs: Vec<_> = futures_util::future::join_all(futs)
                .await
                .into_iter()
                .flatten()
                .collect();

            let st = state.clone();
            match tokio::task::spawn_blocking(move || -> Result<Value, String> {
                let now_ms = chrono::Utc::now().timestamp_millis();
                let mut created_count = 0usize;
                let mut scanned = Vec::with_capacity(series_inputs.len());
                for (sym, ltf_bars, htf_bars, cal_events) in series_inputs {
                    let report = run_playbook_pipeline(PlaybookPipelineInput {
                        symbol: sym.clone(),
                        timeframe: tf.clone(),
                        htf_timeframe: htf.clone(),
                        ltf_bars: ltf_bars.clone(),
                        htf_bars,
                        backtest_ltf_bars: Vec::new(),
                        backtest_htf_bars: Vec::new(),
                        include_backtest: false,
                        execution_model: exec_model,
                        account_balance,
                        risk_percent,
                        calendar_events: cal_events,
                        now_ms,
                    });
                    if let Ok(sync) = sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
                        symbol: &sym,
                        timeframe: &tf,
                        signal: &report.signal,
                        ltf_bars: &ltf_bars,
                        live_bar: None,
                        now_ms,
                        main_db: &st.main_db,
                        candle_db: Some(&st.candle_db),
                    }) {
                        if sync.created {
                            created_count += 1;
                        }
                        scanned.push(json!({
                            "symbol": sym,
                            "created": sync.created,
                            "status": sync.display_signal.as_ref().map(|v| v.record.status.clone()),
                        }));
                    }
                }
                let listed = list_tracked_signals(&st.main_db, &filter)?;
                Ok(json!({
                    "scanned": scanned,
                    "createdCount": created_count,
                    "signals": listed.signals,
                    "stats": listed.stats,
                }))
            })
            .await
            {
                Ok(Ok(data)) => {
                    state.forex_cache.purge(Some("playbook_v2:"));
                    (StatusCode::OK, Json(json!({ "success": true, "data": data }))).into_response()
                }
                Ok(Err(err)) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "SCAN_ERR", &err),
                Err(err) => api_error(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "TASK_JOIN_ERR",
                    &err.to_string(),
                ),
            }
        }
        _ => api_error(
            StatusCode::BAD_REQUEST,
            "INVALID_ACTION",
            "Unsupported action. Expected: cancel, evaluate_live, or scan_all.",
        ),
    }
}
