use crate::ai::decision::{
    DecisionInput, DecisionManager, DecisionResult, DecisionSessionsContext,
    DecisionStructureContext,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashSet;

const MAX_LLM_RESPONSE_BYTES: usize = 256 * 1024;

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
pub struct ConfluenceFactor {
    pub id: String,
    pub family: String,
    pub side: String,
    pub weight: f64,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreScoreSummary {
    pub score: i64,
    pub bull: f64,
    pub bear: f64,
    pub neutral: f64,
    pub net: f64,
    pub bull_pct: i64,
    pub bear_pct: i64,
    pub score_pct: i64,
    pub factors: Vec<ConfluenceFactor>,
    pub available: Vec<String>,
    pub missing: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TierInfo {
    pub tier: &'static str,
    pub signal: &'static str,
    pub confidence: &'static str,
    pub label_en: &'static str,
    pub label_vi: &'static str,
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

fn resolve_tier(score: i64) -> TierInfo {
    let s = score.clamp(0, 100);
    if s >= 80 {
        TierInfo { tier: "strong_buy", signal: "buy", confidence: "high", label_en: "STRONG BUY", label_vi: "MUA MẠNH" }
    } else if s >= 65 {
        TierInfo { tier: "buy", signal: "buy", confidence: "medium", label_en: "BUY", label_vi: "MUA" }
    } else if s >= 55 {
        TierInfo { tier: "weak_buy", signal: "wait", confidence: "low", label_en: "WEAK BUY (WAIT)", label_vi: "MUA YẾU (NÊN CHỜ)" }
    } else if s <= 20 {
        TierInfo { tier: "strong_sell", signal: "sell", confidence: "high", label_en: "STRONG SELL", label_vi: "BÁN MẠNH" }
    } else if s <= 35 {
        TierInfo { tier: "sell", signal: "sell", confidence: "medium", label_en: "SELL", label_vi: "BÁN" }
    } else if s <= 44 {
        TierInfo { tier: "weak_sell", signal: "wait", confidence: "low", label_en: "WEAK SELL (WAIT)", label_vi: "BÁN YẾU (NÊN CHỜ)" }
    } else {
        TierInfo { tier: "neutral", signal: "wait", confidence: "low", label_en: "NEUTRAL", label_vi: "TRUNG LẬP" }
    }
}

pub fn score_confluence(input: &InterpretInput) -> PreScoreSummary {
    let mut factors: Vec<ConfluenceFactor> = Vec::new();
    let mut available: Vec<String> = Vec::new();
    let mut missing: Vec<String> = Vec::new();
    let mut seen_avail: HashSet<String> = HashSet::new();

    let mut mark_avail = |name: &str| {
        if seen_avail.insert(name.to_string()) {
            available.push(name.to_string());
        }
    };
    let last = input.last.unwrap_or(0.0);

    if let Some(trend) = input.trend.as_deref() {
        mark_avail("Trend");
        match trend {
            "up" => factors.push(ConfluenceFactor { id: "Trend".into(), family: "structure".into(), side: "bull".into(), weight: 1.0, detail: "Price trend up".into() }),
            "down" => factors.push(ConfluenceFactor { id: "Trend".into(), family: "structure".into(), side: "bear".into(), weight: 1.0, detail: "Price trend down".into() }),
            _ => factors.push(ConfluenceFactor { id: "Trend".into(), family: "structure".into(), side: "neutral".into(), weight: 0.5, detail: "Sideways price trend".into() }),
        }
    } else {
        missing.push("Trend".into());
    }

    if let Some(ind) = input.indicators.as_ref() {
        if let Some(p) = ind.get("pivot").and_then(|pv| pv.get("pivot")).and_then(|v| v.as_f64()) {
            mark_avail("Pivot");
            if last > p {
                factors.push(ConfluenceFactor { id: "Pivot".into(), family: "location".into(), side: "bull".into(), weight: 0.6, detail: format!("Above Pivot {p:.2}") });
            } else if last < p {
                factors.push(ConfluenceFactor { id: "Pivot".into(), family: "location".into(), side: "bear".into(), weight: 0.6, detail: format!("Below Pivot {p:.2}") });
            }
        }
        if ind.get("sr").is_some() {
            mark_avail("S/R");
            factors.push(ConfluenceFactor { id: "S/R".into(), family: "location".into(), side: "neutral".into(), weight: 0.4, detail: "Key S/R levels loaded".into() });
        }
    }

    if let Some(smc) = input.smc.as_ref() {
        if let Some(mtf) = smc.get("mtf") {
            mark_avail("MTF");
            let htf = mtf.get("htfBias").and_then(|v| v.as_str()).unwrap_or("");
            let ltf = mtf.get("ltfBias").and_then(|v| v.as_str()).unwrap_or("");
            if htf == "bullish" && ltf == "bullish" {
                factors.push(ConfluenceFactor { id: "MTF".into(), family: "structure".into(), side: "bull".into(), weight: 2.0, detail: "HTF & LTF aligned bull".into() });
            } else if htf == "bearish" && ltf == "bearish" {
                factors.push(ConfluenceFactor { id: "MTF".into(), family: "structure".into(), side: "bear".into(), weight: 2.0, detail: "HTF & LTF aligned bear".into() });
            } else if htf == "bullish" || htf == "bearish" {
                factors.push(ConfluenceFactor {
                    id: "MTF".into(),
                    family: "structure".into(),
                    side: if htf == "bullish" { "bull" } else { "bear" }.into(),
                    weight: 1.2,
                    detail: format!("HTF {htf} vs LTF {ltf}"),
                });
                if (htf == "bullish" && ltf == "bearish") || (htf == "bearish" && ltf == "bullish") {
                    factors.push(ConfluenceFactor { id: "MTF".into(), family: "structure".into(), side: "neutral".into(), weight: 0.8, detail: "MTF conflict".into() });
                }
            }
        } else {
            missing.push("MTF".into());
        }

        if let Some(first_struct) = smc.get("structure").and_then(|v| v.as_array()).and_then(|a| a.first()) {
            mark_avail("Structure");
            let dir = first_struct.get("direction").and_then(|v| v.as_str()).unwrap_or("");
            let stype = first_struct.get("type").and_then(|v| v.as_str()).unwrap_or("bos");
            let w = if stype == "mss" { 1.7 } else if stype == "choch" { 1.4 } else { 1.1 };
            if dir == "bull" || dir == "bear" {
                factors.push(ConfluenceFactor { id: "Structure".into(), family: "structure".into(), side: dir.into(), weight: w, detail: format!("Last {stype} {dir}") });
            }
        } else {
            missing.push("Structure".into());
        }

        if let Some(fvgs) = smc.get("fvg").and_then(|v| v.as_array()) {
            mark_avail("FVG");
            let b_cnt = fvgs.iter().filter(|f| !f.get("mitigated").and_then(|m| m.as_bool()).unwrap_or(false) && f.get("direction").and_then(|d| d.as_str()) == Some("bull")).count();
            let s_cnt = fvgs.iter().filter(|f| !f.get("mitigated").and_then(|m| m.as_bool()).unwrap_or(false) && f.get("direction").and_then(|d| d.as_str()) == Some("bear")).count();
            if b_cnt > s_cnt {
                factors.push(ConfluenceFactor { id: "FVG".into(), family: "poi_liquidity".into(), side: "bull".into(), weight: 0.9, detail: format!("{b_cnt} active bull FVG") });
            } else if s_cnt > b_cnt {
                factors.push(ConfluenceFactor { id: "FVG".into(), family: "poi_liquidity".into(), side: "bear".into(), weight: 0.9, detail: format!("{s_cnt} active bear FVG") });
            }
        }

        if let Some(obs) = smc.get("orderBlocks").and_then(|v| v.as_array()) {
            mark_avail("OrderBlocks");
            let b_cnt = obs.iter().filter(|o| o.get("status").and_then(|s| s.as_str()) == Some("active") && o.get("direction").and_then(|d| d.as_str()) == Some("bull")).count();
            let s_cnt = obs.iter().filter(|o| o.get("status").and_then(|s| s.as_str()) == Some("active") && o.get("direction").and_then(|d| d.as_str()) == Some("bear")).count();
            if b_cnt > s_cnt {
                factors.push(ConfluenceFactor { id: "OrderBlocks".into(), family: "poi_liquidity".into(), side: "bull".into(), weight: 0.9, detail: format!("{b_cnt} active bull OB") });
            } else if s_cnt > b_cnt {
                factors.push(ConfluenceFactor { id: "OrderBlocks".into(), family: "poi_liquidity".into(), side: "bear".into(), weight: 0.9, detail: format!("{s_cnt} active bear OB") });
            }
        }

        if let Some(zone) = smc.get("premiumDiscount").and_then(|p| p.get("zone")).and_then(|z| z.as_str()) {
            mark_avail("PremiumDiscount");
            match zone {
                "discount" => factors.push(ConfluenceFactor { id: "PremiumDiscount".into(), family: "location".into(), side: "bull".into(), weight: 1.3, detail: "Discount zone".into() }),
                "premium" => factors.push(ConfluenceFactor { id: "PremiumDiscount".into(), family: "location".into(), side: "bear".into(), weight: 1.3, detail: "Premium zone".into() }),
                _ => factors.push(ConfluenceFactor { id: "PremiumDiscount".into(), family: "location".into(), side: "neutral".into(), weight: 0.4, detail: "Equilibrium zone".into() }),
            }
        }
    }

    if input.sessions.is_some() {
        mark_avail("Sessions");
        factors.push(ConfluenceFactor { id: "Sessions".into(), family: "timing".into(), side: "neutral".into(), weight: 0.5, detail: "Session context loaded".into() });
    }

    // Ranging regime 0.7x damping when price trend is sideways
    if input.trend.as_deref() == Some("sideways") {
        for f in &mut factors {
            if f.side != "neutral" {
                f.weight = (f.weight * 70.0).round() / 100.0;
            }
        }
    }

    let mut bull = 0.0_f64;
    let mut bear = 0.0_f64;
    let mut neutral = 0.0_f64;
    for f in &factors {
        if f.side == "bull" {
            bull += f.weight;
        } else if f.side == "bear" {
            bear += f.weight;
        } else {
            neutral += f.weight;
        }
    }

    let total_dir = bull + bear;
    let ratio = if total_dir > 0.0 {
        (bull - bear) / (total_dir + 0.5 * neutral)
    } else {
        0.0
    };
    let clamped = ratio.clamp(-1.0, 1.0);
    let score = (50.0 + 50.0 * clamped).round() as i64;
    let bull_pct = if total_dir > 0.0 { ((bull / total_dir) * 100.0).round() as i64 } else { 50 };
    let bear_pct = if total_dir > 0.0 { ((bear / total_dir) * 100.0).round() as i64 } else { 50 };
    let net = ((bull - bear) * 100.0).round() / 100.0;
    let score_pct = if net >= 0.0 { bull_pct } else { bear_pct };

    PreScoreSummary {
        score,
        bull: (bull * 100.0).round() / 100.0,
        bear: (bear * 100.0).round() / 100.0,
        neutral: (neutral * 100.0).round() / 100.0,
        net,
        bull_pct,
        bear_pct,
        score_pct,
        factors,
        available,
        missing,
    }
}

fn compact_context(input: &InterpretInput, pre: &PreScoreSummary) -> Value {
    let smc_lite = input.smc.as_ref().map(|s| {
        json!({
            "structure": s.get("structure").and_then(|v| v.as_array()).map(|a| &a[..a.len().min(5)]),
            "fvgCount": s.get("fvg").and_then(|v| v.as_array()).map(|a| a.len()).unwrap_or(0),
            "obCount": s.get("orderBlocks").and_then(|v| v.as_array()).map(|a| a.len()).unwrap_or(0),
            "premiumDiscount": s.get("premiumDiscount"),
            "mtf": s.get("mtf"),
        })
    });
    let ind_lite = input.indicators.as_ref().map(|i| {
        json!({
            "atrValue": i.get("atr").and_then(|a| a.get("value")),
            "pivot": i.get("pivot").map(|p| json!({ "pivot": p.get("pivot"), "r1": p.get("r1"), "s1": p.get("s1") })),
            "sr": i.get("sr").map(|s| json!({ "supports": s.get("supports"), "resistances": s.get("resistances") })),
        })
    });
    json!({
        "symbol": input.symbol,
        "timeframe": input.timeframe,
        "last": input.last,
        "trend": input.trend,
        "locale": input.locale.as_deref().unwrap_or("vi"),
        "preScore": { "score": pre.score, "net": pre.net, "factors": &pre.factors, "missing": &pre.missing },
        "smc": smc_lite,
        "indicators": ind_lite,
        "sessions": &input.sessions,
        "calendar": &input.calendar,
        "correlations": &input.correlations,
    })
}

fn build_interpret_scorecard(input: &InterpretInput, final_sig: &str, rr: f64) -> Value {
    let dir = match final_sig {
        "buy" | "sell" => final_sig,
        _ => "wait",
    };
    let htf_bias = input
        .smc
        .as_ref()
        .and_then(|s| s.get("mtf"))
        .and_then(|m| m.get("htfBias"))
        .and_then(|v| v.as_str())
        .unwrap_or("neutral");
    let htf_sc = if dir == "wait" {
        0
    } else if (dir == "buy" && htf_bias == "bullish") || (dir == "sell" && htf_bias == "bearish") {
        2
    } else if htf_bias == "neutral" {
        1
    } else {
        0
    };
    let rr_sc = i32::from(rr >= 2.0);
    let total = htf_sc + rr_sc;
    let grade = if total >= 7 { "A" } else if total >= 5 { "B" } else { "C" };
    json!({
        "totalScore": total,
        "maxPossibleScore": 9,
        "grade": grade,
        "direction": dir,
        "htfBias": htf_bias,
        "executable": dir != "wait" && total >= 7,
        "items": [
            { "id": "htf_structure", "maxScore": 2, "score": htf_sc },
            { "id": "risk_reward", "maxScore": 1, "score": rr_sc }
        ]
    })
}

fn sanitize_trade_plan_for_signal(signal: &str, plan: Option<InterpretTradePlan>, is_en: bool) -> InterpretTradePlan {
    if signal == "wait" {
        return InterpretTradePlan {
            bias: if is_en { "Stay flat — waiting for clean confluence".into() } else { "Đứng ngoài — chờ đồng thuận rõ hơn".into() },
            entry_zone: Some("N/A".into()),
            invalidation: Some("N/A".into()),
            targets: Some(Vec::new()),
            management: None,
        };
    }
    plan.map(|mut p| {
        if let Some(t) = p.targets.as_mut() {
            t.truncate(3);
        }
        p
    }).unwrap_or_else(|| InterpretTradePlan {
        bias: signal.to_uppercase(),
        entry_zone: Some("Active POI zone".into()),
        invalidation: Some("Recent swing extreme".into()),
        targets: Some(Vec::new()),
        management: None,
    })
}

pub fn build_fallback_interpret(input: &InterpretInput, pre: &PreScoreSummary, model_name: &str) -> Value {
    let sym = input.symbol.as_deref().unwrap_or("XAUUSD");
    let tf = input.timeframe.as_deref().unwrap_or("h1");
    let is_en = input.locale.as_deref() == Some("en");
    let tier_info = resolve_tier(pre.score);
    let sig = if pre.net.abs() >= 1.5 { tier_info.signal } else { "wait" };
    let label = if is_en { tier_info.label_en } else { tier_info.label_vi };
    let headline = format!("{sym} {} — {label}", tf.to_uppercase());
    let summary = if is_en {
        format!("Heuristic confluence score {}/100 ({}) across {} factors.", pre.score, tier_info.tier, pre.factors.len())
    } else {
        format!("Điểm hợp lưu {}/100 ({}) trên {} yếu tố phân tích.", pre.score, tier_info.tier, pre.factors.len())
    };
    let reasons = if is_en {
        vec![
            format!("Pre-score {}/100 (net {:+.2})", pre.score, pre.net),
            "Deterministic Pure Price Action confluence fallback".to_string(),
        ]
    } else {
        vec![
            format!("Điểm hợp lưu {}/100 (net {:+.2})", pre.score, pre.net),
            "Phân tích hợp lưu Price Action thuần (fallback cục bộ)".to_string(),
        ]
    };
    let risks = vec![if is_en {
        "Wait for confirmation inside valid POI / Killzone".to_string()
    } else {
        "Chờ nến xác nhận tại vùng POI / trong giờ Killzone".to_string()
    }];
    let trade_plan = sanitize_trade_plan_for_signal(sig, None, is_en);
    let scorecard = build_interpret_scorecard(input, sig, 2.0);

    json!({
        "signal": sig,
        "confidence": tier_info.confidence,
        "headline": headline,
        "summary": summary,
        "confluence": pre.factors.iter().take(16).map(|v| json!({
            "layer": v.id,
            "stance": if v.side == "bull" { "bullish" } else if v.side == "bear" { "bearish" } else { "neutral" },
            "note": v.detail
        })).collect::<Vec<_>>(),
        "reasons": reasons,
        "risks": risks,
        "tradePlan": trade_plan,
        "symbol": sym,
        "timeframe": tf,
        "last": input.last,
        "locale": if is_en { "en" } else { "vi" },
        "fetchedAt": chrono::Utc::now().to_rfc3339(),
        "model": model_name,
        "tierInfo": tier_info,
        "priceActionScorecard": scorecard,
        "preScore": pre,
        "fallback": true,
    })
}

fn strip_markdown_fences(raw: &str) -> &str {
    let trimmed = raw.trim();
    let without_open = if let Some(rest) = trimmed.strip_prefix("```json") {
        rest.trim_start()
    } else if let Some(rest) = trimmed.strip_prefix("```") {
        rest.trim_start()
    } else {
        trimmed
    };
    without_open
        .strip_suffix("```")
        .map(str::trim)
        .unwrap_or(without_open)
}

fn chat_completions_url(base: &str) -> String {
    let b = base.trim_end_matches('/');
    if b.ends_with("/chat/completions") {
        b.to_string()
    } else if b.ends_with("/v1") || b.ends_with("/openai") {
        format!("{b}/chat/completions")
    } else {
        format!("{b}/v1/chat/completions")
    }
}

fn build_decision_input(input: &InterpretInput, pre: &PreScoreSummary) -> DecisionInput {
    let tier_info = resolve_tier(pre.score);
    let sym = input.symbol.as_deref().unwrap_or("XAUUSD").to_string();
    let tf = input.timeframe.as_deref().unwrap_or("h1").to_string();
    let last_price = input.last.unwrap_or(0.0);

    let smc = input.smc.as_ref().map(|s| {
        let bias = s
            .get("mtf")
            .and_then(|m| m.get("ltfBias").or_else(|| m.get("htfBias")))
            .and_then(|v| v.as_str())
            .map(str::to_string);
        let zone = s
            .get("premiumDiscount")
            .and_then(|p| p.get("zone"))
            .and_then(|v| v.as_str())
            .map(str::to_string);
        let last_structure = s
            .get("structure")
            .and_then(|v| v.as_array())
            .and_then(|a| a.last())
            .and_then(|item| item.get("type"))
            .and_then(|v| v.as_str())
            .map(str::to_string);
        DecisionStructureContext {
            bias,
            zone,
            last_structure,
            sweep: None,
        }
    });

    let sessions = input.sessions.as_ref().map(|sess| {
        let killzones = sess
            .get("activeKillzones")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|v| v.as_str().map(str::to_string))
                    .collect::<Vec<_>>()
            });
        let silver_bullet = sess.get("silverBulletActive").and_then(|v| v.as_bool());
        DecisionSessionsContext {
            killzones,
            silver_bullet,
        }
    });

    DecisionInput {
        symbol: sym,
        timeframe: tf,
        stance: tier_info.signal.to_string(),
        last_price,
        confluence_score: Some(pre.score),
        tier: Some(tier_info.tier.to_string()),
        smc,
        sessions,
        macro_context: None,
    }
}

pub async fn run_interpret(
    http: &reqwest::Client,
    decision: Option<&DecisionManager>,
    llm_base: Option<&str>,
    llm_key: Option<&str>,
    input: &InterpretInput,
) -> Value {
    let pre = score_confluence(input);
    let is_en = input.locale.as_deref() == Some("en");
    let ds_key = llm_key
        .map(str::to_string)
        .or_else(|| std::env::var("DEEPSEEK_API_KEY").ok())
        .filter(|s| !s.trim().is_empty());
    let gemini_key = std::env::var("GEMINI_API_KEY")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| std::env::var("GOOGLE_API_KEY").ok().filter(|s| !s.trim().is_empty()));

    let (base_url, api_key, model_name, is_deepseek) = if let Some(k) = ds_key {
        let b = llm_base
            .map(str::to_string)
            .or_else(|| std::env::var("DEEPSEEK_BASE_URL").ok())
            .unwrap_or_else(|| "https://api.deepseek.com".to_string());
        let m = std::env::var("DEEPSEEK_MODEL").unwrap_or_else(|_| "deepseek-flash".to_string());
        (b, k, m, true)
    } else if let Some(k) = gemini_key {
        let b = std::env::var("GEMINI_BASE_URL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "https://generativelanguage.googleapis.com/v1beta/openai".to_string());
        let m = std::env::var("GEMINI_MODEL")
            .ok()
            .map(|s| s.trim().strip_prefix("models/").unwrap_or(s.trim()).to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "gemini-4-hydrogen".to_string());
        (b, k, m, false)
    } else {
        let fallback_model = std::env::var("DEEPSEEK_MODEL").unwrap_or_else(|_| "deepseek-flash".to_string());
        return build_fallback_interpret(input, &pre, &fallback_model);
    };

    let ctx = compact_context(input, &pre);
    let mut req_body = json!({
        "model": model_name,
        "temperature": 0,
        "response_format": { "type": "json_object" },
        "messages": [
            {
                "role": "system",
                "content": "You are a senior pure price action desk analyst. Return JSON with fields: signal (buy|sell|wait), confidence (low|medium|high), headline, summary, confluence ([{layer,stance,note}]), reasons ([string]), risks ([string]), tradePlan ({bias,entryZone,invalidation,targets}). If signal is 'wait', set entryZone and invalidation to 'N/A'."
            },
            { "role": "user", "content": ctx.to_string() }
        ]
    });
    if is_deepseek {
        if let Some(obj) = req_body.as_object_mut() {
            obj.insert("thinking".into(), json!({ "type": "disabled" }));
        }
    }

    let url = chat_completions_url(&base_url);
    let decision_input = build_decision_input(input, &pre);
    let llm_fut = http
        .post(url)
        .bearer_auth(api_key)
        .timeout(std::time::Duration::from_secs(20))
        .json(&req_body)
        .send();
    let decision_fut = async {
        match decision {
            Some(mgr) => mgr.evaluate(decision_input).await,
            None => DecisionResult::unavailable("DecisionManager not attached"),
        }
    };
    let t_start = std::time::Instant::now();
    let (llm_res, decision_res) = tokio::join!(llm_fut, decision_fut);
    let dur = crate::http::logging::format_duration_ms(t_start.elapsed().as_millis() as u64);
    let sym_log = input.symbol.as_deref().unwrap_or("XAUUSD");
    let tf_log = input.timeframe.as_deref().unwrap_or("h1");
    let d_tag = if decision_res.available {
        let dec = if decision_res.decision == Some(true) { "GO" } else { "NO-GO" };
        let pct = decision_res
            .win_probability
            .map(|p| format!("{:.0}%", p * 100.0))
            .unwrap_or_else(|| "?".into());
        format!("{dec}({pct})")
    } else {
        "off".into()
    };
    let resp = match llm_res {
        Ok(r) if r.status().is_success() => r,
        _ => {
            crate::http::logging::warn(
                "interpret",
                format!("{sym_log} {tf_log} -> fallback score={} decision={d_tag} {dur}", pre.score),
            );
            let mut fb = build_fallback_interpret(input, &pre, &model_name);
            if decision_res.available {
                if let Some(obj) = fb.as_object_mut() {
                    if let Ok(dec_val) = serde_json::to_value(&decision_res) {
                        obj.insert("decision".into(), dec_val);
                    }
                }
            }
            return fb;
        }
    };

    if resp.content_length().is_some_and(|len| len > MAX_LLM_RESPONSE_BYTES as u64) {
        return build_fallback_interpret(input, &pre, &model_name);
    }
    let Ok(bytes) = resp.bytes().await else {
        return build_fallback_interpret(input, &pre, &model_name);
    };
    if bytes.len() > MAX_LLM_RESPONSE_BYTES {
        return build_fallback_interpret(input, &pre, &model_name);
    }
    let Ok(payload) = serde_json::from_slice::<Value>(&bytes) else {
        return build_fallback_interpret(input, &pre, &model_name);
    };
    let Some(raw_content) = payload
        .get("choices")
        .and_then(|c| c.as_array())
        .and_then(|a| a.first())
        .and_then(|c| c.get("message"))
        .and_then(|m| m.get("content"))
        .and_then(|s| s.as_str())
    else {
        return build_fallback_interpret(input, &pre, &model_name);
    };

    let clean_json = strip_markdown_fences(raw_content);
    let Ok(mut parsed) = serde_json::from_str::<InterpretSignalBody>(clean_json) else {
        return build_fallback_interpret(input, &pre, &model_name);
    };

    parsed.confluence.truncate(16);
    parsed.reasons.truncate(5);
    parsed.risks.truncate(3);

    let tier_info = resolve_tier(pre.score);
    let norm_llm_sig = match parsed.signal.trim().to_ascii_lowercase().as_str() {
        "buy" => "buy",
        "sell" => "sell",
        _ => "wait",
    };
    let final_sig = if norm_llm_sig == "wait" {
        "wait"
    } else if pre.net.abs() >= 1.5 {
        tier_info.signal
    } else {
        norm_llm_sig
    };
    let final_conf = if final_sig == "wait" {
        if parsed.confidence.is_empty() { "low".to_string() } else { parsed.confidence }
    } else if pre.net.abs() >= 1.5 {
        tier_info.confidence.to_string()
    } else {
        parsed.confidence
    };

    let sanitized_plan = sanitize_trade_plan_for_signal(final_sig, parsed.trade_plan, is_en);
    let scorecard = build_interpret_scorecard(input, final_sig, 2.0);
    let sym = input.symbol.as_deref().unwrap_or("XAUUSD");
    let tf = input.timeframe.as_deref().unwrap_or("h1");

    let mut payload = json!({
        "signal": final_sig,
        "confidence": final_conf,
        "headline": parsed.headline,
        "summary": parsed.summary,
        "confluence": parsed.confluence,
        "reasons": parsed.reasons,
        "risks": parsed.risks,
        "tradePlan": sanitized_plan,
        "symbol": sym,
        "timeframe": tf,
        "last": input.last,
        "locale": if is_en { "en" } else { "vi" },
        "fetchedAt": chrono::Utc::now().to_rfc3339(),
        "model": model_name,
        "tierInfo": tier_info,
        "priceActionScorecard": scorecard,
        "preScore": pre,
        "fallback": false,
    });
    if decision_res.available {
        if let Some(obj) = payload.as_object_mut() {
            if let Ok(dec_val) = serde_json::to_value(&decision_res) {
                obj.insert("decision".into(), dec_val);
            }
        }
    }
    crate::http::logging::info(
        "interpret",
        format!("{sym} {tf} -> signal={final_sig} score={} model={model_name} decision={d_tag} {dur}", pre.score),
    );
    payload
}
