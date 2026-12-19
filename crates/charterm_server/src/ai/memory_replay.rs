use crate::db::{
    candle_db::{CandleBar, QueryCandlesFilter},
    trade_memory_repo::TradeMemoryRecord,
};
use crate::market::{
    aggregator::get_bucket_times,
    instruments::resolve_symbol,
    schedule::{
        is_candle_interval_hard_closed, is_crypto_symbol, normalize_timeframe, timeframe_ms,
    },
    series_fetcher::fetch_gate_klines_resampled,
};
use crate::state::AppState;

const TTL: i64 = 72 * 3_600_000;
const PAGE: i64 = 500;

#[derive(Debug, PartialEq)]
pub enum Decision {
    Final(&'static str),
    Pending,
    Missing(i64),
    Ambiguous,
}

/// Walk forward from creation. A gap must be filled before any later exit can be trusted.
pub struct Replay<'a> {
    trade: &'a TradeMemoryRecord,
    symbol: String,
    tf: String,
    step: i64,
    next: i64,
    created: i64,
    filled: bool,
    audit: bool,
}

impl<'a> Replay<'a> {
    pub fn new(trade: &'a TradeMemoryRecord, audit: bool) -> Option<Self> {
        let symbol = resolve_symbol(&trade.symbol)?;
        let tf = normalize_timeframe(if trade.timeframe.trim().is_empty() {
            "m15"
        } else {
            &trade.timeframe
        });
        let step = timeframe_ms(&tf);
        if step > TTL || (step == 60_000 && tf != "m1") {
            return None;
        }
        let created = chrono::DateTime::parse_from_rfc3339(&trade.created_at)
            .ok()?
            .timestamp_millis();
        let mut next = get_bucket_times(created, &tf, Some(&symbol)).0;
        // Live evaluations retain the original rule: only bars opening after creation.
        // Audits also require proof the partial first bar could not have filled.
        if !audit && next < created {
            next += step;
        }
        Some(Self {
            trade,
            symbol,
            tf,
            step,
            next,
            created,
            filled: false,
            audit,
        })
    }

    pub fn advance(&mut self, bars: &[CandleBar], now: i64) -> Decision {
        use Decision::*;
        let mut iter = bars.iter().peekable();
        let deadline = self.created + TTL;
        let t = self.trade;
        loop {
            if !self.filled && self.next >= deadline {
                return if now >= deadline {
                    Final("EXPIRED")
                } else {
                    Pending
                };
            }
            if self.next + self.step > now {
                return Pending;
            }
            while iter.peek().is_some_and(|b| b.timestamp < self.next) {
                iter.next();
            }
            let Some(b) = iter.next_if(|b| b.timestamp == self.next) else {
                if is_candle_interval_hard_closed(&self.symbol, self.next, self.step) {
                    self.next += self.step;
                    continue;
                }
                return Missing(self.next);
            };
            if !b.low.is_finite() || !b.high.is_finite() || b.low <= 0. || b.high < b.low {
                return Ambiguous;
            }
            self.next += self.step;
            let entering = !self.filled;
            if entering {
                if b.low > t.entry_price || b.high < t.entry_price {
                    continue;
                }
                if self.next > deadline || self.next - self.step < self.created {
                    return Ambiguous;
                }
                self.filled = true;
            }
            let (stop, target) = if t.direction.eq_ignore_ascii_case("BUY") {
                (b.low <= t.stop_loss, b.high >= t.take_profit)
            } else {
                (b.high >= t.stop_loss, b.low <= t.take_profit)
            };
            if self.audit && ((stop && target) || (entering && (stop || target))) {
                return Ambiguous;
            }
            if stop {
                return Final("SL_HIT");
            }
            if target {
                return Final("TP_HIT");
            }
        }
    }
}

