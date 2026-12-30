use super::account::to_f64;
use super::http::fetch_public_json_resilient;
use super::symbol_map;
use crate::state::AppState;
use serde_json::{json, Value};

const HYPERLIQUID_INFO_URL: &str = "https://api.hyperliquid.xyz/info";
const PROPR_UNIVERSE_CONFIG_URL: &str = "https://www.propr.xyz/api/universe/config";
const UNIVERSE_META_TTL_MS: i64 = 5 * 60_000;

pub async fn fetch_propr_live_mark(state: &AppState, symbol: &str) -> Option<f64> {
    let coin = symbol_map::resolve_hyperliquid_coin_strict(symbol)
        .unwrap_or_else(|| symbol_map::resolve_propr_asset(symbol).hl_coin);
    let base = coin.split(':').next_back().unwrap_or(&coin).to_string();
    let ws_marks = state.propr_ws.get_latest_marks();
    if let Some(&px) = ws_marks
        .get(&coin)
        .or_else(|| ws_marks.get(&base))
        .filter(|p| p.is_finite() && **p > 0.0)
    {
        return Some(px);
    }

    let url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__hl_info", b.trim_end_matches('/')))
        .unwrap_or_else(|| HYPERLIQUID_INFO_URL.to_string());
    let payload = if let Some((dex, _)) = coin.split_once(':') {
        json!({ "type": "allMids", "dex": dex })
    } else {
        json!({ "type": "allMids" })
    };
    let val = fetch_public_json_resilient(state, &url, "POST", Some(&payload)).await?;
    val.get(&coin)
        .or_else(|| val.get(&base))
        .and_then(|v| {
            v.as_f64()
                .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
        })
        .filter(|p| p.is_finite() && *p > 0.0)
}

fn parse_l2_book_spread_bps(val: &Value, now_ms: i64, max_age_ms: i64) -> Option<(f64, f64)> {
    if let Some(book_ts) = val.get("time").and_then(|v| v.as_i64()) {
        let age = now_ms - book_ts;
        if age < -5_000 || age > max_age_ms {
            return None;
        }
    }
    let levels = val.get("levels")?.as_array()?;
    let bid = levels
        .first()?
        .as_array()?
        .first()?
        .get("px")
        .map(|v| to_f64(v, f64::NAN))?;
    let ask = levels
        .get(1)?
        .as_array()?
        .first()?
        .get("px")
        .map(|v| to_f64(v, f64::NAN))?;
    if !bid.is_finite() || !ask.is_finite() || bid <= 0.0 || ask < bid {
        return None;
    }
    let mid = (bid + ask) * 0.5;
    if !mid.is_finite() || mid <= 0.0 {
        return None;
    }
    let bps = ((ask - bid) / mid) * 10_000.0;
    (bps.is_finite() && bps >= 0.0).then_some((bps, mid))
}

/// Fetches live top-of-book `(spread_bps, mid_price)` from Hyperliquid `l2Book` when
/// the Propr WebSocket only delivers `mark.updated` frames without bid/ask quotes.
pub async fn fetch_propr_live_spread_bps(
    state: &AppState,
    symbol: &str,
    max_age_ms: i64,
) -> Option<(f64, f64)> {
    let coin = symbol_map::resolve_hyperliquid_coin_strict(symbol)
        .unwrap_or_else(|| symbol_map::resolve_propr_asset(symbol).hl_coin);
    let url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__hl_info", b.trim_end_matches('/')))
        .unwrap_or_else(|| HYPERLIQUID_INFO_URL.to_string());
    let payload = json!({ "type": "l2Book", "coin": coin });
    let val = fetch_public_json_resilient(state, &url, "POST", Some(&payload)).await?;
    let now_ms = chrono::Utc::now().timestamp_millis();
    parse_l2_book_spread_bps(&val, now_ms, max_age_ms)
}

