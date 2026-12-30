use serde::Serialize;
use super::indicators::PaSummary;

#[derive(Clone, Copy)]
pub struct PaBar {
    pub ts_ms: f64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum CloseThird {
    TopThird,
    BottomThird,
    MiddleThird,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum StructureBias {
    Bullish,
    Bearish,
    Neutral,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum PaSetupType {
    LiquiditySweepReversal,
    TrendPullback,
    FalseBreakout,
    BreakoutRetest,
    RangeFade,
    None,
}

include!(concat!(env!("OUT_DIR"), "/pa_contract.rs"));

impl PaSetupType {
    pub fn parse(id: &str) -> Option<Self> {
        ALL_PA_SETUPS.iter().position(|name| name.eq_ignore_ascii_case(id)).map(|i| SETUPS[i])
    }

    pub(super) fn as_str(self) -> &'static str {
        SETUPS.iter().position(|s| *s == self).map_or("none", |i| ALL_PA_SETUPS[i])
    }

    pub(super) fn priority(self) -> i32 {
        SETUPS.iter().position(|s| *s == self).map_or(0, |i| PRIORITIES[i])
    }
}

impl ExecModel {
    pub fn parse(id: &str) -> Option<Self> {
        MODEL_NAMES.iter().position(|name| name.eq_ignore_ascii_case(id)).map(|i| MODELS[i])
    }

    pub(super) fn from_code(code: i32) -> Self {
        MODELS.get(code as usize).copied().unwrap_or(Self::Confirmation)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ExecModel {
    Confirmation,
    Retest,
    LimitCe,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum Direction {
    Buy,
    Sell,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum ZoneFreshness {
    Untested,
    TestedOnce,
    TestedMultiple,
}

#[derive(Clone)]
pub struct PaBacktestConfig {
    pub symbol_class: u32, // 0=FX, 1=XAU, 2=JPY, 3=BTC/ETH
    pub decimals: u32,
    pub pip_size: f64,
    pub spread_points: f64,
    pub slippage_points: f64,
    pub initial_balance: f64,
    pub risk_percent: f64,
    pub exec_model: ExecModel,
    pub min_window_size: usize,
    pub max_trades: usize,
    pub max_pending_bars: usize,
    pub early_be_r: f64, // <= 0.0 disables
    pub require_killzone: bool,
    pub ltf_swing_len: usize,
    pub is_intraday_tf: bool,
    pub htf_tf_ms: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaBacktestTradeOut {
    pub id: usize,
    pub setup: &'static str,
    pub direction: &'static str,
    pub entry_index: usize,
    pub entry_timestamp: f64,
    pub entry_price: f64,
    pub stop_loss: f64,
    pub take_profit1: f64,
    pub take_profit2: f64,
    pub planned_rr: f64,
    pub lot_size: f64,
    pub risk_usd: f64,
    pub exit_index: usize,
    pub exit_timestamp: f64,
    pub exit_price: f64,
    pub exit_reason: &'static str,
    pub tp1_hit: bool,
    pub pnl_r: f64,
    pub pnl_usd: f64,
    pub mae_points: f64,
    pub mfe_points: f64,
    pub initial_risk_dist: f64,
    pub mae_r: f64,
    pub mfe_r: f64,
    pub entry_session: &'static str,
    pub balance_after: f64,
    pub bars_held: usize,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaSetupStatOut {
    pub setup: &'static str,
    pub trades_count: usize,
    pub win_count: usize,
    pub loss_count: usize,
    pub win_rate: f64,
    pub total_pnl_r: f64,
    pub total_pnl_usd: f64,
    pub expectancy_r: f64,
    pub profit_factor: f64,
    pub avg_hold_bars: i64,
    pub avg_mae_r: f64,
    pub avg_mfe_r: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaEquityPointOut {
    pub timestamp: f64,
    pub balance: f64,
    pub drawdown_pct: f64,
    pub pnl_r: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaGradeDistOut {
    pub grade_a: usize,
    pub grade_b: usize,
    pub grade_c: usize,
    pub skipped_trades: usize,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaBacktestResultOut {
    pub total_candles: usize,
    pub initial_balance: f64,
    pub final_balance: f64,
    pub total_pnl_usd: f64,
    pub total_pnl_r: f64,
    pub return_pct: f64,
    pub total_trades: usize,
    pub win_trades: usize,
    pub loss_trades: usize,
    pub win_rate: f64,
    pub loss_rate: f64,
    pub avg_win_r: f64,
    pub avg_loss_r: f64,
    pub expectancy_r: f64,
    pub profit_factor: f64,
    pub max_drawdown_pct: f64,
    pub max_drawdown_usd: f64,
    pub avg_mae_points: f64,
    pub avg_mfe_points: f64,
    pub avg_stop_distance: f64,
    pub avg_tp1_distance: f64,
    pub avg_bars_held: i64,
    pub grade_distribution: PaGradeDistOut,
    pub executable_grade_a_count: usize,
    pub end_of_data_count: usize,
    pub setup_breakdown: Vec<PaSetupStatOut>,
    pub equity_curve: Vec<PaEquityPointOut>,
    pub trades: Vec<PaBacktestTradeOut>,
    pub pending_orders_count: usize,
    pub filled_orders_count: usize,
    pub invalidated_orders_count: usize,
    pub chased_orders_count: usize,
    pub expired_orders_count: usize,
    pub tp1_reached_count: usize,
    pub tp2_hit_count: usize,
    pub be_hit_count: usize,
    pub sl_hit_count: usize,
    pub tp1_hit_rate_pct: f64,
    pub tp2_hit_rate_pct: f64,
    pub be_hit_rate_pct: f64,
    pub sl_hit_rate_pct: f64,
    pub fill_rate_pct: f64,
}

#[derive(Clone, Copy)]
pub(super) struct CandidateSetup {
    pub(super) setup: PaSetupType,
    pub(super) direction: Direction,
    pub(super) entry_price: f64,
    pub(super) entry_min: f64,
    pub(super) entry_max: f64,
    pub(super) structural_sl: f64,
    pub(super) zone_freshness: ZoneFreshness,
    pub(super) has_liq_or_dol: bool,
    pub(super) ref_a: f64,
    pub(super) ref_b: f64,
}

pub(super) struct EvaluatedBarSignal {
    pub(super) executable: bool,
    pub(super) grade: char,
    pub(super) stance_buy: bool,
    pub(super) setup: PaSetupType,
    pub(super) entry_price: f64,
    pub(super) stop_loss: f64,
    pub(super) take_profit1: f64,
    pub(super) take_profit2: f64,
    pub(super) rr_ratio: f64,
    pub(super) lot_size: f64,
    pub(super) risk_usd: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaCandidateSignalOut {
    pub setup: &'static str,
    pub direction: &'static str,
    pub entry_price: f64,
    pub entry_min: f64,
    pub entry_max: f64,
    pub stop_loss: f64,
    pub take_profit1: f64,
    pub take_profit2: f64,
    pub structural_sl: f64,
    pub rr_ratio: f64,
    pub lot_size: f64,
    pub risk_usd: f64,
    pub zone_freshness: &'static str,
    pub has_liq_or_dol: bool,
    pub total_score: i32,
    pub htf_score: i32,
    pub grade: &'static str,
    pub ref_a: f64,
    pub ref_b: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaSingleSignalOut {
    pub ok: bool,
    pub htf_bias: &'static str,
    pub relative_atr: f64,
    pub close_third: &'static str,
    pub is_displacement: bool,
    pub is_in_kz: bool,
    pub has_news: bool,
    pub winner: Option<PaCandidateSignalOut>,
    pub alternatives: Vec<PaCandidateSignalOut>,
}

pub(super) struct BarCandidatesEval {
    pub(super) ltf_pa: PaSummary,
    pub(super) htf_bias: StructureBias,
    pub(super) atr: f64,
    pub(super) in_kz: bool,
    pub(super) has_news: bool,
    pub(super) signal_candle_close: f64,
    pub(super) candidates: Vec<CandidateSetup>,
}

#[cfg(test)]
mod contract_tests {
    use super::*;

    #[test]
    fn setup_codes_round_trip_and_preserve_ranking() {
        assert_eq!(SETUPS.map(|s| s.priority()), [4, 2, 5, 1, 3]);
        for setup in SETUPS {
            assert_eq!(PaSetupType::parse(setup.as_str()), Some(setup));
        }
        assert_eq!(PaSetupType::parse("none"), None);
        assert_eq!(ExecModel::from_code(0), ExecModel::Confirmation);
        assert_eq!(ExecModel::from_code(1), ExecModel::Retest);
        assert_eq!(ExecModel::from_code(2), ExecModel::LimitCe);
        assert_eq!(ExecModel::from_code(-1), ExecModel::Confirmation);
    }
}
