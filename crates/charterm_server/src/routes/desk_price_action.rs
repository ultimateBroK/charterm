use serde::Serialize;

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
