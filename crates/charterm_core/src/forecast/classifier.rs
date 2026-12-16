use crate::types::Bar;

use super::types::{
    FeatureSeries, ForecastBarSignal, ForecastConfig, ForecastSignalKind, FORECAST_FEATURE_DIM,
};

#[inline]
fn sigmoid(x: f64) -> f64 {
    let xc = x.clamp(-20.0, 20.0);
    1.0 / (1.0 + (-xc).exp())
}

#[inline]
fn logit(p: f64) -> f64 {
    let pc = p.clamp(1e-4, 1.0 - 1e-4);
    (pc / (1.0 - pc)).ln()
}

struct OnlineAdamLogistic {
    w: [f64; FORECAST_FEATURE_DIM],
    b: f64,
    m_w: [f64; FORECAST_FEATURE_DIM],
    v_w: [f64; FORECAST_FEATURE_DIM],
    m_b: f64,
    v_b: f64,
    step: usize,
}

impl OnlineAdamLogistic {
    fn new() -> Self {
        Self {
            w: [0.0; FORECAST_FEATURE_DIM],
            b: 0.0,
            m_w: [0.0; FORECAST_FEATURE_DIM],
            v_w: [0.0; FORECAST_FEATURE_DIM],
            m_b: 0.0,
            v_b: 0.0,
            step: 0,
        }
    }

    fn predict(&self, z: &[f64; FORECAST_FEATURE_DIM]) -> f64 {
        let mut z_dot = self.b;
        for d in 0..FORECAST_FEATURE_DIM {
            z_dot += self.w[d] * z[d];
        }
        sigmoid(z_dot)
    }

    fn update(&mut self, z: &[f64; FORECAST_FEATURE_DIM], y: f64) {
        const LR: f64 = 0.005;
        const L2: f64 = 0.05;
        const B1: f64 = 0.9;
        const B2: f64 = 0.999;
        const EPS: f64 = 1e-8;

        self.step += 1;
        let p = self.predict(z);
        let err = p - y;

        let t_f = self.step as i32;
        let b1_corr = 1.0 - B1.powi(t_f);
        let b2_corr = 1.0 - B2.powi(t_f);

        for d in 0..FORECAST_FEATURE_DIM {
            let grad = err * z[d] + L2 * self.w[d];
            self.m_w[d] = B1 * self.m_w[d] + (1.0 - B1) * grad;
            self.v_w[d] = B2 * self.v_w[d] + (1.0 - B2) * grad * grad;
            let m_hat = self.m_w[d] / b1_corr;
            let v_hat = self.v_w[d] / b2_corr;
            self.w[d] = (self.w[d] * 0.999 - LR * m_hat / (v_hat.sqrt() + EPS)).clamp(-1.5, 1.5);
        }

        self.m_b = B1 * self.m_b + (1.0 - B1) * err;
        self.v_b = B2 * self.v_b + (1.0 - B2) * err * err;
        let mb_hat = self.m_b / b1_corr;
        let vb_hat = self.v_b / b2_corr;
        self.b = (self.b * 0.999 - LR * mb_hat / (vb_hat.sqrt() + EPS)).clamp(-1.0, 1.0);
    }
}

#[derive(Clone, Copy)]
struct DecisionStump {
    feature: usize,
    threshold: f64,
    polarity: f64, // +1.0 => predict +1 if x > threshold else -1
    alpha: f64,
}

const STUMP_THRESHOLDS: [f64; 7] = [-1.5, -1.0, -0.5, 0.0, 0.5, 1.0, 1.5];

struct StumpEnsemble {
    stumps: Vec<DecisionStump>,
}

impl StumpEnsemble {
    fn empty() -> Self {
        Self { stumps: Vec::new() }
    }

