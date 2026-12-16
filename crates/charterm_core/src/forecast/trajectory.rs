use crate::types::Bar;

use super::types::{
    FeatureSeries, TrajectoryForecast, TrajectoryPoint, FORECAST_FEATURE_DIM,
};

fn infer_bar_step_seconds(bars: &[Bar], bar_index: usize) -> f64 {
    let start = bar_index.saturating_sub(20);
    let mut deltas = Vec::with_capacity(20);
    for i in (start + 1)..=bar_index {
        let t0 = bars[i - 1].get_time(i - 1);
        let t1 = bars[i].get_time(i);
        let dt = t1 - t0;
        if dt.is_finite() && dt > 0.0 {
            deltas.push(dt);
        }
    }
    if deltas.is_empty() {
        return 900.0;
    }
    deltas.sort_by(|a, b| a.total_cmp(b));
    deltas[deltas.len() / 2]
}

fn cosine_similarity(a: &[f64; FORECAST_FEATURE_DIM], b: &[f64; FORECAST_FEATURE_DIM]) -> f64 {
    let mut dot = 0.0;
    let mut na = 0.0;
    let mut nb = 0.0;
    for d in 0..FORECAST_FEATURE_DIM {
        dot += a[d] * b[d];
        na += a[d] * a[d];
        nb += b[d] * b[d];
    }
    let denom = (na * nb).sqrt();
    if denom < 1e-9 || !denom.is_finite() {
        0.0
    } else {
        (dot / denom).clamp(-1.0, 1.0)
    }
}

fn weighted_quantile(pairs: &mut [(f64, f64)], q: f64) -> f64 {
    if pairs.is_empty() {
        return 0.0;
    }
    pairs.sort_by(|a, b| a.0.total_cmp(&b.0));
    let total_w: f64 = pairs.iter().map(|p| p.1).sum();
    if total_w <= 1e-12 {
        return pairs[pairs.len() / 2].0;
    }
    let target = q.clamp(0.0, 1.0) * total_w;
    let mut cum = 0.0;
    for &(val, w) in pairs.iter() {
        cum += w;
        if cum >= target {
            return val;
        }
    }
    pairs.last().map(|p| p.0).unwrap_or(0.0)
}

fn solve_ridge_regression(
    features: &FeatureSeries,
    bars: &[Bar],
    start: usize,
    end_inclusive: usize,
    horizon: usize,
    lambda: f64,
) -> Option<[f64; FORECAST_FEATURE_DIM + 1]> {
    const P: usize = FORECAST_FEATURE_DIM + 1; // +1 bias term
    let mut a = [[0.0f64; P]; P];
    let mut b = [0.0f64; P];

    for i in 0..FORECAST_FEATURE_DIM {
        a[i][i] = lambda;
    }
    a[P - 1][P - 1] = 1e-2;

    let mut count = 0usize;
    for j in start..=end_inclusive {
        let atr = features.atr14[j];
        if atr <= 1e-9 || !atr.is_finite() {
            continue;
        }
        let y = ((bars[j + horizon].close - bars[j].close) / atr).clamp(-10.0, 10.0);
        if !y.is_finite() {
            continue;
        }
        let z = &features.z[j];
        let mut x = [1.0f64; P];
        x[..FORECAST_FEATURE_DIM].copy_from_slice(z);
        for r in 0..P {
            b[r] += x[r] * y;
            for c in r..P {
                a[r][c] += x[r] * x[c];
            }
        }
        count += 1;
    }
    if count < 20 {
        return None;
    }
    for r in 0..P {
        for c in 0..r {
            a[r][c] = a[c][r];
        }
    }

    // Gauss-Jordan elimination with partial pivoting
    let mut aug = [[0.0f64; P + 1]; P];
    for r in 0..P {
        aug[r][..P].copy_from_slice(&a[r]);
        aug[r][P] = b[r];
    }

    for col in 0..P {
        let mut pivot_row = col;
        let mut max_val = aug[col][col].abs();
        for r in (col + 1)..P {
            let v = aug[r][col].abs();
            if v > max_val {
                max_val = v;
                pivot_row = r;
            }
        }
        if max_val < 1e-10 {
            return None;
        }
        if pivot_row != col {
            aug.swap(col, pivot_row);
        }
        let inv = 1.0 / aug[col][col];
        for c in col..=P {
            aug[col][c] *= inv;
        }
        for r in 0..P {
            if r == col {
                continue;
            }
            let factor = aug[r][col];
            if factor.abs() > 1e-15 {
                for c in col..=P {
                    aug[r][c] -= factor * aug[col][c];
                }
            }
        }
    }

    let mut w = [0.0f64; P];
    for r in 0..P {
        if !aug[r][P].is_finite() {
            return None;
        }
        w[r] = aug[r][P];
    }
    Some(w)
}

