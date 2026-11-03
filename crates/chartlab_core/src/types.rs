use serde::{Deserialize, Serialize};

fn default_volume() -> Option<f64> {
    Some(100.0)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Bar {
    #[serde(alias = "timestamp")]
    pub time: Option<f64>,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    #[serde(default = "default_volume")]
    pub volume: Option<f64>,
}

impl Bar {
    #[inline(always)]
    pub fn get_time(&self, index: usize) -> f64 {
        self.time.unwrap_or(index as f64)
    }

    #[inline(always)]
    pub fn get_volume(&self) -> f64 {
        self.volume.unwrap_or(100.0)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Direction {
    Bull,
    Bear,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FvgItem {
    pub id: String,
    pub index: usize,
    pub time: Option<f64>,
    pub direction: Direction,
    pub top: f64,
    pub bottom: f64,
    pub mitigated: bool,
    pub mitigated_index: Option<usize>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ObStatus {
    Active,
    Invalidated,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderBlockItem {
    pub id: String,
    pub index: usize,
    pub time: Option<f64>,
    pub direction: Direction,
    pub top: f64,
    pub bottom: f64,
    pub status: ObStatus,
    pub percentage: f64,
    pub mitigated_index: Option<usize>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BosType {
    Bos,
    Choch,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BosChochItem {
    #[serde(rename = "type")]
    pub event_type: BosType,
    pub direction: Direction,
    pub index: usize,
    pub time: Option<f64>,
    pub level: f64,
    pub broken_index: Option<usize>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum LiquiditySide {
    BuySide,
    SellSide,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LiquidityItem {
    pub side: LiquiditySide,
    pub index: usize,
    pub time: Option<f64>,
    pub level: f64,
    pub swept: bool,
    pub end_index: Option<usize>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanResult {
    pub success: bool,
    pub total_bars: usize,
    pub fvg: Vec<FvgItem>,
    pub order_blocks: Vec<OrderBlockItem>,
    pub bos_choch: Vec<BosChochItem>,
    pub liquidity: Vec<LiquidityItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanInput {
    pub bars: Vec<Bar>,
    #[serde(default = "default_swing_length", alias = "swing_length")]
    pub swing_length: usize,
}

fn default_swing_length() -> usize {
    5
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BacktestOptions {
    #[serde(default = "default_initial_balance", alias = "initial_balance")]
    pub initial_balance: f64,
    #[serde(default = "default_risk_percent", alias = "risk_percent")]
    pub risk_percent: f64,
    #[serde(default = "default_rr_ratio", alias = "rr_ratio")]
    pub rr_ratio: f64,
    #[serde(default = "default_swing_length", alias = "swing_length")]
    pub swing_length: usize,
}

fn default_initial_balance() -> f64 {
    10000.0
}
fn default_risk_percent() -> f64 {
    1.0
}
fn default_rr_ratio() -> f64 {
    2.5
}

impl Default for BacktestOptions {
    fn default() -> Self {
        Self {
            initial_balance: 10000.0,
            risk_percent: 1.0,
            rr_ratio: 2.5,
            swing_length: 5,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BacktestInput {
    pub bars: Vec<Bar>,
    #[serde(flatten)]
    pub options: BacktestOptions,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EquityPoint {
    pub time: f64,
    pub equity: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TradeRecord {
    pub id: String,
    pub direction: String,
    pub entry_time: f64,
    pub entry_price: f64,
    pub sl: f64,
    pub tp: f64,
    pub rr: f64,
    pub risk_amount: f64,
    pub setup: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exit_time: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exit_price: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exit_reason: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pnl: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub return_pct: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BacktestResult {
    pub success: bool,
    pub initial_balance: f64,
    pub final_balance: f64,
    pub net_profit: f64,
    pub net_profit_percent: f64,
    pub total_trades: usize,
    pub winning_trades: usize,
    pub losing_trades: usize,
    pub win_rate: f64,
    pub profit_factor: f64,
    pub max_drawdown_percent: f64,
    pub max_drawdown_dollars: f64,
    pub equity_curve: Vec<EquityPoint>,
    pub trades: Vec<TradeRecord>,
}