    fn fit(
        bars: &[Bar],
        fs: &FeatureSeries,
        start: usize,
        end_inclusive: usize,
        horizon: usize,
    ) -> Self {
        let mut samples: Vec<(&[f64; FORECAST_FEATURE_DIM], f64)> = Vec::new();
        for u in start..=end_inclusive {
            let ret_atr = (bars[u + horizon].close - bars[u].close) / fs.atr14[u].max(1e-9);
            if !ret_atr.is_finite() || ret_atr.abs() <= 0.10 {
                continue;
            }
            let label = if ret_atr > 0.0 { 1.0 } else { -1.0 };
            samples.push((&fs.z[u], label));
        }

        let m_count = samples.len();
        if m_count < 24 {
            return Self::empty();
        }

        let mut weights = vec![1.0 / (m_count as f64); m_count];
        let mut stumps = Vec::with_capacity(8);

        for _ in 0..8 {
            let mut best_err = f64::INFINITY;
            let mut best_feat = 0usize;
            let mut best_thresh = 0.0f64;
            let mut best_pol = 1.0f64;

            for d in 0..FORECAST_FEATURE_DIM {
                for &thresh in &STUMP_THRESHOLDS {
                    let mut err_pos = 0.0;
                    for (i, &(z, y)) in samples.iter().enumerate() {
                        let pred = if z[d] > thresh { 1.0 } else { -1.0 };
                        if pred != y {
                            err_pos += weights[i];
                        }
                    }
                    let err_neg = (1.0 - err_pos).max(0.0);
                    if err_pos < best_err {
                        best_err = err_pos;
                        best_feat = d;
                        best_thresh = thresh;
                        best_pol = 1.0;
                    }
                    if err_neg < best_err {
                        best_err = err_neg;
                        best_feat = d;
                        best_thresh = thresh;
                        best_pol = -1.0;
                    }
                }
            }

            let err_clamped = best_err.clamp(1e-4, 0.4999);
            if err_clamped >= 0.495 {
                break;
            }
            let alpha = 0.5 * ((1.0 - err_clamped) / err_clamped).ln();
            let mut w_sum = 0.0;
            for (i, &(z, y)) in samples.iter().enumerate() {
                let raw_pred = if z[best_feat] > best_thresh { 1.0 } else { -1.0 };
                let pred = raw_pred * best_pol;
                weights[i] *= (-alpha * y * pred).exp();
                w_sum += weights[i];
            }
            if w_sum <= 1e-12 {
                break;
            }
            for w in &mut weights {
                *w /= w_sum;
            }
            stumps.push(DecisionStump {
                feature: best_feat,
                threshold: best_thresh,
                polarity: best_pol,
                alpha,
            });
        }

        Self { stumps }
    }

    fn predict_margin(&self, z: &[f64; FORECAST_FEATURE_DIM]) -> f64 {
        if self.stumps.is_empty() {
            return 0.0;
        }
        let mut sum = 0.0;
        let mut norm = 0.0;
        for s in &self.stumps {
            let p = if z[s.feature] > s.threshold { 1.0 } else { -1.0 };
            sum += s.alpha * p * s.polarity;
            norm += s.alpha.abs();
        }
        if norm <= 1e-9 {
            0.0
        } else {
            (2.0 * (sum / norm)).clamp(-3.0, 3.0)
        }
    }
}

pub fn run_causal_classifier(
    bars: &[Bar],
    fs: &FeatureSeries,
    cfg: &ForecastConfig,
) -> Vec<ForecastBarSignal> {
    let n = bars.len();
    let horizon = cfg.horizon;
    let lookback = cfg.lookback;
    let thresh = cfg.confidence_threshold;
    let warmup = 30 + horizon;

    let mut out = Vec::with_capacity(n);
    let mut adam = OnlineAdamLogistic::new();
    let mut stumps = StumpEnsemble::empty();
    let mut last_signal_bar: Option<usize> = None;

    for t in 0..n {
        let time = bars[t].get_time(t);

        // Mature label update at u = t - horizon (subsampled every 3 bars to curb horizon autocorrelation)
        if t >= 16 + horizon && t % 3 == 0 {
            let u = t - horizon;
            let atr_u = fs.atr14[u].max(1e-9);
            let ret_atr = (bars[t].close - bars[u].close) / atr_u;
            if ret_atr.is_finite() && ret_atr.abs() > 0.15 {
                let y = if ret_atr > 0.0 { 1.0 } else { 0.0 };
                adam.update(&fs.z[u], y);
            }
        }

        // Periodic purged walk-forward refit of AdaBoost stumps
        if t >= 80 + horizon && (t - (80 + horizon)) % 100 == 0 {
            let end_u = t - horizon;
            let start_u = end_u.saturating_sub(lookback).max(16);
            stumps = StumpEnsemble::fit(bars, fs, start_u, end_u, horizon);
        }

        if t < warmup {
            out.push(ForecastBarSignal {
                index: t,
                time,
                p_up: 0.5,
                confidence: 0.0,
                signal: ForecastSignalKind::Neutral,
            });
            continue;
        }

        let p_log = adam.predict(&fs.z[t]);
        let m_stump = stumps.predict_margin(&fs.z[t]);
        // Temperature shrinkage keeps out-of-sample probabilities calibrated (Brier < 0.25)
        let raw_logit = if stumps.stumps.is_empty() {
            logit(p_log)
        } else {
            0.60 * logit(p_log) + 0.40 * m_stump
        };
        let p_up = sigmoid(0.28 * raw_logit).clamp(0.02, 0.98);

        let confidence = ((p_up - 0.5).abs() * 2.0).clamp(0.0, 1.0);
        let cooldown_ok = match last_signal_bar {
            Some(prev) => t - prev >= cfg.cooldown_bars,
            None => true,
        };

        let signal = if cooldown_ok && p_up >= thresh {
            last_signal_bar = Some(t);
            ForecastSignalKind::Bull
        } else if cooldown_ok && p_up <= 1.0 - thresh {
            last_signal_bar = Some(t);
            ForecastSignalKind::Bear
        } else {
            ForecastSignalKind::Neutral
        };

        out.push(ForecastBarSignal {
            index: t,
            time,
            p_up,
            confidence,
            signal,
        });
    }

    out
}
