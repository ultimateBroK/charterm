//! Pure-Rust Julia-2-Flash Decision Model worker & CLI (`models/julia-2-flash`).
//! Zero Python, zero PyTorch: loads packed int4/int8 `text.safetensors` directly via mmap
//! and runs Qwen3.5 hybrid (Gated-DeltaNet + GQA) inference with shared-state branching.

mod blas;
mod model;
mod quant;
mod safetensors;
mod tokenizer;

use std::collections::BTreeMap;
use std::io::{self, BufRead, Read, Write};
use std::path::{Path, PathBuf};
use std::time::Instant;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use model::Julia2Model;
use tokenizer::BpeTokenizer;

const MAX_OPTIONS: usize = 255;
const MODEL_NAME: &str = "Julia-2-Flash-Local";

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
    #[serde(skip_serializing_if = "Option::is_none")]
    answers: Option<Value>,
}

#[derive(Deserialize)]
struct NdjsonRequest {
    #[serde(default)]
    id: Option<String>,
    #[serde(default)]
    op: Option<String>,
    #[serde(default)]
    payload: Option<Value>,
    #[serde(default)]
    state: Option<Value>,
    #[serde(default)]
    questions: Option<BTreeMap<String, Value>>,
}

#[derive(Deserialize)]
struct TextRefCase {
    state: String,
    #[serde(rename = "type")]
    qtype: String,
    question: String,
    options: Vec<[String; 2]>,
    #[serde(rename = "ref")]
    ref_probs: Vec<f64>,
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
        model: MODEL_NAME,
        id,
        latency_ms: None,
        answers: None,
    }
}

fn has_model_files(dir: &Path) -> bool {
    (dir.join("text.safetensors").is_file() || dir.join("model.safetensors").is_file())
        && dir.join("trunk").join("config.json").is_file()
        && dir.join("tokenizer").join("tokenizer.json").is_file()
}

