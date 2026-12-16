use std::f64::consts::TAU;

use crate::types::Bar;

use super::types::{FeatureSeries, FORECAST_FEATURE_DIM};

#[inline]
fn safe_div(num: f64, den: f64) -> f64 {
    if !num.is_finite() || !den.is_finite() || den.abs() < 1e-12 {
        0.0
    } else {
        num / den
    }
}

#[inline]
fn atr_scaled_log_return(bars: &[Bar], t: usize, lag: usize, atr: f64) -> f64 {
    if t < lag {
        return 0.0;
    }
    let c0 = bars[t - lag].close;
    let c1 = bars[t].close;
    if !c0.is_finite() || !c1.is_finite() || c0 <= 0.0 || c1 <= 0.0 {
        return 0.0;
    }
    let log_move = (c1 / c0).ln() * c0;
    safe_div(log_move, atr).clamp(-10.0, 10.0)
}

#[inline]
fn utc_hour_from_time(time_val: Option<f64>) -> f64 {
    let raw = match time_val {
        Some(v) if v.is_finite() && v > 0.0 => v,
        _ => return 0.0,
    };
    let secs = if raw > 1e11 { raw / 1000.0 } else { raw };
    let sec_of_day = secs.rem_euclid(86_400.0);
    sec_of_day / 3_600.0
}

struct WelfordState {
    count: usize,
    mean: [f64; FORECAST_FEATURE_DIM],
    m2: [f64; FORECAST_FEATURE_DIM],
}

impl WelfordState {
    fn new() -> Self {
        Self {
            count: 0,
            mean: [0.0; FORECAST_FEATURE_DIM],
            m2: [0.0; FORECAST_FEATURE_DIM],
        }
    }

    fn update_and_standardize(&mut self, raw: &[f64; FORECAST_FEATURE_DIM]) -> [f64; FORECAST_FEATURE_DIM] {
        self.count += 1;
        let n = self.count as f64;
        let mut out = [0.0; FORECAST_FEATURE_DIM];
        for d in 0..FORECAST_FEATURE_DIM {
            let x = if raw[d].is_finite() { raw[d] } else { 0.0 };
            let delta = x - self.mean[d];
            self.mean[d] += delta / n;
            let delta2 = x - self.mean[d];
            self.m2[d] += delta * delta2;
            if self.count >= 5 {
                let var = (self.m2[d] / (n - 1.0)).max(1e-6);
                out[d] = ((x - self.mean[d]) / var.sqrt()).clamp(-5.0, 5.0);
            } else {
                out[d] = x.clamp(-5.0, 5.0);
            }
        }
        out
    }
}

