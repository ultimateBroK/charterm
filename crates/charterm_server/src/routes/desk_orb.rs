use crate::db::candle_db::{CandleBar, CandleQueryStatus, HistoricalCandleSource, QueryCandlesFilter};
use crate::db::orb_repo::{
    cancel_orb_pending_signal_in_db, get_orb_portfolio_snapshot, sync_orb_signals_for_symbol,
    OrbPortfolioStats,
};
use crate::http::guard::{api_error, forbidden_response, verify_lan_access_req, OptionalPeerIp};
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use crate::market::instruments::round_dec;
use charterm_core::orb_engine::{
    canonical_orb_symbol, compute_orb_atr14_last, ny_calendar_info, orb_decimals_for,
    orb_min_risk_for, orb_symbol_code, orb_timeframe_for, scan_orb_historical, OrbBar,
    OrbSignalOut, ORB_SYMBOLS,
};
use chrono::{DateTime, FixedOffset};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;

const ORB_BACKFILL_DAYS: i64 = 65;
const ORB_RESPONSE_TTL_MS: i64 = 10_000;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskOrbQuery {
    pub symbol: Option<String>,
    pub scan_all: Option<String>,
    pub bypass_cache: Option<String>,
    pub balance: Option<f64>,
    pub risk: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct OrbSignalsQuery {
    pub symbol: Option<String>,
    pub scan: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct OrbSignalsPostBody {
    pub action: Option<String>,
    pub id: Option<String>,
    pub symbol: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrbGateCheck {
    pub step: u8,
    pub id: &'static str,
    pub title_vi: &'static str,
    pub title_en: &'static str,
    pub passed: bool,
    pub status_label_vi: String,
    pub status_label_en: String,
    pub detail_vi: String,
    pub detail_en: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrbLiveState {
    pub symbol: &'static str,
    pub timeframe: &'static str,
    pub ny_date: String,
    pub ny_minutes: i64,
    pub ny_time_formatted: String,
    pub vn_time_formatted: String,
    pub phase: &'static str,
    pub phase_label_vi: &'static str,
    pub phase_label_en: &'static str,
    pub is_dst_edt: bool,
    pub or_high: Option<f64>,
    pub or_low: Option<f64>,
    pub or_mid: Option<f64>,
    pub or_range: Option<f64>,
    pub or_bar_count: usize,
    pub latest_price: f64,
    pub atr14: f64,
    pub today_candidate_signal: Option<OrbSignalOut>,
    pub gates: Vec<OrbGateCheck>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrbTelemetryPayload {
    pub symbol: &'static str,
    pub timeframe: &'static str,
    pub account_balance: f64,
    pub risk_percent: f64,
    pub live_state: OrbLiveState,
    pub candles: Vec<CandleBar>,
    pub open_signal: Option<OrbSignalOut>,
    pub latest_signal: Option<OrbSignalOut>,
    pub signals: Vec<OrbSignalOut>,
    pub stats: OrbPortfolioStats,
    pub data_source: String,
    pub generated_at: String,
}

fn format_vn_clock(ts_ms: i64) -> String {
    let vn_offset = FixedOffset::east_opt(7 * 3600).unwrap();
    DateTime::from_timestamp_millis(ts_ms)
        .map(|dt| dt.with_timezone(&vn_offset).format("%H:%M").to_string())
        .unwrap_or_else(|| "00:00".into())
}

fn to_orb_bars(bars: &[CandleBar]) -> Vec<OrbBar> {
    bars.iter()
        .map(|b| OrbBar {
            ts_ms: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
        })
        .collect()
}

pub fn evaluate_orb_live_state(
    bars: &[CandleBar],
    symbol_input: &str,
    now_ms: i64,
    live_price: Option<f64>,
) -> OrbLiveState {
    let symbol = canonical_orb_symbol(symbol_input);
    let tf = orb_timeframe_for(symbol);
    let decimals = orb_decimals_for(symbol);
    let min_risk = orb_min_risk_for(symbol);
    let (ny_date, ny_min, is_edt) = ny_calendar_info(now_ms as f64);
    let ny_time_formatted = format!("{:02}:{:02}", ny_min.div_euclid(60), ny_min.rem_euclid(60));
    let vn_time_formatted = format_vn_clock(now_ms);

    let orb_bars = to_orb_bars(bars);
    let atr14 = compute_orb_atr14_last(&orb_bars);
    let latest_px = live_price
        .filter(|p| p.is_finite() && *p > 0.0)
        .or_else(|| bars.last().map(|b| b.close))
        .unwrap_or(0.0);

    let (phase, phase_vi, phase_en) = if (570..600).contains(&ny_min) {
        (
            "forming_or",
            "Đang đo OR 30m (09:30–10:00 NY)",
            "Forming 30m OR (09:30–10:00 NY)",
        )
    } else if (600..750).contains(&ny_min) {
        (
            "scanning_fvg",
            "Đang quét Break + FVG (10:00–12:30 NY)",
            "Scanning Break + FVG (10:00–12:30 NY)",
        )
    } else if ny_min >= 750 {
        (
            "after_window",
            "Hết cửa sổ vào lệnh mới",
            "Outside Entry Window",
        )
    } else {
        (
            "before_open",
            "Chờ mở cửa Mỹ (09:30 NY)",
            "Pre-Open (Wait 09:30 NY)",
        )
    };

    let mut or_high = f64::NEG_INFINITY;
    let mut or_low = f64::INFINITY;
    let mut or_bar_count = 0usize;
    for b in bars {
        let (b_date, b_min, _) = ny_calendar_info(b.timestamp as f64);
        if b_date == ny_date && (570..600).contains(&b_min) {
            or_high = or_high.max(b.high);
            or_low = or_low.min(b.low);
            or_bar_count += 1;
        }
    }
    let has_or = or_bar_count > 0 && or_high > or_low && or_high.is_finite() && or_low.is_finite();

    let tail_start = orb_bars.len().saturating_sub(180);
    let today_candidate_signal = scan_orb_historical(
        &orb_bars[tail_start..],
        orb_symbol_code(symbol),
        10_000.0,
        0.5,
        10,
        now_ms as f64,
    )
    .into_iter()
    .rfind(|s| s.session_date == ny_date);

    let in_win = phase == "forming_or" || phase == "scanning_fvg";
    let tz_label = if is_edt { "EDT" } else { "EST" };
    let cand_ref = today_candidate_signal.as_ref();

    let gates = vec![
        OrbGateCheck {
            step: 1,
            id: "ny_window",
            title_vi: "Cửa sổ giờ New York (09:30–12:30 NY)",
            title_en: "NY Cash Window (09:30–12:30 NY)",
            passed: in_win,
            status_label_vi: if in_win { "Đúng phiên" } else { "Ngoài giờ" }.into(),
            status_label_en: if in_win { "Active" } else { "Standby" }.into(),
            detail_vi: format!(
                "Giờ NY {ny_time_formatted} ({tz_label}) · Giờ VN {vn_time_formatted}"
            ),
            detail_en: format!("NY {ny_time_formatted} ({tz_label}) · VN {vn_time_formatted}"),
        },
        OrbGateCheck {
            step: 2,
            id: "opening_range",
            title_vi: "Biên độ Opening Range 30 phút",
            title_en: "30m Opening Range Defined",
            passed: has_or && phase != "forming_or",
            status_label_vi: if has_or {
                if phase == "forming_or" {
                    "Đang đo"
                } else {
                    "Đã khóa OR"
                }
            } else {
                "Chưa có OR"
            }
            .into(),
            status_label_en: if has_or {
                if phase == "forming_or" {
                    "Measuring"
                } else {
                    "Locked"
                }
            } else {
                "Pending"
            }
            .into(),
            detail_vi: if has_or {
                format!(
                    "ORH {} · ORL {} · Biên {}",
                    round_dec(or_high, decimals),
                    round_dec(or_low, decimals),
                    round_dec(or_high - or_low, decimals)
                )
            } else {
                "Chờ đóng nến khung 09:30–10:00 NY".into()
            },
            detail_en: if has_or {
                format!(
                    "ORH {} · ORL {} · Range {}",
                    round_dec(or_high, decimals),
                    round_dec(or_low, decimals),
                    round_dec(or_high - or_low, decimals)
                )
            } else {
                "Awaiting 09:30–10:00 NY candles".into()
            },
        },
        OrbGateCheck {
            step: 3,
            id: "break_fvg",
            title_vi: "Nến đóng phá OR + FVG 3 nến",
            title_en: "OR Breakout + 3-Candle FVG",
            passed: cand_ref.is_some(),
            status_label_vi: match cand_ref {
                Some(s) if s.stance == "buy" => "Phá lên + FVG",
                Some(_) => "Phá xuống + FVG",
                None => "Đang chờ",
            }
            .into(),
            status_label_en: match cand_ref {
                Some(s) if s.stance == "buy" => "Bull FVG",
                Some(_) => "Bear FVG",
                None => "Waiting",
            }
            .into(),
            detail_vi: cand_ref.map_or_else(
                || "Chờ nến đóng vượt biên OR kèm khoảng trống FVG".into(),
                |s| format!("FVG [{} – {}] · Entry {}", s.fvg_bottom, s.fvg_top, s.entry_price),
            ),
            detail_en: cand_ref.map_or_else(
                || "Waiting for close outside OR with FVG".into(),
                |s| format!("FVG [{} – {}] · Entry {}", s.fvg_bottom, s.fvg_top, s.entry_price),
            ),
        },
        OrbGateCheck {
            step: 4,
            id: "atr_sl_guard",
            title_vi: "Kiểm tra khoảng SL & ATR(14)",
            title_en: "ATR(14) & Stop Distance Guard",
            passed: cand_ref.is_some(),
            status_label_vi: cand_ref.map_or_else(
                || format!("ATR {}", round_dec(atr14, decimals)),
                |_| "Đạt chuẩn".into(),
            ),
            status_label_en: cand_ref.map_or_else(
                || format!("ATR {}", round_dec(atr14, decimals)),
                |_| "Passed".into(),
            ),
            detail_vi: cand_ref.map_or_else(
                || {
                    format!(
                        "Yêu cầu SL > {min_risk} và < 4.5x ATR ({})",
                        round_dec(atr14 * 4.5, decimals)
                    )
                },
                |s| {
                    format!(
                        "SL {} (khoảng {})",
                        s.stop_loss,
                        round_dec((s.entry_price - s.stop_loss).abs(), decimals)
                    )
                },
            ),
            detail_en: cand_ref.map_or_else(
                || {
                    format!(
                        "Requires SL > {min_risk} and < 4.5x ATR ({})",
                        round_dec(atr14 * 4.5, decimals)
                    )
                },
                |s| {
                    format!(
                        "SL {} (dist {})",
                        s.stop_loss,
                        round_dec((s.entry_price - s.stop_loss).abs(), decimals)
                    )
                },
            ),
        },
        OrbGateCheck {
            step: 5,
            id: "risk_cap",
            title_vi: "Kỷ luật 1 lệnh/ngày · Risk 0,5% ($50) · TP 2,0R",
            title_en: "1 Trade/Day · 0.5% Risk ($50) · 2.0R TP",
            passed: true,
            status_label_vi: "Khóa 0,5%".into(),
            status_label_en: "0.5% Lock".into(),
            detail_vi: cand_ref.map_or_else(
                || "Vốn $10,000 · Tối đa $50/lệnh/mã · Hết hạn sau 10 nến".into(),
                |s| {
                    format!(
                        "Lot {} · SL -${:.2} · TP +${:.2}",
                        s.lot_size,
                        s.risk_usd,
                        s.risk_usd * 2.0
                    )
                },
            ),
            detail_en: cand_ref.map_or_else(
                || "$10,000 base · Max $50/trade/symbol · 10-bar expiry".into(),
                |s| {
                    format!(
                        "Lot {} · SL -${:.2} · TP +${:.2}",
                        s.lot_size,
                        s.risk_usd,
                        s.risk_usd * 2.0
                    )
                },
            ),
        },
    ];

    OrbLiveState {
        symbol,
        timeframe: tf,
        ny_date,
        ny_minutes: ny_min,
        ny_time_formatted,
        vn_time_formatted,
        phase,
        phase_label_vi: phase_vi,
        phase_label_en: phase_en,
        is_dst_edt: is_edt,
        or_high: has_or.then(|| round_dec(or_high, decimals)),
        or_low: has_or.then(|| round_dec(or_low, decimals)),
        or_mid: has_or.then(|| round_dec((or_high + or_low) / 2.0, decimals)),
        or_range: has_or.then(|| round_dec(or_high - or_low, decimals)),
        or_bar_count,
        latest_price: round_dec(latest_px, decimals),
        atr14: round_dec(atr14, decimals),
        today_candidate_signal,
        gates,
    }
}

async fn load_orb_bars_for_symbol(
    state: &Arc<AppState>,
    symbol: &str,
    full_backfill: bool,
) -> (Vec<CandleBar>, Option<f64>, String) {
    let canon = canonical_orb_symbol(symbol);
    let tf = orb_timeframe_for(canon);
    let now_ms = chrono::Utc::now().timestamp_millis();

    let st_read = Arc::clone(state);
    let local_res = tokio::task::spawn_blocking(move || {
        st_read.candle_db.query_candles_strict_source(
            &QueryCandlesFilter {
                symbol: canon,
                timeframe: tf,
                from_ts: None,
                to_ts: Some(now_ms),
                before_ts: None,
                limit: Some(15_000),
                now_ms,
            },
            HistoricalCandleSource::Gate,
            1500,
        )
    })
    .await
    .ok()
    .and_then(Result::ok);

    let (local_bars, local_status, local_source) = match local_res {
        Some(res) => (
            res.bars,
            res.status,
            res.resolved_source
                .map(|s| s.as_str().to_string())
                .unwrap_or_else(|| "insufficient_data".to_string()),
        ),
        None => (
            Vec::new(),
            CandleQueryStatus::InsufficientData,
            "insufficient_data".to_string(),
        ),
    };

    let need_backfill = full_backfill || local_status == CandleQueryStatus::InsufficientData;
    let mut gate_bars = Vec::new();
    let mut source = local_source;

    if need_backfill {
        let from_ms = now_ms - ORB_BACKFILL_DAYS * 86_400_000;
        let max_chunks = if tf == "m5" { 36 } else { 16 };
        if let Ok(b) = state
            .gate_rest
            .fetch_klines_with_chunks(canon, tf, Some(from_ms), Some(now_ms), 0, max_chunks)
            .await
        {
            if !b.is_empty() {
                source = "gate_tradfi".into();
                gate_bars = b;
            }
        }
    } else if let Ok(b) = state
        .gate_rest
        .fetch_klines(canon, tf, None, Some(now_ms), 160)
        .await
    {
        if !b.is_empty() {
            source = "gate_tradfi".into();
            gate_bars = b;
        }
    }

    if !gate_bars.is_empty() {
        let st_save = Arc::clone(state);
        let save_bars = gate_bars.clone();
        let _ = tokio::task::spawn_blocking(move || {
            let _ = st_save
                .candle_db
                .save_candles_batch(canon, tf, &save_bars, now_ms);
        })
        .await;
    }

    let mut merged: HashMap<i64, CandleBar> = HashMap::new();
    for b in local_bars {
        merged.insert(b.timestamp, b);
    }
    for b in gate_bars {
        merged.insert(b.timestamp, b);
    }
    let mut bars: Vec<CandleBar> = merged.into_values().collect();
    bars.sort_by_key(|b| b.timestamp);

    let mut live_price = state
        .feed_hub
        .active_candle_close(canon, tf)
        .map(|(_, c)| c)
        .filter(|p| p.is_finite() && *p > 0.0);
    if live_price.is_none() {
        live_price = state.gate_rest.fetch_ticker_price(canon).await.ok();
    }
    if live_price.is_none() {
        live_price = bars.last().map(|b| b.close);
    }

    (bars, live_price, source)
}

async fn build_orb_telemetry(
    state: &Arc<AppState>,
    symbol_input: &str,
    account_balance: f64,
    risk_percent: f64,
    scan_all: bool,
    bypass_cache: bool,
) -> Result<Value, String> {
    let symbol = canonical_orb_symbol(symbol_input);
    let tf = orb_timeframe_for(symbol);
    let cache_key = format!("orb:telemetry:{symbol}:{account_balance}:{risk_percent}:{scan_all}");
    if !bypass_cache {
        if let Some(hit) = state.forex_cache.get(&cache_key) {
            return Ok(hit);
        }
    }

    let st_chk = Arc::clone(state);
    let existing = tokio::task::spawn_blocking(move || {
        crate::db::orb_repo::list_orb_signals_in_db(&st_chk.main_db, None, 10)
    })
    .await
    .map_err(|e| e.to_string())??;
    let should_scan_all = scan_all || existing.is_empty();
    let now_ms = chrono::Utc::now().timestamp_millis();

    let mut active_bars = Vec::new();
    let mut active_live_price = None;
    let mut active_source = "insufficient_data".to_string();

    if should_scan_all {
        for sym in ORB_SYMBOLS {
            let (bars, lp, src) = load_orb_bars_for_symbol(state, sym, scan_all).await;
            let st_sync = Arc::clone(state);
            let sync_bars = to_orb_bars(&bars);
            tokio::task::spawn_blocking(move || {
                sync_orb_signals_for_symbol(
                    &st_sync.main_db,
                    sym,
                    &sync_bars,
                    lp,
                    account_balance,
                    risk_percent,
                    now_ms as f64,
                )
            })
            .await
            .map_err(|e| e.to_string())??;
            if sym == symbol {
                active_bars = bars;
                active_live_price = lp;
                active_source = src;
            }
        }
    } else {
        let (bars, lp, src) = load_orb_bars_for_symbol(state, symbol, false).await;
        let st_sync = Arc::clone(state);
        let sync_bars = to_orb_bars(&bars);
        tokio::task::spawn_blocking(move || {
            sync_orb_signals_for_symbol(
                &st_sync.main_db,
                symbol,
                &sync_bars,
                lp,
                account_balance,
                risk_percent,
                now_ms as f64,
            )
        })
        .await
        .map_err(|e| e.to_string())??;
        active_bars = bars;
        active_live_price = lp;
        active_source = src;
    }

    let bars_for_live = active_bars.clone();
    let live_state = tokio::task::spawn_blocking(move || {
        evaluate_orb_live_state(&bars_for_live, symbol, now_ms, active_live_price)
    })
    .await
    .map_err(|e| e.to_string())?;
    let st_snap = Arc::clone(state);
    let (all_signals, stats) = tokio::task::spawn_blocking(move || {
        get_orb_portfolio_snapshot(&st_snap.main_db, None, account_balance)
    })
    .await
    .map_err(|e| e.to_string())??;
    let sym_sigs: Vec<&OrbSignalOut> = all_signals.iter().filter(|s| s.symbol == symbol).collect();
    let open_signal = sym_sigs
        .iter()
        .find(|s| s.status == "PENDING" || s.status == "ACTIVE")
        .map(|s| (*s).clone());
    let latest_signal = open_signal
        .clone()
        .or_else(|| sym_sigs.first().map(|s| (*s).clone()));

    let tail_start = active_bars.len().saturating_sub(220);
    let payload = OrbTelemetryPayload {
        symbol,
        timeframe: tf,
        account_balance,
        risk_percent,
        live_state,
        candles: active_bars[tail_start..].to_vec(),
        open_signal,
        latest_signal,
        signals: all_signals,
        stats,
        data_source: active_source,
        generated_at: chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
    };
    let val = serde_json::to_value(payload).map_err(|e| e.to_string())?;
    state.forex_cache.set(cache_key, val.clone(), ORB_RESPONSE_TTL_MS);
    Ok(val)
}

pub async fn get_desk_orb(
    State(state): State<Arc<AppState>>,
    Query(q): Query<DeskOrbQuery>,
) -> Response {
    let symbol = q.symbol.as_deref().unwrap_or("XAUUSD");
    let scan_all = matches!(q.scan_all.as_deref(), Some("true") | Some("1"));
    let bypass = matches!(q.bypass_cache.as_deref(), Some("true") | Some("1"));
    let balance = q
        .balance
        .filter(|v| v.is_finite() && *v >= 100.0)
        .unwrap_or(10_000.0);
    let risk = q
        .risk
        .filter(|v| v.is_finite() && *v > 0.0 && *v <= 5.0)
        .unwrap_or(0.5);

    match build_orb_telemetry(&state, symbol, balance, risk, scan_all, bypass).await {
        Ok(payload) => {
            let mut resp = (StatusCode::OK, Json(payload)).into_response();
            resp.headers_mut()
                .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
            resp
        }
        Err(e) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_TELEMETRY_ERROR", &e),
    }
}

pub async fn get_desk_orb_signals(
    State(state): State<Arc<AppState>>,
    Query(q): Query<OrbSignalsQuery>,
) -> Response {
    let sym_filter = q.symbol.clone().unwrap_or_else(|| "ALL".to_string());
    if matches!(q.scan.as_deref(), Some("true") | Some("1")) {
        state.forex_cache.purge(Some("orb:telemetry:"));
        let target = if sym_filter.eq_ignore_ascii_case("ALL") {
            "XAUUSD"
        } else {
            &sym_filter
        };
        if let Err(e) = build_orb_telemetry(&state, target, 10_000.0, 0.5, true, true).await {
            return api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_LIST_ERROR", &e);
        }
    }

    let st = Arc::clone(&state);
    match tokio::task::spawn_blocking(move || {
        get_orb_portfolio_snapshot(&st.main_db, Some(&sym_filter), 10_000.0)
    })
    .await
    {
        Ok(Ok((signals, stats))) => {
            let mut resp = (
                StatusCode::OK,
                Json(json!({
                    "symbols": ORB_SYMBOLS,
                    "signals": signals,
                    "stats": stats,
                    "generatedAt": chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
                })),
            )
                .into_response();
            resp.headers_mut()
                .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
            resp
        }
        Ok(Err(e)) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_LIST_ERROR", &e),
        Err(e) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_LIST_ERROR", &e.to_string()),
    }
}

pub async fn post_desk_orb_signals(
    State(state): State<Arc<AppState>>,
    OptionalPeerIp(peer_ip): OptionalPeerIp,
    headers: HeaderMap,
    Json(body): Json<OrbSignalsPostBody>,
) -> Response {
    if !verify_lan_access_req(&headers, peer_ip).authorized {
        return forbidden_response(Some(
            "Truy cập bị từ chối: Cần localhost hoặc LAN PIN để thao tác tín hiệu ORB.",
        ));
    }
    let action = body.action.as_deref().unwrap_or("");
    if action == "cancel" {
        let Some(id) = body.id.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_string) else {
            return api_error(StatusCode::BAD_REQUEST, "ORB_BAD_ACTION", "Missing signal id");
        };
        let st = Arc::clone(&state);
        let cancel_res = tokio::task::spawn_blocking(move || cancel_orb_pending_signal_in_db(&st.main_db, &id)).await;
        match cancel_res {
            Ok(Ok(Some(updated))) => {
                state.forex_cache.purge(Some("orb:telemetry:"));
                let st_snap = Arc::clone(&state);
                match tokio::task::spawn_blocking(move || {
                    get_orb_portfolio_snapshot(&st_snap.main_db, None, 10_000.0)
                })
                .await
                {
                    Ok(Ok((_, stats))) => Json(json!({ "signal": updated, "stats": stats })).into_response(),
                    Ok(Err(e)) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_ACTION_ERROR", &e),
                    Err(e) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_ACTION_ERROR", &e.to_string()),
                }
            }
            Ok(Ok(None)) => api_error(StatusCode::NOT_FOUND, "ORB_NOT_FOUND", "Signal not found"),
            Ok(Err(e)) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_ACTION_ERROR", &e),
            Err(e) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_ACTION_ERROR", &e.to_string()),
        }
    } else if action == "scan" {
        state.forex_cache.purge(Some("orb:telemetry:"));
        let target = body.symbol.as_deref().unwrap_or("XAUUSD");
        match build_orb_telemetry(&state, target, 10_000.0, 0.5, true, true).await {
            Ok(payload) => Json(json!({
                "signals": payload.get("signals"),
                "stats": payload.get("stats"),
                "generatedAt": payload.get("generatedAt"),
            }))
            .into_response(),
            Err(e) => api_error(StatusCode::INTERNAL_SERVER_ERROR, "ORB_ACTION_ERROR", &e),
        }
    } else {
        api_error(StatusCode::BAD_REQUEST, "ORB_BAD_ACTION", "Unsupported action")
    }
}