fn hl_interval(tf: &str) -> &'static str {
    match crate::market::schedule::normalize_timeframe(tf).as_str() {
        "m1" => "1m",
        "m3" => "3m",
        "m5" => "5m",
        "m15" => "15m",
        "m30" => "30m",
        "h1" => "1h",
        "h2" => "2h",
        "h4" => "4h",
        "h8" => "8h",
        "h12" => "12h",
        "d1" => "1d",
        "w1" => "1w",
        "mn" => "1M",
        _ => "1h",
    }
}

fn hl_interval_supported(tf: &str) -> bool {
    matches!(
        tf,
        "m1" | "m3" | "m5" | "m15" | "m30" | "h1" | "h2" | "h4" | "h8" | "h12" | "d1" | "w1" | "mn"
    )
}

/// Groups finer Hyperliquid bars into `step_ms` buckets on the plain UTC grid (the grid Hyperliquid
/// itself uses). A leading bucket that starts before the first base bar is partial and dropped.
fn aggregate_utc_grid(
    base: &[crate::db::candle_db::CandleBar],
    step_ms: i64,
) -> Vec<crate::db::candle_db::CandleBar> {
    use crate::db::candle_db::CandleBar;
    let mut out: Vec<CandleBar> = Vec::new();
    let mut first_bucket_complete = true;
    for (idx, b) in base.iter().enumerate() {
        let bucket = b.timestamp.div_euclid(step_ms) * step_ms;
        match out.last_mut() {
            Some(cur) if cur.timestamp == bucket => {
                cur.high = cur.high.max(b.high);
                cur.low = cur.low.min(b.low);
                cur.close = b.close;
                cur.volume += b.volume;
            }
            _ => {
                if idx == 0 {
                    first_bucket_complete = b.timestamp == bucket;
                }
                out.push(CandleBar {
                    timestamp: bucket,
                    open: b.open,
                    high: b.high,
                    low: b.low,
                    close: b.close,
                    volume: b.volume,
                });
            }
        }
    }
    if !first_bucket_complete && out.len() > 1 {
        out.remove(0);
    }
    out
}