pub fn extract_causal_features(bars: &[Bar], swing_length: usize) -> FeatureSeries {
    let n = bars.len();
    let sw = swing_length.clamp(2, 12);
    let mut atr14 = Vec::with_capacity(n);
    let mut raw = Vec::with_capacity(n);
    let mut z = Vec::with_capacity(n);
    let mut causal_swing_high = Vec::with_capacity(n);
    let mut causal_swing_low = Vec::with_capacity(n);
    let mut causal_sweep = Vec::with_capacity(n);
    let mut causal_fvg = Vec::with_capacity(n);

    if n == 0 {
        return FeatureSeries {
            atr14,
            raw,
            z,
            causal_swing_high,
            causal_swing_low,
            causal_sweep,
            causal_fvg,
        };
    }

    let mut tr_sum = 0.0;
    let mut prev_atr = 1e-6;
    let mut last_sh: Option<f64> = None;
    let mut last_sl: Option<f64> = None;
    let mut structure_dir: f64 = 0.0;
    let mut welford = WelfordState::new();

    for t in 0..n {
        let b = &bars[t];
        let o = if b.open.is_finite() { b.open } else { 0.0 };
        let h = if b.high.is_finite() { b.high } else { o };
        let l = if b.low.is_finite() { b.low } else { o };
        let c = if b.close.is_finite() { b.close } else { o };

        let hl = (h - l).abs();
        let tr = if t == 0 {
            hl
        } else {
            let pc = bars[t - 1].close;
            hl.max((h - pc).abs()).max((l - pc).abs())
        };

        let cur_atr = if t < 14 {
            tr_sum += tr;
            let avg = tr_sum / ((t + 1) as f64);
            prev_atr = avg;
            avg
        } else {
            let next = (prev_atr * 13.0 + tr) / 14.0;
            prev_atr = next;
            next
        }
        .max(1e-9);
        atr14.push(cur_atr);

        // Strictly causal pivot confirmation: center c_idx = t - sw is only confirmed once bar t closes.
        if t >= 2 * sw {
            let c_idx = t - sw;
            let ch = bars[c_idx].high;
            let cl = bars[c_idx].low;
            let mut is_high = true;
            let mut is_low = true;
            for k in (c_idx - sw)..=(c_idx + sw) {
                if k == c_idx {
                    continue;
                }
                if bars[k].high >= ch {
                    is_high = false;
                }
                if bars[k].low <= cl {
                    is_low = false;
                }
                if !is_high && !is_low {
                    break;
                }
            }
            if is_high && ch.is_finite() {
                last_sh = Some(ch);
            }
            if is_low && cl.is_finite() {
                last_sl = Some(cl);
            }
        }

        let mut sweep_flag: i8 = 0;
        if let Some(sh) = last_sh {
            if c > sh {
                structure_dir = 1.0;
            } else if h > sh && c < sh {
                sweep_flag = -1;
            }
        }
        if let Some(sl) = last_sl {
            if c < sl {
                structure_dir = -1.0;
            } else if l < sl && c > sl {
                sweep_flag = if sweep_flag == 0 { 1 } else { 0 };
            }
        }

        let fvg_flag: i8 = if t >= 2 {
            let h2 = bars[t - 2].high;
            let l2 = bars[t - 2].low;
            if l > h2 {
                1
            } else if h < l2 {
                -1
            } else {
                0
            }
        } else {
            0
        };

        let range = (h - l).max(1e-9);
        let body = c - o;
        let upper_wick = (h - o.max(c)).max(0.0);
        let lower_wick = (o.min(c) - l).max(0.0);
        let clv = ((c - l) - (h - c)) / range;

        let r1 = atr_scaled_log_return(bars, t, 1, cur_atr);
        let r3 = atr_scaled_log_return(bars, t, 3, cur_atr);
        let r5 = atr_scaled_log_return(bars, t, 5, cur_atr);
        let r13 = atr_scaled_log_return(bars, t, 13, cur_atr);
        let accel = r1 - r3 / 3.0;

        // Pure Price-Action 24-bar Dealing Range equilibrium position [-0.5, 0.5]
        let dr_start = t.saturating_sub(23);
        let mut dr_high = h;
        let mut dr_low = l;
        for k in dr_start..=t {
            if bars[k].high.is_finite() && bars[k].high > dr_high {
                dr_high = bars[k].high;
            }
            if bars[k].low.is_finite() && bars[k].low < dr_low {
                dr_low = bars[k].low;
            }
        }
        let dealing_pos = (safe_div(c - dr_low, (dr_high - dr_low).max(1e-9)) - 0.5).clamp(-0.5, 0.5);

        // Pure Price-Action 12-bar directional path efficiency [-1.0, 1.0]
        let eff_start = t.saturating_sub(12);
        let mut path_len = 0.0;
        for k in (eff_start + 1)..=t {
            path_len += (bars[k].close - bars[k - 1].close).abs();
        }
        let path_eff = safe_div(c - bars[eff_start].close, path_len.max(1e-9)).clamp(-1.0, 1.0);

        let sh_dist = match last_sh {
            Some(sh) => safe_div(sh - c, cur_atr).clamp(-8.0, 8.0),
            None => 0.0,
        };
        let sl_dist = match last_sl {
            Some(sl) => safe_div(c - sl, cur_atr).clamp(-8.0, 8.0),
            None => 0.0,
        };
        let event_sig = if sweep_flag != 0 {
            sweep_flag as f64
        } else {
            0.5 * (fvg_flag as f64)
        };

        let hour = utc_hour_from_time(b.time);
        let angle = TAU * (hour / 24.0);

        let feat = [
            r1,
            dealing_pos,
            r3,
            r5,
            path_eff,
            r13,
            accel,
            safe_div(body, cur_atr).clamp(-6.0, 6.0),
            (upper_wick / range).clamp(0.0, 1.0),
            (lower_wick / range).clamp(0.0, 1.0),
            clv.clamp(-1.0, 1.0),
            safe_div(range, cur_atr).clamp(0.0, 8.0),
            sh_dist,
            sl_dist,
            structure_dir,
            event_sig,
            angle.sin(),
            angle.cos(),
        ];

        let z_feat = welford.update_and_standardize(&feat);
        raw.push(feat);
        z.push(z_feat);
        causal_swing_high.push(last_sh);
        causal_swing_low.push(last_sl);
        causal_sweep.push(sweep_flag);
        causal_fvg.push(fvg_flag);
    }

    FeatureSeries {
        atr14,
        raw,
        z,
        causal_swing_high,
        causal_swing_low,
        causal_sweep,
        causal_fvg,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_bars(count: usize) -> Vec<Bar> {
        (0..count)
            .map(|i| {
                let base = 2000.0 + (i as f64 * 0.25).sin() * 12.0 + (i as f64) * 0.15;
                Bar {
                    time: Some(1_700_000_000.0 + (i as f64) * 900.0),
                    open: base - 0.8,
                    high: base + 2.1,
                    low: base - 1.9,
                    close: base + 0.9,
                    volume: Some(100.0 + (i % 10) as f64 * 15.0),
                }
            })
            .collect()
    }

    #[test]
    fn features_are_finite_and_flat_bars_safe() {
        let mut bars = make_bars(60);
        for b in &mut bars[10..20] {
            b.open = 2000.0;
            b.high = 2000.0;
            b.low = 2000.0;
            b.close = 2000.0;
            b.volume = None;
        }
        let fs = extract_causal_features(&bars, 5);
        assert_eq!(fs.z.len(), 60);
        for (idx, row) in fs.z.iter().enumerate() {
            for (d, v) in row.iter().enumerate() {
                assert!(v.is_finite(), "non-finite z at bar {idx} dim {d}");
            }
            assert!(fs.atr14[idx].is_finite() && fs.atr14[idx] > 0.0);
        }
    }

    #[test]
    fn features_are_strictly_causal_under_prefix_truncation() {
        let full = make_bars(120);
        let full_fs = extract_causal_features(&full, 5);
        assert_eq!(full_fs.z.len(), 120);
        for prefix_len in [25usize, 50, 80, 105] {
            let sub_fs = extract_causal_features(&full[..prefix_len], 5);
            let t = prefix_len - 1;
            for d in 0..FORECAST_FEATURE_DIM {
                assert!(
                    (sub_fs.z[t][d] - full_fs.z[t][d]).abs() < 1e-12,
                    "lookahead leak at t={t} dim={d}: prefix={} full={}",
                    sub_fs.z[t][d],
                    full_fs.z[t][d]
                );
            }
        }
    }
}