pub async fn pending_outcome(
    state: &AppState,
    trade: &TradeMemoryRecord,
    now: i64,
) -> Option<&'static str> {
    let mut replay = Replay::new(trade, false)?;
    let sym = replay.symbol.clone();
    let tf = replay.tf.clone();
    let mt5 = if !is_crypto_symbol(&sym) && state.mt5_worker.is_connected() {
        state.mt5_worker.active_endpoint()
    } else {
        None
    };
    let source = if mt5.is_some() { "mt5" } else { "gate" };
    let mut decision = replay.advance(&[], now);
    while let Decision::Missing(start) = decision {
        let end = (start + PAGE * replay.step).min(now);
        let cached = state
            .candle_db
            .query_historical_candles_for_source(
                &QueryCandlesFilter {
                    symbol: &sym,
                    timeframe: &tf,
                    from_ts: Some(start),
                    to_ts: None,
                    before_ts: Some(end),
                    limit: Some(PAGE as usize),
                    now_ms: now,
                },
                Some(source),
            )
            .ok()?;
        decision = replay.advance(&cached, now);
        let Decision::Missing(gap) = decision else {
            break;
        };
        if gap >= end {
            continue;
        }
        // Request the actual hole, even when the cache already has many newer bars.
        let until = cached
            .iter()
            .find(|b| b.timestamp > gap)
            .map_or(end, |b| b.timestamp);
        let mut fetched = if let Some((ep, key)) = &mt5 {
            state
                .mt5_worker
                .mcp_client()
                .fetch_mt5_klines_before(ep, key, &sym, &tf, gap, until, PAGE as usize)
                .await
        } else {
            fetch_gate_klines_resampled(
                &state.gate_rest,
                &sym,
                &tf,
                Some(gap - 1000),
                Some(until - 1),
                PAGE as usize,
            )
            .await
            .ok()?
        };
        fetched.retain(|b| {
            b.timestamp >= gap && b.timestamp < until && b.timestamp + replay.step <= now
        });
        fetched.sort_by_key(|b| b.timestamp);
        if fetched.first()?.timestamp != gap {
            return None;
        }
        let _ = state
            .candle_db
            .save_candles_batch_for_source(&sym, &tf, source, &fetched, now);
        decision = replay.advance(&fetched, now);
    }
    match decision {
        Decision::Final(result) => Some(result),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{
        candle_db::CandleDb,
        main_db::MainDb,
        trade_memory_repo::{insert_trade_memory, TradeMemoryInsert},
    };
    use crate::market::gate_client::GateRestClient;
    use serde_json::json;
    use std::{
        path::Path,
        sync::{
            atomic::{AtomicUsize, Ordering},
            Arc,
        },
    };
    #[tokio::test]
    async fn missing_entry_retries_and_recovers_from_gate() {
        let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../drizzle");
        let mut state = AppState::for_test(
            MainDb::open_in_memory(&path).unwrap(),
            CandleDb::open_in_memory().unwrap(),
            std::env::temp_dir(),
            std::env::temp_dir(),
            std::env::temp_dir(),
        );
        let mut trade = insert_trade_memory(
            &state.main_db,
            &TradeMemoryInsert {
                symbol: "XAUUSD".into(),
                timeframe: "m15".into(),
                direction: "BUY".into(),
                entry_price: 2650.,
                stop_loss: 2640.,
                take_profit: 2670.,
                session: None,
                pattern: None,
                setup_reason: None,
            },
        )
        .unwrap();
        trade.created_at = "2026-01-05T00:00:00Z".into();
        let start = Replay::new(&trade, false).unwrap().next;
        let now = start + 301 * 900000;
        let bars: Vec<_> = (1..301)
            .map(|i| CandleBar {
                timestamp: start + i * 900000,
                open: 2655.,
                high: if i == 300 { 2671. } else { 2660. },
                low: 2652.,
                close: 2655.,
                volume: 10.,
            })
            .collect();
        state
            .candle_db
            .save_candles_batch_for_source("XAUUSD", "m15", "gate", &bars, now)
            .unwrap();
        let calls = Arc::new(AtomicUsize::new(0));
        let requests = calls.clone();
        let app = axum::Router::new().route(
            "/tradfi/symbols/XAUUSD/klines",
            axum::routing::get(move || {
                let n = requests.fetch_add(1, Ordering::SeqCst);
                async move {
                    let data = if n == 0 {
                        json!([])
                    } else {
                        json!([{"t":start/1000,"o":2651.,"l":2649.,"h":2654.,"c":2653.,"v":10.}])
                    };
                    axum::Json(json!({"data":data}))
                }
            }),
        );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        state.gate_rest = GateRestClient::with_base(
            reqwest::Client::builder().no_proxy().build().unwrap(),
            format!("http://{}", listener.local_addr().unwrap()),
        );
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        assert_eq!(pending_outcome(&state, &trade, now).await, None);
        assert_eq!(pending_outcome(&state, &trade, now).await, Some("TP_HIT"));
        assert_eq!(pending_outcome(&state, &trade, now).await, Some("TP_HIT"));
        assert_eq!(calls.load(Ordering::SeqCst), 2);
    }
}