pub async fn fetch_hyperliquid_klines(
    state: &AppState,
    symbol: &str,
    timeframe: &str,
    count: usize,
    before_ts: Option<i64>,
) -> Result<Vec<crate::db::candle_db::CandleBar>, String> {
    let Some(coin) = symbol_map::resolve_hyperliquid_coin_strict(symbol) else {
        return Ok(Vec::new());
    };
    let tf = crate::market::schedule::normalize_timeframe(timeframe);
    if !hl_interval_supported(&tf) {
        // Hyperliquid has no m2/m10/m45/h3 interval. Never fall back to 1h and label it with the
        // requested timeframe: build it from a finer interval on the UTC grid instead.
        let Some((base_tf, mult)) = crate::market::series_fetcher::resample_source_tf(&tf) else {
            return Err(format!("Hyperliquid does not support timeframe {tf}"));
        };
        let step_ms = crate::market::schedule::timeframe_ms(&tf).max(60_000);
        let want = count.clamp(50, 5000);
        let base = Box::pin(fetch_hyperliquid_klines(
            state,
            symbol,
            base_tf,
            want.saturating_mul(mult).min(5000),
            before_ts,
        ))
        .await?;
        let mut bars = aggregate_utc_grid(&base, step_ms);
        if bars.len() > want {
            bars = bars.split_off(bars.len() - want);
        }
        return Ok(bars);
    }
    let interval = hl_interval(&tf);
    let step_ms = crate::market::schedule::timeframe_ms(&tf).max(60_000);
    let count = count.clamp(50, 5000);
    let end_ms = before_ts
        .map(|b| (b - 1).max(0))
        .unwrap_or_else(|| chrono::Utc::now().timestamp_millis());
    let mult = if coin.starts_with("xyz:") { 1.5 } else { 1.1 };
    let span_ms = ((step_ms as f64) * (count as f64) * mult).ceil() as i64;
    let start_ms = (end_ms - span_ms).max(0);

    let url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__hl_info", b.trim_end_matches('/')))
        .unwrap_or_else(|| HYPERLIQUID_INFO_URL.to_string());
    let payload = json!({
        "type": "candleSnapshot",
        "req": {
            "coin": coin,
            "interval": interval,
            "startTime": start_ms,
            "endTime": end_ms,
        }
    });
    let val = fetch_public_json_resilient(state, &url, "POST", Some(&payload))
        .await
        .ok_or_else(|| "Hyperliquid candleSnapshot request failed".to_string())?;
    let arr: Vec<Value> = serde_json::from_value(val)
        .map_err(|e| format!("Hyperliquid candleSnapshot parse failed: {e}"))?;

    let mut bars = Vec::with_capacity(arr.len());
    for item in arr {
        let Some(ts) = item.get("t").and_then(|v| v.as_i64()) else {
            continue;
        };
        if ts <= 0 || before_ts.is_some_and(|b| ts >= b) {
            continue;
        }
        let o = to_f64(&item["o"], f64::NAN);
        let h = to_f64(&item["h"], f64::NAN);
        let l = to_f64(&item["l"], f64::NAN);
        let c = to_f64(&item["c"], f64::NAN);
        let v = to_f64(&item["v"], 0.0).max(0.0);
        if let Some((ro, rh, rl, rc)) = crate::market::schedule::sanitize_ohlc_values(o, h, l, c) {
            bars.push(crate::db::candle_db::CandleBar {
                timestamp: ts,
                open: ro,
                high: rh,
                low: rl,
                close: rc,
                volume: v,
            });
        }
    }
    bars.sort_by_key(|b| b.timestamp);
    bars.dedup_by_key(|b| b.timestamp);
    if bars.len() > count {
        bars = bars.split_off(bars.len() - count);
    }
    Ok(bars)
}

pub async fn fetch_propr_asset_trading_meta(state: &AppState, asset_or_symbol: &str) -> Value {
    let preset = symbol_map::resolve_propr_asset(asset_or_symbol);
    let lookup = preset.asset.to_ascii_uppercase();
    let now = chrono::Utc::now().timestamp_millis();

    if let Some((expires_at, cached_map)) = state.propr_universe_cache.lock().clone() {
        if expires_at > now {
            return cached_map
                .get(&lookup)
                .cloned()
                .unwrap_or(Value::Null);
        }
    }

    let url = state
        .propr_api_base_override
        .as_deref()
        .map(|b| format!("{}/__universe/config", b.trim_end_matches('/')))
        .unwrap_or_else(|| PROPR_UNIVERSE_CONFIG_URL.to_string());

    if let Some(val) = fetch_public_json_resilient(state, &url, "GET", None).await {
        if let Some(arr) = val.get("data").and_then(|v| v.as_array()) {
                    let mut map_obj = serde_json::Map::new();
                    for item in arr {
                        let Some(asset) = item.get("asset").and_then(|a| a.as_str()) else {
                            continue;
                        };
                        let maker = to_f64(&item["feeSchedule"]["maker"], 0.00015);
                        // A ticket can show an indicative fee, but a net break-even stop
                        // must distinguish it from the exchange's actual schedule.
                        let taker = to_f64(&item["feeSchedule"]["taker"], f64::NAN);
                        let estimated = !(0.0..1.0).contains(&taker);
                        let max_notional = item["maxOrderNotionalValue"]
                            .as_f64()
                            .or_else(|| {
                                item["maxOrderNotionalValue"]
                                    .as_str()
                                    .and_then(|s| s.parse::<f64>().ok())
                            })
                            .filter(|v| v.is_finite() && *v > 0.0);
                        let status = item
                            .get("status")
                            .and_then(|s| s.as_str())
                            .unwrap_or("whitelisted");
                        map_obj.insert(
                            asset.to_ascii_uppercase(),
                            json!({
                                "asset": asset,
                                "makerFeeRate": maker,
                                "takerFeeRate": if estimated { 0.00045 } else { taker },
                                "takerFeeRateEstimated": estimated,
                                "maxOrderNotionalValue": max_notional,
                                "status": status
                            }),
                        );
                    }
                    let map_val = Value::Object(map_obj);
                    let res = map_val.get(&lookup).cloned().unwrap_or(Value::Null);
                    *state.propr_universe_cache.lock() =
                        Some((now + UNIVERSE_META_TTL_MS, map_val));
                    return res;
        }
    }

    state
        .propr_universe_cache
        .lock()
        .as_ref()
        .and_then(|(_, map)| map.get(&lookup).cloned())
        .unwrap_or(Value::Null)
}

