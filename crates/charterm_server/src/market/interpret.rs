use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InterpretInput {
    pub symbol: Option<String>,
    pub timeframe: Option<String>,
    pub last: Option<f64>,
    pub decimals: Option<u32>,
    pub change_pct: Option<f64>,
    pub trend: Option<String>,
    pub locale: Option<String>,
    pub bars: Option<Value>,
    pub indicators: Option<Value>,
    pub smc: Option<Value>,
    pub sessions: Option<Value>,
    pub calendar: Option<Value>,
    pub correlations: Option<Value>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfluenceVote {
    pub id: String,
    pub side: String,
    pub weight: f64,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreScoreSummary {
    pub score: i64,
    pub net: f64,
    pub tier: String,
    pub signal: String,
    pub confidence: String,
    pub label: String,
    pub votes: Vec<ConfluenceVote>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LlmConfluenceLayer {
    pub layer: String,
    pub stance: String,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InterpretTradePlan {
    pub bias: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entry_zone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub invalidation: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub targets: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub management: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InterpretSignalBody {
    pub signal: String,
    pub confidence: String,
    pub headline: String,
    pub summary: String,
    pub confluence: Vec<LlmConfluenceLayer>,
    pub reasons: Vec<String>,
    pub risks: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trade_plan: Option<InterpretTradePlan>,
}

pub fn score_confluence(input: &InterpretInput) -> PreScoreSummary {
    let mut votes = Vec::new();
    let mut bull_w = 0.0_f64;
    let mut bear_w = 0.0_f64;

    if let Some(trend) = input.trend.as_deref() {
        match trend {
            "up" => {
                bull_w += 1.0;
                votes.push(ConfluenceVote {
                    id: "Trend".into(),
                    side: "bull".into(),
                    weight: 1.0,
                    detail: "Price trend up".into(),
                });
            }
            "down" => {
                bear_w += 1.0;
                votes.push(ConfluenceVote {
                    id: "Trend".into(),
                    side: "bear".into(),
                    weight: 1.0,
                    detail: "Price trend down".into(),
                });
            }
            _ => {}
        }
    }

    if let Some(smc) = input.smc.as_ref() {
        if let Some(mtf_conf) = smc.get("mtf") {
            let htf_bias = mtf_conf.get("htfBias").and_then(|v| v.as_str()).unwrap_or("");
            if htf_bias == "bullish" {
                bull_w += 1.6;
                votes.push(ConfluenceVote {
                    id: "MTF".into(),
                    side: "bull".into(),
                    weight: 1.6,
                    detail: "HTF bias bullish".into(),
                });
            } else if htf_bias == "bearish" {
                bear_w += 1.6;
                votes.push(ConfluenceVote {
                    id: "MTF".into(),
                    side: "bear".into(),
                    weight: 1.6,
                    detail: "HTF bias bearish".into(),
                });
            }
        }
        if let Some(first_struct) = smc
            .get("structure")
            .and_then(|v| v.as_array())
            .and_then(|a| a.first())
        {
            let dir = first_struct
                .get("direction")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let stype = first_struct
                .get("type")
                .and_then(|v| v.as_str())
                .unwrap_or("bos");
            let w = if stype == "mss" {
                1.7
            } else if stype == "choch" {
                1.4
            } else {
                1.1
            };
            if dir == "bull" {
                bull_w += w;
                votes.push(ConfluenceVote {
                    id: "Structure".into(),
                    side: "bull".into(),
                    weight: w,
                    detail: format!("Last {stype} bull"),
                });
            } else if dir == "bear" {
                bear_w += w;
                votes.push(ConfluenceVote {
                    id: "Structure".into(),
                    side: "bear".into(),
                    weight: w,
                    detail: format!("Last {stype} bear"),
                });
            }
        }
        if let Some(fvgs) = smc.get("fvg").and_then(|v| v.as_array()) {
            let b_cnt = fvgs
                .iter()
                .filter(|f| {
                    !f.get("mitigated")
                        .and_then(|m| m.as_bool())
                        .unwrap_or(false)
                        && f.get("direction").and_then(|d| d.as_str()) == Some("bull")
                })
                .count();
            let s_cnt = fvgs
                .iter()
                .filter(|f| {
                    !f.get("mitigated")
                        .and_then(|m| m.as_bool())
                        .unwrap_or(false)
                        && f.get("direction").and_then(|d| d.as_str()) == Some("bear")
                })
                .count();
            if b_cnt > s_cnt {
                bull_w += 0.9;
                votes.push(ConfluenceVote {
                    id: "FVG".into(),
                    side: "bull".into(),
                    weight: 0.9,
                    detail: format!("{b_cnt} active bull FVG"),
                });
            } else if s_cnt > b_cnt {
                bear_w += 0.9;
                votes.push(ConfluenceVote {
                    id: "FVG".into(),
                    side: "bear".into(),
                    weight: 0.9,
                    detail: format!("{s_cnt} active bear FVG"),
                });
            }
        }
        if let Some(zone) = smc
            .get("premiumDiscount")
            .and_then(|p| p.get("zone"))
            .and_then(|z| z.as_str())
        {
            match zone {
                "discount" => {
                    bull_w += 0.8;
                    votes.push(ConfluenceVote {
                        id: "Premium/Discount".into(),
                        side: "bull".into(),
                        weight: 0.8,
                        detail: "Discount zone".into(),
                    });
                }
                "premium" => {
                    bear_w += 0.8;
                    votes.push(ConfluenceVote {
                        id: "Premium/Discount".into(),
                        side: "bear".into(),
                        weight: 0.8,
                        detail: "Premium zone".into(),
                    });
                }
                _ => {}
            }
        }
    }

    let net = bull_w - bear_w;
    let total = (bull_w + bear_w).max(1.0);
    let score = (50.0 + (net / total) * 50.0).clamp(0.0, 100.0).round() as i64;
    let (tier, signal, confidence, label) = if score >= 80 {
        ("strong_buy", "buy", "high", "STRONG BUY")
    } else if score >= 65 {
        ("buy", "buy", "medium", "BUY")
    } else if score >= 55 {
        ("weak_buy", "wait", "low", "WEAK BUY (WAIT)")
    } else if score <= 20 {
        ("strong_sell", "sell", "high", "STRONG SELL")
    } else if score <= 35 {
        ("sell", "sell", "medium", "SELL")
    } else if score <= 45 {
        ("weak_sell", "wait", "low", "WEAK SELL (WAIT)")
    } else {
        ("neutral", "wait", "low", "NEUTRAL")
    };

    PreScoreSummary {
        score,
        net: (net * 100.0).round() / 100.0,
        tier: tier.to_string(),
        signal: signal.to_string(),
        confidence: confidence.to_string(),
        label: label.to_string(),
        votes,
    }
}

pub fn build_fallback_interpret(input: &InterpretInput, pre: &PreScoreSummary) -> Value {
    let sym = input.symbol.as_deref().unwrap_or("XAUUSD");
    let tf = input.timeframe.as_deref().unwrap_or("h1");
    let is_en = input.locale.as_deref() == Some("en");
    let headline = format!("{sym} {} — {}", tf.to_uppercase(), pre.label);
    let summary = if is_en {
        format!(
            "Heuristic desk confluence score {}/100 ({}) across {} layers.",
            pre.score,
            pre.tier,
            pre.votes.len()
        )
    } else {
        format!(
            "Điểm hợp lưu bàn giao dịch {}/100 ({}) từ {} lớp phân tích.",
            pre.score,
            pre.tier,
            pre.votes.len()
        )
    };
    json!({
        "signal": pre.signal,
        "confidence": pre.confidence,
        "headline": headline,
        "summary": summary,
        "confluence": pre.votes.iter().map(|v| json!({
            "layer": v.id,
            "stance": if v.side == "bull" { "bullish" } else if v.side == "bear" { "bearish" } else { "neutral" },
            "note": v.detail
        })).collect::<Vec<_>>(),
        "reasons": [
            format!("Pre-score {}/100 with net weight {:+.2}", pre.score, pre.net),
            "Pure Price Action confluence fallback without LLM completion"
        ],
        "risks": ["Wait for price confirmation inside POI / killzone"],
        "tradePlan": {
            "bias": if pre.signal == "wait" { "Stay flat — waiting for clean confluence" } else { &pre.label },
            "entryZone": if pre.signal == "wait" { "N/A" } else { "Active FVG / OB zone" },
            "invalidation": if pre.signal == "wait" { "N/A" } else { "Recent swing extreme" },
            "targets": []
        },
        "preScore": pre,
        "fallback": true,
    })
}

pub async fn run_interpret(
    http: &reqwest::Client,
    llm_base: Option<&str>,
    llm_key: Option<&str>,
    input: &InterpretInput,
) -> Value {
    let pre = score_confluence(input);
    let api_key = llm_key
        .map(str::to_string)
        .or_else(|| std::env::var("DEEPSEEK_API_KEY").ok())
        .filter(|s| !s.trim().is_empty());

    let Some(key) = api_key else {
        return build_fallback_interpret(input, &pre);
    };

    let base_url = llm_base
        .map(str::to_string)
        .or_else(|| std::env::var("DEEPSEEK_BASE_URL").ok())
        .unwrap_or_else(|| "https://api.deepseek.com".to_string());
    let model = std::env::var("DEEPSEEK_MODEL").unwrap_or_else(|_| "deepseek-chat".to_string());
    let sym = input.symbol.as_deref().unwrap_or("XAUUSD");
    let tf = input.timeframe.as_deref().unwrap_or("h1");
    let last = input.last.unwrap_or(0.0);

    let req_body = json!({
        "model": model,
        "temperature": 0,
        "response_format": { "type": "json_object" },
        "messages": [
            {
                "role": "system",
                "content": "You are a senior pure price action desk analyst. Return JSON with fields: signal (buy|sell|wait), confidence (low|medium|high), headline, summary, confluence ([{layer,stance,note}]), reasons ([string]), risks ([string]), tradePlan ({bias,entryZone,invalidation,targets})."
            },
            {
                "role": "user",
                "content": json!({
                    "symbol": sym,
                    "timeframe": tf,
                    "last": last,
                    "locale": input.locale.as_deref().unwrap_or("vi"),
                    "preScore": &pre,
                    "smc": &input.smc,
                    "indicators": &input.indicators,
                }).to_string()
            }
        ]
    });

    let url = format!("{}/chat/completions", base_url.trim_end_matches('/'));
    let resp = match http
        .post(url)
        .bearer_auth(key)
        .timeout(std::time::Duration::from_secs(20))
        .json(&req_body)
        .send()
        .await
    {
        Ok(r) if r.status().is_success() => r,
        _ => return build_fallback_interpret(input, &pre),
    };

    let Ok(payload) = resp.json::<Value>().await else {
        return build_fallback_interpret(input, &pre);
    };
    let Some(raw_content) = payload
        .get("choices")
        .and_then(|c| c.as_array())
        .and_then(|a| a.first())
        .and_then(|c| c.get("message"))
        .and_then(|m| m.get("content"))
        .and_then(|s| s.as_str())
    else {
        return build_fallback_interpret(input, &pre);
    };

    let Ok(mut parsed) = serde_json::from_str::<InterpretSignalBody>(raw_content) else {
        return build_fallback_interpret(input, &pre);
    };
    if parsed.signal != "wait" && pre.net.abs() >= 1.5 {
        parsed.signal = pre.signal.clone();
        parsed.confidence = pre.confidence.clone();
    }

    let mut val = serde_json::to_value(parsed).unwrap_or_else(|_| json!({}));
    if let Some(obj) = val.as_object_mut() {
        obj.insert("preScore".to_string(), json!(pre));
        obj.insert("fallback".to_string(), json!(false));
    }
    val
}
