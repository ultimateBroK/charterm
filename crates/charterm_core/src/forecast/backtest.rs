use crate::types::Bar;

use super::trajectory::predict_trajectory_at;
use super::types::{
    FeatureSeries, ForecastBarSignal, ForecastConfig, ForecastMetrics, ForecastSignalKind,
    ForecastTurningPoint,
};

#[inline]
fn pinball_loss(y: f64, y_hat: f64, q: f64) -> f64 {
    let diff = y - y_hat;
    if diff >= 0.0 {
        q * diff
    } else {
        (q - 1.0) * diff
    }
}

pub fn evaluate_walk_forward(
    bars: &[Bar],
    fs: &FeatureSeries,
    signals: &[ForecastBarSignal],
    turning_points: &[ForecastTurningPoint],
    cfg: &ForecastConfig,
    spread_atr: f64,
) -> ForecastMetrics {
    let horizon = cfg.horizon;
    let warmup = 30 + horizon;
    let n = bars.len().min(signals.len()).min(fs.atr14.len());
    if n <= warmup + horizon {
        return ForecastMetrics::default();
    }

    let end = n - horizon;
    let mut evaluated_bars = 0usize;
    let mut up_count = 0usize;
    let mut dir_hits = 0usize;
    let mut mom_hits = 0usize;
    let mut brier_sum = 0.0;

    let mut next_trade_bar = warmup;
    let mut signal_count = 0usize;
    let mut signal_wins = 0usize;
    let mut gross_win = 0.0;
    let mut gross_loss = 0.0;
    let mut eq_r = 0.0;
    let mut peak_r = 0.0;
    let mut max_dd_r = 0.0;

    for t in warmup..end {
        let atr_t = fs.atr14[t].max(1e-9);
        let c0 = bars[t].close;
        let c_fut = bars[t + horizon].close;
        if !c0.is_finite() || !c_fut.is_finite() {
            continue;
        }
        let y_up = if c_fut > c0 { 1.0 } else { 0.0 };
        if c_fut > c0 {
            up_count += 1;
        }
        let p_up = signals[t].p_up.clamp(0.02, 0.98);
        let pred_up = p_up >= 0.5;
        if pred_up == (c_fut > c0) {
            dir_hits += 1;
        }
        let mom_up = t >= 3 && bars[t].close >= bars[t - 3].close;
        if mom_up == (c_fut > c0) {
            mom_hits += 1;
        }
        brier_sum += (p_up - y_up) * (p_up - y_up);
        evaluated_bars += 1;

        if t >= next_trade_bar && signals[t].signal != ForecastSignalKind::Neutral {
            let dir = if signals[t].signal == ForecastSignalKind::Bull {
                1.0
            } else {
                -1.0
            };
            let ret_r = ((c_fut - c0) * dir / atr_t) - spread_atr;
            signal_count += 1;
            if ret_r > 0.0 {
                signal_wins += 1;
                gross_win += ret_r;
            } else {
                gross_loss += ret_r.abs();
            }
            eq_r += ret_r;
            if eq_r > peak_r {
                peak_r = eq_r;
            }
            let dd = peak_r - eq_r;
            if dd > max_dd_r {
                max_dd_r = dd;
            }
            next_trade_bar = t + horizon;
        }
    }

    // Sampled causal trajectory pinball loss across walk-forward window
    let sample_stride = ((end - warmup) / 40).max(5);
    let mut pinball_sum = 0.0;
    let mut rw_pinball_sum = 0.0;
    let mut p50_hits = 0usize;
    let mut pinball_samples = 0usize;

    let mut t = warmup.max(horizon + 32);
    while t < end {
        if let Some(traj) = predict_trajectory_at(bars, fs, t, horizon, cfg.lookback) {
            if let Some(pt) = traj.points.last() {
                let atr_t = fs.atr14[t].max(1e-9);
                let y_atr = (bars[t + horizon].close - bars[t].close) / atr_t;
                let p25_atr = (pt.p25 - bars[t].close) / atr_t;
                let p50_atr = (pt.p50 - bars[t].close) / atr_t;
                let p75_atr = (pt.p75 - bars[t].close) / atr_t;

                let loss = (pinball_loss(y_atr, p25_atr, 0.25)
                    + pinball_loss(y_atr, p50_atr, 0.50)
                    + pinball_loss(y_atr, p75_atr, 0.75))
                    / 3.0;
                let rw_loss = (pinball_loss(y_atr, 0.0, 0.25)
                    + pinball_loss(y_atr, 0.0, 0.50)
                    + pinball_loss(y_atr, 0.0, 0.75))
                    / 3.0;

                if loss.is_finite() && rw_loss.is_finite() {
                    pinball_sum += loss;
                    rw_pinball_sum += rw_loss;
                    if (p50_atr >= 0.0) == (y_atr >= 0.0) {
                        p50_hits += 1;
                    }
                    pinball_samples += 1;
                }
            }
        }
        t += sample_stride;
    }

    // Evaluate Structure Turning-Point SL/TP outcomes
    let mut tp_count = 0usize;
    let mut tp_wins = 0usize;
    let mut tp_r_sum = 0.0;
    let max_hold = horizon * 2;
    for tp in turning_points {
        if tp.bar_index + 1 >= n {
            continue;
        }
        let risk = (tp.entry - tp.stop).abs().max(1e-9);
        let spread_cost_r = (spread_atr * fs.atr14[tp.bar_index].max(1e-9)) / risk;
        let last_check = (tp.bar_index + max_hold).min(n - 1);
        let mut outcome_r: Option<f64> = None;

        for k in (tp.bar_index + 1)..=last_check {
            let b = &bars[k];
            match tp.direction {
                ForecastSignalKind::Bull => {
                    if b.low <= tp.stop {
                        outcome_r = Some(-1.0 - spread_cost_r);
                        break;
                    }
                    if b.high >= tp.target {
                        outcome_r = Some(tp.rr_ratio - spread_cost_r);
                        break;
                    }
                }
                ForecastSignalKind::Bear => {
                    if b.high >= tp.stop {
                        outcome_r = Some(-1.0 - spread_cost_r);
                        break;
                    }
                    if b.low <= tp.target {
                        outcome_r = Some(tp.rr_ratio - spread_cost_r);
                        break;
                    }
                }
                ForecastSignalKind::Neutral => break,
            }
        }

        let final_r = outcome_r.unwrap_or_else(|| {
            let exit_close = bars[last_check].close;
            let dir = if tp.direction == ForecastSignalKind::Bull {
                1.0
            } else {
                -1.0
            };
            ((exit_close - tp.entry) * dir / risk) - spread_cost_r
        });

        tp_count += 1;
        if final_r > 0.0 {
            tp_wins += 1;
        }
        tp_r_sum += final_r;
    }

    let eval_f = evaluated_bars.max(1) as f64;
    let profit_factor = if gross_loss > 1e-9 {
        (gross_win / gross_loss).min(99.0)
    } else if gross_win > 0.0 {
        99.0
    } else {
        0.0
    };

    ForecastMetrics {
        evaluated_bars,
        base_rate_up: (up_count as f64) / eval_f,
        dir_accuracy: (dir_hits as f64) / eval_f,
        baseline_momentum_accuracy: (mom_hits as f64) / eval_f,
        brier_score: brier_sum / eval_f,
        pinball_loss_mean: if pinball_samples > 0 {
            pinball_sum / (pinball_samples as f64)
        } else {
            0.0
        },
        baseline_rw_pinball_loss: if pinball_samples > 0 {
            rw_pinball_sum / (pinball_samples as f64)
        } else {
            0.0
        },
        traj_p50_hit_rate: if pinball_samples > 0 {
            (p50_hits as f64) / (pinball_samples as f64)
        } else {
            0.0
        },
        signal_count,
        signal_winrate: if signal_count > 0 {
            (signal_wins as f64) / (signal_count as f64)
        } else {
            0.0
        },
        profit_factor,
        max_drawdown_r: max_dd_r,
        turning_point_count: tp_count,
        turning_point_winrate: if tp_count > 0 {
            (tp_wins as f64) / (tp_count as f64)
        } else {
            0.0
        },
        turning_point_expectancy_r: if tp_count > 0 {
            tp_r_sum / (tp_count as f64)
        } else {
            0.0
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::forecast::{run_forecast, ForecastConfig};

    #[test]
    fn metrics_compute_valid_brier_pinball_and_baselines() {
        let bars: Vec<Bar> = (0..260)
            .map(|i| {
                let c = 100.0 + (i as f64 * 0.2).sin() * 4.0 + (i as f64) * 0.03;
                Bar {
                    time: Some(1_700_000_000.0 + (i as f64) * 900.0),
                    open: c - 0.2,
                    high: c + 0.8,
                    low: c - 0.7,
                    close: c,
                    volume: Some(100.0),
                }
            })
            .collect();
        let res = run_forecast(&bars, &ForecastConfig::default());
        assert!(res.metrics.evaluated_bars > 50);
        assert!(res.metrics.brier_score >= 0.0 && res.metrics.brier_score <= 1.0);
        assert!(res.metrics.pinball_loss_mean >= 0.0);
        assert!(res.metrics.baseline_rw_pinball_loss >= 0.0);
    }
}
