use serde::{Deserialize, Serialize};

use crate::market_structure::IctBar;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintTradeInput {
    pub ticket: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub trade_type: String,
    pub volume: f64,
    pub open_price: f64,
    pub close_price: f64,
    #[serde(default)]
    pub sl: f64,
    #[serde(default)]
    pub tp: f64,
    pub open_time_utc_ms: f64,
    pub close_time_utc_ms: f64,
    pub net_pnl: f64,
    pub duration_min: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintPositionInput {
    pub ticket: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub trade_type: String,
    pub volume: f64,
    pub open_price: f64,
    pub current_price: f64,
    #[serde(default)]
    pub sl: f64,
    #[serde(default)]
    pub tp: f64,
    pub open_time_utc_ms: f64,
    pub floating_profit: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintInputPayload {
    pub dominant_symbol: String,
    pub total_history_count: usize,
    pub dominant_symbol_count: usize,
    pub broker_offset_hours: f64,
    pub history: Vec<FingerprintTradeInput>,
    #[serde(default)]
    pub positions: Vec<FingerprintPositionInput>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TradeStrategyClassification {
    pub ticket: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub trade_type: String,
    pub volume: f64,
    pub open_price: f64,
    pub close_price: f64,
    pub sl: f64,
    pub tp: f64,
    pub open_time_utc_ms: f64,
    pub close_time_utc_ms: f64,
    pub net_pnl: f64,
    pub duration_min: f64,
    pub sl_distance: f64,
    pub tp_distance: f64,
    #[serde(rename = "plannedRR")]
    pub planned_rr: f64,
    #[serde(rename = "realizedRR")]
    pub realized_rr: f64,
    pub mae: f64,
    pub mfe: f64,
    pub exit_reason: String,
    pub session_id: String,
    pub killzone_id: String,
    pub h4_bias: String,
    pub h1_bias: String,
    pub m15_bias: String,
    #[serde(rename = "alignedH1")]
    pub aligned_h1: bool,
    #[serde(rename = "alignedH4")]
    pub aligned_h4: bool,
    pub pd_zone: String,
    pub pd_position: Option<f64>,
    pub near_pdhl: bool,
    pub matched_zones: Vec<String>,
    pub candlestick_triggers: Vec<String>,
    pub archetype: String,
    pub archetype_short_tag: String,
    pub archetype_label_vi: String,
    pub archetype_label_en: String,
    pub confidence: u32,
    pub is_re_entry_after_loss: bool,
    pub is_stacked_with_prev: bool,
    pub candle_matched: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenPositionStrategyContext {
    pub ticket: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub trade_type: String,
    pub volume: f64,
    pub open_price: f64,
    pub current_price: f64,
    pub sl: f64,
    pub tp: f64,
    pub open_time_utc_ms: f64,
    pub sl_distance: f64,
    pub tp_distance: f64,
    #[serde(rename = "plannedRR")]
    pub planned_rr: f64,
    pub floating_profit: f64,
    pub session_id: String,
    pub killzone_id: String,
    pub h4_bias: String,
    pub h1_bias: String,
    pub m15_bias: String,
    #[serde(rename = "alignedH1")]
    pub aligned_h1: bool,
    #[serde(rename = "alignedH4")]
    pub aligned_h4: bool,
    pub archetype: String,
    pub archetype_label_vi: String,
    pub archetype_label_en: String,
    pub matched_zones: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StrategyClusterSummary {
    pub archetype: String,
    pub short_tag: String,
    pub label_vi: String,
    pub label_en: String,
    pub count: usize,
    pub share_pct: f64,
    pub wins: usize,
    pub losses: usize,
    pub win_rate: f64,
    pub net_pnl: f64,
    pub profit_factor: f64,
    #[serde(rename = "avgPlannedRR")]
    pub avg_planned_rr: f64,
    #[serde(rename = "avgRealizedRR")]
    pub avg_realized_rr: f64,
    pub avg_duration_min: i64,
    pub avg_mae: f64,
    pub avg_mfe: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DimensionBucket {
    pub key: String,
    pub label_vi: String,
    pub label_en: String,
    pub trades: usize,
    pub wins: usize,
    pub win_rate: f64,
    pub net_pnl: f64,
    pub profit_factor: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StrategySizingDna {
    pub dominant_symbol: String,
    pub single_symbol_pct: f64,
    pub dominant_lot: f64,
    pub fixed_lot_pct: f64,
    pub median_sl_distance: f64,
    pub median_tp_distance: f64,
    #[serde(rename = "medianPlannedRR")]
    pub median_planned_rr: f64,
    pub fixed_sl_pct: f64,
    pub trailing_or_be_count: usize,
    pub re_entry_after_loss_count: usize,
    pub re_entry_net_pnl: f64,
    pub fresh_entry_net_pnl: f64,
    pub stacked_count: usize,
    #[serde(rename = "losersReachedOneRCount")]
    pub losers_reached_one_r_count: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DominantStrategyIdentity {
    pub archetype: String,
    pub style_code: String,
    pub title_vi: String,
    pub title_en: String,
    pub subtitle_vi: String,
    pub subtitle_en: String,
    pub confidence: u32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FingerprintDimensions {
    pub by_killzone: Vec<DimensionBucket>,
    #[serde(rename = "byH1Alignment")]
    pub by_h1_alignment: Vec<DimensionBucket>,
    pub by_direction: Vec<DimensionBucket>,
    pub by_exit_reason: Vec<DimensionBucket>,
    pub by_entry_type: Vec<DimensionBucket>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StrategyFingerprintReport {
    pub symbol: String,
    pub broker_offset_hours: f64,
    pub total_trades: usize,
    pub candles_matched_count: usize,
    pub net_pnl: f64,
    pub win_rate: f64,
    pub profit_factor: f64,
    pub dominant_strategy: DominantStrategyIdentity,
    pub sizing_dna: StrategySizingDna,
    pub clusters: Vec<StrategyClusterSummary>,
    pub dimensions: FingerprintDimensions,
    pub strengths_vi: Vec<String>,
    pub strengths_en: Vec<String>,
    pub leaks_vi: Vec<String>,
    pub leaks_en: Vec<String>,
    pub open_positions: Vec<OpenPositionStrategyContext>,
    pub trades: Vec<TradeStrategyClassification>,
}

pub(super) struct CandlesByTfSlice<'a> {
    pub(super) m1: &'a [IctBar],
    pub(super) m5: &'a [IctBar],
    pub(super) m15: &'a [IctBar],
    pub(super) h1: &'a [IctBar],
    pub(super) h4: &'a [IctBar],
    pub(super) d1: &'a [IctBar],
}