pub fn predict_trajectory_at(
    bars: &[Bar],
    features: &FeatureSeries,
    bar_index: usize,
    horizon: usize,
    lookback: usize,
) -> Option<TrajectoryForecast> {
    if bar_index >= bars.len()
        || bar_index >= features.z.len()
        || horizon == 0
        || bar_index <= horizon + 16
    {
        return None;
    }

    // Strict purge gap: j + horizon < bar_index so no analog future overlaps bar_index
    let end_inclusive = bar_index - horizon - 1;
    let start = end_inclusive.saturating_sub(lookback).max(16);
    if end_inclusive <= start || (end_inclusive - start + 1) < 12 {
        return None;
    }

    let z_t = &features.z[bar_index];
    let mut scored: Vec<(usize, f64)> = Vec::with_capacity(end_inclusive - start + 1);
    for j in start..=end_inclusive {
        let sim = cosine_similarity(z_t, &features.z[j]);
        scored.push((j, sim));
    }
    scored.sort_by(|a, b| b.1.total_cmp(&a.1));

    let k_top = scored.len().min(24);
    let top = &scored[..k_top];
    let max_sim = top.first().map(|s| s.1).unwrap_or(0.0);
    let mut weights = Vec::with_capacity(k_top);
    let mut w_sum = 0.0;
    let mut sim_sum = 0.0;
    for &(_, sim) in top {
        let w = ((sim - max_sim) / 0.25).exp();
        weights.push(w);
        w_sum += w;
        sim_sum += sim;
    }
    if w_sum <= 1e-12 {
        return None;
    }
    for w in &mut weights {
        *w /= w_sum;
    }

    let ridge_delta_h = solve_ridge_regression(features, bars, start, end_inclusive, horizon, 8.0)
        .map(|w| {
            let mut pred = w[FORECAST_FEATURE_DIM];
            for d in 0..FORECAST_FEATURE_DIM {
                pred += w[d] * z_t[d];
            }
            pred.clamp(-6.0, 6.0)
        });

    let anchor_price = bars[bar_index].close;
    let anchor_time = bars[bar_index].get_time(bar_index);
    let atr_t = features.atr14[bar_index].max(1e-9);
    let step_sec = infer_bar_step_seconds(bars, bar_index);

    let mut points = Vec::with_capacity(horizon);
    let mut sample_buf = Vec::with_capacity(k_top);

    for step in 1..=horizon {
        sample_buf.clear();
        for (idx, &(j, _)) in top.iter().enumerate() {
            let atr_j = features.atr14[j].max(1e-9);
            let rel_move = ((bars[j + step].close - bars[j].close) / atr_j).clamp(-8.0, 8.0);
            sample_buf.push((rel_move, weights[idx]));
        }
        let q25 = weighted_quantile(&mut sample_buf, 0.25);
        let q50_knn = weighted_quantile(&mut sample_buf, 0.50);
        let q75 = weighted_quantile(&mut sample_buf, 0.75);

        let q50 = match ridge_delta_h {
            Some(rd) => 0.70 * q50_knn + 0.30 * (rd * (step as f64 / horizon as f64)),
            None => q50_knn,
        };
        let q25_adj = q25.min(q50);
        let q75_adj = q75.max(q50);

        points.push(TrajectoryPoint {
            step,
            time: anchor_time + (step as f64) * step_sec,
            p25: anchor_price + q25_adj * atr_t,
            p50: anchor_price + q50 * atr_t,
            p75: anchor_price + q75_adj * atr_t,
        });
    }

    Some(TrajectoryForecast {
        anchor_index: bar_index,
        anchor_time,
        anchor_price,
        points,
        analog_count: k_top,
        mean_similarity: sim_sum / (k_top as f64),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::forecast::features::extract_causal_features;

    fn make_trend_bars(count: usize) -> Vec<Bar> {
        (0..count)
            .map(|i| {
                let c = 100.0 + (i as f64) * 0.4 + (i as f64 * 0.3).sin() * 0.8;
                Bar {
                    time: Some(1_700_000_000.0 + (i as f64) * 300.0),
                    open: c - 0.2,
                    high: c + 0.6,
                    low: c - 0.5,
                    close: c,
                    volume: Some(200.0),
                }
            })
            .collect()
    }

    #[test]
    fn trajectory_quantiles_are_ordered_and_horizon_sized() {
        let bars = make_trend_bars(180);
        let fs = extract_causal_features(&bars, 5);
        let traj = predict_trajectory_at(&bars, &fs, 179, 12, 500)
            .expect("expected trajectory at bar 179");
        assert_eq!(traj.points.len(), 12);
        for (i, pt) in traj.points.iter().enumerate() {
            assert!(pt.p25 <= pt.p50 && pt.p50 <= pt.p75, "unordered quantiles at step {i}");
            assert!(pt.time > traj.anchor_time);
        }
    }

    #[test]
    fn trajectory_returns_none_when_history_too_short() {
        let bars = make_trend_bars(20);
        let fs = extract_causal_features(&bars, 5);
        assert!(predict_trajectory_at(&bars, &fs, 19, 12, 500).is_none());
    }

    #[test]
    fn trajectory_is_invariant_to_future_bars() {
        let full = make_trend_bars(220);
        let full_fs = extract_causal_features(&full, 5);
        let prefix_fs = extract_causal_features(&full[..180], 5);

        let t_full = predict_trajectory_at(&full, &full_fs, 179, 12, 500).unwrap();
        let t_pref = predict_trajectory_at(&full[..180], &prefix_fs, 179, 12, 500).unwrap();
        for k in 0..12 {
            assert!((t_full.points[k].p50 - t_pref.points[k].p50).abs() < 1e-12);
        }
    }
}