#[cfg(test)]
mod hl_resample_tests {
    use super::{aggregate_utc_grid, hl_interval_supported};
    use crate::db::candle_db::CandleBar;

    fn bar(ts: i64, o: f64, h: f64, l: f64, c: f64) -> CandleBar {
        CandleBar { timestamp: ts, open: o, high: h, low: l, close: c, volume: 1.0 }
    }

    #[test]
    fn unsupported_intervals_are_flagged_not_mapped_to_1h() {
        for tf in ["m2", "m10", "m45", "h3"] {
            assert!(!hl_interval_supported(tf), "{tf}");
        }
        for tf in ["m1", "h4", "d1", "w1"] {
            assert!(hl_interval_supported(tf), "{tf}");
        }
    }

    #[test]
    fn aggregate_utc_grid_builds_h3_and_drops_partial_leading_bucket() {
        let h = 3_600_000_i64;
        // 02:00Z is the tail of the 00:00Z h3 bucket (partial); 03:00..05:00 is a full bucket.
        let base = vec![
            bar(2 * h, 10.0, 11.0, 9.0, 10.5),
            bar(3 * h, 20.0, 22.0, 19.0, 21.0),
            bar(4 * h, 21.0, 25.0, 20.0, 24.0),
            bar(5 * h, 24.0, 24.5, 18.0, 19.5),
            bar(6 * h, 19.5, 20.0, 19.0, 19.8),
        ];
        let out = aggregate_utc_grid(&base, 3 * h);
        assert_eq!(out.len(), 2);
        assert_eq!(out[0].timestamp, 3 * h);
        assert_eq!((out[0].open, out[0].high, out[0].low, out[0].close), (20.0, 25.0, 18.0, 19.5));
        assert_eq!(out[0].volume, 3.0);
        assert_eq!(out[1].timestamp, 6 * h);
    }

    #[test]
    fn parse_l2_book_spread_bps_validates_freshness_and_order() {
        let now = 1_700_000_000_000_i64;
        let ok = serde_json::json!({
            "coin": "xyz:GOLD",
            "time": now - 500,
            "levels": [
                [{"px": "3605.8", "sz": "6.0"}],
                [{"px": "3606.2", "sz": "4.0"}]
            ]
        });
        let (bps, mid) = super::parse_l2_book_spread_bps(&ok, now, 10_000).expect("valid l2Book");
        assert!((mid - 3606.0).abs() < 1e-6);
        assert!((bps - (0.4 / 3606.0) * 10_000.0).abs() < 1e-6);

        let stale = serde_json::json!({
            "coin": "xyz:GOLD",
            "time": now - 20_000,
            "levels": [[{"px": "3605.8"}], [{"px": "3606.2"}]]
        });
        assert_eq!(super::parse_l2_book_spread_bps(&stale, now, 10_000), None);

        let crossed = serde_json::json!({
            "coin": "xyz:GOLD",
            "time": now - 100,
            "levels": [[{"px": "3606.5"}], [{"px": "3606.2"}]]
        });
        assert_eq!(super::parse_l2_book_spread_bps(&crossed, now, 10_000), None);
    }
}
