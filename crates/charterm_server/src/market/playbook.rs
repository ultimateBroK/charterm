use crate::db::candle_db::CandleBar;
use crate::market::audit_analytics::{
    compute_audit_analytics, LosingStreakProbabilityRow, PlaybookAuditAnalytics,
    LOSING_STREAK_TABLE,
};
use crate::market::calendar::CalendarEvent;
use crate::market::instruments::{pair_info, resolve_symbol, round_dec};
use crate::market::pa_config::{
    asset_contract_spec, build_pa_config, calculate_loss_per_lot, compute_fixed_a_plus_levels,
    compute_risk_based_lot_size, currencies_for_pair, setup_metadata,
};
use crate::market::schedule::{is_us_edt, normalize_timeframe};
use crate::market::session::build_desk_session;
use crate::market::signal_lifecycle::{SignalStatsSummary, TrackedSignalView};
use crate::routes::desk_price_action::{
    empty_signal_out, exec_model_str, finalize_candidate, FinalizeCtx, PriceActionScorecard,
    PriceActionSignalOut,
};
use charterm_core::ict_smc::{analyze_ict_smc, IctBar, IctOrderBlockZone, IctSmcOptions, IctSmcResult};
use charterm_core::price_action::{
    evaluate_live_pa_signal, run_pa_backtest, ExecModel, PaBacktestResultOut, PaBacktestTradeOut,
    PaBar, PaGradeDistOut, PaSetupStatOut, PaSetupType, PaSingleSignalOut,
};
use chrono::{DateTime, Duration, Timelike, Utc};
use serde::Serialize;
use std::collections::HashSet;

const CORE_PA_SETUPS: [(&str, PaSetupType, &str); 6] = [
    ("trend_pullback", PaSetupType::TrendPullback, "6.1"),
    ("breakout_retest", PaSetupType::BreakoutRetest, "6.2"),
    ("liquidity_sweep_reversal", PaSetupType::LiquiditySweepReversal, "6.3"),
    ("range_fade", PaSetupType::RangeFade, "6.4"),
    ("false_breakout", PaSetupType::FalseBreakout, "6.5"),
    ("smc_a_sequence", PaSetupType::SmcASequence, "6.6"),
];

const EXEC_MODELS_ORDER: [ExecModel; 3] = [
    ExecModel::Confirmation,
    ExecModel::Retest,
    ExecModel::LimitCe,
];

fn setup_section(setup: &str) -> &'static str {
    CORE_PA_SETUPS
        .iter()
        .find(|(s, _, _)| *s == setup)
        .map(|(_, _, sec)| *sec)
        .unwrap_or("6.0")
}

