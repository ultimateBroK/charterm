pub mod backtest;
pub mod classifier;
pub mod features;
pub mod structure;
pub mod trajectory;
pub mod types;

use crate::types::Bar;

pub use backtest::evaluate_walk_forward;
pub use classifier::run_causal_classifier;
pub use features::extract_causal_features;
pub use structure::{detect_turning_points, detect_turning_points_all};
pub use trajectory::predict_trajectory_at;
pub use types::{
    FeatureSeries, ForecastBarSignal, ForecastConfig, ForecastMetrics, ForecastResult,
    ForecastSignalKind, ForecastTurningPoint, TrajectoryForecast, TrajectoryPoint,
    TurningPointSetupKind, FORECAST_FEATURE_DIM,
};

pub fn run_forecast(bars: &[Bar], cfg: &ForecastConfig) -> ForecastResult {
    let cfg = cfg.sanitized();
    let n = bars.len();

    if n < cfg.horizon + 30 {
        let series = bars
            .iter()
            .enumerate()
            .map(|(i, b)| ForecastBarSignal {
                index: i,
                time: b.get_time(i),
                p_up: 0.5,
                confidence: 0.0,
                signal: ForecastSignalKind::Neutral,
            })
            .collect();
        return ForecastResult {
            success: true,
            ready: false,
            total_bars: n,
            config: cfg,
            latest_p_up: 0.5,
            latest_direction: ForecastSignalKind::Neutral,
            series,
            trajectory: None,
            turning_points: Vec::new(),
            metrics: ForecastMetrics::default(),
        };
    }

    let fs = extract_causal_features(bars, cfg.swing_length);
    let series = run_causal_classifier(bars, &fs, &cfg);
    let trajectory = predict_trajectory_at(bars, &fs, n - 1, cfg.horizon, cfg.lookback);
    let mut turning_points = detect_turning_points_all(bars, &fs, &series, &cfg);
    let metrics = evaluate_walk_forward(bars, &fs, &series, &turning_points, &cfg, 0.08);
    if turning_points.len() > 8 {
        turning_points.drain(0..(turning_points.len() - 8));
    }

    let (latest_p_up, latest_direction) = series
        .last()
        .map(|s| {
            let dir = if s.p_up >= cfg.confidence_threshold {
                ForecastSignalKind::Bull
            } else if s.p_up <= 1.0 - cfg.confidence_threshold {
                ForecastSignalKind::Bear
            } else {
                ForecastSignalKind::Neutral
            };
            (s.p_up, dir)
        })
        .unwrap_or((0.5, ForecastSignalKind::Neutral));

    ForecastResult {
        success: true,
        ready: true,
        total_bars: n,
        config: cfg,
        latest_p_up,
        latest_direction,
        series,
        trajectory,
        turning_points,
        metrics,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_wave_bars(count: usize) -> Vec<Bar> {
        (0..count)
            .map(|i| {
                let wave = (i as f64 * 0.22).sin() * 8.0 + (i as f64) * 0.05;
                Bar {
                    time: Some(1_700_000_000.0 + (i as f64) * 900.0),
                    open: 2000.0 + wave - 0.4,
                    high: 2000.0 + wave + 1.8,
                    low: 2000.0 + wave - 1.7,
                    close: 2000.0 + wave + 0.5,
                    volume: Some(120.0 + (i % 7) as f64 * 10.0),
                }
            })
            .collect()
    }

    #[test]
    fn run_forecast_is_causal_and_bounded() {
        let bars = make_wave_bars(240);
        let cfg = ForecastConfig::default();
        let full = run_forecast(&bars, &cfg);
        assert!(full.success && full.ready);
        assert_eq!(full.series.len(), bars.len());
        for s in &full.series {
            assert!(s.p_up >= 0.02 && s.p_up <= 0.98);
            assert!(s.confidence >= 0.0 && s.confidence <= 1.0);
        }

        let prefix = run_forecast(&bars[..180], &cfg);
        let last_full = &full.series[179];
        let last_pref = &prefix.series[179];
        assert!(
            (last_full.p_up - last_pref.p_up).abs() < 1e-10,
            "lookahead leak in classifier: {} vs {}",
            last_pref.p_up,
            last_full.p_up
        );
    }

    #[test]
    fn short_history_returns_unready_neutral_result() {
        let bars = make_wave_bars(20);
        let res = run_forecast(&bars, &ForecastConfig::default());
        assert!(res.success);
        assert!(!res.ready);
        assert!(res.trajectory.is_none());
    }

    #[test]
    fn turning_points_have_valid_risk_reward_geometry() {
        let bars = make_wave_bars(260);
        let cfg = ForecastConfig {
            confidence_threshold: 0.52,
            ..ForecastConfig::default()
        };
        let res = run_forecast(&bars, &cfg);
        for tp in &res.turning_points {
            assert!(tp.rr_ratio >= 0.5 && tp.rr_ratio <= 4.0);
            match tp.direction {
                ForecastSignalKind::Bull => assert!(tp.stop < tp.entry && tp.target > tp.entry),
                ForecastSignalKind::Bear => assert!(tp.stop > tp.entry && tp.target < tp.entry),
                ForecastSignalKind::Neutral => panic!("turning point cannot be neutral"),
            }
        }
    }
}
