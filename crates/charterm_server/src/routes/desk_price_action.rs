use crate::db::candle_db::HistoricalCandleSource;
use crate::db::signal_repo::{sync_playbook_signal_lifecycle, SyncPlaybookSignalInput};
use crate::market::calendar::{build_desk_calendar, CalendarFilterParams};
use crate::market::instruments::{pair_info, resolve_symbol, round_dec};
use crate::market::pa_config::{
    build_pa_config, compute_risk_based_lot_size, currencies_for_pair, get_symbol_spec,
    parse_exec_model, parse_setup_type, setup_metadata,
};
use crate::market::schedule::{normalize_timeframe, timeframe_ms};
use crate::market::series_fetcher::{
    fetch_forex_series_for_state, FetchSeriesParams, ForexSeriesData,
};
use crate::market::session::build_desk_session;
use crate::market::signal_lifecycle::LiveBarLike;
use crate::state::AppState;
use axum::extract::{Query, State};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use charterm_core::price_action::{
    evaluate_live_pa_signal, run_pa_backtest, ExecModel, PaBar, PaCandidateSignalOut,
    PaSingleSignalOut,
};
use chrono::DateTime;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::sync::Arc;

const MIN_EXECUTABLE_SCORE: i32 = 8;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PriceActionQuery {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    #[serde(alias = "htf")]
    pub htf_timeframe: Option<String>,
    #[serde(alias = "balance", alias = "initialBalance")]
    pub account_balance: Option<f64>,
    #[serde(alias = "risk")]
    pub risk_percent: Option<f64>,
    #[serde(alias = "model")]
    pub execution_model: Option<String>,
    pub setup: Option<String>,
    #[serde(alias = "bars")]
    pub bars_count: Option<usize>,
    pub source: Option<String>,
    pub refresh: Option<String>,
    pub bypass_cache: Option<String>,
    pub persist: Option<String>,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PriceActionPostBody {
    pub symbol: Option<String>,
    #[serde(alias = "tf")]
    pub timeframe: Option<String>,
    #[serde(alias = "htf")]
    pub htf_timeframe: Option<String>,
    #[serde(alias = "balance", alias = "initialBalance")]
    pub account_balance: Option<f64>,
    #[serde(alias = "risk")]
    pub risk_percent: Option<f64>,
    #[serde(alias = "model")]
    pub execution_model: Option<String>,
    pub setup: Option<String>,
    #[serde(alias = "bars")]
    pub bars_count: Option<usize>,
    pub source: Option<String>,
    pub bypass_cache: Option<bool>,
    pub persist: Option<bool>,
}

struct PaExecArgs {
    symbol: String,
    tf: String,
    htf: String,
    balance: f64,
    risk: f64,
    model: ExecModel,
    setup: Option<String>,
    bars_count: usize,
    source: Option<String>,
    bypass: bool,
    fetch_calendar: bool,
    persist: bool,
}

impl From<PriceActionQuery> for PaExecArgs {
    fn from(q: PriceActionQuery) -> Self {
        Self {
            symbol: q.symbol.unwrap_or_else(|| "XAUUSD".to_string()),
            tf: q.timeframe.unwrap_or_else(|| "m15".to_string()),
            htf: q.htf_timeframe.unwrap_or_else(|| "h4".to_string()),
            balance: q
                .account_balance
                .filter(|v| v.is_finite() && *v >= 100.0)
                .unwrap_or(10_000.0),
            risk: q
                .risk_percent
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or(0.5),
            model: parse_exec_model(q.execution_model.as_deref(), ExecModel::Confirmation),
            setup: q.setup,
            bars_count: q.bars_count.unwrap_or(200),
            source: q.source,
            bypass: matches!(q.refresh.as_deref(), Some("1") | Some("true"))
                || matches!(q.bypass_cache.as_deref(), Some("1") | Some("true")),
            fetch_calendar: true,
            persist: matches!(
                q.persist.as_deref().map(str::trim),
                Some("1") | Some("true") | Some("TRUE") | Some("True")
            ),
        }
    }
}

impl From<PriceActionPostBody> for PaExecArgs {
    fn from(b: PriceActionPostBody) -> Self {
        Self {
            symbol: b.symbol.unwrap_or_else(|| "XAUUSD".to_string()),
            tf: b.timeframe.unwrap_or_else(|| "m15".to_string()),
            htf: b.htf_timeframe.unwrap_or_else(|| "h4".to_string()),
            balance: b
                .account_balance
                .filter(|v| v.is_finite() && *v >= 100.0)
                .unwrap_or(10_000.0),
            risk: b
                .risk_percent
                .filter(|v| v.is_finite() && *v > 0.0)
                .unwrap_or(0.5),
            model: parse_exec_model(b.execution_model.as_deref(), ExecModel::Confirmation),
            setup: b.setup,
            bars_count: b.bars_count.unwrap_or(200),
            source: b.source,
            bypass: b.bypass_cache.unwrap_or(false),
            fetch_calendar: false,
            persist: b.persist.unwrap_or(true),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScorecardItem {
    pub id: &'static str,
    pub name: &'static str,
    pub name_vi: &'static str,
    pub max_score: i32,
    pub score: i32,
    pub reason: String,
    pub reason_vi: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PriceActionScorecard {
    pub total_score: i32,
    pub max_possible_score: i32,
    pub grade: &'static str,
    pub direction: String,
    pub htf_bias: String,
    pub executable: bool,
    pub suggested_risk_pct: f64,
    pub action_vi: &'static str,
    pub action_en: &'static str,
    pub items: Vec<ScorecardItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SignalOutcome {
    pub status: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub direction: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hit_price: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hit_time: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pnl_r: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pips: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exit_bar_index: Option<usize>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PriceActionSignalOut {
    pub symbol: String,
    pub timeframe: String,
    pub htf_timeframe: String,
    pub stance: String,
    pub setup: String,
    pub setup_name_vi: &'static str,
    pub setup_name_en: &'static str,
    pub execution_model: &'static str,
    pub execution_status: &'static str,
    pub confirmed_bar_time: i64,
    pub entry_price: f64,
    pub entry_min: f64,
    pub entry_max: f64,
    pub stop_loss: f64,
    pub take_profit1: f64,
    pub take_profit2: f64,
    pub rr_ratio: f64,
    pub invalidation: String,
    pub invalidation_vi: String,
    pub lot_size: f64,
    pub risk_usd: f64,
    pub risk_percent: f64,
    pub account_balance: f64,
    pub scorecard: PriceActionScorecard,
    pub executable: bool,
    pub notes_vi: Vec<String>,
    pub notes_en: Vec<String>,
    pub timestamp: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub outcome: Option<SignalOutcome>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub alternatives: Option<Vec<PriceActionSignalOut>>,
}

pub(crate) fn exec_model_str(m: ExecModel) -> &'static str {
    match m {
        ExecModel::Confirmation => "confirmation",
        ExecModel::Retest => "retest",
        ExecModel::LimitCe => "limit_ce",
    }
}

pub(crate) struct ScoreSetupInput<'a> {
    pub direction: &'a str,
    pub htf_bias: &'a str,
    pub zone_freshness: &'a str,
    pub rel_atr: f64,
    pub close_third: &'a str,
    pub is_disp: bool,
    pub has_liq: bool,
    pub in_kz: bool,
    pub has_news: bool,
    pub rr: f64,
}

pub(crate) fn score_setup(p: ScoreSetupInput<'_>) -> PriceActionScorecard {
    let ScoreSetupInput {
        direction,
        htf_bias,
        zone_freshness,
        rel_atr,
        close_third,
        is_disp,
        has_liq,
        in_kz,
        has_news,
        rr,
    } = p;
    let htf_sc = if direction == "wait" {
        0
    } else if (direction == "buy" && htf_bias == "bullish")
        || (direction == "sell" && htf_bias == "bearish")
    {
        2
    } else if htf_bias == "neutral" {
        1
    } else {
        0
    };
    let zone_sc = match zone_freshness {
        "untested" => 2,
        "tested_once" => 1,
        _ => 0,
    };
    let close_ok = (direction == "buy" && (close_third == "top_third" || is_disp))
        || (direction == "sell" && (close_third == "bottom_third" || is_disp));
    let candle_sc = if direction != "wait" && rel_atr >= 0.8 && close_ok {
        1
    } else {
        0
    };
    let liq_sc = i32::from(direction != "wait" && has_liq);
    let kz_sc = i32::from(in_kz);
    let news_sc = i32::from(!has_news);
    let rr_sc = i32::from(rr >= 1.95);

    let total = htf_sc + zone_sc + candle_sc + liq_sc + kz_sc + news_sc + rr_sc;
    let grade = if total >= 7 {
        "A"
    } else if total >= 5 {
        "B"
    } else {
        "C"
    };
    let executable = direction != "wait" && total >= MIN_EXECUTABLE_SCORE && htf_sc >= 1 && rr >= 1.95 && !has_news;
    let suggested_risk_pct = if total >= 8 { 1.0 } else if total >= 7 { 0.5 } else { 0.0 };
    let (action_en, action_vi) = if executable {
        ("Execute Grade A Setup", "Vào lệnh chuẩn A+")
    } else {
        ("Skip / Wait", "Đứng ngoài / Chờ")
    };

    PriceActionScorecard {
        total_score: total,
        max_possible_score: 9,
        grade,
        direction: direction.to_string(),
        htf_bias: htf_bias.to_string(),
        executable,
        suggested_risk_pct,
        action_vi,
        action_en,
        items: vec![
            ScorecardItem {
                id: "htf_structure",
                name: "HTF Structure Alignment",
                name_vi: "Cấu trúc HTF (D1/H4) Thuận Chiều",
                max_score: 2,
                score: htf_sc,
                reason: format!("HTF bias {htf_bias}"),
                reason_vi: format!("Cấu trúc HTF {htf_bias}"),
            },
            ScorecardItem {
                id: "zone_freshness",
                name: "POI Zone Freshness",
                name_vi: "Độ Tươi Vùng Giá (POI)",
                max_score: 2,
                score: zone_sc,
                reason: format!("Zone freshness: {zone_freshness}"),
                reason_vi: format!("Độ tươi vùng giá: {zone_freshness}"),
            },
            ScorecardItem {
                id: "signal_candle",
                name: "Signal Candle Quality",
                name_vi: "Nến Tín Hiệu Đạt Chuẩn",
                max_score: 1,
                score: candle_sc,
                reason: format!("Range {rel_atr:.2}x ATR ({close_third})"),
                reason_vi: format!("Biên độ {rel_atr:.2}x ATR ({close_third})"),
            },
            ScorecardItem {
                id: "liquidity",
                name: "Liquidity Logic",
                name_vi: "Thanh Khoản (Sweep / DOL)",
                max_score: 1,
                score: liq_sc,
                reason: if liq_sc == 1 { "Liquidity catalyst confirmed".into() } else { "No clear sweep".into() },
                reason_vi: if liq_sc == 1 { "Có quét thanh khoản / DOL".into() } else { "Chưa rõ quét thanh khoản".into() },
            },
            ScorecardItem {
                id: "killzone",
                name: "Session / Killzone",
                name_vi: "Cửa Sổ Killzone",
                max_score: 1,
                score: kz_sc,
                reason: if kz_sc == 1 { "Inside active Killzone".into() } else { "Outside Killzone".into() },
                reason_vi: if kz_sc == 1 { "Trong giờ Killzone".into() } else { "Ngoài giờ Killzone".into() },
            },
            ScorecardItem {
                id: "news_filter",
                name: "High-Impact News Filter",
                name_vi: "Bộ Lọc Tin Tức Đỏ",
                max_score: 1,
                score: news_sc,
                reason: if news_sc == 1 { "No high-impact news in +/-30m".into() } else { "High-impact news nearby".into() },
                reason_vi: if news_sc == 1 { "Không có tin đỏ +/-30p".into() } else { "Gần giờ tin đỏ".into() },
            },
            ScorecardItem {
                id: "risk_reward",
                name: "Risk : Reward Ratio (>= 2.0)",
                name_vi: "Tỉ Lệ R:R >= 2.0",
                max_score: 1,
                score: rr_sc,
                reason: format!("Planned R:R {rr:.2}:1"),
                reason_vi: format!("Tỉ lệ R:R dự kiến {rr:.2}:1"),
            },
        ],
    }
}

pub(crate) struct FinalizeCtx<'a> {
    pub symbol: &'a str,
    pub timeframe: &'a str,
    pub htf_timeframe: &'a str,
    pub execution_model: ExecModel,
    pub account_balance: f64,
    pub risk_percent: f64,
    pub decimals: u32,
    pub confirmed_bar_time: i64,
    pub current_price: f64,
    pub now_ms: i64,
    pub raw_last_bar_ts: i64,
    pub exit_bar_index: usize,
}

pub(crate) fn empty_signal_out(
    ctx: &FinalizeCtx<'_>,
    reason_en: &str,
    reason_vi: &str,
    htf_bias: &str,
    in_kz: bool,
    has_news: bool,
) -> PriceActionSignalOut {
    let scorecard = score_setup(ScoreSetupInput {
        direction: "wait",
        htf_bias,
        zone_freshness: "none",
        rel_atr: 1.0,
        close_third: "middle_third",
        is_disp: false,
        has_liq: false,
        in_kz,
        has_news,
        rr: 0.0,
    });
    let (setup_en, setup_vi) = setup_metadata("none");
    PriceActionSignalOut {
        symbol: ctx.symbol.to_string(),
        timeframe: ctx.timeframe.to_string(),
        htf_timeframe: ctx.htf_timeframe.to_string(),
        stance: "wait".to_string(),
        setup: "none".to_string(),
        setup_name_vi: setup_vi,
        setup_name_en: setup_en,
        execution_model: exec_model_str(ctx.execution_model),
        execution_status: "none",
        confirmed_bar_time: ctx.confirmed_bar_time,
        entry_price: 0.0,
        entry_min: 0.0,
        entry_max: 0.0,
        stop_loss: 0.0,
        take_profit1: 0.0,
        take_profit2: 0.0,
        rr_ratio: 0.0,
        invalidation: reason_en.to_string(),
        invalidation_vi: reason_vi.to_string(),
        lot_size: 0.0,
        risk_usd: (ctx.account_balance * ctx.risk_percent) / 100.0,
        risk_percent: ctx.risk_percent,
        account_balance: ctx.account_balance,
        scorecard,
        executable: false,
        notes_vi: vec![reason_vi.to_string()],
        notes_en: vec![reason_en.to_string()],
        timestamp: ctx.now_ms,
        outcome: None,
        alternatives: None,
    }
}

pub(crate) fn finalize_candidate(
    c: &PaCandidateSignalOut,
    meta: &PaSingleSignalOut,
    ctx: &FinalizeCtx<'_>,
) -> PriceActionSignalOut {
    let scorecard = score_setup(ScoreSetupInput {
        direction: c.direction,
        htf_bias: meta.htf_bias,
        zone_freshness: c.zone_freshness,
        rel_atr: meta.relative_atr,
        close_third: meta.close_third,
        is_disp: meta.is_displacement,
        has_liq: c.has_liq_or_dol,
        in_kz: meta.is_in_kz,
        has_news: meta.has_news,
        rr: c.rr_ratio,
    });
    let sl_dist = (c.entry_price - c.stop_loss).abs();
    let tp_dist = (c.take_profit1 - c.entry_price).abs();
    let actual_rr = if sl_dist > 0.0 {
        round_dec(tp_dist / sl_dist, 2)
    } else {
        0.0
    };
    let risk_usd = (ctx.account_balance * ctx.risk_percent) / 100.0;
    let lot_size = compute_risk_based_lot_size(ctx.symbol, c.entry_price, c.stop_loss, risk_usd);
    let is_a_qualified = scorecard.executable;

    let mut execution_status = "none";
    let mut notes_vi = Vec::new();
    let mut notes_en = Vec::new();
    let mut stance = "wait".to_string();
    let mut executable = false;

    if is_a_qualified {
        if c.direction == "buy" {
            if ctx.current_price <= c.stop_loss {
                execution_status = "invalidated";
                notes_vi.push(format!("Đã chạm mức cắt lỗ ({:.*} )", ctx.decimals as usize, c.stop_loss));
                notes_en.push(format!("Structural stop loss breached ({:.*} )", ctx.decimals as usize, c.stop_loss));
            } else if ctx.current_price >= c.take_profit1 {
                execution_status = "in_profit";
                notes_vi.push("Đã đạt TP1".to_string());
                notes_en.push("TP1 target reached".to_string());
            } else if ctx.current_price > c.entry_max + tp_dist * 0.65 {
                execution_status = "chased";
                notes_vi.push("Không đuổi giá (>65% tới TP1)".to_string());
                notes_en.push("No chasing: price moved >65% to TP1".to_string());
            } else if ctx.execution_model != ExecModel::Confirmation && ctx.current_price > c.entry_max {
                execution_status = "pending";
            } else {
                execution_status = "in_zone";
            }
        } else if ctx.current_price >= c.stop_loss {
            execution_status = "invalidated";
            notes_vi.push("Đã chạm mức cắt lỗ".to_string());
            notes_en.push("Structural stop loss breached".to_string());
        } else if ctx.current_price <= c.take_profit1 {
            execution_status = "in_profit";
            notes_vi.push("Đã đạt TP1".to_string());
            notes_en.push("TP1 target reached".to_string());
        } else if ctx.current_price < c.entry_min - tp_dist * 0.65 {
            execution_status = "chased";
            notes_vi.push("Không đuổi giá (>65% tới TP1)".to_string());
            notes_en.push("No chasing: price moved >65% to TP1".to_string());
        } else if ctx.execution_model != ExecModel::Confirmation && ctx.current_price < c.entry_min {
            execution_status = "pending";
        } else {
            execution_status = "in_zone";
        }

        if matches!(execution_status, "in_zone" | "pending") {
            executable = true;
            stance = c.direction.to_string();
        }
    }

    let (_, _, _, pip_mult, _, _) = get_symbol_spec(ctx.symbol);
    let outcome = if is_a_qualified {
        let dir_sign = if c.direction == "buy" { 1.0 } else { -1.0 };
        match execution_status {
            "in_profit" => Some(SignalOutcome {
                status: "TP1_HIT",
                direction: Some(c.direction.to_string()),
                hit_price: Some(c.take_profit1),
                hit_time: Some(ctx.raw_last_bar_ts),
                pnl_r: Some(actual_rr),
                pips: Some(round_dec(((c.take_profit1 - c.entry_price) * dir_sign) * pip_mult, 1)),
                exit_bar_index: Some(ctx.exit_bar_index),
            }),
            "invalidated" => Some(SignalOutcome {
                status: "SL_HIT",
                direction: Some(c.direction.to_string()),
                hit_price: Some(c.stop_loss),
                hit_time: Some(ctx.raw_last_bar_ts),
                pnl_r: Some(-1.0),
                pips: Some(round_dec(((c.stop_loss - c.entry_price) * dir_sign) * pip_mult, 1)),
                exit_bar_index: Some(ctx.exit_bar_index),
            }),
            "chased" => Some(SignalOutcome {
                status: "CHASED",
                direction: Some(c.direction.to_string()),
                hit_price: None,
                hit_time: Some(ctx.raw_last_bar_ts),
                pnl_r: None,
                pips: None,
                exit_bar_index: Some(ctx.exit_bar_index),
            }),
            "in_zone" => Some(SignalOutcome {
                status: "ACTIVE",
                direction: Some(c.direction.to_string()),
                hit_price: Some(ctx.current_price),
                hit_time: None,
                pnl_r: if sl_dist > 0.0 {
                    Some(round_dec(((ctx.current_price - c.entry_price) / sl_dist) * dir_sign, 2))
                } else {
                    Some(0.0)
                },
                pips: Some(round_dec(((ctx.current_price - c.entry_price) * dir_sign) * pip_mult, 1)),
                exit_bar_index: Some(ctx.exit_bar_index),
            }),
            _ => Some(SignalOutcome {
                status: "PENDING",
                direction: Some(c.direction.to_string()),
                hit_price: None,
                hit_time: None,
                pnl_r: None,
                pips: None,
                exit_bar_index: Some(ctx.exit_bar_index),
            }),
        }
    } else {
        None
    };

    let (setup_en, setup_vi) = setup_metadata(c.setup);
    PriceActionSignalOut {
        symbol: ctx.symbol.to_string(),
        timeframe: ctx.timeframe.to_string(),
        htf_timeframe: ctx.htf_timeframe.to_string(),
        stance,
        setup: c.setup.to_string(),
        setup_name_vi: setup_vi,
        setup_name_en: setup_en,
        execution_model: exec_model_str(ctx.execution_model),
        execution_status,
        confirmed_bar_time: ctx.confirmed_bar_time,
        entry_price: c.entry_price,
        entry_min: c.entry_min,
        entry_max: c.entry_max,
        stop_loss: c.stop_loss,
        take_profit1: c.take_profit1,
        take_profit2: c.take_profit2,
        rr_ratio: actual_rr,
        invalidation: format!("{setup_en} SL {:.*}", ctx.decimals as usize, c.stop_loss),
        invalidation_vi: format!("{setup_vi} SL {:.*}", ctx.decimals as usize, c.stop_loss),
        lot_size,
        risk_usd,
        risk_percent: ctx.risk_percent,
        account_balance: ctx.account_balance,
        scorecard,
        executable,
        notes_vi,
        notes_en,
        timestamp: ctx.now_ms,
        outcome,
        alternatives: None,
    }
}

pub(crate) fn to_pa_bars(series: &ForexSeriesData) -> Vec<PaBar> {
    series
        .bars
        .iter()
        .map(|b| PaBar {
            ts_ms: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: b.volume,
        })
        .collect()
}

pub(crate) fn has_news_near(news_ms: &[f64], now_ms: f64) -> bool {
    news_ms
        .iter()
        .any(|&t| (t - now_ms).abs() <= 30.0 * 60_000.0)
}

pub(crate) async fn load_high_impact_news_ms(state: &AppState, symbol: &str, bypass: bool) -> Vec<f64> {
    let currs = currencies_for_pair(symbol);
    let cal_res = tokio::time::timeout(
        std::time::Duration::from_millis(600),
        build_desk_calendar(
            &state.http,
            &state.forex_cache,
            &state.calendar_stale,
            &state.calendar_endpoints,
            CalendarFilterParams {
                scope: Some("next_24h"),
                currencies: &currs,
                min_impact: Some("high"),
                limit: Some(60),
                preferred_source: Some("biquote"),
                bypass_cache: bypass,
                week_offset: 0,
            },
        ),
    )
    .await;
    match cal_res {
        Ok(Ok(cal)) => {
            let mut times: Vec<f64> = cal
                .events
                .into_iter()
                .filter_map(|e| DateTime::parse_from_rfc3339(&e.at).ok())
                .map(|dt| dt.timestamp_millis() as f64)
                .collect();
            times.sort_by(f64::total_cmp);
            times
        }
        _ => Vec::new(),
    }
}

pub(crate) async fn fetch_ltf_and_htf(
    state: &AppState,
    symbol: &str,
    tf: &str,
    htf: &str,
    limit: usize,
    source: Option<String>,
    bypass: bool,
) -> Result<(ForexSeriesData, Option<ForexSeriesData>), String> {
    let requested_source = source
        .as_deref()
        .and_then(HistoricalCandleSource::parse_strict);
    let ltf_fut = fetch_forex_series_for_state(
        state,
        FetchSeriesParams {
            symbol: symbol.to_string(),
            timeframe: tf.to_string(),
            lookback_days: None,
            limit: Some(limit),
            before_ts: None,
            source: source.clone(),
            bypass_cache: bypass,
        },
    );
    let htf_fut = fetch_forex_series_for_state(
        state,
        FetchSeriesParams {
            symbol: symbol.to_string(),
            timeframe: htf.to_string(),
            lookback_days: None,
            limit: Some(300),
            before_ts: None,
            source,
            bypass_cache: bypass,
        },
    );
    let (ltf_res, htf_res) = tokio::join!(ltf_fut, htf_fut);
    let ltf = ltf_res?;
    let actual = HistoricalCandleSource::parse_strict(&ltf.source);
    if requested_source.is_some() && actual != requested_source {
        return Err("Requested candle source is unavailable".into());
    }
    let htf = htf_res.ok().filter(|higher| {
        actual.is_some() && HistoricalCandleSource::parse_strict(&higher.source) == actual
    });
    Ok((ltf, htf))
}

async fn execute_signal(state: Arc<AppState>, args: PaExecArgs) -> Response {
    let Some(canon_sym) = resolve_symbol(&args.symbol) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": format!("Invalid symbol: {}", args.symbol) })),
        )
            .into_response();
    };
    let (ltf_series, htf_opt) = match fetch_ltf_and_htf(
        &state,
        &canon_sym,
        &args.tf,
        &args.htf,
        500,
        args.source,
        args.bypass,
    )
    .await
    {
        Ok(pair) => pair,
        Err(err) => {
            return (StatusCode::BAD_GATEWAY, Json(json!({ "error": err }))).into_response()
        }
    };

    let info = pair_info(&canon_sym);
    let mut ltf_bars = to_pa_bars(&ltf_series);
    let tf_ms = timeframe_ms(&normalize_timeframe(&args.tf));
    let now_ms = chrono::Utc::now().timestamp_millis();
    let raw_count = ltf_bars.len();
    let raw_last_ts = ltf_bars.last().map(|b| b.ts_ms as i64).unwrap_or(now_ms);
    let live_price = ltf_bars.last().map(|b| b.close).unwrap_or(0.0);
    let is_unclosed = raw_last_ts > 0 && (now_ms as f64) < (raw_last_ts as f64) + (tf_ms as f64);

    if is_unclosed && raw_count >= 11 {
        ltf_bars.pop();
    }

    let confirmed_bar_time = ltf_bars.last().map(|b| b.ts_ms as i64).unwrap_or(raw_last_ts);
    let sess = build_desk_session(Some(&canon_sym), chrono::Utc::now());
    let in_kz = !sess.killzones.is_empty();
    let news_ms = if args.fetch_calendar {
        load_high_impact_news_ms(&state, &canon_sym, args.bypass).await
    } else {
        Vec::new()
    };
    let has_news = has_news_near(&news_ms, now_ms as f64);

    let ctx = FinalizeCtx {
        symbol: &canon_sym,
        timeframe: &args.tf,
        htf_timeframe: &args.htf,
        execution_model: args.model,
        account_balance: args.balance,
        risk_percent: args.risk,
        decimals: info.decimals,
        confirmed_bar_time,
        current_price: live_price,
        now_ms,
        raw_last_bar_ts: raw_last_ts,
        exit_bar_index: raw_count.saturating_sub(1),
    };

    let signal_out = if raw_count < 10 || (is_unclosed && raw_count < 11) {
        empty_signal_out(
            &ctx,
            "Insufficient confirmed LTF candle data (minimum 10 confirmed bars)",
            "Không đủ dữ liệu nến đã đóng (cần tối thiểu 10 nến)",
            "neutral",
            in_kz,
            has_news,
        )
    } else {
        let htf_bars = htf_opt.as_ref().map(to_pa_bars).unwrap_or_default();
        let cfg = build_pa_config(&canon_sym, &args.tf, &args.htf, args.balance, args.risk, args.model, false);
        let only_setup = parse_setup_type(args.setup.as_deref());
        let raw_eval = evaluate_live_pa_signal(&ltf_bars, &htf_bars, args.balance, &cfg, in_kz, has_news, only_setup);
        match raw_eval.winner {
            Some(ref w) => {
                let mut main_sig = finalize_candidate(w, &raw_eval, &ctx);
                if only_setup.is_none() && !raw_eval.alternatives.is_empty() {
                    let alts: Vec<PriceActionSignalOut> = raw_eval
                        .alternatives
                        .iter()
                        .map(|a| finalize_candidate(a, &raw_eval, &ctx))
                        .filter(|a| a.executable && a.scorecard.grade == "A" && a.setup != "none")
                        .collect();
                    if !alts.is_empty() {
                        main_sig.alternatives = Some(alts);
                    }
                }
                main_sig
            }
            None => empty_signal_out(
                &ctx,
                "No qualified setup detected from the 6 core setups",
                "Không phát hiện setup đạt chuẩn trong 6 setup cốt lõi",
                raw_eval.htf_bias,
                in_kz,
                has_news,
            ),
        }
    };

    let (persisted, tracked_signal_id, source_conflict) = if args.persist && raw_count >= 11 {
        let candle_source = HistoricalCandleSource::parse_strict(&ltf_series.source);
        let sym = canon_sym.clone();
        let tf = args.tf.clone();
        let sig_clone = signal_out.clone();
        let closed_bars = if is_unclosed && ltf_series.bars.len() >= 11 {
            ltf_series.bars[..ltf_series.bars.len() - 1].to_vec()
        } else {
            ltf_series.bars.clone()
        };
        let live_bar_opt = if is_unclosed && ltf_series.bars.len() >= 11 {
            ltf_series.bars.last().map(|b| LiveBarLike {
                timestamp: Some(b.timestamp),
                time: Some(b.timestamp),
                open: b.open,
                high: b.high,
                low: b.low,
                close: b.close,
            })
        } else {
            None
        };
        let st = Arc::clone(&state);
        match tokio::task::spawn_blocking(move || {
            sync_playbook_signal_lifecycle(SyncPlaybookSignalInput {
                symbol: &sym,
                timeframe: &tf,
                signal: &sig_clone,
                ltf_bars: &closed_bars,
                live_bar: live_bar_opt.as_ref(),
                now_ms,
                main_db: &st.main_db,
                candle_db: Some(&st.candle_db),
                candle_source,
            })
        })
        .await
        {
            Ok(Ok(res)) => {
                let id = res
                    .open_signal
                    .as_ref()
                    .map(|r| r.id.clone())
                    .or_else(|| res.display_signal.as_ref().map(|v| v.record.id.clone()));
                (res.created || res.open_signal.is_some(), id, res.source_conflict)
            }
            Ok(Err(err)) => {
                eprintln!(
                    "[desk_price_action] signal sync failed for {canon_sym} {}: {err}",
                    args.tf
                );
                (false, None, false)
            }
            Err(err) => {
                eprintln!("[desk_price_action] signal sync join failed: {err}");
                (false, None, false)
            }
        }
    } else {
        (false, None, false)
    };

    let mut resp = (
        StatusCode::OK,
        Json(json!({
            "success": true,
            "data": signal_out,
            "source": ltf_series.source,
            "persisted": persisted,
            "trackedSignalId": tracked_signal_id,
            "sourceConflict": source_conflict,
        })),
    )
        .into_response();
    resp.headers_mut().insert(
        axum::http::header::CACHE_CONTROL,
        HeaderValue::from_static(if args.bypass {
            "no-store, no-cache, must-revalidate"
        } else {
            "private, max-age=15"
        }),
    );
    resp
}

async fn execute_backtest(state: &AppState, args: PaExecArgs) -> Response {
    let Some(canon_sym) = resolve_symbol(&args.symbol) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": format!("Invalid symbol: {}", args.symbol) })),
        )
            .into_response();
    };
    let count = args.bars_count.clamp(50, 1000);
    let (ltf_series, htf_opt) = match fetch_ltf_and_htf(
        state,
        &canon_sym,
        &args.tf,
        &args.htf,
        count,
        args.source,
        args.bypass,
    )
    .await
    {
        Ok(pair) => pair,
        Err(err) => {
            return (StatusCode::BAD_GATEWAY, Json(json!({ "error": err }))).into_response()
        }
    };

    let all_ltf = to_pa_bars(&ltf_series);
    let start_idx = all_ltf.len().saturating_sub(count);
    let ltf_bars = all_ltf[start_idx..].to_vec();
    let htf_bars = htf_opt.as_ref().map(to_pa_bars).unwrap_or_default();
    let news_ms = if args.fetch_calendar {
        load_high_impact_news_ms(&state, &canon_sym, args.bypass).await
    } else {
        Vec::new()
    };
    let cfg = build_pa_config(&canon_sym, &args.tf, &args.htf, args.balance, args.risk, args.model, false);

    let sym_for_resp = canon_sym.clone();
    let result = tokio::task::spawn_blocking(move || run_pa_backtest(&ltf_bars, &htf_bars, &cfg, &news_ms)).await;

    match result {
        Ok(out) => {
            let mut val = serde_json::to_value(out).unwrap_or_else(|_| json!({}));
            if let Some(obj) = val.as_object_mut() {
                obj.insert("symbol".to_string(), json!(sym_for_resp));
                if let Some(trades) = obj.get_mut("trades").and_then(|v| v.as_array_mut()) {
                    for t in trades {
                        if let Some(setup_name) = t.get("setup").and_then(|s| s.as_str()).map(str::to_string) {
                            let (en, vi) = setup_metadata(&setup_name);
                            if let Some(tobj) = t.as_object_mut() {
                                tobj.insert("setupNameVi".into(), json!(vi));
                                tobj.insert("setupNameEn".into(), json!(en));
                            }
                        }
                    }
                }
                if let Some(sb) = obj.get_mut("setupBreakdown").and_then(|v| v.as_array_mut()) {
                    for item in sb {
                        if let Some(setup_name) = item.get("setup").and_then(|s| s.as_str()).map(str::to_string) {
                            let (en, vi) = setup_metadata(&setup_name);
                            if let Some(iobj) = item.as_object_mut() {
                                iobj.insert("nameVi".into(), json!(vi));
                                iobj.insert("nameEn".into(), json!(en));
                            }
                        }
                    }
                }
            }
            let mut resp = (
                StatusCode::OK,
                Json(json!({ "success": true, "source": ltf_series.source, "data": val })),
            )
                .into_response();
            resp.headers_mut().insert(
                axum::http::header::CACHE_CONTROL,
                HeaderValue::from_static(if args.bypass {
                    "no-store, no-cache, must-revalidate"
                } else {
                    "private, max-age=60"
                }),
            );
            resp
        }
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": format!("Backtest task failed: {err}") })),
        )
            .into_response(),
    }
}

pub async fn get_price_action_signal(
    State(state): State<Arc<AppState>>,
    Query(q): Query<PriceActionQuery>,
) -> Response {
    execute_signal(state, q.into()).await
}

pub async fn post_price_action_signal(
    State(state): State<Arc<AppState>>,
    Json(body): Json<PriceActionPostBody>,
) -> Response {
    execute_signal(state, body.into()).await
}

pub async fn get_price_action_backtest(
    State(state): State<Arc<AppState>>,
    Query(q): Query<PriceActionQuery>,
) -> Response {
    execute_backtest(&state, q.into()).await
}

pub async fn post_price_action_backtest(
    State(state): State<Arc<AppState>>,
    Json(body): Json<PriceActionPostBody>,
) -> Response {
    execute_backtest(&state, body.into()).await
}
