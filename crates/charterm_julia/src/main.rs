//! Pure-Rust Julia-1 Decision Meta-Filter worker & CLI (`models/julia-1`).
//! Replaces `scripts/julia_meta_filter.py` (7s Python+PyTorch spawn) with zero-Python native inference.

mod blas;
mod model;
mod safetensors;
mod tokenizer;

use std::io::{self, BufRead, Read, Write};
use std::path::{Path, PathBuf};
use std::time::Instant;

use serde::{Deserialize, Serialize};

use model::{encode_sequence, JuliaModel};
use tokenizer::BpeTokenizer;

const MAX_LENGTH: usize = 8192;
const HEAD_LENGTH: usize = 256;

#[derive(Serialize)]
struct JuliaResponse {
    available: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    reason: Option<String>,
    decision: Option<bool>,
    win_probability: Option<f64>,
    regime: Option<String>,
    regime_confidence: Option<f64>,
    quality_score: Option<i64>,
    model: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    latency_ms: Option<f64>,
}

#[derive(Deserialize)]
struct NdjsonRequest {
    #[serde(default)]
    id: Option<String>,
    #[serde(default)]
    op: Option<String>,
    #[serde(default)]
    payload: Option<serde_json::Value>,
}

fn make_error_response(reason: impl Into<String>, id: Option<String>) -> JuliaResponse {
    JuliaResponse {
        available: false,
        reason: Some(reason.into()),
        decision: None,
        win_probability: None,
        regime: None,
        regime_confidence: None,
        quality_score: None,
        model: "Julia-1-Local",
        id,
        latency_ms: None,
    }
}

