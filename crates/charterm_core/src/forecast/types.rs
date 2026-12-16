use serde::{Deserialize, Serialize};

pub const FORECAST_FEATURE_DIM: usize = 18;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForecastConfig {
    pub horizon: usize,
    pub lookback: usize,
    pub confidence_threshold: f64,
    pub swing_length: usize,
    pub cooldown_bars: usize,
}

impl Default for ForecastConfig {
    fn default() -> Self {
        Self {
            horizon: 12,
            lookback: 500,
            confidence_threshold: 0.58,
            swing_length: 5,
            cooldown_bars: 3,
        }
    }
}

impl ForecastConfig {
    pub fn sanitized(&self) -> Self {
        Self {
            horizon: self.horizon.clamp(5, 24),
            lookback: self.lookback.clamp(200, 1500),
            confidence_threshold: if self.confidence_threshold.is_finite() {
                self.confidence_threshold.clamp(0.52, 0.72)
            } else {
                0.58
            },
            swing_length: self.swing_length.clamp(2, 12),
            cooldown_bars: self.cooldown_bars.clamp(1, 12),
        }
    }
}

#[derive(Debug, Clone)]
pub struct FeatureSeries {
    pub atr14: Vec<f64>,
    pub raw: Vec<[f64; FORECAST_FEATURE_DIM]>,
    pub z: Vec<[f64; FORECAST_FEATURE_DIM]>,
    pub causal_swing_high: Vec<Option<f64>>,
    pub causal_swing_low: Vec<Option<f64>>,
    pub causal_sweep: Vec<i8>,
    pub causal_fvg: Vec<i8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrajectoryPoint {
    pub step: usize,
    pub time: f64,
    pub p25: f64,
    pub p50: f64,
    pub p75: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrajectoryForecast {
    pub anchor_index: usize,
    pub anchor_time: f64,
    pub anchor_price: f64,
    pub points: Vec<TrajectoryPoint>,
    pub analog_count: usize,
    pub mean_similarity: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ForecastSignalKind {
    Bull,
    Bear,
    Neutral,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForecastBarSignal {
    pub index: usize,
    pub time: f64,
    pub p_up: f64,
    pub confidence: f64,
    pub signal: ForecastSignalKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TurningPointSetupKind {
    Reversal,
    Continuation,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForecastTurningPoint {
    pub bar_index: usize,
    pub time: f64,
    pub direction: ForecastSignalKind,
    pub setup_kind: TurningPointSetupKind,
    pub probability: f64,
    pub entry: f64,
    pub stop: f64,
    pub target: f64,
    pub rr_ratio: f64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForecastMetrics {
    pub evaluated_bars: usize,
    pub base_rate_up: f64,
    pub dir_accuracy: f64,
    pub baseline_momentum_accuracy: f64,
    pub brier_score: f64,
    pub pinball_loss_mean: f64,
    pub baseline_rw_pinball_loss: f64,
    pub traj_p50_hit_rate: f64,
    pub signal_count: usize,
    pub signal_winrate: f64,
    pub profit_factor: f64,
    pub max_drawdown_r: f64,
    pub turning_point_count: usize,
    pub turning_point_winrate: f64,
    pub turning_point_expectancy_r: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForecastResult {
    pub success: bool,
    pub ready: bool,
    pub total_bars: usize,
    pub config: ForecastConfig,
    pub latest_p_up: f64,
    pub latest_direction: ForecastSignalKind,
    pub series: Vec<ForecastBarSignal>,
    pub trajectory: Option<TrajectoryForecast>,
    pub turning_points: Vec<ForecastTurningPoint>,
    pub metrics: ForecastMetrics,
}