fn resolve_model_dir() -> Option<PathBuf> {
    if let Ok(env_dir) = std::env::var("CHARTERM_JULIA_MODEL_DIR") {
        let p = PathBuf::from(env_dir.trim());
        if has_model_files(&p) {
            return Some(p);
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        let p = cwd.join("models/julia-2-flash");
        if has_model_files(&p) {
            return Some(p);
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(root) = exe.parent().and_then(|p| p.parent()).and_then(|p| p.parent()) {
            let p = root.join("models/julia-2-flash");
            if has_model_files(&p) {
                return Some(p);
            }
        }
    }
    None
}

fn option_code(idx: usize) -> String {
    if idx < 26 {
        return ((b'A' + idx as u8) as char).to_string();
    }
    let rem = idx - 26;
    let a = (b'A' + (rem / 26) as u8) as char;
    let b = (b'A' + (rem % 26) as u8) as char;
    format!("{a}{b}")
}

fn render_state_prefix(state: &str) -> String {
    format!("### State\n{state}")
}

fn render_question_suffix(qtype: &str, instructions: &str, options: &[(String, String)]) -> String {
    let mut s = format!("\n\n### Question ({qtype})\n{instructions}\n\n### Options\n");
    for (idx, (k, d)) in options.iter().enumerate() {
        let code = option_code(idx);
        if d.is_empty() || d == k {
            s.push_str(&format!("{code}. {k}\n"));
        } else {
            s.push_str(&format!("{code}. {k}: {d}\n"));
        }
    }
    s.push_str("\n### Answer:");
    s
}

fn render_full_prompt(state: &str, qtype: &str, instructions: &str, options: &[(String, String)]) -> String {
    let mut s = render_state_prefix(state);
    s.push_str(&render_question_suffix(qtype, instructions, options));
    s
}

fn softmax_slice(logits: &[f32], n: usize) -> Vec<f64> {
    let sl = &logits[..n.min(logits.len())];
    let max_v = sl.iter().copied().fold(f32::NEG_INFINITY, f32::max) as f64;
    let exps: Vec<f64> = sl.iter().map(|&x| ((x as f64) - max_v).exp()).collect();
    let sum: f64 = exps.iter().sum();
    let inv = 1.0 / sum.max(1e-12);
    exps.into_iter().map(|e| e * inv).collect()
}

fn parse_question_options(q: &Value) -> Result<(String, String, Vec<(String, String)>), String> {
    let qtype = q
        .get("type")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Question missing 'type'".to_string())?
        .to_string();
    let instr = q
        .get("instructions")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let crit = q.get("criteria");

    let opts = match qtype.as_str() {
        "noul" => {
            let t_desc = crit
                .and_then(|c| c.get("true"))
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
                .unwrap_or("Yes")
                .to_string();
            let f_desc = crit
                .and_then(|c| c.get("false"))
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
                .unwrap_or("No")
                .to_string();
            vec![("true".into(), t_desc), ("false".into(), f_desc)]
        }
        "score" => {
            if let Some(arr) = crit.and_then(|c| c.as_array()) {
                arr.iter()
                    .enumerate()
                    .map(|(i, v)| {
                        let d = v
                            .as_str()
                            .map(str::to_string)
                            .unwrap_or_else(|| v.to_string());
                        (i.to_string(), d)
                    })
                    .collect()
            } else if let Some(obj) = crit.and_then(|c| c.as_object()) {
                let mut pairs: Vec<(f64, String)> = obj
                    .iter()
                    .map(|(k, v)| {
                        let num = k.parse::<f64>().unwrap_or(0.0);
                        let d = v
                            .as_str()
                            .map(str::to_string)
                            .unwrap_or_else(|| v.to_string());
                        (num, d)
                    })
                    .collect();
                pairs.sort_by(|a, b| a.0.total_cmp(&b.0));
                pairs
                    .into_iter()
                    .enumerate()
                    .map(|(i, (_, d))| (i.to_string(), d))
                    .collect()
            } else {
                return Err("score question requires array or object criteria".into());
            }
        }
        "choice" => {
            let Some(obj) = crit.and_then(|c| c.as_object()) else {
                return Err("choice question requires object criteria".into());
            };
            if obj.is_empty() {
                return Err("choice question criteria cannot be empty".into());
            }
            obj.iter()
                .map(|(k, v)| {
                    let d = v
                        .as_str()
                        .map(str::to_string)
                        .unwrap_or_else(|| {
                            if v.is_null() {
                                k.clone()
                            } else {
                                v.to_string()
                            }
                        });
                    (k.clone(), d)
                })
                .collect()
        }
        other => return Err(format!("Unsupported question type '{other}'")),
    };

    if opts.len() > MAX_OPTIONS {
        return Err(format!("Options count {} exceeds {MAX_OPTIONS}", opts.len()));
    }
    Ok((qtype, instr, opts))
}

fn format_answer(qtype: &str, opts: &[(String, String)], probs: &[f64]) -> Value {
    if qtype == "noul" {
        let p_true = probs[0] / (probs[0] + probs[1]).max(1e-9);
        return json!({
            "type": "noul",
            "noul": p_true,
            "confidence": (2.0 * p_true - 1.0).abs(),
        });
    }
    let mut best_idx = 0usize;
    let mut top1 = -1.0f64;
    let mut top2 = -1.0f64;
    let mut prob_map = serde_json::Map::new();
    for (i, (k, _)) in opts.iter().enumerate() {
        let p = probs[i];
        prob_map.insert(k.clone(), json!(p));
        if p > top1 {
            top2 = top1;
            top1 = p;
            best_idx = i;
        } else if p > top2 {
            top2 = p;
        }
    }
    let conf = top1 - top2.max(0.0);
    if qtype == "choice" {
        json!({
            "type": "choice",
            "choice": opts[best_idx].0,
            "probabilities": prob_map,
            "confidence": conf,
        })
    } else {
        let expected: f64 = probs
            .iter()
            .enumerate()
            .map(|(i, &p)| (i as f64) * p)
            .sum();
        json!({
            "type": "score",
            "score": best_idx,
            "expected_level": expected,
            "probabilities": prob_map,
            "confidence": conf,
        })
    }
}

fn run_predict_questions(
    tok: &BpeTokenizer,
    mdl: &Julia2Model,
    state_val: &Value,
    questions: &BTreeMap<String, Value>,
    id: Option<String>,
) -> JuliaResponse {
    let t0 = Instant::now();
    let state_str = match state_val {
        Value::String(s) => s.clone(),
        other => serde_json::to_string(other).unwrap_or_else(|_| "{}".into()),
    };
    let prefix = render_state_prefix(&state_str);
    let prefix_ids = tok.encode_no_special(&prefix);
    let mut st = mdl.new_state();
    if let Err(e) = mdl.append_state(&mut st, &prefix_ids) {
        return make_error_response(e, id);
    }

    let mut answers_map = serde_json::Map::new();
    for (qk, qval) in questions {
        let (qtype, instr, opts) = match parse_question_options(qval) {
            Ok(v) => v,
            Err(e) => return make_error_response(e, id),
        };
        let suffix = render_question_suffix(&qtype, &instr, &opts);
        let suf_ids = tok.encode_no_special(&suffix);
        let logits = match mdl.ask_branch(&st, &suf_ids) {
            Ok(l) => l,
            Err(e) => return make_error_response(e, id),
        };
        let probs = softmax_slice(&logits, opts.len());
        answers_map.insert(qk.clone(), format_answer(&qtype, &opts, &probs));
    }

    JuliaResponse {
        available: true,
        reason: None,
        decision: None,
        win_probability: None,
        regime: None,
        regime_confidence: None,
        quality_score: None,
        model: MODEL_NAME,
        id,
        latency_ms: Some((t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0),
        answers: Some(Value::Object(answers_map)),
    }
}

/// Evaluates the 3 Charterm trading meta-filter questions in ONE shared-state pass:
/// `should_dispatch` (noul), `regime` (choice), and `quality_score` (score 0..4 -> 0..100).
fn run_market_decision(
    tok: &BpeTokenizer,
    mdl: &Julia2Model,
    raw_state: &str,
    payload: &Value,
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
        .to_uppercase();

    let prefix = render_state_prefix(raw_state);
    let prefix_ids = tok.encode_no_special(&prefix);
    let mut st = mdl.new_state();
    if let Err(e) = mdl.append_state(&mut st, &prefix_ids) {
        return make_error_response(e, id);
    }

    // 1. should_dispatch (noul)
    let q1_opts = vec![
        (
            "true".to_string(),
            "High probability trade with clean momentum, structural alignment, and clear liquidity path.".to_string(),
        ),
        (
            "false".to_string(),
            "Low probability, choppy, counter-trend, or high risk of false breakout / immediate reversal.".to_string(),
        ),
    ];
    let q1_suf = render_question_suffix(
        "noul",
        &format!("Evaluate if this {stance} signal for {symbol} on {timeframe} has a high probability (>= 65%) to reach Take Profit 1 before Stop Loss."),
        &q1_opts,
    );
    // 2. regime (choice)
    let reg_opts = vec![
        (
            "TRENDING".to_string(),
            "Directional expansion with strong momentum and structural trend.".to_string(),
        ),
        (
            "RANGING_CHOP".to_string(),
            "Sideways, overlapping candles, low momentum or consolidation range.".to_string(),
        ),
        (
            "LIQUIDITY_HUNT".to_string(),
            "Wick-heavy volatility sweeping session highs/lows or news spikes.".to_string(),
        ),
    ];
    let q2_suf = render_question_suffix(
        "choice",
        &format!("Classify the current market regime for {symbol}."),
        &reg_opts,
    );
    // 3. quality_score (score 0..4 -> expected_level * 25 rounded 0..100)
    let q3_opts = vec![
        ("0".into(), "Grade F (0): Contradictory signals, severe chop, poor risk-reward.".into()),
        ("1".into(), "Grade C (1): Weak confluence, mixed indicators, marginal edge.".into()),
        ("2".into(), "Grade B (2): Standard setup, reasonable confluence and structure.".into()),
        ("3".into(), "Grade A (3): High quality setup with aligned multi-timeframe confirmation.".into()),
        ("4".into(), "Grade A+ (4): Prime institutional-grade setup with high confluence.".into()),
    ];
    let q3_suf = render_question_suffix(
        "score",
        &format!("Rate the overall technical setup quality for this {stance} signal from 0 to 4."),
        &q3_opts,
    );

    // The prefix is immutable after append_state. Run independent suffixes in
    // the same pool as their matrix operations so concurrency stays bounded.
    let ids = [q1_suf, q2_suf, q3_suf].map(|q| tok.encode_no_special(&q));
    let ask = |i: usize| mdl.ask_branch(&st, &ids[i]);
    let (q1, (q2, q3)) = rayon::join(|| ask(0), || rayon::join(|| ask(1), || ask(2)));
    let (q1_logits, q2_logits, q3_logits) = match (q1, q2, q3) {
        (Ok(a), Ok(b), Ok(c)) => (a, b, c),
        (Err(e), _, _) | (_, Err(e), _) | (_, _, Err(e)) => return make_error_response(e, id),
    };
    let q1_probs = softmax_slice(&q1_logits, 2);
    let p_win = q1_probs[0] / (q1_probs[0] + q1_probs[1]).max(1e-9);
    let decision = p_win >= 0.5;

    let q2_probs = softmax_slice(&q2_logits, 3);
    let (best_reg_idx, &best_reg_conf) = q2_probs
        .iter()
        .enumerate()
        .max_by(|a, b| a.1.total_cmp(b.1))
        .unwrap_or((1, &0.33));
    let regime = reg_opts[best_reg_idx].0.clone();

    let q3_probs = softmax_slice(&q3_logits, 5);
    let exp_lvl: f64 = q3_probs
        .iter()
        .enumerate()
        .map(|(i, &p)| (i as f64) * p)
        .sum();
    let quality_score = (exp_lvl * 25.0).round().clamp(0.0, 100.0) as i64;

    let round4 = |v: f64| (v * 10_000.0).round() / 10_000.0;
    JuliaResponse {
        available: true,
        reason: None,
        decision: Some(decision),
        win_probability: Some(round4(p_win)),
        regime: Some(regime),
        regime_confidence: Some(round4(best_reg_conf)),
        quality_score: Some(quality_score),
        model: MODEL_NAME,
        id,
        latency_ms: Some((t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0),
        answers: None,
    }
}

fn eval_ref_file(tok: &BpeTokenizer, mdl: &Julia2Model, ref_path: &Path, limit: usize) -> Result<(), String> {
    let raw = std::fs::read_to_string(ref_path)
        .map_err(|e| format!("Failed to read {}: {e}", ref_path.display()))?;
    let cases: Vec<TextRefCase> = serde_json::from_str(&raw)
        .map_err(|e| format!("Failed to parse text_ref.json: {e}"))?;
    let n = cases.len().min(limit);
    let mut agree = 0usize;
    let mut max_dp_all = 0.0f64;
    let mut dps = Vec::with_capacity(n);
    let t0 = Instant::now();

    for (idx, case) in cases.iter().take(n).enumerate() {
        let opts: Vec<(String, String)> = case
            .options
            .iter()
            .map(|[k, d]| (k.clone(), d.clone()))
            .collect();
        let prompt = render_full_prompt(&case.state, &case.qtype, &case.question, &opts);
        let ids = tok.encode_no_special(&prompt);
        let logits = mdl.forward_oneshot(&ids)?;
        let probs = softmax_slice(&logits, opts.len());
        let pred_arg = probs
            .iter()
            .enumerate()
            .max_by(|a, b| a.1.total_cmp(b.1))
            .map(|(i, _)| i)
            .unwrap_or(0);
        let ref_arg = case
            .ref_probs
            .iter()
            .enumerate()
            .max_by(|a, b| a.1.total_cmp(b.1))
            .map(|(i, _)| i)
            .unwrap_or(0);
        if pred_arg == ref_arg {
            agree += 1;
        }
        let mdp = probs
            .iter()
            .zip(case.ref_probs.iter())
            .map(|(a, b)| (a - b).abs())
            .fold(0.0f64, f64::max);
        if mdp > max_dp_all {
            max_dp_all = mdp;
        }
        dps.push(mdp);
        if idx < 10 || pred_arg != ref_arg {
            println!(
                "case {idx:03}: len={} arg={pred_arg} ref={ref_arg} max_dp={mdp:.4} match={}",
                ids.len(),
                pred_arg == ref_arg
            );
        }
    }

    dps.sort_by(|a, b| a.total_cmp(b));
    let p50 = dps[dps.len() / 2];
    let p95 = dps[((dps.len() * 95) / 100).min(dps.len() - 1)];
    println!(
        "EVAL n={n} agree={agree}/{n} ({:.2}%) maxdp_p50={p50:.4} maxdp_p95={p95:.4} maxdp_max={max_dp_all:.4} total_ms={:.1}",
        (agree as f64 / n.max(1) as f64) * 100.0,
        t0.elapsed().as_secs_f64() * 1000.0
    );
    Ok(())
}

fn emit_json(val: &JuliaResponse) {
    if let Ok(s) = serde_json::to_string(val) {
        let _ = writeln!(io::stdout(), "{s}");
        let _ = io::stdout().flush();
    }
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let is_server = args.iter().any(|a| a == "--server");

    let Some(model_dir) = resolve_model_dir() else {
        let resp = make_error_response("Julia-2-Flash weights not found at models/julia-2-flash", None);
        emit_json(&resp);
        std::process::exit(0);
    };

    let t_load = Instant::now();
    let tok = match BpeTokenizer::load(&model_dir.join("tokenizer")) {
        Ok(t) => t,
        Err(e) => {
            emit_json(&make_error_response(format!("Tokenizer load error: {e}"), None));
            std::process::exit(0);
        }
    };
    let mdl = match Julia2Model::load(&model_dir) {
        Ok(m) => m,
        Err(e) => {
            emit_json(&make_error_response(format!("Model load error: {e}"), None));
            std::process::exit(0);
        }
    };
    // One bounded pool per worker, shared by all questions, layers and attention heads.
    if let Err(err) = rayon::ThreadPoolBuilder::new().num_threads(mdl.n_threads).build_global() {
        emit_json(&make_error_response(format!("Inference pool: {err}"), None));
        return;
    }
    let load_ms = (t_load.elapsed().as_secs_f64() * 1000.0).round();

    if let Some(pos) = args.iter().position(|a| a == "--check-tok") {
        let text = args.get(pos + 1).map(String::as_str).unwrap_or("");
        let ids = tok.encode_no_special(text);
        println!("{}", serde_json::to_string(&ids).unwrap());
        return;
    }

    if let Some(pos) = args.iter().position(|a| a == "--eval-ref") {
        let ref_path = Path::new(args.get(pos + 1).map(String::as_str).unwrap_or(""));
        let limit: usize = args
            .get(pos + 2)
            .and_then(|s| s.parse().ok())
            .unwrap_or(20);
        if let Err(e) = eval_ref_file(&tok, &mdl, ref_path, limit) {
            eprintln!("ERROR: {e}");
            std::process::exit(1);
        }
        return;
    }

    if is_server {
        let ready = json!({
            "ready": true,
            "model": MODEL_NAME,
            "load_ms": load_ms,
            "threads": mdl.n_threads,
        });
        let _ = writeln!(io::stdout(), "{ready}");
        let _ = io::stdout().flush();

        let stdin = io::stdin();
        for line_res in stdin.lock().lines() {
            let Ok(line) = line_res else {
                break;
            };
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            let Ok(req) = serde_json::from_str::<NdjsonRequest>(trimmed) else {
                emit_json(&make_error_response("Invalid JSON request line", None));
                continue;
            };
            if req.op.as_deref() == Some("ping") {
                let _ = writeln!(
                    io::stdout(),
                    "{}",
                    json!({ "id": req.id, "pong": true, "model": MODEL_NAME })
                );
                let _ = io::stdout().flush();
                continue;
            }
            if req.op.as_deref() == Some("predict_questions") {
                let (Some(st_val), Some(qs)) = (req.state.as_ref(), req.questions.as_ref()) else {
                    emit_json(&make_error_response("predict_questions requires state & questions", req.id));
                    continue;
                };
                emit_json(&run_predict_questions(&tok, &mdl, st_val, qs, req.id));
                continue;
            }
            let payload_val = req.payload.unwrap_or_else(|| json!({}));
            let raw_state = serde_json::to_string(&payload_val).unwrap_or_else(|_| "{}".into());
            emit_json(&run_market_decision(&tok, &mdl, &raw_state, &payload_val, req.id));
        }
        return;
    }

    // One-shot CLI mode
    let mut input = String::new();
    let _ = io::stdin().read_to_string(&mut input);
    let trimmed = input.trim();
    if trimmed.is_empty() {
        emit_json(&make_error_response("Empty stdin payload", None));
        return;
    }
    let payload: Value = match serde_json::from_str(trimmed) {
        Ok(v) => v,
        Err(e) => {
            emit_json(&make_error_response(format!("Invalid JSON stdin: {e}"), None));
            return;
        }
    };
    emit_json(&run_market_decision(&tok, &mdl, trimmed, &payload, None));
}
