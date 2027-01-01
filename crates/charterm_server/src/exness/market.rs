use crate::exness::client::{ExnessApiError, ExnessClient};
use crate::exness::symbol_map::exness_symbol_for;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessSwapMultiplier {
    pub day: String,
    pub multiplier: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessTradeSession {
    pub trade_mode: String,
    pub week_start_time: String,
    pub week_end_time: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessInstrumentConditions {
    pub instrument: String,
    pub description: String,
    pub international_name: String,
    pub category: String,
    pub base_currency: String,
    pub quote_currency: String,
    pub margin_currency: String,
    pub point_digits: u32,
    pub calc_mode: String,
    pub exec_mode: String,
    pub margin_percent: String,
    pub contract_size: String,
    pub volume_min: String,
    pub volume_max: String,
    pub volume_step: String,
    pub swap_long: String,
    pub swap_short: String,
    pub swap_multipliers: Vec<ExnessSwapMultiplier>,
    pub trade_mode: String,
    pub trade_sessions: Vec<ExnessTradeSession>,
}

impl ExnessInstrumentConditions {
    pub fn from_api_json(v: &Value) -> Result<Self, ExnessApiError> {
        let instrument = v["instrument"]
            .as_str()
            .ok_or_else(|| ExnessApiError::local("Missing instrument in conditions response"))?
            .to_string();
        let swap_multipliers = v["swap_multipliers"]
            .as_array()
            .map(|arr| {
                arr.iter()
                    .map(|x| ExnessSwapMultiplier {
                        day: x["day"].as_str().unwrap_or("").to_string(),
                        multiplier: x["multiplier"].as_i64().unwrap_or(1),
                    })
                    .collect()
            })
            .unwrap_or_default();
        let trade_sessions = v["trade_sessions"]
            .as_array()
            .map(|arr| {
                arr.iter()
                    .map(|x| ExnessTradeSession {
                        trade_mode: x["trade_mode"].as_str().unwrap_or("").to_string(),
                        week_start_time: x["week_start_time"].as_str().unwrap_or("").to_string(),
                        week_end_time: x["week_end_time"].as_str().unwrap_or("").to_string(),
                    })
                    .collect()
            })
            .unwrap_or_default();

        Ok(Self {
            instrument,
            description: v["description"].as_str().unwrap_or("").to_string(),
            international_name: v["international_name"].as_str().unwrap_or("").to_string(),
            category: v["category"].as_str().unwrap_or("").to_string(),
            base_currency: v["base_currency"].as_str().unwrap_or("").to_string(),
            quote_currency: v["quote_currency"].as_str().unwrap_or("").to_string(),
            margin_currency: v["margin_currency"].as_str().unwrap_or("").to_string(),
            point_digits: v["point_digits"].as_u64().unwrap_or(5) as u32,
            calc_mode: v["calc_mode"].as_str().unwrap_or("").to_string(),
            exec_mode: v["exec_mode"].as_str().unwrap_or("").to_string(),
            margin_percent: value_to_str(&v["margin_percent"]),
            contract_size: value_to_str(&v["contract_size"]),
            volume_min: value_to_str(&v["volume_min"]),
            volume_max: value_to_str(&v["volume_max"]),
            volume_step: value_to_str(&v["volume_step"]),
            swap_long: value_to_str(&v["swap_long"]),
            swap_short: value_to_str(&v["swap_short"]),
            swap_multipliers,
            trade_mode: v["trade_mode"].as_str().unwrap_or("unknown").to_string(),
            trade_sessions,
        })
    }

    pub fn volume_digits(&self) -> u32 {
        decimal_places(&self.volume_step)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExnessCandle {
    pub time_ms: i64,
    pub time_iso: String,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
}

pub fn map_timeframe_to_exness(tf: &str) -> &'static str {
    match tf.trim().to_ascii_lowercase().as_str() {
        "s1" | "1s" => "S1",
        "s5" | "5s" => "S5",
        "s15" | "15s" => "S15",
        "m1" | "1m" => "M1",
        "m3" | "3m" => "M3",
        "m5" | "5m" => "M5",
        "m10" | "10m" => "M10",
        "m15" | "15m" => "M15",
        "m30" | "30m" => "M30",
        "h1" | "1h" => "H1",
        "h2" | "2h" => "H2",
        "h4" | "4h" => "H4",
        "d1" | "1d" | "d" => "D1",
        "w1" | "1w" | "w" => "W1",
        "mn" | "mn1" | "1mo" | "mo" => "MN",
        _ => "H1",
    }
}

pub fn timeframe_step_seconds(exness_tf: &str) -> i64 {
    match exness_tf {
        "S1" => 1,
        "S5" => 5,
        "S15" => 15,
        "M1" => 60,
        "M3" => 180,
        "M5" => 300,
        "M10" => 600,
        "M15" => 900,
        "M30" => 1800,
        "H1" => 3600,
        "H2" => 7200,
        "H4" => 14_400,
        "D1" => 86_400,
        "W1" => 604_800,
        "MN" => 2_592_000,
        _ => 3600,
    }
}

pub fn decimal_places(step: &str) -> u32 {
    if let Some((_, frac)) = step.trim().split_once('.') {
        frac.trim_end_matches('0').len() as u32
    } else {
        0
    }
}

fn value_to_str(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        Value::Number(n) => n.to_string(),
        _ => String::new(),
    }
}

fn rfc3339_query_encoded(ms: i64) -> String {
    let dt = DateTime::<Utc>::from_timestamp_millis(ms).unwrap_or_else(Utc::now);
    let iso = dt.format("%Y-%m-%dT%H:%M:%SZ").to_string();
    iso.replace(':', "%3A")
}

pub async fn fetch_instruments(
    client: &ExnessClient,
    tradable_only: bool,
) -> Result<Vec<String>, ExnessApiError> {
    let query = if tradable_only { "?tradable_only=true" } else { "" };
    let path = format!(
        "/v1/configuration/accounts/{}/instruments{query}",
        client.account_id()
    );
    let (_, json) = client.signed_get_json("getAvailableInstrumentList", &path).await?;
    let list = json["instruments"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(Value::as_str)
                .map(ToString::to_string)
                .collect()
        })
        .unwrap_or_default();
    Ok(list)
}

pub async fn fetch_conditions(
    client: &ExnessClient,
    symbol: &str,
) -> Result<ExnessInstrumentConditions, ExnessApiError> {
    let inst = exness_symbol_for(symbol);
    let path = format!(
        "/v1/configuration/accounts/{}/instruments/{inst}/conditions",
        client.account_id()
    );
    let (_, json) = client.signed_get_json("getInstrumentCondition", &path).await?;
    ExnessInstrumentConditions::from_api_json(&json)
}

pub async fn fetch_candles(
    client: &ExnessClient,
    symbol: &str,
    timeframe: &str,
    price_type: &str,
    from_ms: i64,
    count: i64,
) -> Result<Vec<ExnessCandle>, ExnessApiError> {
    let inst = exness_symbol_for(symbol);
    let tf = map_timeframe_to_exness(timeframe);
    let pt = match price_type {
        "ask" => "ask",
        "both" => "both",
        _ => "bid",
    };
    let clamped_count = count.clamp(-1000, 1000);
    let count = if clamped_count == 0 { -200 } else { clamped_count };
    let from_enc = rfc3339_query_encoded(from_ms);
    let path = format!(
        "/v1/market-data/accounts/{}/candles?instrument={inst}&timeframe={tf}&price_type={pt}&from={from_enc}&count={count}",
        client.account_id()
    );
    let (_, json) = client.signed_get_json("getCandleHistory", &path).await?;
    let rows = json["candles"].as_array().cloned().unwrap_or_default();
    let mut out = Vec::with_capacity(rows.len());
    for row in rows {
        let time_iso = row["time"].as_str().unwrap_or("").to_string();
        let time_ms = DateTime::parse_from_rfc3339(&time_iso)
            .map(|d| d.timestamp_millis())
            .unwrap_or(0);
        // Handle `both` shape (`bid.open` / `open`) seamlessly.
        let src = if row["open"].is_number() { &row } else { &row["bid"] };
        let open = src["open"].as_f64().unwrap_or(0.0);
        let high = src["high"].as_f64().unwrap_or(0.0);
        let low = src["low"].as_f64().unwrap_or(0.0);
        let close = src["close"].as_f64().unwrap_or(0.0);
        let volume = row["volume"].as_f64().or_else(|| src["volume"].as_f64()).unwrap_or(0.0);
        if time_ms > 0 && open > 0.0 && close > 0.0 {
            out.push(ExnessCandle {
                time_ms,
                time_iso,
                open,
                high,
                low,
                close,
                volume,
            });
        }
    }
    out.sort_by_key(|c| c.time_ms);
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_timeframes_and_volume_digits() {
        assert_eq!(map_timeframe_to_exness("m15"), "M15");
        assert_eq!(map_timeframe_to_exness("4h"), "H4");
        assert_eq!(map_timeframe_to_exness("mn1"), "MN");
        assert_eq!(decimal_places("0.01"), 2);
        assert_eq!(decimal_places("0.001"), 3);
        assert_eq!(decimal_places("1"), 0);
    }
}