fn resolve_model_dir() -> Option<PathBuf> {
    if let Ok(env_dir) = std::env::var("CHARTERM_JULIA_MODEL_DIR") {
        let p = PathBuf::from(env_dir);
        if p.join("model.safetensors").exists() {
            return Some(p);
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        let p = cwd.join("models/julia-1");
        if p.join("model.safetensors").exists() {
            return Some(p);
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(root) = exe.parent().and_then(|p| p.parent()).and_then(|p| p.parent()) {
            let p = root.join("models/julia-1");
            if p.join("model.safetensors").exists() {
                return Some(p);
            }
        }
    }
    None
}

fn softmax(logits: &[f32]) -> Vec<f64> {
    let max_v = logits
        .iter()
        .copied()
        .fold(f32::NEG_INFINITY, f32::max) as f64;
    let exps: Vec<f64> = logits.iter().map(|&x| ((x as f64) - max_v).exp()).collect();
    let sum: f64 = exps.iter().sum();
    exps.into_iter().map(|e| e / sum.max(1e-12)).collect()
}

fn run_prediction(
    tok: &BpeTokenizer,
    mdl: &JuliaModel,
    raw_state: &str,
    payload: &serde_json::Value,
    id: Option<String>,
) -> JuliaResponse {
    let t0 = Instant::now();
    let symbol = payload
        .get("symbol")
        .and_then(|v| v.as_str())
        .unwrap_or("FOREX");
    let timeframe = payload
        .get("timeframe")
        .and_then(|v| v.as_str())
        .unwrap_or("m15");
    let stance = payload
        .get("stance")
        .and_then(|v| v.as_str())
        .unwrap_or("buy")
        .to_lowercase();
    let stance_upper = stance.to_uppercase();

    let state_json = format_python_json_spacing(raw_state);

    // Question 1: should_dispatch (noul)
    let q1_inst = format!(
        "Evaluate if this {} signal for {} on {} has a high probability (>= 65%) to reach Take Profit 1 before Stop Loss.",
        stance_upper, symbol, timeframe
    );
    let q1_opts = vec![
        "Low probability, choppy, counter-trend, or high risk of false breakout / immediate reversal.".to_string(),
        "High probability trade with clean momentum, structural alignment, and clear liquidity path.".to_string(),
    ];

    // Question 2: regime (choice)
    let q2_inst = format!("Classify the current market regime for {}.", symbol);
    let regime_keys = ["TRENDING", "RANGING_CHOP", "LIQUIDITY_HUNT"];
    let q2_opts = vec![
        "Directional expansion with strong momentum and structural trend.".to_string(),
        "Sideways, overlapping candles, low momentum or consolidation range.".to_string(),
        "Wick-heavy volatility sweeping session highs/lows or news spikes.".to_string(),
    ];

    // Question 3: quality_score (score)
    let q3_inst = format!(
        "Rate the overall technical setup quality for this {} signal from 0 to 4.",
        stance_upper
    );
    let q3_opts = vec![
        "Grade F (0): Contradictory signals, severe chop, poor risk-reward.".to_string(),
        "Grade C (1): Weak confluence, mixed indicators, marginal edge.".to_string(),
        "Grade B (2): Standard setup, reasonable confluence and structure.".to_string(),
        "Grade A (3): High quality setup with aligned multi-timeframe confirmation.".to_string(),
        "Grade A+ (4): Prime institutional-grade setup with high confluence.".to_string(),
    ];

    let (r1, r2, r3) = std::thread::scope(|s| {
        let h1 = s.spawn(|| {
            encode_sequence(tok, &state_json, &q1_inst, "noul", &q1_opts, MAX_LENGTH, HEAD_LENGTH)
                .and_then(|(ids, mk, qt)| mdl.forward_row(&ids, &mk, qt))
                .map(|l| softmax(&l))
        });
        let h2 = s.spawn(|| {
            encode_sequence(tok, &state_json, &q2_inst, "choice", &q2_opts, MAX_LENGTH, HEAD_LENGTH)
                .and_then(|(ids, mk, qt)| mdl.forward_row(&ids, &mk, qt))
                .map(|l| softmax(&l))
        });
        let h3 = s.spawn(|| {
            encode_sequence(tok, &state_json, &q3_inst, "score", &q3_opts, MAX_LENGTH, HEAD_LENGTH)
                .and_then(|(ids, mk, qt)| mdl.forward_row(&ids, &mk, qt))
                .map(|l| softmax(&l))
        });
        (h1.join(), h2.join(), h3.join())
    });

    let p1 = match r1 {
        Ok(Ok(v)) => v,
        Ok(Err(e)) => return make_error_response(format!("Julia inference error (q1): {e}"), id),
        Err(_) => return make_error_response("Julia inference thread panicked (q1)", id),
    };
    let p2 = match r2 {
        Ok(Ok(v)) => v,
        Ok(Err(e)) => return make_error_response(format!("Julia inference error (q2): {e}"), id),
        Err(_) => return make_error_response("Julia inference thread panicked (q2)", id),
    };
    let p3 = match r3 {
        Ok(Ok(v)) => v,
        Ok(Err(e)) => return make_error_response(format!("Julia inference error (q3): {e}"), id),
        Err(_) => return make_error_response("Julia inference thread panicked (q3)", id),
    };

    let win_prob_raw = p1.get(1).copied().unwrap_or(0.5);
    let win_prob = (win_prob_raw * 10_000.0).round() / 10_000.0;

    let mut best_reg_idx = 0usize;
    let mut best_reg_p = -1.0f64;
    for (idx, &p) in p2.iter().enumerate() {
        if p > best_reg_p {
            best_reg_p = p;
            best_reg_idx = idx;
        }
    }
    let regime = regime_keys[best_reg_idx].to_string();
    let regime_conf = (best_reg_p * 10_000.0).round() / 10_000.0;

    let raw_score: f64 = p3.iter().enumerate().map(|(i, &p)| (i as f64) * p).sum();
    let normalized_score = (raw_score * 25.0).clamp(0.0, 100.0).round() as i64;
    let decision = win_prob >= 0.65 && regime != "RANGING_CHOP" && normalized_score >= 60;

    let elapsed_ms = (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0;

    JuliaResponse {
        available: true,
        reason: None,
        decision: Some(decision),
        win_probability: Some(win_prob),
        regime: Some(regime),
        regime_confidence: Some(regime_conf),
        quality_score: Some(normalized_score),
        model: "Julia-1-144M-Local",
        id,
        latency_ms: Some(elapsed_ms),
    }
}

/// Formats any valid JSON string into Python `json.dumps()` default spacing (`", "` and `": "`),
/// preserving exact original key order (critical for tokenizer parity with `julia_meta_filter.py`).
fn format_python_json_spacing(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len() + raw.len() / 5);
    let mut in_str = false;
    let mut esc = false;
    for ch in raw.chars() {
        if in_str {
            out.push(ch);
            if esc {
                esc = false;
            } else if ch == '\\' {
                esc = true;
            } else if ch == '"' {
                in_str = false;
            }
        } else if ch.is_ascii_whitespace() {
            continue;
        } else if ch == '"' {
            in_str = true;
            out.push(ch);
        } else {
            out.push(ch);
            if ch == ':' || ch == ',' {
                out.push(' ');
            }
        }
    }
    out
}

fn load_engine(dir: &Path) -> Result<(BpeTokenizer, JuliaModel), String> {
    let tok = BpeTokenizer::load(&dir.join("tokenizer"))?;
    let mdl = JuliaModel::load(dir)?;
    Ok((tok, mdl))
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let is_server = args.iter().any(|a| a == "--server");

    let Some(model_dir) = resolve_model_dir() else {
        let resp = make_error_response("Julia-1 weights not found at models/julia-1", None);
        println!("{}", serde_json::to_string(&resp).unwrap());
        return;
    };

    let (tok, mdl) = match load_engine(&model_dir) {
        Ok(e) => e,
        Err(e) => {
            let resp = make_error_response(format!("Failed to initialize Julia engine: {e}"), None);
            println!("{}", serde_json::to_string(&resp).unwrap());
            return;
        }
    };

    if is_server {
        let stdin = io::stdin();
        let mut stdout = io::BufWriter::new(io::stdout().lock());
        // Emit readiness banner matching worker protocol
        let ready = serde_json::json!({
            "ready": true,
            "model": "Julia-1-144M-Local",
            "cblas": blas::has_cblas(),
        });
        let _ = writeln!(stdout, "{}", ready);
        let _ = stdout.flush();

        for line_res in stdin.lock().lines() {
            let Ok(line) = line_res else {
                break;
            };
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            let req: NdjsonRequest = match serde_json::from_str(trimmed) {
                Ok(r) => r,
                Err(e) => {
                    let resp = make_error_response(format!("Invalid NDJSON request: {e}"), None);
                    let _ = writeln!(stdout, "{}", serde_json::to_string(&resp).unwrap());
                    let _ = stdout.flush();
                    continue;
                }
            };
            if req.op.as_deref() == Some("ping") {
                let pong = serde_json::json!({
                    "id": req.id,
                    "ok": true,
                    "cblas": blas::has_cblas(),
                });
                let _ = writeln!(stdout, "{}", pong);
                let _ = stdout.flush();
                continue;
            }
            let raw_state = match req.payload {
                Some(ref p) => serde_json::to_string(p).unwrap_or_default(),
                None => trimmed.to_string(),
            };
            let payload = req
                .payload
                .unwrap_or_else(|| serde_json::from_str(trimmed).unwrap_or(serde_json::Value::Null));
            let resp = run_prediction(&tok, &mdl, &raw_state, &payload, req.id);
            let _ = writeln!(stdout, "{}", serde_json::to_string(&resp).unwrap());
            let _ = stdout.flush();
        }
    } else {
        let mut raw = String::new();
        if io::stdin().read_to_string(&mut raw).is_err() || raw.trim().is_empty() {
            let resp = make_error_response("Empty stdin input", None);
            println!("{}", serde_json::to_string(&resp).unwrap());
            return;
        }
        let payload: serde_json::Value = match serde_json::from_str(raw.trim()) {
            Ok(v) => v,
            Err(e) => {
                let resp = make_error_response(format!("Invalid JSON input: {e}"), None);
                println!("{}", serde_json::to_string(&resp).unwrap());
                return;
            }
        };
        let resp = run_prediction(&tok, &mdl, raw.trim(), &payload, None);
        println!("{}", serde_json::to_string(&resp).unwrap());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_json_with_python_dumps_spacing_and_key_order() {
        let compact = r#"{"symbol":"XAUUSD","timeframe":"m15","nested":{"a":1,"b":"x:y,z"}}"#;
        let formatted = format_python_json_spacing(compact);
        assert_eq!(
            formatted,
            r#"{"symbol": "XAUUSD", "timeframe": "m15", "nested": {"a": 1, "b": "x:y,z"}}"#
        );
    }

    #[test]
    fn softmax_sums_to_one_and_preserves_argmax() {
        let p = softmax(&[-9.115848, -6.117589]);
        assert!((p[0] + p[1] - 1.0).abs() < 1e-9);
        assert!(p[1] > 0.95 && p[1] < 0.96);
    }
}
