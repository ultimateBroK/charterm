use crate::market::schedule::{
    is_crypto_symbol, normalize_timeframe, ny_rollover_utc_hour, sanitize_ohlc_values,
    timeframe_ms, to_unix_millis,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum CandleSource {
    #[serde(rename = "mt5")]
    Mt5,
    #[serde(rename = "gate")]
    Gate,
    #[serde(rename = "gate-ws")]
    GateWs,
    #[serde(rename = "gate-tradfi-ws")]
    GateTradFiWs,
    #[serde(rename = "propr-ws")]
    ProprWs,
    #[serde(rename = "exness-ws")]
    ExnessWs,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LiveCandle {
    pub symbol: String,
    pub timeframe: String,
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: f64,
    pub is_closed: bool,
    pub timestamp: i64,
    pub source: CandleSource,
}

#[derive(Debug, Clone)]
pub struct LiveTick {
    pub symbol: String,
    pub price: f64,
    pub volume: Option<f64>,
    pub timestamp: Option<i64>,
    pub source: Option<CandleSource>,
}

#[derive(Debug, Clone)]
pub struct M1Bar {
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: Option<f64>,
    pub source: Option<CandleSource>,
    pub is_closed: Option<bool>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct AggregateResult {
    pub current: LiveCandle,
    pub closed: Option<LiveCandle>,
}

const SESSION_ALIGNED_TFS: &[&str] = &["h2", "h3", "h4", "h8", "h12", "d1"];

pub fn get_tradfi_session_start_ms(timestamp_ms: i64) -> i64 {
    let day_start_utc_ms = timestamp_ms.div_euclid(86_400_000) * 86_400_000;
    let today_rollover_ms =
        day_start_utc_ms + i64::from(ny_rollover_utc_hour(day_start_utc_ms + 18 * 3_600_000)) * 3_600_000;
    if timestamp_ms >= today_rollover_ms {
        return today_rollover_ms;
    }
    let prev_day_ms = day_start_utc_ms - 86_400_000;
    prev_day_ms + i64::from(ny_rollover_utc_hour(prev_day_ms + 18 * 3_600_000)) * 3_600_000
}

pub fn get_bucket_times(timestamp_ms: i64, timeframe: &str, symbol: Option<&str>) -> (i64, i64) {
    get_bucket_times_for_source(timestamp_ms, timeframe, symbol, None)
}

/// Bucket alignment that matches the candle grid of the data source.
///
/// Propr/Hyperliquid `candleSnapshot` returns UTC-aligned buckets (h4 = 00/04/08/..Z, d1 = 00:00Z)
/// for every instrument, including TradFi-style perps such as `XYZ100`. Aligning Propr live
/// candles to the NY 17:00 session grid instead produced a second, overlapping candle offset
/// from the real one, so ProprWs always uses the plain UTC grid.
pub fn get_bucket_times_for_source(
    timestamp_ms: i64,
    timeframe: &str,
    symbol: Option<&str>,
    source: Option<CandleSource>,
) -> (i64, i64) {
    let canon_tf = normalize_timeframe(timeframe);
    let tf_ms = timeframe_ms(&canon_tf);

    let bucket_ms = if source == Some(CandleSource::ProprWs) {
        timestamp_ms.div_euclid(tf_ms) * tf_ms
    } else if SESSION_ALIGNED_TFS.contains(&canon_tf.as_str()) {
        if let Some(sym) = symbol {
            if is_crypto_symbol(sym) {
                timestamp_ms.div_euclid(tf_ms) * tf_ms
            } else {
                let session_start_ms = get_tradfi_session_start_ms(timestamp_ms);
                if canon_tf == "d1" {
                    session_start_ms
                } else {
                    session_start_ms + (timestamp_ms - session_start_ms).div_euclid(tf_ms) * tf_ms
                }
            }
        } else if canon_tf == "h4" || canon_tf == "d1" {
            let offset_ms = 21 * 3_600_000;
            (timestamp_ms - offset_ms).div_euclid(tf_ms) * tf_ms + offset_ms
        } else {
            timestamp_ms.div_euclid(tf_ms) * tf_ms
        }
    } else {
        timestamp_ms.div_euclid(tf_ms) * tf_ms
    };

    (bucket_ms, bucket_ms.div_euclid(1000))
}

pub fn aggregate_tick(
    current: Option<&LiveCandle>,
    tick: &LiveTick,
    timeframe: &str,
    now_ms: i64,
) -> AggregateResult {
    let canon_tf = normalize_timeframe(timeframe);
    let tick_ms = tick.timestamp.unwrap_or(now_ms);
    let sym_upper = tick.symbol.trim().to_uppercase();
    let source = tick.source.unwrap_or(CandleSource::Gate);
    let (_, bucket_sec) = get_bucket_times_for_source(tick_ms, &canon_tf, Some(&sym_upper), Some(source));
    let tick_vol = tick.volume.filter(|v| v.is_finite()).unwrap_or(1.0);

    if !tick.price.is_finite() || tick.price <= 0.0 {
        if let Some(cur) = current {
            return AggregateResult { current: cur.clone(), closed: None };
        }
        return AggregateResult {
            current: LiveCandle {
                symbol: sym_upper,
                timeframe: canon_tf,
                time: bucket_sec,
                open: 0.0,
                high: 0.0,
                low: 0.0,
                close: 0.0,
                volume: 0.0,
                is_closed: false,
                timestamp: tick_ms,
                source,
            },
            closed: None,
        };
    }

    let Some(cur) = current else {
        return AggregateResult {
            current: LiveCandle {
                symbol: sym_upper,
                timeframe: canon_tf,
                time: bucket_sec,
                open: tick.price,
                high: tick.price,
                low: tick.price,
                close: tick.price,
                volume: tick_vol,
                is_closed: false,
                timestamp: tick_ms,
                source,
            },
            closed: None,
        };
    };

    if bucket_sec == cur.time {
        return AggregateResult {
            current: LiveCandle {
                high: cur.high.max(tick.price),
                low: cur.low.min(tick.price),
                close: tick.price,
                volume: cur.volume + tick_vol,
                is_closed: false,
                timestamp: tick_ms,
                source,
                ..cur.clone()
            },
            closed: None,
        };
    }

    if bucket_sec > cur.time {
        let mut closed = cur.clone();
        closed.is_closed = true;
        return AggregateResult {
            current: LiveCandle {
                symbol: sym_upper,
                timeframe: canon_tf,
                time: bucket_sec,
                open: tick.price,
                high: tick.price,
                low: tick.price,
                close: tick.price,
                volume: tick_vol,
                is_closed: false,
                timestamp: tick_ms,
                source,
            },
            closed: Some(closed),
        };
    }

    AggregateResult {
        current: LiveCandle {
            high: cur.high.max(tick.price),
            low: cur.low.min(tick.price),
            close: tick.price,
            source,
            ..cur.clone()
        },
        closed: None,
    }
}

pub fn aggregate_m1_bar(
    current: Option<&LiveCandle>,
    symbol: &str,
    bar: &M1Bar,
    timeframe: &str,
    now_ms: i64,
) -> AggregateResult {
    let canon_tf = normalize_timeframe(timeframe);
    let sym_upper = symbol.trim().to_uppercase();
    let bar_ms = to_unix_millis(bar.time);
    let source = bar.source.unwrap_or(CandleSource::Mt5);
    let (_, bucket_sec) = get_bucket_times_for_source(bar_ms, &canon_tf, Some(&sym_upper), Some(source));
    let bar_vol = bar.volume.filter(|v| v.is_finite()).unwrap_or(0.0);

    let Some((open, high, low, close)) = sanitize_ohlc_values(bar.open, bar.high, bar.low, bar.close) else {
        if let Some(cur) = current {
            return AggregateResult { current: cur.clone(), closed: None };
        }
        return AggregateResult {
            current: LiveCandle {
                symbol: sym_upper,
                timeframe: canon_tf,
                time: bucket_sec,
                open: 0.0,
                high: 0.0,
                low: 0.0,
                close: 0.0,
                volume: 0.0,
                is_closed: false,
                timestamp: now_ms,
                source,
            },
            closed: None,
        };
    };

    let closed_flag = if canon_tf == "m1" { bar.is_closed.unwrap_or(false) } else { false };
    let Some(cur) = current else {
        return AggregateResult {
            current: LiveCandle {
                symbol: sym_upper,
                timeframe: canon_tf,
                time: bucket_sec,
                open,
                high,
                low,
                close,
                volume: bar_vol,
                is_closed: closed_flag,
                timestamp: now_ms,
                source,
            },
            closed: None,
        };
    };

    if bucket_sec == cur.time {
        return AggregateResult {
            current: LiveCandle {
                high: cur.high.max(high),
                low: cur.low.min(low),
                close,
                volume: cur.volume.max(bar_vol),
                is_closed: closed_flag,
                timestamp: now_ms,
                source,
                ..cur.clone()
            },
            closed: None,
        };
    }

    if bucket_sec > cur.time {
        let mut closed = cur.clone();
        closed.is_closed = true;
        return AggregateResult {
            current: LiveCandle {
                symbol: sym_upper,
                timeframe: canon_tf,
                time: bucket_sec,
                open,
                high,
                low,
                close,
                volume: bar_vol,
                is_closed: closed_flag,
                timestamp: now_ms,
                source,
            },
            closed: Some(closed),
        };
    }

    AggregateResult { current: cur.clone(), closed: None }
}

#[derive(Default)]
pub struct LiveCandleAggregator {
    candles: HashMap<String, LiveCandle>,
}

impl LiveCandleAggregator {
    pub fn new() -> Self {
        Self::default()
    }

    fn key(symbol: &str, timeframe: &str) -> String {
        format!("{}:{}", symbol.trim().to_uppercase(), normalize_timeframe(timeframe))
    }

    pub fn get_candle(&self, symbol: &str, timeframe: &str) -> Option<LiveCandle> {
        self.candles.get(&Self::key(symbol, timeframe)).cloned()
    }

    pub fn set_candle(&mut self, candle: LiveCandle) {
        self.candles.insert(Self::key(&candle.symbol, &candle.timeframe), candle);
    }

    pub fn seed_from_history(&mut self, symbol: &str, timeframe: &str, bar: &M1Bar, now_ms: i64) -> LiveCandle {
        let canon_tf = normalize_timeframe(timeframe);
        let candle = LiveCandle {
            symbol: symbol.trim().to_uppercase(),
            timeframe: canon_tf.clone(),
            time: bar.time,
            open: bar.open,
            high: bar.high,
            low: bar.low,
            close: bar.close,
            volume: bar.volume.unwrap_or(0.0),
            is_closed: false,
            timestamp: now_ms,
            source: bar.source.unwrap_or(CandleSource::Gate),
        };
        self.candles.insert(Self::key(symbol, &canon_tf), candle.clone());
        candle
    }

    pub fn process_tick(&mut self, symbol: &str, timeframe: &str, tick: &LiveTick, now_ms: i64) -> AggregateResult {
        let k = Self::key(symbol, timeframe);
        let cur = self.candles.get(&k);
        let res = aggregate_tick(cur, tick, timeframe, now_ms);
        self.candles.insert(k, res.current.clone());
        res
    }

    pub fn process_m1_bar(&mut self, symbol: &str, timeframe: &str, bar: &M1Bar, now_ms: i64) -> AggregateResult {
        let k = Self::key(symbol, timeframe);
        let cur = self.candles.get(&k);
        let res = aggregate_m1_bar(cur, symbol, bar, timeframe, now_ms);
        self.candles.insert(k, res.current.clone());
        res
    }

    pub fn clear_timeframe(&mut self, symbol: &str, timeframe: &str) {
        self.candles.remove(&Self::key(symbol, timeframe));
    }

    pub fn clear(&mut self, symbol: Option<&str>) {
        if let Some(s) = symbol {
            let prefix = format!("{}:", s.trim().to_uppercase());
            self.candles.retain(|k, _| !k.starts_with(&prefix));
        } else {
            self.candles.clear();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_tradfi_ny_rollover_h4_d1_bucket_alignment() {
        // 2026-06-11 22:30:00Z (EDT: rollover at 21:00Z -> belongs to 21:00Z day bucket)
        let edt_ms = 1_781_217_000_000_i64;
        let (_, xau_d1_sec) = get_bucket_times(edt_ms, "d1", Some("XAUUSD"));
        assert_eq!(xau_d1_sec, 1_781_211_600); // 2026-06-11 21:00:00Z
        let (_, btc_d1_sec) = get_bucket_times(edt_ms, "d1", Some("BTCUSD"));
        assert_eq!(btc_d1_sec, 1_781_136_000); // 2026-06-11 00:00:00Z

        // 2026-01-15 22:30:00Z (EST: rollover at 22:00Z)
        let est_ms = 1_768_516_200_000_i64;
        let (_, est_d1_sec) = get_bucket_times(est_ms, "d1", Some("XAUUSD"));
        assert_eq!(est_d1_sec, 1_768_514_400); // 2026-01-15 22:00:00Z
    }

    #[test]
    fn test_aggregate_tick_crossing_and_late_tick_bounds() {
        let mut agg = LiveCandleAggregator::new();
        let t0 = 1_781_211_600_000_i64; // minute 0
        let r1 = agg.process_tick("XAUUSD", "m1", &LiveTick {
            symbol: "XAUUSD".into(), price: 3200.0, volume: Some(2.0), timestamp: Some(t0 + 5_000), source: Some(CandleSource::Gate),
        }, t0 + 5_000);
        assert!(r1.closed.is_none());
        assert_eq!(r1.current.open, 3200.0);

        // Next minute closes previous bucket
        let r2 = agg.process_tick("XAUUSD", "m1", &LiveTick {
            symbol: "XAUUSD".into(), price: 3205.0, volume: Some(1.0), timestamp: Some(t0 + 65_000), source: Some(CandleSource::Gate),
        }, t0 + 65_000);
        assert!(r2.closed.is_some());
        assert!(r2.closed.unwrap().is_closed);
        assert_eq!(r2.current.time, t0 / 1000 + 60);

        // Late older tick updates bounds without moving bucket backward
        let r3 = agg.process_tick("XAUUSD", "m1", &LiveTick {
            symbol: "XAUUSD".into(), price: 3210.0, volume: Some(1.0), timestamp: Some(t0 + 10_000), source: Some(CandleSource::Gate),
        }, t0 + 66_000);
        assert_eq!(r3.current.time, t0 / 1000 + 60);
        assert_eq!(r3.current.high, 3210.0);
    }

    #[test]
    fn test_aggregate_m1_bar_rolls_up_to_h1_and_clears() {
        let mut agg = LiveCandleAggregator::new();
        let h_start = 1_781_211_600_i64;
        agg.process_m1_bar("XAUUSD", "h1", &M1Bar {
            time: h_start, open: 3200.0, high: 3202.0, low: 3199.0, close: 3201.0, volume: Some(10.0), source: Some(CandleSource::Mt5), is_closed: Some(true),
        }, h_start * 1000);
        let r = agg.process_m1_bar("XAUUSD", "h1", &M1Bar {
            time: h_start + 60, open: 3201.0, high: 3208.0, low: 3200.5, close: 3207.0, volume: Some(25.0), source: Some(CandleSource::Mt5), is_closed: Some(false),
        }, (h_start + 60) * 1000);
        assert_eq!(r.current.open, 3200.0);
        assert_eq!(r.current.high, 3208.0);
        assert_eq!(r.current.volume, 25.0);
        agg.clear_timeframe("XAUUSD", "h1");
        assert!(agg.get_candle("XAUUSD", "h1").is_none());
    }

    #[test]
    fn test_tradfi_dst_transition_day_18utc_probe() {
        // 2026-03-08 23:00:00Z is after US DST spring-forward (07:00Z): NY rollover moved from 22:00Z to 21:00Z!
        let spring_ms = 1_773_010_800_000_i64;
        let (_, d1_spring) = get_bucket_times(spring_ms, "d1", Some("XAUUSD"));
        assert_eq!(d1_spring, 1_773_003_600); // 2026-03-08 21:00:00Z (EDT)

        // 2026-11-01 23:00:00Z is after US DST fall-back (06:00Z): NY rollover moved from 21:00Z to 22:00Z!
        let fall_ms = 1_793_574_000_000_i64;
        let (_, d1_fall) = get_bucket_times(fall_ms, "d1", Some("XAUUSD"));
        assert_eq!(d1_fall, 1_793_570_400); // 2026-11-01 22:00:00Z (EST)
    }

    #[test]
    fn test_propr_ws_uses_utc_grid_even_for_tradfi_symbols() {
        // 2026-12-14 14:10:00Z. NY grid (winter rollover 22:00Z) puts h4 at 14:00Z,
        // Hyperliquid candleSnapshot puts it at 12:00Z.
        let ts = 1_797_257_400_000_i64;
        let (ny_ms, _) = get_bucket_times(ts, "h4", Some("XYZ100"));
        assert_eq!(ny_ms, 1_797_256_800_000); // 14:00Z
        let (hl_ms, hl_sec) =
            get_bucket_times_for_source(ts, "h4", Some("XYZ100"), Some(CandleSource::ProprWs));
        assert_eq!(hl_ms, 1_797_249_600_000); // 12:00Z
        assert_eq!(hl_sec, 1_797_249_600);
        let (d1_ms, _) =
            get_bucket_times_for_source(ts, "d1", Some("XYZ100"), Some(CandleSource::ProprWs));
        assert_eq!(d1_ms, 1_797_206_400_000); // 2026-12-14 00:00Z
    }

    #[test]
    fn test_propr_tick_joins_hyperliquid_h4_bucket() {
        let ts = 1_797_257_400_000_i64;
        let tick = LiveTick {
            symbol: "XYZ100".to_string(),
            price: 26_540.0,
            volume: Some(1.0),
            timestamp: Some(ts),
            source: Some(CandleSource::ProprWs),
        };
        let res = aggregate_tick(None, &tick, "h4", ts);
        assert_eq!(res.current.time, 1_797_249_600);
    }
}