#[derive(Clone)]
pub struct PlaybookPipelineInput {
    pub symbol: String,
    pub timeframe: String,
    pub htf_timeframe: String,
    pub ltf_bars: Vec<CandleBar>,
    pub htf_bars: Vec<CandleBar>,
    pub backtest_ltf_bars: Vec<CandleBar>,
    pub backtest_htf_bars: Vec<CandleBar>,
    pub include_backtest: bool,
    pub execution_model: ExecModel,
    pub account_balance: f64,
    pub risk_percent: f64,
    pub calendar_events: Vec<CalendarEvent>,
    pub now_ms: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookMetricItem {
    pub id: &'static str,
    pub label_vi: &'static str,
    pub label_en: &'static str,
    pub value: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subvalue_vi: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subvalue_en: Option<String>,
    pub tone: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookStageReport {
    pub stage_number: u8,
    pub id: &'static str,
    pub playbook_section: &'static str,
    pub playbook_section_en: String,
    pub title_vi: &'static str,
    pub title_en: &'static str,
    pub question_vi: &'static str,
    pub question_en: &'static str,
    pub verdict_vi: String,
    pub verdict_en: String,
    pub status: &'static str,
    pub status_label_vi: &'static str,
    pub status_label_en: &'static str,
    pub metrics: Vec<PlaybookMetricItem>,
    pub common_mistake_vi: &'static str,
    pub common_mistake_en: &'static str,
    pub fix_advice_vi: &'static str,
    pub fix_advice_en: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StructureBreakChecklistItem {
    pub id: &'static str,
    pub question_vi: &'static str,
    pub question_en: &'static str,
    pub passed: bool,
    pub detail_vi: &'static str,
    pub detail_en: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookStructureStageDetail {
    pub htf_timeframe: String,
    pub ltf_timeframe: String,
    pub htf_bias: String,
    pub ltf_bias: String,
    pub htf_structure_label_vi: &'static str,
    pub htf_structure_label_en: &'static str,
    pub ltf_structure_label_vi: &'static str,
    pub ltf_structure_label_en: &'static str,
    pub last_break_type: &'static str,
    pub last_break_direction: &'static str,
    pub last_break_level: Option<f64>,
    pub last_break_origin_timestamp: Option<i64>,
    pub last_break_timestamp: Option<i64>,
    pub dealing_range_low: f64,
    pub dealing_range_high: f64,
    pub equilibrium: f64,
    pub current_price: f64,
    pub position_in_range_pct: f64,
    pub zone: &'static str,
    pub zone_recommendation_vi: &'static str,
    pub zone_recommendation_en: &'static str,
    pub ote618: f64,
    pub ote705: f64,
    pub ote79: f64,
    pub in_ote_zone: bool,
    pub structure_checklist_score: usize,
    pub structure_checklist: Vec<StructureBreakChecklistItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookPoiZoneItem {
    pub id: String,
    pub kind: &'static str,
    pub direction: &'static str,
    pub label_vi: String,
    pub label_en: String,
    pub low: f64,
    pub high: f64,
    pub midpoint: f64,
    pub freshness: &'static str,
    pub freshness_score: i32,
    pub freshness_label_vi: &'static str,
    pub freshness_label_en: &'static str,
    pub distance_points: f64,
    pub note_vi: &'static str,
    pub note_en: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub origin_timestamp: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub end_timestamp: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mitigated: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookPoiStageDetail {
    pub active_zones: Vec<PlaybookPoiZoneItem>,
    pub total_zones_count: usize,
    pub pdh: f64,
    pub pdl: f64,
    pub nearest_round_numbers: Vec<f64>,
    pub bsl_target: f64,
    pub ssl_target: f64,
    pub has_liquidity_sweep: bool,
    pub sweep_type: &'static str,
    pub sweep_detail_vi: String,
    pub sweep_detail_en: String,
    pub best_zone_freshness: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookCandlePatternItem {
    pub name: &'static str,
    pub name_vi: &'static str,
    pub direction: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookCandleStageDetail {
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub range: f64,
    pub atr14: f64,
    pub range_to_atr: f64,
    pub regime: &'static str,
    pub regime_label_vi: &'static str,
    pub regime_label_en: &'static str,
    pub close_third: &'static str,
    pub close_third_label_vi: &'static str,
    pub close_third_label_en: &'static str,
    pub upper_wick_pct: f64,
    pub lower_wick_pct: f64,
    pub max_wick_pct: f64,
    pub is_pinbar_rejection: bool,
    pub leaves_fvg_imbalance: bool,
    pub patterns: Vec<PlaybookCandlePatternItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookKillzoneWindowStatus {
    pub id: &'static str,
    pub label: &'static str,
    pub ny_hours: String,
    pub vn_hours: String,
    pub vn_start_min: u32,
    pub vn_end_min: u32,
    pub active: bool,
    pub note_vi: &'static str,
    pub note_en: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookSilverBulletStatus {
    pub id: &'static str,
    pub label: &'static str,
    pub ny_hours: String,
    pub vn_hours: String,
    pub active: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookTimingStageDetail {
    pub timestamp: i64,
    pub vn_time_formatted: String,
    pub ny_time_formatted: String,
    pub ny_dst_abbr: &'static str,
    pub is_ny_dst: bool,
    pub is_in_killzone: bool,
    pub active_killzone_label: Option<&'static str>,
    pub killzones: Vec<PlaybookKillzoneWindowStatus>,
    pub is_in_silver_bullet: bool,
    pub active_silver_bullet_label: Option<&'static str>,
    pub silver_bullets: Vec<PlaybookSilverBulletStatus>,
    pub has_high_impact_news_soon: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub upcoming_news_event: Option<CalendarEvent>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub minutes_to_news: Option<i64>,
    pub atr14: f64,
    pub sl_spread_buffer: f64,
    pub estimated_spread_points: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookSetupEvaluationRow {
    pub setup: &'static str,
    pub section: &'static str,
    pub name_vi: &'static str,
    pub name_en: &'static str,
    pub matched: bool,
    pub direction: &'static str,
    pub entry_price: f64,
    pub stop_loss: f64,
    pub take_profit1: f64,
    pub take_profit2: f64,
    pub rr_ratio: f64,
    pub zone_freshness: &'static str,
    pub score: i32,
    pub grade: &'static str,
    pub reason_vi: String,
    pub reason_en: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookExecutionModelComparison {
    pub model: &'static str,
    pub name_vi: &'static str,
    pub name_en: &'static str,
    pub entry_price: f64,
    pub stop_loss: f64,
    pub take_profit1: f64,
    pub rr_ratio: f64,
    pub pros_vi: &'static str,
    pub pros_en: &'static str,
    pub cons_vi: &'static str,
    pub cons_en: &'static str,
    pub recommended: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookSetupStageDetail {
    pub primary_setup: String,
    pub primary_setup_section: &'static str,
    pub primary_setup_name_vi: &'static str,
    pub primary_setup_name_en: &'static str,
    pub execution_model: &'static str,
    pub execution_status: &'static str,
    pub is_chased: bool,
    pub chased_progress_pct: f64,
    pub setups: Vec<PlaybookSetupEvaluationRow>,
    pub execution_models: Vec<PlaybookExecutionModelComparison>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SopChecklistQuestion {
    pub index: usize,
    pub question_vi: &'static str,
    pub question_en: &'static str,
    pub passed: bool,
    pub if_no_action_vi: &'static str,
    pub if_no_action_en: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenRuleItem {
    pub index: usize,
    pub rule_vi: &'static str,
    pub rule_en: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookScorecardStageDetail {
    pub scorecard: PriceActionScorecard,
    pub sop_checklist: Vec<SopChecklistQuestion>,
    pub sop_passed_count: usize,
    pub screen_rules: Vec<ScreenRuleItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StopPlacementOption {
    pub id: &'static str,
    pub name_vi: &'static str,
    pub name_en: &'static str,
    pub formula_vi: &'static str,
    pub formula_en: &'static str,
    pub stop_price: f64,
    pub stop_distance: f64,
    pub lot_size: f64,
    pub rr_to_tp1: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LotQuickLookupCell {
    pub stop_distance: f64,
    pub stop_label: String,
    pub lot_size: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LotQuickLookupRow {
    pub account_balance: f64,
    pub risk_percent: f64,
    pub risk_usd: f64,
    pub lots_by_stop_distance: Vec<LotQuickLookupCell>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DcaHazardRow {
    pub entry_count: usize,
    pub label_vi: String,
    pub label_en: String,
    pub latest_entry_price: f64,
    pub total_lots: f64,
    pub average_entry_price: f64,
    pub stop_price: f64,
    pub loss_at_stop_usd: f64,
    pub account_loss_pct: f64,
    pub exceeds_daily_guard: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DcaTailScenarioRow {
    pub entry_count: usize,
    pub scenario_vi: String,
    pub scenario_en: String,
    pub adverse_price: f64,
    pub loss_usd: f64,
    pub account_loss_pct: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DcaHazardTableResult {
    pub symbol: String,
    pub direction: &'static str,
    pub account_balance: f64,
    pub planned_risk_percent: f64,
    pub planned_risk_usd: f64,
    pub initial_entry_price: f64,
    pub initial_stop_price: f64,
    pub stop_distance: f64,
    pub dca_step_distance: f64,
    pub lot_per_entry: f64,
    pub rows: Vec<DcaHazardRow>,
    pub tail_scenarios: Vec<DcaTailScenarioRow>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookSizingStageDetail {
    pub symbol: String,
    pub direction: &'static str,
    pub account_balance: f64,
    pub risk_percent: f64,
    pub risk_usd: f64,
    pub entry_price: f64,
    pub stop_loss: f64,
    pub stop_distance: f64,
    pub take_profit1: f64,
    pub take_profit2: f64,
    pub rr_ratio: f64,
    pub breakeven_win_rate_pct: f64,
    pub expectancy_at45_wr_r: f64,
    pub expectancy_at55_wr_r: f64,
    pub recommended_lot_size: f64,
    pub loss_per_lot_at_stop: f64,
    pub unit_label: &'static str,
    pub stop_placement_options: Vec<StopPlacementOption>,
    pub quick_lot_table: Vec<LotQuickLookupRow>,
    pub dca_hazard: DcaHazardTableResult,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookOutcomeBreakdown {
    pub tp1_reached_count: usize,
    pub tp2_hit_count: usize,
    pub be_hit_count: usize,
    pub sl_hit_count: usize,
    pub filled_orders_count: usize,
    pub invalidated_orders_count: usize,
    pub chased_orders_count: usize,
    pub expired_orders_count: usize,
    pub tp1_hit_rate_pct: f64,
    pub tp2_hit_rate_pct: f64,
    pub be_hit_rate_pct: f64,
    pub sl_hit_rate_pct: f64,
    pub fill_rate_pct: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookAuditStageDetail {
    pub total_trades: usize,
    pub win_trades: usize,
    pub loss_trades: usize,
    pub win_rate_pct: f64,
    pub expectancy_r: f64,
    pub profit_factor: f64,
    pub max_drawdown_pct: f64,
    pub net_pnl_usd: f64,
    pub return_pct: f64,
    pub total_pnl_r: f64,
    pub avg_bars_held: i64,
    pub sample_candles: usize,
    pub period_start_ms: Option<i64>,
    pub period_end_ms: Option<i64>,
    pub avg_mae_points: f64,
    pub avg_mfe_points: f64,
    pub mae_to_stop_ratio: f64,
    pub mfe_to_tp_ratio: f64,
    pub mae_diagnostic_vi: &'static str,
    pub mae_diagnostic_en: &'static str,
    pub mfe_diagnostic_vi: &'static str,
    pub mfe_diagnostic_en: &'static str,
    pub grade_distribution: PaGradeDistOut,
    pub executable_grade_a_count: usize,
    pub outcome_breakdown: PlaybookOutcomeBreakdown,
    pub setup_breakdown: Vec<PaSetupStatOut>,
    pub losing_streak_table: Vec<LosingStreakProbabilityRow>,
    pub analytics: PlaybookAuditAnalytics,
    pub recent_trades: Vec<PaBacktestTradeOut>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookTopVerdict {
    pub question1_direction_vi: String,
    pub question1_direction_en: String,
    pub question2_zone_vi: String,
    pub question2_zone_en: String,
    pub question3_action_vi: String,
    pub question3_action_en: String,
    pub grade: &'static str,
    pub total_score: i32,
    pub max_score: i32,
    pub verdict_title_vi: &'static str,
    pub verdict_title_en: &'static str,
    pub verdict_summary_vi: String,
    pub verdict_summary_en: String,
    pub executable: bool,
    pub stance: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybookTelemetryReport {
    pub symbol: String,
    pub timeframe: String,
    pub htf_timeframe: String,
    pub execution_model: &'static str,
    pub account_balance: f64,
    pub risk_percent: f64,
    pub current_price: f64,
    pub decimals: u32,
    pub confirmed_bar_time: i64,
    pub recent_candles: Vec<CandleBar>,
    pub top_verdict: PlaybookTopVerdict,
    pub stages: Vec<PlaybookStageReport>,
    pub stage1_structure: PlaybookStructureStageDetail,
    pub stage2_poi: PlaybookPoiStageDetail,
    pub stage3_candle: PlaybookCandleStageDetail,
    pub stage4_timing: PlaybookTimingStageDetail,
    pub stage5_setups: PlaybookSetupStageDetail,
    pub stage6_scorecard: PlaybookScorecardStageDetail,
    pub stage7_sizing: PlaybookSizingStageDetail,
    pub stage8_audit: PlaybookAuditStageDetail,
    pub signal: PriceActionSignalOut,
    pub backtest: PaBacktestResultOut,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tracked_signal: Option<TrackedSignalView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub live_stats: Option<SignalStatsSummary>,
}

fn fmt_px(n: f64, decimals: u32) -> String {
    if n.is_finite() {
        format!("{:.*}", decimals.min(10) as usize, n)
    } else {
        "n/a".to_string()
    }
}

fn hm_label(start_min: u32, end_min: u32) -> String {
    let pad = |m: u32| {
        let w = m % 1440;
        format!("{:02}:{:02}", w / 60, w % 60)
    };
    format!("{}-{}", pad(start_min), pad(if end_min == 1440 { 0 } else { end_min }))
}

fn format_clock_utc_offset(ms: i64, offset_minutes: i64) -> String {
    let local = DateTime::from_timestamp_millis(ms).unwrap_or_default() + Duration::minutes(offset_minutes);
    format!("{:02}:{:02}", local.hour(), local.minute())
}

fn to_ict_bars(bars: &[CandleBar]) -> Vec<IctBar> {
    bars.iter()
        .map(|b| IctBar {
            timestamp: b.timestamp as f64,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: Some(b.volume),
        })
        .collect()
}

fn candle_bars_to_pa(bars: &[CandleBar]) -> Vec<PaBar> {
    bars.iter()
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

fn compute_pa_atr14(bars: &[CandleBar]) -> f64 {
    if bars.len() < 2 {
        return bars.first().map(|b| b.high - b.low).unwrap_or(0.0);
    }
    let start = bars.len().saturating_sub(15);
    let mut sum = 0.0;
    let mut cnt = 0usize;
    for i in (start + 1)..bars.len() {
        let cur = &bars[i];
        let prev = &bars[i - 1];
        let tr = (cur.high - cur.low)
            .max((cur.high - prev.close).abs())
            .max((cur.low - prev.close).abs());
        sum += tr;
        cnt += 1;
    }
    if cnt > 0 { sum / cnt as f64 } else { 0.0 }
}

fn infer_bias_str(smc: Option<&IctSmcResult>, bars: &[CandleBar]) -> &'static str {
    if let Some(res) = smc {
        if let Some(last) = res.structure.last() {
            return if last.direction == "bull" { "bullish" } else { "bearish" };
        }
        if let Some(pd) = &res.premium_discount {
            if pd.impulse == "up" {
                return "bullish";
            }
            if pd.impulse == "down" {
                return "bearish";
            }
        }
    }
    if bars.len() >= 6 {
        let mid = bars.len() / 2;
        if bars.last().unwrap().close > bars[mid].close && bars[mid].close > bars[0].close {
            return "bullish";
        }
        if bars.last().unwrap().close < bars[mid].close && bars[mid].close < bars[0].close {
            return "bearish";
        }
    }
    "neutral"
}

fn structure_labels(bias: &str) -> (&'static str, &'static str) {
    match bias {
        "bullish" => ("Tăng (HH + HL)", "Bullish (HH + HL)"),
        "bearish" => ("Giảm (LH + LL)", "Bearish (LH + LL)"),
        _ => ("Đi ngang", "Range"),
    }
}

fn freshness_score(freshness: &str) -> i32 {
    match freshness {
        "untested" => 2,
        "tested_once" => 1,
        _ => 0,
    }
}

fn freshness_labels(freshness: &str) -> (&'static str, &'static str) {
    match freshness {
        "untested" => ("Chưa test (2 điểm)", "Untested (2 pts)"),
        "tested_once" => ("Đã test 1 lần (1 điểm)", "Tested once (1 pt)"),
        _ => ("Chạm 3+ lần (0 điểm, vùng yếu)", "Tested 3+ times (0 pts, weak zone)"),
    }
}

fn touches_after(bars: &[CandleBar], start_index: usize, low: f64, high: f64) -> usize {
    let mut touches = 0usize;
    let mut inside = false;
    for bar in bars.iter().skip(start_index + 1) {
        let hit = bar.low <= high && bar.high >= low;
        if hit && !inside {
            touches += 1;
        }
        inside = hit;
    }
    touches
}

fn freshness_from_touches(count: usize) -> &'static str {
    if count == 0 {
        "untested"
    } else if count == 1 {
        "tested_once"
    } else {
        "tested_multiple"
    }
}

fn round_step(symbol: &str, price: f64) -> f64 {
    let spec = asset_contract_spec(symbol);
    let up = symbol.to_uppercase();
    if spec.category == "gold" {
        if price >= 1000.0 { 50.0 } else { 10.0 }
    } else if spec.category == "crypto" {
        if price >= 10_000.0 { 1000.0 } else { 100.0 }
    } else if up.contains("JPY") {
        0.5
    } else if spec.category == "forex" {
        0.005
    } else if spec.category == "index" {
        50.0
    } else {
        (price * 0.005).max(1.0)
    }
}

fn nearest_round_numbers(price: f64, step: f64) -> Vec<f64> {
    if !(step > 0.0 && price > 0.0) {
        return Vec::new();
    }
    let base = (price / step).round() * step;
    [-1.0, 0.0, 1.0]
        .iter()
        .map(|k| round_dec(base + k * step, 5))
        .collect()
}

fn previous_day_extremes(bars: &[CandleBar], fallback: f64) -> (f64, f64) {
    if bars.is_empty() {
        return (fallback, fallback);
    }
    let last_day = bars.last().unwrap().timestamp.div_euclid(86_400_000);
    let prior: Vec<&CandleBar> = bars
        .iter()
        .filter(|b| b.timestamp.div_euclid(86_400_000) < last_day)
        .collect();
    if prior.is_empty() {
        let pool = &bars[..bars.len().saturating_sub(1)];
        let slice = if pool.is_empty() { bars } else { pool };
        let pdh = slice.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
        let pdl = slice.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);
        return (pdh, pdl);
    }
    let prev_day = prior.last().unwrap().timestamp.div_euclid(86_400_000);
    let day_bars: Vec<&CandleBar> = prior
        .into_iter()
        .filter(|b| b.timestamp.div_euclid(86_400_000) == prev_day)
        .collect();
    let pdh = day_bars.iter().map(|b| b.high).fold(f64::NEG_INFINITY, f64::max);
    let pdl = day_bars.iter().map(|b| b.low).fold(f64::INFINITY, f64::min);
    (pdh, pdl)
}

fn zero_backtest_out(balance: f64, total_candles: usize) -> PaBacktestResultOut {
    PaBacktestResultOut {
        total_candles,
        initial_balance: balance,
        final_balance: balance,
        total_pnl_usd: 0.0,
        total_pnl_r: 0.0,
        return_pct: 0.0,
        total_trades: 0,
        win_trades: 0,
        loss_trades: 0,
        win_rate: 0.0,
        loss_rate: 0.0,
        avg_win_r: 0.0,
        avg_loss_r: 0.0,
        expectancy_r: 0.0,
        profit_factor: 0.0,
        max_drawdown_pct: 0.0,
        max_drawdown_usd: 0.0,
        avg_mae_points: 0.0,
        avg_mfe_points: 0.0,
        avg_stop_distance: 0.0,
        avg_tp1_distance: 0.0,
        avg_bars_held: 0,
        grade_distribution: PaGradeDistOut {
            grade_a: 0,
            grade_b: 0,
            grade_c: 0,
            skipped_trades: 0,
        },
        executable_grade_a_count: 0,
        end_of_data_count: 0,
        setup_breakdown: Vec::new(),
        equity_curve: Vec::new(),
        trades: Vec::new(),
        pending_orders_count: 0,
        filled_orders_count: 0,
        invalidated_orders_count: 0,
        chased_orders_count: 0,
        expired_orders_count: 0,
        tp1_reached_count: 0,
        tp2_hit_count: 0,
        be_hit_count: 0,
        sl_hit_count: 0,
        tp1_hit_rate_pct: 0.0,
        tp2_hit_rate_pct: 0.0,
        be_hit_rate_pct: 0.0,
        sl_hit_rate_pct: 0.0,
        fill_rate_pct: 0.0,
    }
}

fn loss_at_price(symbol: &str, direction: &str, entries: &[f64], lot: f64, adverse_price: f64) -> f64 {
    let mut loss = 0.0;
    for &entry in entries {
        let worse = if direction == "buy" {
            adverse_price.min(entry)
        } else {
            adverse_price.max(entry)
        };
        let (per_lot, _) = calculate_loss_per_lot(symbol, entry, worse);
        loss += per_lot * lot;
    }
    round_dec(loss, 2)
}

#[allow(clippy::too_many_arguments)]
pub fn build_dca_hazard_table(
    symbol: &str,
    direction: &str,
    account_balance: f64,
    risk_percent: f64,
    entry_price: f64,
    stop_distance: f64,
    dca_step_opt: Option<f64>,
    lot_opt: Option<f64>,
    max_adds: usize,
) -> DcaHazardTableResult {
    let sym = symbol.to_uppercase();
    let dir: &'static str = if direction == "sell" { "sell" } else { "buy" };
    let bal = if account_balance > 0.0 { account_balance } else { 10_000.0 };
    let risk_pct = if risk_percent > 0.0 { risk_percent } else { 0.5 };
    let sl_dist = if stop_distance.abs() > 0.0 {
        stop_distance.abs()
    } else {
        (entry_price * 0.002).max(0.0001)
    };
    let dca_step = dca_step_opt.filter(|v| *v > 0.0).unwrap_or(sl_dist * 0.625);
    let caps = max_adds.clamp(1, 8);
    let planned_stop = if dir == "buy" { entry_price - sl_dist } else { entry_price + sl_dist };
    let (loss_per_lot, _) = calculate_loss_per_lot(&sym, entry_price, planned_stop);
    let risk_usd = (bal * risk_pct) / 100.0;
    let sized = lot_opt
        .filter(|v| *v > 0.0)
        .unwrap_or_else(|| {
            if loss_per_lot > 0.0 {
                round_dec(((risk_usd / loss_per_lot) * 1000.0).round() / 1000.0, 3).max(0.01)
            } else {
                0.01
            }
        });

    let mut rows = Vec::new();
    for n in 1..=caps {
        let entries: Vec<f64> = (0..n)
            .map(|i| if dir == "buy" { entry_price - (i as f64) * dca_step } else { entry_price + (i as f64) * dca_step })
            .collect();
        let latest = *entries.last().unwrap();
        let avg = entries.iter().sum::<f64>() / n as f64;
        let stop = if dir == "buy" { latest - sl_dist } else { latest + sl_dist };
        let loss_usd = loss_at_price(&sym, dir, &entries, sized, stop);
        let acc_pct = round_dec((loss_usd / bal) * 100.0, 2);
        rows.push(DcaHazardRow {
            entry_count: n,
            label_vi: if n == 1 { "1 (kế hoạch)".into() } else { n.to_string() },
            label_en: if n == 1 { "1 (plan)".into() } else { n.to_string() },
            latest_entry_price: latest,
            total_lots: round_dec(n as f64 * sized, 3),
            average_entry_price: avg,
            stop_price: stop,
            loss_at_stop_usd: loss_usd,
            account_loss_pct: acc_pct,
            exceeds_daily_guard: acc_pct > risk_pct + 0.05,
        });
    }

    let mut tail_scenarios = Vec::new();
    let near_gap = (dca_step * 2.0).max(sl_dist * 1.25);
    let deep_gap = (dca_step * 5.0).max(sl_dist * 3.0);
    for n in [3usize, 4, 5].into_iter().filter(|c| *c <= caps) {
        let stop_px = rows[n - 1].stop_price;
        let entries: Vec<f64> = (0..n)
            .map(|i| if dir == "buy" { entry_price - (i as f64) * dca_step } else { entry_price + (i as f64) * dca_step })
            .collect();
        for (gap, tag_vi, tag_en) in [
            (near_gap, "trượt nhẹ qua stop", "slips just through the stop"),
            (deep_gap, "gap tin, đi sâu qua stop", "news gap runs through the stop"),
        ] {
            let adverse = if dir == "buy" { stop_px - gap } else { stop_px + gap };
            let loss_usd = loss_at_price(&sym, dir, &entries, sized, adverse);
            tail_scenarios.push(DcaTailScenarioRow {
                entry_count: n,
                scenario_vi: format!("Nhồi {n} lần, {tag_vi}"),
                scenario_en: format!("{n} adds, {tag_en}"),
                adverse_price: adverse,
                loss_usd,
                account_loss_pct: round_dec((loss_usd / bal) * 100.0, 2),
            });
        }
    }

    DcaHazardTableResult {
        symbol: sym,
        direction: dir,
        account_balance: bal,
        planned_risk_percent: risk_pct,
        planned_risk_usd: round_dec(risk_usd, 2),
        initial_entry_price: entry_price,
        initial_stop_price: planned_stop,
        stop_distance: sl_dist,
        dca_step_distance: dca_step,
        lot_per_entry: sized,
        rows,
        tail_scenarios,
    }
}

fn quick_lot_stops(symbol: &str) -> [f64; 4] {
    let spec = asset_contract_spec(symbol);
    let up = symbol.to_uppercase();
    if spec.category == "gold" {
        [3.0, 5.0, 8.0, 12.0]
    } else if spec.category == "crypto" {
        if up.contains("BTC") { [200.0, 500.0, 800.0, 1200.0] } else { [20.0, 40.0, 80.0, 120.0] }
    } else if up.contains("JPY") {
        [0.1, 0.2, 0.3, 0.5]
    } else if spec.category == "forex" {
        [0.001, 0.002, 0.003, 0.005]
    } else {
        [5.0, 10.0, 20.0, 40.0]
    }
}

fn refined_ob_bounds(ob: &IctOrderBlockZone, atr: f64) -> Option<(f64, f64, f64)> {
    let full_span = ob.top - ob.bottom;
    if !full_span.is_finite() || full_span <= 0.0 {
        return None;
    }
    if atr > 0.0 && full_span > atr * 2.6 {
        let body_low = ob.body_bottom.min(ob.body_top);
        let body_high = ob.body_bottom.max(ob.body_top);
        let body_span = body_high - body_low;
        if body_span >= atr * 0.15 && body_span <= atr * 2.8 {
            let mid = if ob.mean_threshold > 0.0 { ob.mean_threshold } else { (body_low + body_high) / 2.0 };
            return Some((body_low, body_high, mid));
        }
        if full_span > atr * 3.4 {
            return None;
        }
    }
    let mid = if ob.mean_threshold > 0.0 { ob.mean_threshold } else { (ob.bottom + ob.top) / 2.0 };
    Some((ob.bottom, ob.top, mid))
}

fn build_poi_zones(
    symbol: &str,
    bars: &[CandleBar],
    smc: Option<&IctSmcResult>,
    price: f64,
    decimals: u32,
    atr: f64,
) -> Vec<PlaybookPoiZoneItem> {
    let Some(res) = smc else { return Vec::new(); };
    let usable_fvgs: Vec<_> = res
        .fvg
        .iter()
        .filter(|f| !f.inversion && !f.mitigated && f.top > f.bottom && (atr <= 0.0 || ((f.top - f.bottom) >= atr * 0.12 && (f.top - f.bottom) <= atr * 3.0)))
        .collect();
    let active_obs: Vec<_> = res.order_blocks.iter().filter(|o| o.status == "active").collect();

    let mut consumed_fvg = HashSet::new();
    let mut consumed_ob = HashSet::new();
    let mut area_candidates: Vec<(usize, PlaybookPoiZoneItem)> = Vec::new();

    for ob in &active_obs {
        let Some((ob_low, ob_high, ob_mid)) = refined_ob_bounds(ob, atr) else { continue; };
        let Some(overlap) = usable_fvgs.iter().find(|f| f.direction == ob.direction && ob_low <= f.top && f.bottom <= ob_high) else { continue; };
        consumed_ob.insert(ob.index);
        consumed_fvg.insert(overlap.index);
        let low = ob_low.min(overlap.bottom);
        let high = ob_high.max(overlap.top);
        for extra in &usable_fvgs {
            if extra.direction == ob.direction && low <= extra.top && extra.bottom <= high {
                consumed_fvg.insert(extra.index);
            }
        }
        let origin_idx = ob.index.max(overlap.index);
        let fresh = freshness_from_touches(touches_after(bars, origin_idx, low, high));
        let (f_vi, f_en) = freshness_labels(fresh);
        let mid = (ob_mid + overlap.ce) / 2.0;
        let dist = (price - low).abs().min((price - high).abs()).min((price - mid).abs());
        area_candidates.push((origin_idx, PlaybookPoiZoneItem {
            id: format!("confluence-{}-{}", ob.index, overlap.index),
            kind: "OB_FVG_CONFLUENCE",
            direction: ob.direction,
            label_vi: "Hợp lưu OB + FVG".into(),
            label_en: "OB + FVG confluence".into(),
            low,
            high,
            midpoint: mid,
            freshness: fresh,
            freshness_score: freshness_score(fresh),
            freshness_label_vi: f_vi,
            freshness_label_en: f_en,
            distance_points: dist,
            note_vi: "Ưu tiên limit tại CE 50% khi OB nằm cạnh FVG còn hiệu lực (Mục 4.3, 6.6).",
            note_en: "Prefer a limit at the 50% CE when an active OB sits on a live FVG (Sections 4.3, 6.6).",
            origin_timestamp: Some((ob.timestamp.min(overlap.timestamp)) as i64),
            end_timestamp: None,
            mitigated: Some(false),
        }));
    }

    for ob in active_obs {
        if consumed_ob.contains(&ob.index) { continue; }
        let Some((low, high, mid)) = refined_ob_bounds(ob, atr) else { continue; };
        let fresh = freshness_from_touches(touches_after(bars, ob.index, low, high));
        let (f_vi, f_en) = freshness_labels(fresh);
        area_candidates.push((ob.index, PlaybookPoiZoneItem {
            id: format!("ob-{}", ob.index),
            kind: "OB",
            direction: ob.direction,
            label_vi: if ob.direction == "bull" { "Order Block cầu".into() } else { "Order Block cung".into() },
            label_en: if ob.direction == "bull" { "Demand order block".into() } else { "Supply order block".into() },
            low,
            high,
            midpoint: mid,
            freshness: fresh,
            freshness_score: freshness_score(fresh),
            freshness_label_vi: f_vi,
            freshness_label_en: f_en,
            distance_points: (price - mid).abs(),
            note_vi: "Vô hiệu khi đóng cửa xuyên quá Mean Threshold 50% (Mục 4.3).",
            note_en: "Invalid once price closes through the 50% mean threshold (Section 4.3).",
            origin_timestamp: Some(ob.timestamp as i64),
            end_timestamp: ob.mitigated_timestamp.map(|v| v as i64),
            mitigated: Some(ob.status != "active"),
        }));
    }

    for fvg in usable_fvgs {
        if consumed_fvg.contains(&fvg.index) { continue; }
        let fresh = freshness_from_touches(touches_after(bars, fvg.index, fvg.bottom, fvg.top));
        let (f_vi, f_en) = freshness_labels(fresh);
        area_candidates.push((fvg.index, PlaybookPoiZoneItem {
            id: format!("fvg-{}", fvg.index),
            kind: "FVG",
            direction: fvg.direction,
            label_vi: if fvg.direction == "bull" { "FVG tăng, CE 50%".into() } else { "FVG giảm, CE 50%".into() },
            label_en: if fvg.direction == "bull" { "Bullish FVG, 50% CE".into() } else { "Bearish FVG, 50% CE".into() },
            low: fvg.bottom,
            high: fvg.top,
            midpoint: fvg.ce,
            freshness: fresh,
            freshness_score: freshness_score(fresh),
            freshness_label_vi: f_vi,
            freshness_label_en: f_en,
            distance_points: (price - fvg.ce).abs(),
            note_vi: "Ưu tiên limit tại CE. Hết hiệu lực khi lấp đầy và đóng cửa qua vùng.",
            note_en: "Prefer a limit at CE. Invalid after a full fill and a close through the gap.",
            origin_timestamp: Some(fvg.timestamp as i64),
            end_timestamp: fvg.mitigated_timestamp.map(|v| v as i64),
            mitigated: Some(fvg.mitigated),
        }));
    }

    area_candidates.sort_by(|a, b| {
        let prio = |k: &str| match k { "OB_FVG_CONFLUENCE" => 3, "OB" => 2, "FVG" => 1, _ => 0 };
        prio(b.1.kind)
            .cmp(&prio(a.1.kind))
            .then_with(|| b.1.freshness_score.cmp(&a.1.freshness_score))
            .then_with(|| a.1.distance_points.total_cmp(&b.1.distance_points))
    });
    let gap_margin = if atr > 0.0 { atr * 0.25 } else { 0.0 };
    let mut zones: Vec<PlaybookPoiZoneItem> = Vec::new();
    let mut accepted_origins: Vec<(usize, String, f64, f64)> = Vec::new();
    for (orig, z) in area_candidates {
        let dup = accepted_origins.iter().any(|(_, dir, kl, kh)| {
            dir == z.direction && (kl - gap_margin) <= z.high && z.low <= (kh + gap_margin)
        });
        if !dup {
            accepted_origins.push((orig, z.direction.to_string(), z.low, z.high));
            zones.push(z);
        }
    }

    let (pdh, pdl) = previous_day_extremes(bars, price);
    for (id, level, l_vi, l_en) in [
        ("pdh", pdh, "Đỉnh ngày trước (PDH)", "Prior day high (PDH)"),
        ("pdl", pdl, "Đáy ngày trước (PDL)", "Prior day low (PDL)"),
    ] {
        let fresh = freshness_from_touches(touches_after(bars, 0, level, level));
        let (f_vi, f_en) = freshness_labels(fresh);
        zones.push(PlaybookPoiZoneItem {
            id: id.into(),
            kind: "PDH_PDL",
            direction: "neutral",
            label_vi: l_vi.into(),
            label_en: l_en.into(),
            low: level,
            high: level,
            midpoint: level,
            freshness: fresh,
            freshness_score: freshness_score(fresh),
            freshness_label_vi: f_vi,
            freshness_label_en: f_en,
            distance_points: (price - level).abs(),
            note_vi: "Nhịp săn trong ngày kinh điển (Mục 4.2).",
            note_en: "Classic intraday liquidity raid (Section 4.2).",
            origin_timestamp: None,
            end_timestamp: None,
            mitigated: None,
        });
    }

    for level in nearest_round_numbers(price, round_step(symbol, price)) {
        let fresh = freshness_from_touches(touches_after(bars, 0, level, level));
        let (f_vi, f_en) = freshness_labels(fresh);
        let lv = fmt_px(level, decimals);
        zones.push(PlaybookPoiZoneItem {
            id: format!("round-{level}"),
            kind: "ROUND_NUMBER",
            direction: "neutral",
            label_vi: format!("Số tròn {lv}"),
            label_en: format!("Round number {lv}"),
            low: level,
            high: level,
            midpoint: level,
            freshness: fresh,
            freshness_score: freshness_score(fresh),
            freshness_label_vi: f_vi,
            freshness_label_en: f_en,
            distance_points: (price - level).abs(),
            note_vi: "Lệnh dừng và chốt lời tập trung ở số tròn (Osler, Mục 4.2).",
            note_en: "Stops and targets cluster at round numbers (Osler, Section 4.2).",
            origin_timestamp: None,
            end_timestamp: None,
            mitigated: None,
        });
    }

    let mut pools: Vec<_> = res.liquidity.iter().collect();
    pools.sort_by(|a, b| (a.level - price).abs().total_cmp(&(b.level - price).abs()));
    for pool in pools.into_iter().take(2) {
        let fresh = if pool.swept { "tested_multiple" } else { "untested" };
        let (f_vi, f_en) = freshness_labels(fresh);
        let lbl = if pool.side == "buy_side" { "Draw on Liquidity BSL" } else { "Draw on Liquidity SSL" };
        zones.push(PlaybookPoiZoneItem {
            id: format!("liq-{}-{}", pool.side, pool.level),
            kind: "LIQUIDITY_POOL",
            direction: if pool.side == "buy_side" { "bear" } else { "bull" },
            label_vi: lbl.into(),
            label_en: lbl.into(),
            low: pool.level,
            high: pool.level,
            midpoint: pool.level,
            freshness: fresh,
            freshness_score: freshness_score(fresh),
            freshness_label_vi: f_vi,
            freshness_label_en: f_en,
            distance_points: (price - pool.level).abs(),
            note_vi: if pool.swept { "Đã quét. Hết vai trò nam châm." } else { "Chưa quét. Mục tiêu hút thanh khoản." },
            note_en: if pool.swept { "Already swept. Magnet role is done." } else { "Unswept. Liquidity draw target." },
            origin_timestamp: None,
            end_timestamp: None,
            mitigated: None,
        });
    }

    zones.sort_by(|a, b| {
        a.distance_points
            .total_cmp(&b.distance_points)
            .then_with(|| b.freshness_score.cmp(&a.freshness_score))
    });
    zones.truncate(7);
    zones
}

struct SingleEvalParams<'a> {
    canon_sym: &'a str,
    tf: &'a str,
    htf: &'a str,
    pa_ltf: &'a [PaBar],
    pa_htf: &'a [PaBar],
    balance: f64,
    risk: f64,
    model: ExecModel,
    only_setup: Option<PaSetupType>,
    in_kz: bool,
    has_news: bool,
    raw_eval_cache: Option<&'a PaSingleSignalOut>,
    ctx: &'a FinalizeCtx<'a>,
}

fn eval_single_signal_out(p: SingleEvalParams<'_>) -> PriceActionSignalOut {
    if p.pa_ltf.len() < 10 {
        return empty_signal_out(
            p.ctx,
            "Insufficient confirmed LTF candle data (minimum 10 confirmed bars)",
            "Không đủ dữ liệu nến đã đóng (cần tối thiểu 10 nến)",
            "neutral",
            p.in_kz,
            p.has_news,
        );
    }
    let cfg = build_pa_config(p.canon_sym, p.tf, p.htf, p.balance, p.risk, p.model, false);
    let owned_eval;
    let raw_eval = match p.raw_eval_cache {
        Some(cached) => cached,
        None => {
            owned_eval = evaluate_live_pa_signal(
                p.pa_ltf,
                p.pa_htf,
                p.balance,
                &cfg,
                p.in_kz,
                p.has_news,
                p.only_setup,
            );
            &owned_eval
        }
    };
    match raw_eval.winner {
        Some(ref w) => {
            let mut out = finalize_candidate(w, raw_eval, p.ctx);
            if p.only_setup.is_none() && !raw_eval.alternatives.is_empty() {
                let alts: Vec<PriceActionSignalOut> = raw_eval
                    .alternatives
                    .iter()
                    .map(|a| finalize_candidate(a, raw_eval, p.ctx))
                    .filter(|a| a.executable && a.scorecard.grade == "A" && a.setup != "none")
                    .collect();
                if !alts.is_empty() {
                    out.alternatives = Some(alts);
                }
            }
            out
        }
        None => empty_signal_out(
            p.ctx,
            "No qualified setup detected from the 6 core playbook setups",
            "Không phát hiện setup đạt chuẩn trong 6 setup cốt lõi",
            raw_eval.htf_bias,
            p.in_kz,
            p.has_news,
        ),
    }
}

#[allow(clippy::too_many_arguments)]
fn stage_report(
    stage_number: u8,
    id: &'static str,
    playbook_section: &'static str,
    title_vi: &'static str,
    title_en: &'static str,
    question_vi: &'static str,
    question_en: &'static str,
    status: &'static str,
    verdict_vi: String,
    verdict_en: String,
    metrics: Vec<PlaybookMetricItem>,
    common_mistake_vi: &'static str,
    common_mistake_en: &'static str,
    fix_advice_vi: &'static str,
    fix_advice_en: &'static str,
) -> PlaybookStageReport {
    let (status_label_vi, status_label_en) = match status {
        "pass" => ("ĐẠT CHUẨN", "QUALIFIED"),
        "warn" => ("CHỜ XÁC NHẬN", "WAIT FOR CONFIRMATION"),
        _ => ("VI PHẠM LUẬT", "RULE BREACH"),
    };
    PlaybookStageReport {
        stage_number,
        id,
        playbook_section,
        playbook_section_en: playbook_section.replacen("Mục ", "Sec ", 1),
        title_vi,
        title_en,
        question_vi,
        question_en,
        verdict_vi,
        verdict_en,
        status,
        status_label_vi,
        status_label_en,
        metrics,
        common_mistake_vi,
        common_mistake_en,
        fix_advice_vi,
        fix_advice_en,
    }
}

fn metric(
    id: &'static str,
    label_vi: &'static str,
    label_en: &'static str,
    value: String,
    tone: &'static str,
    subvalue_vi: Option<String>,
    subvalue_en: Option<String>,
) -> PlaybookMetricItem {
    PlaybookMetricItem {
        id,
        label_vi,
        label_en,
        value,
        subvalue_vi,
        subvalue_en,
        tone,
    }
}

pub fn run_playbook_pipeline(input: PlaybookPipelineInput) -> PlaybookTelemetryReport {
    let symbol = resolve_symbol(&input.symbol).unwrap_or_else(|| input.symbol.trim().to_uppercase());
    let timeframe = normalize_timeframe(&input.timeframe);
    let htf_timeframe = normalize_timeframe(&input.htf_timeframe);
    let decimals = pair_info(&symbol).decimals;
    let balance = if input.account_balance > 0.0 { input.account_balance } else { 10_000.0 };
    let risk_pct = if input.risk_percent > 0.0 { input.risk_percent } else { 0.5 };
    let ltf_bars: Vec<CandleBar> = input.ltf_bars.into_iter().filter(|b| b.close.is_finite()).collect();
    let htf_bars: Vec<CandleBar> = input.htf_bars.into_iter().filter(|b| b.close.is_finite()).collect();
    let now_ms = if input.now_ms > 0 {
        input.now_ms
    } else {
        ltf_bars.last().map(|b| b.timestamp).unwrap_or_else(|| Utc::now().timestamp_millis())
    };
    let price = ltf_bars.last().map(|b| b.close).unwrap_or(0.0);
    let raw_last_ts = ltf_bars.last().map(|b| b.timestamp).unwrap_or(now_ms);

    let ict_ltf = to_ict_bars(&ltf_bars);
    let ltf_smc = (ltf_bars.len() >= 5).then(|| {
        analyze_ict_smc(&ict_ltf, &IctSmcOptions {
            swing_length: 3,
            decimals,
            close_break: true,
            include_liquidity: true,
            include_premium_discount: true,
            fvg_mitigation_close: false,
        })
    });
    let htf_swing = if !htf_bars.is_empty() {
        ((htf_bars.len().saturating_sub(1)) / 3).clamp(2, 5)
    } else {
        3
    };
    let ict_htf = to_ict_bars(&htf_bars);
    let htf_smc = (htf_bars.len() >= 5).then(|| {
        analyze_ict_smc(&ict_htf, &IctSmcOptions {
            swing_length: htf_swing,
            decimals,
            close_break: true,
            include_liquidity: false,
            include_premium_discount: true,
            fvg_mitigation_close: false,
        })
    });

    let now_dt = DateTime::from_timestamp_millis(now_ms).unwrap_or_else(Utc::now);
    let is_dst = is_us_edt(now_dt);
    let ny_offset_min: i64 = if is_dst { -240 } else { -300 };
    let vn_shift_min: i64 = 420 - ny_offset_min;
    let sess = build_desk_session(Some(&symbol), now_dt);

    let kz_defs: [(&'static str, &'static str, u32, u32, &'static str, &'static str); 6] = [
        ("asia", "Asia", 20 * 60, 24 * 60, "Biên độ hẹp, hay tạo đỉnh/đáy phiên Á.", "Narrow range. Often prints the Asia session high and low."),
        ("london_kz", "London Open", 2 * 60, 5 * 60, "Cửa sổ mạnh nhất buổi chiều giờ Việt Nam.", "Strongest afternoon window in Vietnam hours."),
        ("ny_am", "NY AM", 8 * 60 + 30, 11 * 60, "Thanh khoản cao nhất. Tin Mỹ thường ra ở đây.", "Highest liquidity. US data usually prints here."),
        ("london_close", "London Close", 10 * 60, 12 * 60, "Hay đảo chiều cuối phiên Âu.", "Reversals are common into the London close."),
        ("ny_lunch", "NY Lunch", 12 * 60, 13 * 60, "Nghỉ trưa New York. Không phải cửa sổ vào lệnh.", "New York lunch. Not an entry window."),
        ("ny_pm", "NY PM", 13 * 60 + 30, 16 * 60, "Thanh khoản mỏng. Chỉ quản lý lệnh cũ.", "Thin liquidity. Manage existing trades only."),
    ];
    let killzones: Vec<PlaybookKillzoneWindowStatus> = kz_defs
        .iter()
        .map(|&(id, label, s, e, n_vi, n_en)| {
            let vn_s = (s + vn_shift_min as u32) % 1440;
            let vn_e = (e + vn_shift_min as u32) % 1440;
            let active = sess.killzones.iter().any(|k| k.id == id);
            PlaybookKillzoneWindowStatus {
                id,
                label,
                ny_hours: hm_label(s, e),
                vn_hours: hm_label(vn_s, if vn_e == 0 { 1440 } else { vn_e }),
                vn_start_min: vn_s,
                vn_end_min: vn_e,
                active,
                note_vi: n_vi,
                note_en: n_en,
            }
        })
        .collect();
    let active_kz = killzones
        .iter()
        .find(|k| k.active && k.id != "ny_lunch")
        .cloned();

    let sb_defs = [
        ("london_sb", "London Silver Bullet", 3 * 60, 4 * 60),
        ("ny_am_sb", "NY AM Silver Bullet", 10 * 60, 11 * 60),
        ("ny_pm_sb", "NY PM Silver Bullet", 14 * 60, 15 * 60),
    ];
    let silver_bullets: Vec<PlaybookSilverBulletStatus> = sb_defs
        .iter()
        .map(|&(id, label, s, e)| {
            let vn_s = (s + vn_shift_min as u32) % 1440;
            let vn_e = (e + vn_shift_min as u32) % 1440;
            let active = sess.silver_bullets.iter().any(|b| b.id == id && b.active);
            PlaybookSilverBulletStatus {
                id,
                label,
                ny_hours: hm_label(s, e),
                vn_hours: hm_label(vn_s, if vn_e == 0 { 1440 } else { vn_e }),
                active,
            }
        })
        .collect();
    let active_sb_label = silver_bullets.iter().find(|b| b.active).map(|b| b.label);

    let pair_currs = currencies_for_pair(&symbol);
    let mut upcoming_news: Option<CalendarEvent> = None;
    let mut min_news_delta = i64::MAX;
    let mut news_times_ms = Vec::new();
    for ev in &input.calendar_events {
        if !ev.impact.eq_ignore_ascii_case("high") || !pair_currs.iter().any(|c| c == &ev.currency.to_uppercase()) {
            continue;
        }
        if let Ok(dt) = DateTime::parse_from_rfc3339(&ev.at) {
            let ev_ms = dt.timestamp_millis();
            news_times_ms.push(ev_ms as f64);
            let diff_min = (ev_ms - now_ms) / 60_000;
            if diff_min.abs() <= 30 && diff_min.abs() < min_news_delta.abs() {
                min_news_delta = diff_min;
                upcoming_news = Some(ev.clone());
            }
        }
    }
    let has_news = upcoming_news.is_some();
    let is_in_kz = active_kz.is_some();

    let pa_ltf = candle_bars_to_pa(&ltf_bars);
    let pa_htf = candle_bars_to_pa(&htf_bars);
    let confirmed_bar_time = ltf_bars.last().map(|b| b.timestamp).unwrap_or(now_ms);
    let ctx = FinalizeCtx {
        symbol: &symbol,
        timeframe: &timeframe,
        htf_timeframe: &htf_timeframe,
        execution_model: input.execution_model,
        account_balance: balance,
        risk_percent: risk_pct,
        decimals,
        confirmed_bar_time,
        current_price: price,
        now_ms,
        raw_last_bar_ts: raw_last_ts,
        exit_bar_index: ltf_bars.len().saturating_sub(1),
    };
    let primary_cfg = build_pa_config(&symbol, &timeframe, &htf_timeframe, balance, risk_pct, input.execution_model, false);
    let raw_eval = evaluate_live_pa_signal(&pa_ltf, &pa_htf, balance, &primary_cfg, is_in_kz, has_news, None);
    let signal = eval_single_signal_out(SingleEvalParams {
        canon_sym: &symbol,
        tf: &timeframe,
        htf: &htf_timeframe,
        pa_ltf: &pa_ltf,
        pa_htf: &pa_htf,
        balance,
        risk: risk_pct,
        model: input.execution_model,
        only_setup: None,
        in_kz: is_in_kz,
        has_news,
        raw_eval_cache: Some(&raw_eval),
        ctx: &ctx,
    });

    let bt_ltf_bars: Vec<CandleBar> = if input.include_backtest {
        let src = if input.backtest_ltf_bars.is_empty() { &ltf_bars } else { &input.backtest_ltf_bars };
        src.iter().filter(|b| b.close.is_finite()).cloned().collect()
    } else {
        ltf_bars.clone()
    };
    let bt_htf_bars: Vec<CandleBar> = if input.include_backtest {
        let src = if input.backtest_htf_bars.is_empty() { &htf_bars } else { &input.backtest_htf_bars };
        src.iter().filter(|b| b.close.is_finite()).cloned().collect()
    } else {
        htf_bars.clone()
    };
    let backtest = if input.include_backtest && bt_ltf_bars.len() >= 20 {
        let bt_pa_ltf = candle_bars_to_pa(&bt_ltf_bars);
        let bt_pa_htf = candle_bars_to_pa(&bt_htf_bars);
        let mut bt_cfg = build_pa_config(&symbol, &timeframe, &htf_timeframe, balance, risk_pct, input.execution_model, true);
        bt_cfg.max_trades = 100;
        run_pa_backtest(&bt_pa_ltf, &bt_pa_htf, &bt_cfg, &news_times_ms)
    } else {
        zero_backtest_out(balance, bt_ltf_bars.len())
    };

    // Stage 1: Structure & Dealing Range
    let htf_bias = if htf_bars.len() >= 4 {
        infer_bias_str(htf_smc.as_ref(), &htf_bars)
    } else {
        infer_bias_str(ltf_smc.as_ref(), &ltf_bars)
    };
    let ltf_bias = infer_bias_str(ltf_smc.as_ref(), &ltf_bars);
    let (htf_vi, htf_en) = structure_labels(htf_bias);
    let (ltf_vi, ltf_en) = structure_labels(ltf_bias);
    let pd_opt = ltf_smc
        .as_ref()
        .and_then(|s| s.premium_discount.as_ref())
        .or_else(|| htf_smc.as_ref().and_then(|s| s.premium_discount.as_ref()));
    let range_low = pd_opt.map(|p| p.dealing_range_low).unwrap_or_else(|| ltf_bars.iter().map(|b| b.low).fold(price, f64::min));
    let range_high = pd_opt.map(|p| p.dealing_range_high).unwrap_or_else(|| ltf_bars.iter().map(|b| b.high).fold(price, f64::max));
    let range_span = range_high - range_low;
    let equilibrium = pd_opt.map(|p| p.equilibrium).unwrap_or((range_low + range_high) / 2.0);
    let pos_pct = pd_opt
        .map(|p| p.position * 100.0)
        .unwrap_or_else(|| if range_span > 0.0 { ((price - range_low) / range_span) * 100.0 } else { 50.0 });
    let zone = pd_opt.map(|p| p.zone).unwrap_or_else(|| {
        if pos_pct < 48.0 { "discount" } else if pos_pct > 52.0 { "premium" } else { "equilibrium" }
    });
    let ote618 = pd_opt.map(|p| p.levels.ote618).unwrap_or(equilibrium);
    let ote705 = pd_opt.map(|p| p.levels.ote705).unwrap_or(equilibrium);
    let ote79 = pd_opt.map(|p| p.levels.ote79).unwrap_or(equilibrium);
    let in_ote = price >= ote618.min(ote79) && price <= ote618.max(ote79) && ote618.max(ote79) > ote618.min(ote79);
    let last_ev = ltf_smc.as_ref().and_then(|s| s.structure.last());
    let last_break_type = match last_ev {
        None => "NONE",
        Some(ev) if ev.kind == "mss" || (ev.kind == "choch" && ev.displacement && ev.has_fvg) => "MSS",
        Some(ev) if ev.kind == "choch" => "CHoCH",
        Some(_) => "BOS",
    };

    let atr14 = compute_pa_atr14(&ltf_bars);
    let last_bar = ltf_bars.last().cloned().unwrap_or(CandleBar { timestamp: now_ms, open: price, high: price, low: price, close: price, volume: 0.0 });
    let last_range = (last_bar.high - last_bar.low).max(0.0);
    let upper_wick = (last_bar.high - last_bar.open.max(last_bar.close)).max(0.0);
    let lower_wick = (last_bar.open.min(last_bar.close) - last_bar.low).max(0.0);
    let upper_wick_pct = if last_range > 0.0 { round_dec((upper_wick / last_range) * 100.0, 1) } else { 0.0 };
    let lower_wick_pct = if last_range > 0.0 { round_dec((lower_wick / last_range) * 100.0, 1) } else { 0.0 };
    let max_wick_pct = upper_wick_pct.max(lower_wick_pct);
    let range_to_atr = if atr14 > 0.0 { round_dec(last_range / atr14, 2) } else { raw_eval.relative_atr };
    let regime = if range_to_atr >= 1.2 { "displacement" } else if range_to_atr < 0.5 { "compression" } else { "normal" };

    let swing_match = last_ev.is_some_and(|ev| {
        ltf_smc.as_ref().is_some_and(|s| s.swings.iter().any(|sw| (sw.level - ev.level).abs() <= (ev.level.abs() * 0.0005).max(1e-8)))
    });
    let aligned_break = last_ev.is_some_and(|ev| {
        ev.kind == "bos" && ((ev.direction == "bull" && htf_bias != "bearish") || (ev.direction == "bear" && htf_bias != "bullish"))
    });
    let disp_ok = last_ev.is_some_and(|e| e.displacement) || range_to_atr >= 1.2;
    let closed_through = last_ev.is_some_and(|ev| {
        ltf_bars.get(ev.broken_index).is_some_and(|b| if ev.direction == "bull" { b.close > ev.level } else { b.close < ev.level })
    });
    let liq_known = ltf_smc.as_ref().is_some_and(|s| s.draw_on_liquidity.bsl.is_some() || s.draw_on_liquidity.ssl.is_some() || !s.liquidity.is_empty());
    let checklist = vec![
        StructureBreakChecklistItem { id: "significant_swing", question_vi: "Mức bị phá có phải swing quan trọng?", question_en: "Is the broken level a meaningful swing?", passed: swing_match, detail_vi: if swing_match { "Mức phá trùng một swing đã đánh dấu." } else { "Chưa thấy swing tương ứng với mức phá." }, detail_en: if swing_match { "The broken level matches a marked swing." } else { "No marked swing lines up with the break." } },
        StructureBreakChecklistItem { id: "with_primary", question_vi: "Cú phá có thuận cấu trúc chính?", question_en: "Does the break agree with the primary structure?", passed: aligned_break, detail_vi: if aligned_break { "BOS thuận khung lớn." } else { "CHoCH/MSS hoặc ngược khung lớn: cảnh báo, chưa phải tiếp diễn." }, detail_en: if aligned_break { "BOS agrees with the higher timeframe." } else { "CHoCH/MSS or counter-trend: a warning, not continuation." } },
        StructureBreakChecklistItem { id: "displacement", question_vi: "Có displacement rõ ràng?", question_en: "Is there clear displacement?", passed: disp_ok, detail_vi: if disp_ok { "Nến phá có biên độ xung lực." } else { "Phá yếu, chưa thấy dòng lệnh tổ chức." }, detail_en: if disp_ok { "The break candle has impulse range." } else { "Weak break. No institutional impulse yet." } },
        StructureBreakChecklistItem { id: "close_through", question_vi: "Có đóng cửa qua mức, hay chỉ là bóng?", question_en: "Did price close through the level, or only wick it?", passed: closed_through, detail_vi: if closed_through { "Đóng cửa qua mức." } else { "Chưa có đóng cửa xác nhận qua mức." }, detail_en: if closed_through { "Close is through the level." } else { "No confirming close through the level." } },
        StructureBreakChecklistItem { id: "liquidity_location", question_vi: "Thanh khoản nằm ở đâu so với cú phá?", question_en: "Where does liquidity sit relative to the break?", passed: liq_known, detail_vi: if liq_known { "Đã có BSL/SSL hoặc pool thanh khoản để làm mục tiêu." } else { "Chưa xác định được thanh khoản đối diện." }, detail_en: if liq_known { "A BSL/SSL or liquidity pool is available as a target." } else { "Opposing liquidity is not identified." } },
    ];
    let checklist_score = checklist.iter().filter(|i| i.passed).count();
    let (zone_rec_vi, zone_rec_en) = match zone {
        "discount" => ("Discount dưới 50%: ưu tiên mua, không bán giữa range.", "Discount below 50%: prefer buys. Do not sell the middle of the range."),
        "premium" => ("Premium trên 50%: ưu tiên bán, không mua vì một nến lực.", "Premium above 50%: prefer sells. Do not buy just because a candle is large."),
        _ => ("Quanh Equilibrium 50%: chưa có lợi thế vị trí.", "Around the 50% equilibrium: location has no edge yet."),
    };
    let stage1 = PlaybookStructureStageDetail {
        htf_timeframe: htf_timeframe.clone(),
        ltf_timeframe: timeframe.clone(),
        htf_bias: htf_bias.to_string(),
        ltf_bias: ltf_bias.to_string(),
        htf_structure_label_vi: htf_vi,
        htf_structure_label_en: htf_en,
        ltf_structure_label_vi: ltf_vi,
        ltf_structure_label_en: ltf_en,
        last_break_type,
        last_break_direction: last_ev.map(|e| e.direction).unwrap_or("none"),
        last_break_level: last_ev.map(|e| e.level),
        last_break_origin_timestamp: last_ev.and_then(|e| ltf_bars.get(e.swing_index)).map(|b| b.timestamp),
        last_break_timestamp: last_ev.and_then(|e| ltf_bars.get(e.broken_index)).map(|b| b.timestamp),
        dealing_range_low: range_low,
        dealing_range_high: range_high,
        equilibrium,
        current_price: price,
        position_in_range_pct: round_dec(pos_pct, 1),
        zone,
        zone_recommendation_vi: zone_rec_vi,
        zone_recommendation_en: zone_rec_en,
        ote618,
        ote705,
        ote79,
        in_ote_zone: in_ote,
        structure_checklist_score: checklist_score,
        structure_checklist: checklist,
    };

    // Stage 2: POI & Liquidity
    let poi_zones = build_poi_zones(&symbol, &ltf_bars, ltf_smc.as_ref(), price, decimals, atr14);
    let (pdh, pdl) = previous_day_extremes(&ltf_bars, price);
    let has_liq_sweep = ltf_smc.as_ref().is_some_and(|s| s.liquidity.iter().any(|l| l.swept));
    let swept_pool = ltf_smc.as_ref().and_then(|s| s.liquidity.iter().rfind(|l| l.swept));
    let best_freshness = if poi_zones.iter().any(|z| z.freshness == "untested") {
        "untested"
    } else if poi_zones.iter().any(|z| z.freshness == "tested_once") {
        "tested_once"
    } else {
        "tested_multiple"
    };
    let tail20_start = ltf_bars.len().saturating_sub(20);
    let bsl_target = ltf_smc
        .as_ref()
        .and_then(|s| s.draw_on_liquidity.bsl.as_ref().map(|d| d.level))
        .unwrap_or_else(|| ltf_bars[tail20_start..].iter().map(|b| b.high).fold(price, f64::max));
    let ssl_target = ltf_smc
        .as_ref()
        .and_then(|s| s.draw_on_liquidity.ssl.as_ref().map(|d| d.level))
        .unwrap_or_else(|| ltf_bars[tail20_start..].iter().map(|b| b.low).fold(price, f64::min));
    let stage2 = PlaybookPoiStageDetail {
        total_zones_count: poi_zones.len(),
        active_zones: poi_zones,
        pdh,
        pdl,
        nearest_round_numbers: nearest_round_numbers(price, round_step(&symbol, price)),
        bsl_target,
        ssl_target,
        has_liquidity_sweep: has_liq_sweep,
        sweep_type: swept_pool.map(|p| if p.side == "buy_side" { "sweep_high" } else { "sweep_low" }).unwrap_or("none"),
        sweep_detail_vi: if has_liq_sweep { "Đã phát hiện quét thanh khoản gần nhất.".into() } else { "Chưa có sweep đóng cửa rút chân vào trong.".into() },
        sweep_detail_en: if has_liq_sweep { "Recent liquidity sweep detected.".into() } else { "No sweep has closed back inside yet.".into() },
        best_zone_freshness: best_freshness,
    };

    // Stage 3: Candle Anatomy
    let leaves_fvg = ltf_smc.as_ref().is_some_and(|s| s.fvg.iter().any(|f| f.index + 3 >= ltf_bars.len() && !f.mitigated));
    let stage3 = PlaybookCandleStageDetail {
        open: last_bar.open,
        high: last_bar.high,
        low: last_bar.low,
        close: last_bar.close,
        range: round_dec(last_range, decimals),
        atr14: round_dec(atr14, decimals),
        range_to_atr,
        regime,
        regime_label_vi: if regime == "displacement" { "Displacement: có dòng lệnh tổ chức" } else if regime == "compression" { "Nén: chờ" } else { "Bình thường" },
        regime_label_en: if regime == "displacement" { "Displacement: institutional order flow" } else if regime == "compression" { "Compression: wait" } else { "Normal" },
        close_third: raw_eval.close_third,
        close_third_label_vi: match raw_eval.close_third {
            "top_third" => "1/3 trên: buyer kiểm soát",
            "bottom_third" => "1/3 dưới: seller kiểm soát",
            _ => "1/3 giữa: lưỡng lự",
        },
        close_third_label_en: match raw_eval.close_third {
            "top_third" => "Top third: buyers in control",
            "bottom_third" => "Bottom third: sellers in control",
            _ => "Middle third: indecision",
        },
        upper_wick_pct,
        lower_wick_pct,
        max_wick_pct,
        is_pinbar_rejection: max_wick_pct >= 66.7,
        leaves_fvg_imbalance: leaves_fvg,
        patterns: Vec::new(),
    };

    // Stage 4: Timing & Killzones
    let spread_pts = asset_contract_spec(&symbol).default_spread;
    let eff_atr = if atr14 > 0.0 { atr14 } else { spread_pts };
    let stage4 = PlaybookTimingStageDetail {
        timestamp: now_ms,
        vn_time_formatted: format_clock_utc_offset(now_ms, 420),
        ny_time_formatted: format_clock_utc_offset(now_ms, ny_offset_min),
        ny_dst_abbr: if is_dst { "EDT" } else { "EST" },
        is_ny_dst: is_dst,
        is_in_killzone: is_in_kz,
        active_killzone_label: active_kz.as_ref().map(|k| k.label),
        killzones,
        is_in_silver_bullet: active_sb_label.is_some(),
        active_silver_bullet_label: active_sb_label,
        silver_bullets,
        has_high_impact_news_soon: has_news,
        upcoming_news_event: upcoming_news,
        minutes_to_news: (min_news_delta != i64::MAX).then_some(min_news_delta),
        atr14: round_dec(eff_atr, decimals),
        sl_spread_buffer: round_dec(eff_atr * 0.15, decimals),
        estimated_spread_points: spread_pts,
    };

    // Stage 5: 6 Setups & Execution Models
    let setup_rows: Vec<PlaybookSetupEvaluationRow> = CORE_PA_SETUPS
        .iter()
        .map(|&(key, setup_enum, section)| {
            let (name_en, name_vi) = setup_metadata(key);
            let single = eval_single_signal_out(SingleEvalParams {
                canon_sym: &symbol,
                tf: &timeframe,
                htf: &htf_timeframe,
                pa_ltf: &pa_ltf,
                pa_htf: &pa_htf,
                balance,
                risk: risk_pct,
                model: input.execution_model,
                only_setup: Some(setup_enum),
                in_kz: is_in_kz,
                has_news,
                raw_eval_cache: None,
                ctx: &ctx,
            });
            let matched = single.setup == key;
            if !matched {
                PlaybookSetupEvaluationRow {
                    setup: key,
                    section,
                    name_vi,
                    name_en,
                    matched: false,
                    direction: "wait",
                    entry_price: 0.0,
                    stop_loss: 0.0,
                    take_profit1: 0.0,
                    take_profit2: 0.0,
                    rr_ratio: 0.0,
                    zone_freshness: "tested_multiple",
                    score: 0,
                    grade: "C",
                    reason_vi: "Chưa khớp luật của setup này trên nến đã đóng.".into(),
                    reason_en: "This setup's rules are not met on the last closed bars.".into(),
                }
            } else {
                let dir = if single.scorecard.direction == "sell" { "sell" } else { "buy" };
                let (sl, tp1, tp2, _, _, _) = compute_fixed_a_plus_levels(&symbol, dir, single.entry_price, decimals);
                PlaybookSetupEvaluationRow {
                    setup: key,
                    section,
                    name_vi,
                    name_en,
                    matched: true,
                    direction: dir,
                    entry_price: single.entry_price,
                    stop_loss: sl,
                    take_profit1: tp1,
                    take_profit2: tp2,
                    rr_ratio: single.rr_ratio,
                    zone_freshness: "untested",
                    score: single.scorecard.total_score,
                    grade: single.scorecard.grade,
                    reason_vi: single.notes_vi.first().cloned().unwrap_or_else(|| single.scorecard.action_vi.to_string()),
                    reason_en: single.notes_en.first().cloned().unwrap_or_else(|| single.scorecard.action_en.to_string()),
                }
            }
        })
        .collect();

    let execution_models: Vec<PlaybookExecutionModelComparison> = EXEC_MODELS_ORDER
        .iter()
        .map(|&m| {
            let compared = if exec_model_str(m) == exec_model_str(input.execution_model) {
                signal.clone()
            } else {
                let cctx = FinalizeCtx { execution_model: m, ..ctx };
                eval_single_signal_out(SingleEvalParams {
                    canon_sym: &symbol,
                    tf: &timeframe,
                    htf: &htf_timeframe,
                    pa_ltf: &pa_ltf,
                    pa_htf: &pa_htf,
                    balance,
                    risk: risk_pct,
                    model: m,
                    only_setup: None,
                    in_kz: is_in_kz,
                    has_news,
                    raw_eval_cache: None,
                    ctx: &cctx,
                })
            };
            let (name_vi, name_en, pros_vi, pros_en, cons_vi, cons_en) = match m {
                ExecModel::Confirmation => ("Xác nhận khi nến đóng", "Confirmation on close", "Ít dính bẫy hơn.", "Fewer traps.", "Giá vào xấu hơn, stop xa hơn.", "Worse fill, wider stop."),
                ExecModel::Retest => ("Retest vùng vừa phá", "Retest of the broken level", "Stop gần hơn nếu giá quay lại.", "Tighter stop if price returns.", "Dễ hụt khi giá không retest.", "Misses trades that never retest."),
                ExecModel::LimitCe => ("Limit tại CE 50%", "Limit at the 50% CE", "R:R tốt nhất nếu vùng phản ứng.", "Best R:R when the zone reacts.", "Tỷ lệ khớp rồi bị quét cao hơn.", "Higher chance of being tagged then stopped."),
            };
            PlaybookExecutionModelComparison {
                model: exec_model_str(m),
                name_vi,
                name_en,
                entry_price: compared.entry_price,
                stop_loss: compared.stop_loss,
                take_profit1: compared.take_profit1,
                rr_ratio: compared.rr_ratio,
                pros_vi,
                pros_en,
                cons_vi,
                cons_en,
                recommended: exec_model_str(m) == exec_model_str(input.execution_model),
            }
        })
        .collect();

    let traveled = if signal.stance == "sell" || signal.scorecard.direction == "sell" {
        signal.entry_price - price
    } else {
        price - signal.entry_price
    };
    let tp_span = (signal.take_profit1 - signal.entry_price).abs();
    let chased_progress_pct = if tp_span > 0.0 {
        round_dec(((traveled / tp_span) * 100.0).max(0.0), 1)
    } else {
        0.0
    };
    let is_chased = signal.execution_status == "chased" || chased_progress_pct > 65.0;
    let stage5 = PlaybookSetupStageDetail {
        primary_setup: signal.setup.clone(),
        primary_setup_section: setup_section(&signal.setup),
        primary_setup_name_vi: signal.setup_name_vi,
        primary_setup_name_en: signal.setup_name_en,
        execution_model: exec_model_str(input.execution_model),
        execution_status: signal.execution_status,
        is_chased,
        chased_progress_pct,
        setups: setup_rows,
        execution_models,
    };

    // Stage 6: Scorecard & SOP
    let sc = &signal.scorecard;
    let item_score = |id: &str| sc.items.iter().find(|i| i.id == id).map(|i| i.score).unwrap_or(0);
    let aligned = item_score("htf_structure") == 2;
    let fresh = item_score("zone_freshness") >= 1;
    let candle_ok = item_score("signal_candle") == 1;
    let liq_ok = item_score("liquidity") == 1;
    let rr_ok = signal.rr_ratio >= 1.95;
    let size_ok = signal.lot_size > 0.0 && signal.risk_percent <= 1.0;
    let stop_defined = signal.stop_loss > 0.0 && signal.entry_price > 0.0;
    let timing_ok = stage4.is_in_killzone && !stage4.has_high_impact_news_soon;
    let at_marked_zone = stage2.active_zones.iter().any(|z| z.distance_points <= eff_atr.max(price.abs() * 0.001));
    let sop = vec![
        SopChecklistQuestion { index: 1, question_vi: "Cấu trúc khung lớn có thuận chiều lệnh?", question_en: "Does higher-timeframe structure agree with the trade?", passed: aligned, if_no_action_vi: "Bỏ.", if_no_action_en: "Skip." },
        SopChecklistQuestion { index: 2, question_vi: "Giá có ở vùng đã đánh dấu trước phiên?", question_en: "Is price at a zone marked before the session?", passed: at_marked_zone, if_no_action_vi: "Bỏ.", if_no_action_en: "Skip." },
        SopChecklistQuestion { index: 3, question_vi: "Vùng này còn tươi hay đã bị chạm nhiều lần?", question_en: "Is the zone fresh, or has it been touched repeatedly?", passed: fresh, if_no_action_vi: "Giảm điểm. Vùng 3+ lần chạm thì bỏ.", if_no_action_en: "Cut the score. A zone tested 3+ times is a skip." },
        SopChecklistQuestion { index: 4, question_vi: "Nến tín hiệu có đạt chuẩn range và vị trí đóng cửa?", question_en: "Does the signal candle meet range and close-location rules?", passed: candle_ok, if_no_action_vi: "Chờ nến đóng tiếp theo.", if_no_action_en: "Wait for the next close." },
        SopChecklistQuestion { index: 5, question_vi: "Có logic thanh khoản hoặc thanh khoản đối diện rõ?", question_en: "Is there a clear liquidity raid or an opposing liquidity target?", passed: liq_ok, if_no_action_vi: "Bỏ.", if_no_action_en: "Skip." },
        SopChecklistQuestion { index: 6, question_vi: "Điểm sai đã xác định và stop đã đặt ở đó chưa?", question_en: "Is invalidation defined and is the stop sitting there?", passed: stop_defined, if_no_action_vi: "Không vào khi chưa có stop.", if_no_action_en: "Do not enter without a stop." },
        SopChecklistQuestion { index: 7, question_vi: "Target gần nhất có đạt tối thiểu 2R?", question_en: "Is the nearest target at least 2R?", passed: rr_ok, if_no_action_vi: "Bỏ.", if_no_action_en: "Skip." },
        SopChecklistQuestion { index: 8, question_vi: "Lot đã tính từ stop và nằm trong % rủi ro cho phép?", question_en: "Is size derived from the stop and inside the risk cap?", passed: size_ok, if_no_action_vi: "Tính lại. Không làm tròn vượt rủi ro.", if_no_action_en: "Recalculate. Do not round through the risk cap." },
        SopChecklistQuestion { index: 9, question_vi: "Đang trong killzone và không có tin đỏ trong 30 phút?", question_en: "Are you inside a killzone with no red-folder news for 30 minutes?", passed: timing_ok, if_no_action_vi: "Chờ.", if_no_action_en: "Wait." },
    ];
    let sop_passed_count = sop.iter().filter(|q| q.passed).count();
    let screen_rules = vec![
        ScreenRuleItem { index: 1, rule_vi: "Không có setup đủ điểm thì không có lệnh.", rule_en: "No qualified score, no trade." },
        ScreenRuleItem { index: 2, rule_vi: "Kiểm tra khung lớn trước mọi quyết định.", rule_en: "Check the higher timeframe before every decision." },
        ScreenRuleItem { index: 3, rule_vi: "Xác định điểm sai trước, đặt stop sau, tính lot cuối cùng.", rule_en: "Invalidation first, stop second, size last." },
        ScreenRuleItem { index: 4, rule_vi: "R:R tối thiểu 2.0. Không đủ thì bỏ.", rule_en: "Minimum R:R is 2.0. Otherwise skip." },
        ScreenRuleItem { index: 5, rule_vi: "Rủi ro cố định 0.25% đến 0.50% mỗi lệnh.", rule_en: "Fixed risk of 0.25% to 0.50% per trade." },
        ScreenRuleItem { index: 6, rule_vi: "Không dời stop ra xa. Không bao giờ.", rule_en: "Never move a stop further away." },
        ScreenRuleItem { index: 7, rule_vi: "Hai lệnh thua thì đóng máy trong ngày.", rule_en: "Two losses and the platform closes for the day." },
        ScreenRuleItem { index: 8, rule_vi: "Không đuổi giá. Không nhồi lệnh theo cảm xúc.", rule_en: "Do not chase. Do not average down on emotion." },
        ScreenRuleItem { index: 9, rule_vi: "Ghi nhật ký trước khi tắt máy.", rule_en: "Write the journal before shutting down." },
        ScreenRuleItem { index: 10, rule_vi: "Bảo toàn vốn là công việc. Lợi nhuận là hệ quả.", rule_en: "Capital preservation is the job. Profit is the consequence." },
    ];
    let stage6 = PlaybookScorecardStageDetail { scorecard: sc.clone(), sop_checklist: sop, sop_passed_count, screen_rules };

    // Stage 7: Sizing, SL & Anti-DCA
    let direction: &'static str = if sc.direction == "sell" { "sell" } else { "buy" };
    let entry = if signal.entry_price > 0.0 { signal.entry_price } else { price };
    let (fb_sl, fb_tp1, fb_tp2, _, _, _) = compute_fixed_a_plus_levels(&symbol, direction, entry, decimals);
    let structural_stop = if signal.stop_loss > 0.0 { signal.stop_loss } else { fb_sl };
    let tp1 = if signal.take_profit1 > 0.0 { signal.take_profit1 } else { fb_tp1 };
    let tp2 = if signal.take_profit2 > 0.0 { signal.take_profit2 } else { fb_tp2 };
    let stop_distance = (entry - structural_stop).abs();
    let rr = if stop_distance > 0.0 { (tp1 - entry).abs() / stop_distance } else { signal.rr_ratio };
    let breakeven_wr = if rr > 0.0 { (1.0 / (1.0 + rr)) * 100.0 } else { 100.0 };
    let risk_usd = (balance * risk_pct) / 100.0;
    let (loss_per_lot, unit_label) = calculate_loss_per_lot(&symbol, entry, structural_stop);
    let lot = compute_risk_based_lot_size(&symbol, entry, structural_stop, risk_usd);
    let recommended_lot = if signal.lot_size > 0.0 { signal.lot_size } else { lot };
    let stop_ladder = quick_lot_stops(&symbol);
    let ref_default = if entry > 0.0 { entry } else { asset_contract_spec(&symbol).default_price };
    let dca = build_dca_hazard_table(
        &symbol,
        direction,
        balance,
        risk_pct,
        ref_default,
        if stop_distance > 0.0 { stop_distance } else { stop_ladder[1] },
        (stop_distance > 0.0).then_some(stop_distance * 0.625),
        (recommended_lot > 0.0).then_some(recommended_lot),
        5,
    );
    let wick = if direction == "buy" { stage3.low } else { stage3.high };
    let nearest_poi = stage2.active_zones.iter().find(|z| matches!(z.kind, "OB" | "FVG" | "OB_FVG_CONFLUENCE"));
    let poi_edge = nearest_poi
        .map(|z| if direction == "buy" { z.low - eff_atr * 0.15 } else { z.high + eff_atr * 0.15 })
        .unwrap_or(structural_stop);
    let sign = if direction == "buy" { -1.0 } else { 1.0 };
    let stop_placement_options: Vec<StopPlacementOption> = [
        ("structure", "Theo cấu trúc", "Beyond structure", "Ngoài swing gần nhất + đệm ATR", "Beyond the nearest swing plus an ATR buffer", structural_stop),
        ("atr", "Theo 1.2 x ATR", "1.2 x ATR", "1.2 x ATR(14) khung vào lệnh", "1.2 x ATR(14) of the execution timeframe", entry + sign * eff_atr * 1.2),
        ("wick", "Ngoài bóng nến", "Beyond the signal wick", "Đỉnh/đáy bóng + 0.15 x ATR", "Beyond the wick plus 0.15 x ATR", wick + sign * eff_atr * 0.15),
        ("poi", "Ngoài vùng POI", "Beyond the POI", "Ngoài OB/FVG gốc", "Outside the origin OB/FVG", poi_edge),
    ]
    .into_iter()
    .map(|(id, n_vi, n_en, f_vi, f_en, raw_sl)| {
        let sd = (entry - raw_sl).abs();
        let (lpl, _) = calculate_loss_per_lot(&symbol, entry, raw_sl);
        let sized = if lpl > 0.0 { round_dec(((risk_usd / lpl) * 1000.0).round() / 1000.0, 3).max(0.01) } else { 0.0 };
        StopPlacementOption {
            id,
            name_vi: n_vi,
            name_en: n_en,
            formula_vi: f_vi,
            formula_en: f_en,
            stop_price: round_dec(raw_sl, decimals),
            stop_distance: sd,
            lot_size: sized,
            rr_to_tp1: if sd > 0.0 { round_dec((tp1 - entry).abs() / sd, 2) } else { 0.0 },
        }
    })
    .collect();
    let sym_ref = symbol.as_str();
    let quick_lot_table: Vec<LotQuickLookupRow> = [10_000.0_f64, 25_000.0, 50_000.0, 100_000.0]
        .into_iter()
        .flat_map(|bal| {
            [0.5_f64, 1.0].into_iter().map(move |r| {
                let r_usd = (bal * r) / 100.0;
                let cells = stop_ladder
                    .iter()
                    .map(|&dist| {
                        let sl = if direction == "buy" { ref_default - dist } else { ref_default + dist };
                        let (per_lot, _) = calculate_loss_per_lot(sym_ref, ref_default, sl);
                        LotQuickLookupCell {
                            stop_distance: dist,
                            stop_label: fmt_px(dist, if dist >= 1.0 { 0 } else { decimals }),
                            lot_size: if per_lot > 0.0 { round_dec(r_usd / per_lot, 3) } else { 0.0 },
                        }
                    })
                    .collect();
                LotQuickLookupRow { account_balance: bal, risk_percent: r, risk_usd: r_usd, lots_by_stop_distance: cells }
            })
        })
        .collect();
    let stage7 = PlaybookSizingStageDetail {
        symbol: symbol.clone(),
        direction,
        account_balance: balance,
        risk_percent: risk_pct,
        risk_usd,
        entry_price: entry,
        stop_loss: structural_stop,
        stop_distance,
        take_profit1: tp1,
        take_profit2: tp2,
        rr_ratio: round_dec(rr, 2),
        breakeven_win_rate_pct: round_dec(breakeven_wr, 1),
        expectancy_at45_wr_r: round_dec(0.45 * rr - 0.55, 2),
        expectancy_at55_wr_r: round_dec(0.55 * rr - 0.45, 2),
        recommended_lot_size: recommended_lot,
        loss_per_lot_at_stop: loss_per_lot,
        unit_label,
        stop_placement_options,
        quick_lot_table,
        dca_hazard: dca,
    };

    // Stage 8: Audit
    let audit_analytics = compute_audit_analytics(&backtest);
    let mae_ratio = audit_analytics.avg_mae_r;
    let mfe_ratio = if audit_analytics.avg_tp1_distance > 0.0 {
        backtest.avg_mfe_points / audit_analytics.avg_tp1_distance
    } else if (tp1 - entry).abs() > 0.0 {
        backtest.avg_mfe_points / (tp1 - entry).abs()
    } else {
        0.0
    };
    let exact_wr = if backtest.total_trades > 0 {
        round_dec((backtest.win_trades as f64 / backtest.total_trades as f64) * 100.0, 1)
    } else {
        0.0
    };
    let recent_trades: Vec<PaBacktestTradeOut> = backtest.trades.iter().rev().take(100).cloned().collect();
    let stage8 = PlaybookAuditStageDetail {
        total_trades: backtest.total_trades,
        win_trades: backtest.win_trades,
        loss_trades: backtest.loss_trades,
        win_rate_pct: exact_wr,
        expectancy_r: backtest.expectancy_r,
        profit_factor: backtest.profit_factor,
        max_drawdown_pct: backtest.max_drawdown_pct,
        net_pnl_usd: backtest.total_pnl_usd,
        return_pct: backtest.return_pct,
        total_pnl_r: backtest.total_pnl_r,
        avg_bars_held: backtest.avg_bars_held,
        sample_candles: bt_ltf_bars.len(),
        period_start_ms: bt_ltf_bars.first().map(|b| b.timestamp),
        period_end_ms: bt_ltf_bars.last().map(|b| b.timestamp),
        avg_mae_points: backtest.avg_mae_points,
        avg_mfe_points: backtest.avg_mfe_points,
        mae_to_stop_ratio: round_dec(mae_ratio, 2),
        mfe_to_tp_ratio: round_dec(mfe_ratio, 2),
        mae_diagnostic_vi: if backtest.total_trades == 0 { "Chưa có lệnh để đo MAE. Không kết luận stop chật hay rộng." } else if mae_ratio >= 0.85 { "MAE sát stop: stop có thể đang quá chật so với nhiễu." } else if mae_ratio <= 0.35 { "MAE nhỏ hơn nhiều so với stop: stop có thể đang quá rộng." } else { "MAE nằm trong khoảng stop. Khoảng cách cắt lỗ đang hợp lý." },
        mae_diagnostic_en: if backtest.total_trades == 0 { "No trades yet, so MAE cannot judge the stop." } else if mae_ratio >= 0.85 { "MAE sits near the stop: the stop may be too tight for the noise." } else if mae_ratio <= 0.35 { "MAE is far inside the stop: the stop may be wider than the trade needs." } else { "MAE fits inside the stop. Stop distance looks proportionate." },
        mfe_diagnostic_vi: if backtest.total_trades == 0 { "Chưa có lệnh để đo MFE. Không kết luận target tham hay cắt non." } else if mfe_ratio >= 1.4 { "MFE vượt target: có lãi bị bỏ lại, kiểm tra xem có cắt non không." } else if mfe_ratio > 0.0 && mfe_ratio < 0.7 { "MFE không tới target: target có thể đang quá tham." } else { "MFE gần target kế hoạch." },
        mfe_diagnostic_en: if backtest.total_trades == 0 { "No trades yet, so MFE cannot judge the target." } else if mfe_ratio >= 1.4 { "MFE runs past the target: check whether winners are being cut early." } else if mfe_ratio > 0.0 && mfe_ratio < 0.7 { "MFE never reaches the target: the target may be too ambitious." } else { "MFE is close to the planned target." },
        grade_distribution: backtest.grade_distribution.clone(),
        executable_grade_a_count: backtest.executable_grade_a_count,
        outcome_breakdown: PlaybookOutcomeBreakdown {
            tp1_reached_count: backtest.tp1_reached_count,
            tp2_hit_count: backtest.tp2_hit_count,
            be_hit_count: backtest.be_hit_count,
            sl_hit_count: backtest.sl_hit_count,
            filled_orders_count: backtest.filled_orders_count,
            invalidated_orders_count: backtest.invalidated_orders_count,
            chased_orders_count: backtest.chased_orders_count,
            expired_orders_count: backtest.expired_orders_count,
            tp1_hit_rate_pct: backtest.tp1_hit_rate_pct,
            tp2_hit_rate_pct: backtest.tp2_hit_rate_pct,
            be_hit_rate_pct: backtest.be_hit_rate_pct,
            sl_hit_rate_pct: backtest.sl_hit_rate_pct,
            fill_rate_pct: backtest.fill_rate_pct,
        },
        setup_breakdown: backtest.setup_breakdown.clone(),
        losing_streak_table: LOSING_STREAK_TABLE.to_vec(),
        analytics: audit_analytics,
        recent_trades,
    };

    let grade = sc.grade;
    let exec_ok = grade == "A" && signal.executable && !stage5.is_chased && !stage4.has_high_impact_news_soon;
    let top_verdict = PlaybookTopVerdict {
        question1_direction_vi: format!(
            "Khung {} {}. Giá ở {} ({}% range){}.",
            htf_timeframe.to_uppercase(),
            htf_vi,
            match zone { "discount" => "Discount", "premium" => "Premium", _ => "Equilibrium" },
            stage1.position_in_range_pct,
            if in_ote { ", trong OTE" } else { "" }
        ),
        question1_direction_en: format!(
            "{} is {}. Price is in {} ({}% of the range){}.",
            htf_timeframe.to_uppercase(),
            htf_en,
            zone,
            stage1.position_in_range_pct,
            if in_ote { ", inside OTE" } else { "" }
        ),
        question2_zone_vi: stage2.active_zones.first().map(|z| {
            format!("Vùng gần nhất: {} tại {}. {}", z.label_vi, fmt_px(z.midpoint, decimals), if stage2.has_liquidity_sweep { "Đã có sweep." } else { "Chưa có sweep." })
        }).unwrap_or_else(|| "Chưa đánh dấu được vùng POI còn hiệu lực.".into()),
        question2_zone_en: stage2.active_zones.first().map(|z| {
            format!("Nearest zone: {} at {}. {}", z.label_en, fmt_px(z.midpoint, decimals), if stage2.has_liquidity_sweep { "A sweep is present." } else { "No sweep yet." })
        }).unwrap_or_else(|| "No valid POI is marked yet.".into()),
        question3_action_vi: format!("{}. {}", stage3.regime_label_vi, if signal.setup == "none" { "Chưa khớp setup đạt chuẩn." } else { signal.setup_name_vi }),
        question3_action_en: format!("{}. {}", stage3.regime_label_en, if signal.setup == "none" { "No qualified setup matched." } else { signal.setup_name_en }),
        grade,
        total_score: sc.total_score,
        max_score: 9,
        verdict_title_vi: if grade == "A" { "Hạng A: được vào lệnh" } else if grade == "B" { "Hạng B: đứng ngoài, rèn kỷ luật" } else { "Hạng C: đóng chart" },
        verdict_title_en: if grade == "A" { "Grade A: executable" } else if grade == "B" { "Grade B: stand aside" } else { "Grade C: close the chart" },
        verdict_summary_vi: if grade == "A" {
            format!("{}/9. Entry {}, SL {}, TP1 {}, lot {}. Rủi ro {}%.", sc.total_score, fmt_px(entry, decimals), fmt_px(structural_stop, decimals), fmt_px(tp1, decimals), recommended_lot, risk_pct)
        } else if grade == "B" {
            format!("{}/9. Ghi nhật ký: B trade, đã bỏ. Không hạ chuẩn.", sc.total_score)
        } else {
            format!("{}/9. Không đủ điều kiện. Đóng chart, chờ phiên sau.", sc.total_score)
        },
        verdict_summary_en: if grade == "A" {
            format!("{}/9. Entry {}, SL {}, TP1 {}, lot {}. Risk {}%.", sc.total_score, fmt_px(entry, decimals), fmt_px(structural_stop, decimals), fmt_px(tp1, decimals), recommended_lot, risk_pct)
        } else if grade == "B" {
            format!("{}/9. Journal it: B trade, skipped. Do not lower the standard.", sc.total_score)
        } else {
            format!("{}/9. Not qualified. Close the chart and wait for the next session.", sc.total_score)
        },
        executable: exec_ok,
        stance: if grade == "A" && signal.executable && !stage5.is_chased { signal.stance.clone() } else { "wait".into() },
    };

    let dca_last_pct = stage7.dca_hazard.rows.last().map(|r| r.account_loss_pct).unwrap_or(0.0);
    let stages = vec![
        stage_report(1, "structure_dealing_range", "Mục 3", "Cấu trúc và Dealing Range", "Structure and dealing range", "Thị trường đang đi hướng nào?", "Which way is the market going?",
            if checklist_score >= 3 && htf_bias != "neutral" { "pass" } else if range_span > 0.0 { "warn" } else { "fail" },
            format!("{htf_vi}. {zone_rec_vi} Checklist phá cấu trúc {checklist_score}/5."),
            format!("{htf_en}. {zone_rec_en} Structure-break checklist {checklist_score}/5."),
            vec![
                metric("htf", "Khung lớn", "Higher timeframe", htf_en.into(), if htf_bias == "neutral" { "warning" } else { "positive" }, Some(htf_vi.into()), Some(htf_en.into())),
                metric("range", "Vị trí trong range", "Range location", format!("{}%", stage1.position_in_range_pct), if zone == "equilibrium" { "warning" } else { "positive" }, Some(zone_rec_vi.into()), Some(zone_rec_en.into())),
                metric("ote", "OTE 0.618 / 0.705 / 0.79", "OTE 0.618 / 0.705 / 0.79", format!("{} / {} / {}", fmt_px(ote618, decimals), fmt_px(ote705, decimals), fmt_px(ote79, decimals)), if in_ote { "positive" } else { "neutral" }, None, None),
            ],
            "Bỏ qua khung lớn rồi vào ngược D1 vì M5 đẹp.", "Ignoring the higher timeframe and trading against D1 because M5 looks clean.", "Bước 1 của checklist luôn là khung lớn.", "Step 1 of the checklist is always the higher timeframe."),
        stage_report(2, "poi_liquidity", "Mục 4", "Vùng giá và thanh khoản", "Price zones and liquidity", "Vùng nào đáng đánh dấu?", "Which zones deserve a mark?",
            if stage2.active_zones.is_empty() { "fail" } else if best_freshness == "tested_multiple" { "warn" } else { "pass" },
            stage2.active_zones.first().map(|z| format!("{} vùng, gần nhất là {}.", stage2.total_zones_count, z.label_vi)).unwrap_or_else(|| "Chưa có vùng hợp lệ. Không tìm pattern giữa chart.".into()),
            stage2.active_zones.first().map(|z| format!("{} zones. Nearest is {}.", stage2.total_zones_count, z.label_en)).unwrap_or_else(|| "No valid zone. Do not hunt patterns in empty space.".into()),
            vec![
                metric("zones", "Số vùng giữ lại", "Zones kept", stage2.total_zones_count.to_string(), if stage2.total_zones_count > 7 { "negative" } else { "positive" }, Some("Tối đa 7 vùng (Mục 4.2).".into()), Some("Cap is 7 zones (Section 4.2).".into())),
                metric("fresh", "Độ tươi tốt nhất", "Best freshness", freshness_labels(best_freshness).1.into(), if best_freshness == "tested_multiple" { "negative" } else { "positive" }, Some(freshness_labels(best_freshness).0.into()), Some(freshness_labels(best_freshness).1.into())),
                metric("sweep", "Sweep", "Sweep", if stage2.has_liquidity_sweep { stage2.sweep_type.into() } else { "none".into() }, if stage2.has_liquidity_sweep { "positive" } else { "warning" }, None, None),
            ],
            "Vẽ 15 đường thì lúc nào cũng có một đường gần giá.", "Fifteen lines means there is always a line near price.", "Xóa vùng đã đóng cửa xuyên qua. Giữ tối đa 5 đến 7 vùng.", "Delete a zone once price closes through it. Keep 5 to 7 zones."),
        stage_report(3, "candle_anatomy", "Mục 2", "Giải phẫu nến và xung lực", "Candle anatomy and impulse", "Tại vùng đó giá đang làm gì?", "What is price doing at that zone?",
            if regime == "displacement" || stage3.is_pinbar_rejection { "pass" } else { "warn" },
            format!("{}. Đóng cửa {}.", stage3.regime_label_vi, stage3.close_third_label_vi),
            format!("{}. Close {}.", stage3.regime_label_en, stage3.close_third_label_en),
            vec![
                metric("atr", "Range / ATR(14)", "Range / ATR(14)", format!("{range_to_atr}x"), if regime == "displacement" { "positive" } else { "warning" }, Some(stage3.regime_label_vi.into()), Some(stage3.regime_label_en.into())),
                metric("close", "Vị trí đóng cửa", "Close location", stage3.close_third.into(), "neutral", Some(stage3.close_third_label_vi.into()), Some(stage3.close_third_label_en.into())),
                metric("wick", "Bóng dài nhất", "Longest wick", format!("{max_wick_pct:.1}%"), if stage3.is_pinbar_rejection { "positive" } else { "neutral" }, None, None),
            ],
            "Vào lệnh vì thấy pin bar giữa chart, không ở vùng đã đánh dấu.", "Entering because a pin bar appeared in the middle of the chart.", "Nến chỉ có nghĩa khi nó chạm vùng đã đánh dấu trước phiên.", "A candle only counts when it interacts with a zone marked before the session."),
        stage_report(4, "session_killzone_news", "Mục 5", "Killzone và lọc tin đỏ", "Killzone and red-folder filter", "Đây có phải cửa sổ được phép vào lệnh?", "Is this an allowed entry window?",
            if has_news { "fail" } else if is_in_kz { "pass" } else { "warn" },
            if has_news { "Tin đỏ trong cửa sổ 30 phút. Đứng ngoài.".into() } else if let Some(ref k) = active_kz { format!("Đang trong {} ({} giờ Việt Nam). Không có tin đỏ 30 phút.", k.label, k.vn_hours) } else { format!("Ngoài killzone. Giờ Việt Nam {}.", stage4.vn_time_formatted) },
            if has_news { "Red-folder news inside 30 minutes. Stand aside.".into() } else if let Some(ref k) = active_kz { format!("Inside {} ({} Vietnam). No red-folder news for 30 minutes.", k.label, k.vn_hours) } else { format!("Outside a killzone. Vietnam time {}.", stage4.vn_time_formatted) },
            vec![
                metric("kz", "Killzone", "Killzone", active_kz.as_ref().map(|k| k.label).unwrap_or("Outside").into(), if is_in_kz { "positive" } else { "warning" }, None, None),
                metric("sb", "Silver Bullet", "Silver Bullet", active_sb_label.unwrap_or("none").into(), if active_sb_label.is_some() { "positive" } else { "neutral" }, None, None),
                metric("news", "Tin đỏ ±30 phút", "Red folder ±30m", if has_news { "blocked".into() } else { "clear".into() }, if has_news { "negative" } else { "positive" }, None, None),
                metric("buffer", "Đệm spread 0.15 ATR", "0.15 ATR spread buffer", fmt_px(stage4.sl_spread_buffer, decimals), "neutral", None, None),
            ],
            "Vào lệnh 5 phút trước CPI, hoặc giao dịch vì rảnh ngoài killzone.", "Entering five minutes before CPI, or trading off-hours because you are free.", "Chỉ ngồi chart trong killzone đã chọn. Chặn ±30 phút quanh tin đỏ.", "Sit the chart only inside the chosen killzone. Block 30 minutes either side of red-folder news."),
        stage_report(5, "core_setups_execution", "Mục 6-7", "Sáu setup và cách vào lệnh", "Six setups and execution", "Setup nào khớp, và giá đã chạy mất chưa?", "Which setup matches, and has price already run?",
            if stage5.is_chased { "fail" } else if signal.setup != "none" && grade == "A" { "pass" } else { "warn" },
            if stage5.is_chased { "VI PHẠM: giá đã chạy quá 65% đường tới TP1. Ghi missed, không đuổi.".into() } else if signal.setup == "none" { "Chưa khớp setup. Kiên nhẫn là một kết quả hợp lệ.".into() } else { format!("{}. Trạng thái {}.", signal.setup_name_vi, signal.execution_status) },
            if stage5.is_chased { "BREACH: price has run more than 65% of the way to TP1. Log missed. Do not chase.".into() } else if signal.setup == "none" { "No setup matched. Patience is a valid result.".into() } else { format!("{}. Status {}.", signal.setup_name_en, signal.execution_status) },
            vec![
                metric("setup", "Setup chính", "Primary setup", if signal.setup == "none" { "None".into() } else { signal.setup_name_en.into() }, if signal.setup == "none" { "warning" } else { "positive" }, Some(signal.setup_name_vi.into()), Some(signal.setup_name_en.into())),
                metric("model", "Mô hình vào lệnh", "Execution model", stage5.execution_model.into(), "neutral", None, None),
                metric("chase", "Đã chạy tới TP1", "Progress to TP1", format!("{chased_progress_pct:.1}%"), if stage5.is_chased { "negative" } else { "neutral" }, None, None),
            ],
            "Đuổi giá khi nến đã đi quá 60-70% quãng đường.", "Chasing after the candle has already traveled 60-70% of the move.", "Bỏ lệnh và ghi missed. Không biến setup tốt thành lệnh lỗ.", "Skip it and log missed. Do not turn a good setup into a loss."),
        stage_report(6, "patience_scorecard", "Mục 9.2", "Scorecard A+ 9 điểm", "9-point A+ scorecard", "Lệnh này có đủ điểm để bóp cò?", "Does this trade score high enough to pull the trigger?",
            if grade == "A" { "pass" } else if grade == "B" { "warn" } else { "fail" },
            top_verdict.verdict_summary_vi.clone(), top_verdict.verdict_summary_en.clone(),
            vec![
                metric("score", "Điểm", "Score", format!("{}/9", sc.total_score), if grade == "A" { "positive" } else if grade == "B" { "warning" } else { "negative" }, None, None),
                metric("sop", "SOP 10.2", "SOP 10.2", format!("{sop_passed_count}/9"), if sop_passed_count >= 7 { "positive" } else { "warning" }, None, None),
            ],
            "Hạ chuẩn vì chán, rồi gọi lệnh B là cơ hội.", "Lowering the standard out of boredom and calling a B trade an opportunity.", "5-6 điểm: ghi 'B trade, đã bỏ'. Dưới 5: đóng chart.", "5-6 points: journal 'B trade, skipped'. Under 5: close the chart."),
        stage_report(7, "sizing_sl_anti_dca", "Mục 8", "Stop, lot và bẫy DCA", "Stop, size, and the DCA trap", "Nếu sai, mất bao nhiêu? Nếu nhồi, mất bao nhiêu?", "If this is wrong, what is lost? If you add, what is lost?",
            if !stop_distance.is_finite() || stop_distance <= 0.0 { "fail" } else if rr >= 1.95 { "pass" } else { "warn" },
            format!("R:R {}. Hòa vốn cần thắng {}%. Nhồi 5 lần đưa rủi ro {risk_pct}% lên {dca_last_pct}%.", stage7.rr_ratio, stage7.breakeven_win_rate_pct),
            format!("R:R {}. Breakeven win rate {}%. Five equal adds turn {risk_pct}% risk into {dca_last_pct}%.", stage7.rr_ratio, stage7.breakeven_win_rate_pct),
            vec![
                metric("rr", "R:R", "R:R", format!("{:.2}", stage7.rr_ratio), if rr >= 1.95 { "positive" } else { "negative" }, None, None),
                metric("lot", "Lot kế hoạch", "Planned lot", recommended_lot.to_string(), "neutral", None, None),
                metric("dca", "Lỗ nếu nhồi 5 lần", "Loss if added 5 times", format!("{dca_last_pct:.1}%"), "negative", None, None),
            ],
            "Nhồi đều lot khi giá đi ngược vì 'vùng còn mạnh'.", "Adding equal lots against price because the zone 'still looks strong'.", "Một cặp một lệnh. DCA cảm xúc là đường cháy quỹ nhanh nhất.", "One position per pair. Emotional DCA is the fastest way to blow the account."),
        stage_report(8, "backtest_mae_mfe", "Mục 12", "Kiểm chứng 100 lệnh", "100-trade audit", "Luật này có sống được qua chuỗi thua không?", "Can this rule survive a losing streak?",
            if backtest.total_trades >= 20 { "pass" } else { "warn" },
            if backtest.total_trades == 0 { "Chưa đủ mẫu đóng. Không sửa luật sau 0 lệnh.".into() } else { format!("WR {}%, expectancy {}R, PF {}.", stage8.win_rate_pct, stage8.expectancy_r, stage8.profit_factor) },
            if backtest.total_trades == 0 { "Closed sample is empty. Do not rewrite rules after zero trades.".into() } else { format!("WR {}%, expectancy {}R, PF {}.", stage8.win_rate_pct, stage8.expectancy_r, stage8.profit_factor) },
            vec![
                metric("wr", "Win rate", "Win rate", format!("{:.1}%", stage8.win_rate_pct), "neutral", None, None),
                metric("exp", "Expectancy", "Expectancy", format!("{}R", stage8.expectancy_r), if stage8.expectancy_r > 0.0 { "positive" } else { "warning" }, None, None),
            ],
            "Sửa hệ thống sau 3 lệnh thua, hoặc chấm điểm theo lãi lỗ thay vì theo luật.", "Rewriting the system after three losses, or grading execution by P&L.", "Chỉ đánh giá trên 20-50 lệnh. Lệnh lỗ đúng luật vẫn là lệnh A.", "Judge the rule on 20-50 trades. A losing trade that followed the plan is still an A execution."),
    ];

    let recent_start = ltf_bars.len().saturating_sub(180);
    PlaybookTelemetryReport {
        symbol,
        timeframe,
        htf_timeframe,
        execution_model: exec_model_str(input.execution_model),
        account_balance: balance,
        risk_percent: risk_pct,
        current_price: price,
        decimals,
        confirmed_bar_time: signal.confirmed_bar_time,
        recent_candles: ltf_bars[recent_start..].to_vec(),
        top_verdict,
        stages,
        stage1_structure: stage1,
        stage2_poi: stage2,
        stage3_candle: stage3,
        stage4_timing: stage4,
        stage5_setups: stage5,
        stage6_scorecard: stage6,
        stage7_sizing: stage7,
        stage8_audit: stage8,
        signal,
        backtest,
        tracked_signal: None,
        live_stats: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_bars(count: usize, start_ms: i64, step_ms: i64, base: f64) -> Vec<CandleBar> {
        (0..count)
            .map(|i| {
                let ts = start_ms + (i as i64) * step_ms;
                let wave = ((i as f64) * 0.35).sin() * 4.0 + (i as f64) * 0.12;
                let open = base + wave;
                let close = open + if i % 3 == 0 { -1.2 } else { 1.6 };
                CandleBar {
                    timestamp: ts,
                    open,
                    high: open.max(close) + 1.5,
                    low: open.min(close) - 1.3,
                    close,
                    volume: 120.0,
                }
            })
            .collect()
    }

    #[test]
    fn test_playbook_pipeline_no_backtest_produces_8_stages_and_dca_table() {
        let now = 1_735_689_600_000_i64 + 100 * 300_000;
        let ltf = sample_bars(100, 1_735_689_600_000, 300_000, 2630.0);
        let htf = sample_bars(40, 1_735_000_000_000, 14_400_000, 2610.0);
        let report = run_playbook_pipeline(PlaybookPipelineInput {
            symbol: "XAUUSD".into(),
            timeframe: "m5".into(),
            htf_timeframe: "h4".into(),
            ltf_bars: ltf,
            htf_bars: htf,
            backtest_ltf_bars: vec![],
            backtest_htf_bars: vec![],
            include_backtest: false,
            execution_model: ExecModel::LimitCe,
            account_balance: 10_000.0,
            risk_percent: 0.5,
            calendar_events: vec![],
            now_ms: now,
        });
        assert_eq!(report.stages.len(), 8);
        assert_eq!(report.stage8_audit.total_trades, 0);
        assert_eq!(report.stage8_audit.analytics.r_distribution.len(), 5);
        assert!(!report.stage7_sizing.dca_hazard.rows.is_empty());
        assert!(!report.stage7_sizing.quick_lot_table.is_empty());
        assert_eq!(report.stage7_sizing.stop_placement_options.len(), 4);
    }

    #[test]
    fn test_playbook_pipeline_backtest_mode_and_gate6_clean() {
        let now = 1_735_689_600_000_i64 + 180 * 300_000;
        let ltf = sample_bars(180, 1_735_689_600_000, 300_000, 2630.0);
        let htf = sample_bars(60, 1_735_000_000_000, 14_400_000, 2610.0);
        let report = run_playbook_pipeline(PlaybookPipelineInput {
            symbol: "XAUUSD".into(),
            timeframe: "m5".into(),
            htf_timeframe: "h4".into(),
            ltf_bars: ltf.clone(),
            htf_bars: htf.clone(),
            backtest_ltf_bars: ltf,
            backtest_htf_bars: htf,
            include_backtest: true,
            execution_model: ExecModel::Confirmation,
            account_balance: 25_000.0,
            risk_percent: 0.5,
            calendar_events: vec![],
            now_ms: now,
        });
        let raw_json = serde_json::to_string(&report).unwrap();
        for forbidden in ["Bollinger", "VWAP", "Stochastic", "computeClassicPack"] {
            assert!(!raw_json.contains(forbidden), "Gate 6 leak: {forbidden}");
        }
    }
}
