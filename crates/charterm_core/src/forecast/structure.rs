use crate::types::Bar;

use super::types::{
    FeatureSeries, ForecastBarSignal, ForecastConfig, ForecastSignalKind, ForecastTurningPoint,
    TurningPointSetupKind,
};

pub fn detect_turning_points_all(
    bars: &[Bar],
    fs: &FeatureSeries,
    signals: &[ForecastBarSignal],
    cfg: &ForecastConfig,
) -> Vec<ForecastTurningPoint> {
    let n = bars.len().min(signals.len()).min(fs.atr14.len());
    let warmup = 30 + cfg.horizon;
    if n <= warmup {
        return Vec::new();
    }

    let min_prob = (cfg.confidence_threshold - 0.05).max(0.525);
    let mut setups = Vec::new();
    let mut last_idx: Option<usize> = None;

    for t in warmup..n {
        if let Some(prev) = last_idx {
            if t - prev < cfg.cooldown_bars {
                continue;
            }
        }

        let b = &bars[t];
        let atr = fs.atr14[t].max(1e-9);
        let sig = &signals[t];
        let sweep = fs.causal_sweep[t];
        let fvg = fs.causal_fvg[t];
        let body_atr = fs.raw[t][7];
        let upper_wick = fs.raw[t][8];
        let lower_wick = fs.raw[t][9];
        let range_atr = fs.raw[t][11];
        let structure_dir = fs.raw[t][14];

        if range_atr < 0.55 || body_atr.abs() > 1.8 {
            continue;
        }

        let candidate: Option<(ForecastSignalKind, TurningPointSetupKind, f64)> =
            if sweep == 1 && lower_wick >= 0.35 && sig.p_up >= min_prob {
                Some((ForecastSignalKind::Bull, TurningPointSetupKind::Reversal, sig.p_up))
            } else if sweep == -1 && upper_wick >= 0.35 && (1.0 - sig.p_up) >= min_prob {
                Some((
                    ForecastSignalKind::Bear,
                    TurningPointSetupKind::Reversal,
                    1.0 - sig.p_up,
                ))
            } else if fvg == 1 && structure_dir > 0.5 && body_atr >= 0.45 && sig.p_up >= min_prob {
                Some((
                    ForecastSignalKind::Bull,
                    TurningPointSetupKind::Continuation,
                    sig.p_up,
                ))
            } else if fvg == -1
                && structure_dir < -0.5
                && body_atr <= -0.45
                && (1.0 - sig.p_up) >= min_prob
            {
                Some((
                    ForecastSignalKind::Bear,
                    TurningPointSetupKind::Continuation,
                    1.0 - sig.p_up,
                ))
            } else {
                None
            };

        let Some((direction, setup_kind, probability)) = candidate else {
            continue;
        };

        let entry = b.close;
        let (stop, target) = match direction {
            ForecastSignalKind::Bull => {
                let raw_stop = b.low.min(fs.causal_swing_low[t].unwrap_or(b.low)) - 0.35 * atr;
                let risk = (entry - raw_stop).clamp(0.6 * atr, 2.2 * atr);
                let sl = entry - risk;
                let target_dist = (risk * 2.0).clamp(1.2 * atr, 3.5 * atr);
                (sl, entry + target_dist)
            }
            ForecastSignalKind::Bear => {
                let raw_stop = b.high.max(fs.causal_swing_high[t].unwrap_or(b.high)) + 0.35 * atr;
                let risk = (raw_stop - entry).clamp(0.6 * atr, 2.2 * atr);
                let sl = entry + risk;
                let target_dist = (risk * 2.0).clamp(1.2 * atr, 3.5 * atr);
                (sl, entry - target_dist)
            }
            ForecastSignalKind::Neutral => continue,
        };

        let risk = (entry - stop).abs().max(1e-9);
        let reward = (target - entry).abs();
        let rr_ratio = (reward / risk).max(0.1);

        last_idx = Some(t);
        setups.push(ForecastTurningPoint {
            bar_index: t,
            time: b.get_time(t),
            direction,
            setup_kind,
            probability,
            entry,
            stop,
            target,
            rr_ratio,
        });
    }

    setups
}

pub fn detect_turning_points(
    bars: &[Bar],
    fs: &FeatureSeries,
    signals: &[ForecastBarSignal],
    cfg: &ForecastConfig,
) -> Vec<ForecastTurningPoint> {
    let mut setups = detect_turning_points_all(bars, fs, signals, cfg);
    if setups.len() > 8 {
        setups.drain(0..(setups.len() - 8));
    }
    setups
}
