use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::ffi::CString;
use std::os::raw::c_char;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeriesInput {
    pub symbol: String,
    pub timestamps: Vec<f64>,
    pub closes: Vec<f64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CorrelationInput {
    pub series: Vec<SeriesInput>,
    #[serde(default)]
    pub tolerance_ms: f64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct FfiSeriesInput {
    symbol: String,
    timestamps: Vec<Option<f64>>,
    closes: Vec<Option<f64>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct FfiCorrelationInput {
    series: Vec<FfiSeriesInput>,
    #[serde(default)]
    tolerance_ms: Option<f64>,
}

impl From<FfiCorrelationInput> for CorrelationInput {
    fn from(raw: FfiCorrelationInput) -> Self {
        Self {
            series: raw
                .series
                .into_iter()
                .map(|s| SeriesInput {
                    symbol: s.symbol,
                    timestamps: s
                        .timestamps
                        .into_iter()
                        .map(|t| t.unwrap_or(f64::NAN))
                        .collect(),
                    closes: s
                        .closes
                        .into_iter()
                        .map(|c| c.unwrap_or(f64::NAN))
                        .collect(),
                })
                .collect(),
            tolerance_ms: raw.tolerance_ms.unwrap_or(0.0),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CorrelationPairOut {
    pub a: String,
    pub b: String,
    pub pearson: Option<f64>,
    pub samples: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rolling: Option<Vec<f64>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CorrelationMatrixOut {
    pub symbols: Vec<String>,
    pub matrix: Vec<Vec<Option<f64>>>,
    pub pairs: Vec<CorrelationPairOut>,
    pub method: &'static str,
    pub note: String,
    pub aligned_bars: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(untagged)]
pub enum CorrelationResultOut {
    Ok(CorrelationMatrixOut),
    Err { error: String },
}

fn round_to(val: f64, factor: f64) -> f64 {
    let r = (val * factor).round() / factor;
    if r == 0.0 { 0.0 } else { r }
}

fn log_returns(closes: &[f64]) -> Vec<f64> {
    let mut out = Vec::with_capacity(closes.len().saturating_sub(1));
    for w in closes.windows(2) {
        let prev = w[0];
        let cur = w[1];
        if prev.is_finite() && cur.is_finite() && prev > 0.0 && cur > 0.0 {
            out.push((cur / prev).ln());
        }
    }
    out
}

fn pearson(x: &[f64], y: &[f64]) -> Option<f64> {
    let n = x.len().min(y.len());
    if n < 3 {
        return None;
    }
    let xs = &x[x.len() - n..];
    let ys = &y[y.len() - n..];
    let inv_n = 1.0 / (n as f64);
    let mx = xs.iter().sum::<f64>() * inv_n;
    let my = ys.iter().sum::<f64>() * inv_n;
    let mut num = 0.0;
    let mut dx = 0.0;
    let mut dy = 0.0;
    for i in 0..n {
        let a = xs[i] - mx;
        let b = ys[i] - my;
        num += a * b;
        dx += a * a;
        dy += b * b;
    }
    let den = (dx * dy).sqrt();
    if den == 0.0 || !den.is_finite() {
        return None;
    }
    Some(num / den)
}

fn rolling_pearson_series(x: &[f64], y: &[f64], max_points: usize) -> Option<Vec<f64>> {
    let n = x.len().min(y.len());
    if n < 18 {
        return None;
    }
    let xs = &x[x.len() - n..];
    let ys = &y[y.len() - n..];
    let win = (n / 3).max(6);
    let span = n.saturating_sub(win);
    if span < 2 {
        return None;
    }
    let count = max_points.min(span + 1);
    let mut points = Vec::with_capacity(count);
    for k in 0..count {
        let start = ((k * span) as f64 / ((count - 1) as f64)).round() as usize;
        if start + win <= n {
            if let Some(r) = pearson(&xs[start..start + win], &ys[start..start + win]) {
                points.push(round_to(r, 1000.0));
            }
        }
    }
    if points.len() >= 3 {
        Some(points)
    } else {
        None
    }
}

pub fn compute_correlation_matrix(input: &CorrelationInput) -> CorrelationResultOut {
    if input.series.len() < 2 {
        return CorrelationResultOut::Err {
            error: "Need ≥2 series with ≥5 common timestamp bars to compute correlation (time-aligned).".to_string(),
        };
    }

    let tol = if input.tolerance_ms.is_finite() && input.tolerance_ms > 0.0 {
        input.tolerance_ms
    } else {
        0.0
    };

    // Build exact maps (keyed by bit pattern of normalized f64 timestamp, last wins, matching JS Map)
    // and sorted vecs for binary search when tolerance_ms > 0.
    let mut maps: Vec<HashMap<u64, f64>> = Vec::with_capacity(input.series.len());
    let mut sorted_vecs: Vec<Vec<(f64, f64)>> = Vec::with_capacity(input.series.len());

    for s in &input.series {
        let len = s.timestamps.len().min(s.closes.len());
        let mut m = HashMap::with_capacity(len);
        for i in 0..len {
            let raw_t = s.timestamps[i];
            let c = s.closes[i];
            if raw_t.is_finite() {
                let t = if raw_t == 0.0 { 0.0 } else { raw_t };
                m.insert(t.to_bits(), c);
            }
        }
        if tol > 0.0 {
            let mut v: Vec<(f64, f64)> = m
                .iter()
                .map(|(&bits, &c)| (f64::from_bits(bits), c))
                .collect();
            v.sort_by(|a, b| a.0.total_cmp(&b.0));
            sorted_vecs.push(v);
        }
        maps.push(m);
    }

    // Sort base series timestamps ascending
    let base_s = &input.series[0];
    let base_len = base_s.timestamps.len().min(base_s.closes.len());
    let mut base_ts: Vec<f64> = base_s.timestamps[..base_len]
        .iter()
        .copied()
        .filter(|t| t.is_finite())
        .map(|t| if t == 0.0 { 0.0 } else { t })
        .collect();
    base_ts.sort_by(|a, b| a.total_cmp(b));

    let n_series = input.series.len();
    let mut aligned_ts: Vec<f64> = Vec::new();
    let mut aligned_closes: Vec<Vec<f64>> = vec![Vec::new(); n_series];
    let mut row = Vec::with_capacity(n_series);

    for ts in base_ts {
        row.clear();
        let mut ok = true;
        for i in 0..n_series {
            let mut close = maps[i].get(&ts.to_bits()).copied();
            if close.is_none() && tol > 0.0 {
                let sv = &sorted_vecs[i];
                let pos = sv.partition_point(|&(t, _)| t < ts);
                let mut best: Option<(f64, f64)> = None;
                for &idx in &[pos.saturating_sub(1), pos] {
                    if let Some(&(t, c)) = sv.get(idx) {
                        let d = (t - ts).abs();
                        if d <= tol && best.map_or(true, |(bd, _)| d < bd) {
                            best = Some((d, c));
                        }
                    }
                }
                close = best.map(|(_, c)| c);
            }
            match close {
                Some(c) => row.push(c),
                None => {
                    ok = false;
                    break;
                }
            }
        }
        if !ok {
            continue;
        }
        aligned_ts.push(ts);
        for (i, &c) in row.iter().enumerate() {
            aligned_closes[i].push(c);
        }
    }

    if aligned_ts.len() < 5 {
        return CorrelationResultOut::Err {
            error: "Need ≥2 series with ≥5 common timestamp bars to compute correlation (time-aligned).".to_string(),
        };
    }

    let symbols: Vec<String> = input.series.iter().map(|s| s.symbol.clone()).collect();
    let returns: Vec<Vec<f64>> = aligned_closes.iter().map(|c| log_returns(c)).collect();
    let mut matrix: Vec<Vec<Option<f64>>> = (0..n_series)
        .map(|i| (0..n_series).map(|j| if i == j { Some(1.0) } else { None }).collect())
        .collect();
    let mut pairs: Vec<CorrelationPairOut> = Vec::with_capacity((n_series * (n_series - 1)) / 2);

    for i in 0..n_series {
        for j in (i + 1)..n_series {
            let r = pearson(&returns[i], &returns[j]);
            let samples = returns[i].len().min(returns[j].len());
            let val = r.map(|v| round_to(v, 10_000.0));
            let rolling = rolling_pearson_series(&returns[i], &returns[j], 12);
            matrix[i][j] = val;
            matrix[j][i] = val;
            pairs.push(CorrelationPairOut {
                a: symbols[i].clone(),
                b: symbols[j].clone(),
                pearson: val,
                samples,
                rolling,
            });
        }
    }

    pairs.sort_by(|a, b| match (a.pearson, b.pearson) {
        (None, None) => std::cmp::Ordering::Equal,
        (None, Some(_)) => std::cmp::Ordering::Greater,
        (Some(_), None) => std::cmp::Ordering::Less,
        (Some(va), Some(vb)) => vb.abs().total_cmp(&va.abs()),
    });

    let aligned_bars = aligned_ts.len();
    CorrelationResultOut::Ok(CorrelationMatrixOut {
        symbols,
        matrix,
        pairs,
        method: "log_return_pearson",
        aligned_bars,
        note: format!(
            "Pearson log-return on {} timestamp-aligned bars. null = undefined (n<3 or zero variance), not r=0. Not causal.",
            aligned_bars
        ),
    })
}

#[no_mangle]
pub unsafe extern "C" fn charterm_correlation_matrix(
    input_ptr: *const u8,
    input_len: usize,
) -> *mut c_char {
    if input_ptr.is_null() || input_len == 0 {
        return CString::new("{\"ffiError\":\"Empty or null correlation input\"}")
            .unwrap_or_default()
            .into_raw();
    }
    let slice = std::slice::from_raw_parts(input_ptr, input_len);
    let parsed: FfiCorrelationInput = match serde_json::from_slice(slice) {
        Ok(v) => v,
        Err(e) => {
            let err = serde_json::json!({ "ffiError": format!("Invalid correlation JSON: {}", e) }).to_string();
            return CString::new(err).unwrap_or_default().into_raw();
        }
    };
    let input: CorrelationInput = parsed.into();
    let out = compute_correlation_matrix(&input);
    match serde_json::to_string(&out) {
        Ok(s) => CString::new(s).unwrap_or_default().into_raw(),
        Err(e) => {
            let err = serde_json::json!({ "ffiError": format!("Serialization failed: {}", e) }).to_string();
            CString::new(err).unwrap_or_default().into_raw()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn gen_series(symbol: &str, start: f64, drift: f64, n: usize, step: f64) -> SeriesInput {
        let mut timestamps = Vec::with_capacity(n);
        let mut closes = Vec::with_capacity(n);
        let mut c = start;
        for i in 0..n {
            c *= 1.0 + drift + if i % 3 == 0 { -0.001 } else { 0.0005 };
            timestamps.push((i as f64) * step);
            closes.push(c);
        }
        SeriesInput {
            symbol: symbol.to_string(),
            timestamps,
            closes,
        }
    }

    #[test]
    fn correlates_identical_and_flat_series() {
        let a = gen_series("EURUSD", 1.1, 0.001, 30, 3_600_000.0);
        let b = gen_series("GBPUSD", 1.1, 0.001, 30, 3_600_000.0);
        let flat = SeriesInput {
            symbol: "FLAT".to_string(),
            timestamps: (0..30).map(|i| (i as f64) * 3_600_000.0).collect(),
            closes: vec![1.1; 30],
        };
        let res = compute_correlation_matrix(&CorrelationInput {
            series: vec![a, b, flat],
            tolerance_ms: 0.0,
        });
        match res {
            CorrelationResultOut::Ok(m) => {
                assert_eq!(m.aligned_bars, 30);
                assert_eq!(m.matrix[0][0], Some(1.0));
                let eurgbp = m.pairs.iter().find(|p| p.a == "EURUSD" && p.b == "GBPUSD").unwrap();
                assert!(eurgbp.pearson.unwrap() > 0.99);
                assert!(eurgbp.rolling.as_ref().unwrap().len() >= 3);
                let flat_pair = m.pairs.iter().find(|p| p.b == "FLAT").unwrap();
                assert_eq!(flat_pair.pearson, None);
            }
            CorrelationResultOut::Err { error } => panic!("Unexpected error: {}", error),
        }
    }

    #[test]
    fn aligns_with_tolerance_ms_and_skips_non_positive_closes() {
        let a = gen_series("A", 1.1, 0.001, 20, 3_600_000.0);
        let mut b = gen_series("B", 1.2, 0.001, 20, 3_600_000.0);
        for t in &mut b.timestamps {
            *t += 500.0; // shifted 500ms
        }
        b.closes[5] = 0.0; // invalid non-positive close must be skipped in log returns
        let res = compute_correlation_matrix(&CorrelationInput {
            series: vec![a, b],
            tolerance_ms: 1000.0,
        });
        match res {
            CorrelationResultOut::Ok(m) => {
                assert_eq!(m.aligned_bars, 20);
                assert!(m.pairs[0].pearson.is_some());
            }
            CorrelationResultOut::Err { error } => panic!("Unexpected error: {}", error),
        }
    }
}
