use crate::mt5::types::{Mt5HistoryTrade, Mt5Position};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet, VecDeque};
use tokio::sync::broadcast;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TradingSoundEventKind {
    OrderOpen,
    TpHit,
    SlHit,
    ManualCloseProfit,
    ManualCloseLoss,
    ManualCloseBe,
    PartialClose,
    SlTpModify,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Mt5TradeEventPayload {
    pub kind: TradingSoundEventKind,
    pub ticket: i64,
    pub symbol: String,
    pub direction: String,
    pub volume: f64,
    pub price: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub profit: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sl: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tp: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sl_changed: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tp_changed: Option<bool>,
    pub timestamp: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Mt5TradeEvent {
    pub seq: u64,
    #[serde(flatten)]
    pub payload: Mt5TradeEventPayload,
}

#[derive(Default)]
pub struct TradeDiffState {
    pub seen_closed: HashSet<i64>,
    pub pending_closed: HashMap<i64, (Mt5Position, i64)>,
}

const PRICE_EPS: f64 = 1e-4;
const LEVEL_EPS: f64 = 1e-6;
const VOL_EPS: f64 = 1e-6;
const PENDING_TTL_MS: i64 = 15_000;

pub fn classify_mt5_close_reason(trade: &Mt5HistoryTrade) -> (&'static str, f64, bool, bool) {
    let net = trade.profit + trade.swap + trade.commission;
    let is_be = net.abs() < 0.005;
    let is_win = net >= 0.005;
    let is_buy = trade.side.eq_ignore_ascii_case("BUY");
    let comment = trade.comment.as_deref().unwrap_or("").to_ascii_lowercase();
    let is_sl_c = comment.contains("[sl") || comment.contains("stop loss") || comment.contains("[so") || comment.contains("stop out") || comment == "sl" || comment == "so";
    let is_tp_c = comment.contains("[tp") || comment.contains("take profit") || comment == "tp";

    let reason = if is_sl_c && !is_tp_c {
        "SL"
    } else if is_tp_c && !is_sl_c {
        "TP"
    } else if is_sl_c && is_tp_c {
        if net < 0.0 { "SL" } else { "TP" }
    } else {
        let cp = trade.close_price;
        let sl = trade.sl.unwrap_or(0.0);
        let tp = trade.tp.unwrap_or(0.0);
        let sl_hit = sl > 0.0 && cp > 0.0 && if is_buy { cp <= sl + PRICE_EPS } else { cp >= sl - PRICE_EPS };
        let tp_hit = tp > 0.0 && cp > 0.0 && if is_buy { cp >= tp - PRICE_EPS } else { cp <= tp + PRICE_EPS };
        if net < 0.0 {
            if sl_hit { "SL" } else if tp_hit { "TP" } else { "MANUAL" }
        } else if tp_hit {
            "TP"
        } else if sl_hit {
            "SL"
        } else {
            "MANUAL"
        }
    };
    (reason, net, is_win, is_be)
}

fn build_close_event(prev: &Mt5Position, h: &Mt5HistoryTrade, now_ms: i64) -> Mt5TradeEventPayload {
    let sl = h.sl.filter(|&v| v > 0.0).or(if prev.sl > 0.0 { Some(prev.sl) } else { None });
    let tp = h.tp.filter(|&v| v > 0.0).or(if prev.tp > 0.0 { Some(prev.tp) } else { None });
    let mut enriched = h.clone();
    enriched.sl = sl;
    enriched.tp = tp;
    let (reason, net, is_win, is_be) = classify_mt5_close_reason(&enriched);
    let kind = match reason {
        "TP" => TradingSoundEventKind::TpHit,
        "SL" => TradingSoundEventKind::SlHit,
        _ if is_be => TradingSoundEventKind::ManualCloseBe,
        _ if is_win => TradingSoundEventKind::ManualCloseProfit,
        _ => TradingSoundEventKind::ManualCloseLoss,
    };
    Mt5TradeEventPayload {
        kind,
        ticket: prev.ticket,
        symbol: h.symbol.clone(),
        direction: h.side.clone(),
        volume: h.volume,
        price: h.close_price,
        profit: Some((net * 100.0).round() / 100.0),
        sl,
        tp,
        sl_changed: None,
        tp_changed: None,
        timestamp: now_ms,
    }
}

pub fn detect_mt5_trade_events(
    prev: Option<&[Mt5Position]>,
    next: &[Mt5Position],
    history: &[Mt5HistoryTrade],
    state: &mut TradeDiffState,
    now_ms: i64,
) -> Vec<Mt5TradeEventPayload> {
    let Some(prev_positions) = prev else {
        return vec![];
    };
    let prev_map: HashMap<i64, &Mt5Position> = prev_positions.iter().map(|p| (p.ticket, p)).collect();
    let next_map: HashMap<i64, &Mt5Position> = next.iter().map(|p| (p.ticket, p)).collect();
    let hist_map: HashMap<i64, &Mt5HistoryTrade> = history.iter().map(|h| (h.ticket, h)).collect();
    let mut events = Vec::new();

    for pos in next {
        if !prev_map.contains_key(&pos.ticket) {
            if state.pending_closed.remove(&pos.ticket).is_some() {
                continue;
            }
            events.push(Mt5TradeEventPayload {
                kind: TradingSoundEventKind::OrderOpen,
                ticket: pos.ticket,
                symbol: pos.symbol.clone(),
                direction: pos.side.clone(),
                volume: pos.volume,
                price: pos.open_price,
                profit: None,
                sl: (pos.sl > 0.0).then_some(pos.sl),
                tp: (pos.tp > 0.0).then_some(pos.tp),
                sl_changed: None,
                tp_changed: None,
                timestamp: now_ms,
            });
        }
    }

    for prev_pos in prev_positions {
        if next_map.contains_key(&prev_pos.ticket) || state.seen_closed.contains(&prev_pos.ticket) {
            state.pending_closed.remove(&prev_pos.ticket);
            continue;
        }
        if let Some(&h) = hist_map.get(&prev_pos.ticket).filter(|h| !h.close_time.is_empty() && h.close_price > 0.0) {
            state.seen_closed.insert(prev_pos.ticket);
            state.pending_closed.remove(&prev_pos.ticket);
            events.push(build_close_event(prev_pos, h, now_ms));
            continue;
        }
        state.pending_closed.entry(prev_pos.ticket).or_insert_with(|| (prev_pos.clone(), now_ms));
    }

    let pending_tickets: Vec<i64> = state.pending_closed.keys().copied().collect();
    for ticket in pending_tickets {
        let Some((pos, disappeared_at)) = state.pending_closed.get(&ticket).cloned() else { continue };
        if next_map.contains_key(&ticket) || state.seen_closed.contains(&ticket) || now_ms - disappeared_at > PENDING_TTL_MS {
            state.pending_closed.remove(&ticket);
            continue;
        }
        if let Some(&h) = hist_map.get(&ticket).filter(|h| !h.close_time.is_empty() && h.close_price > 0.0) {
            state.seen_closed.insert(ticket);
            state.pending_closed.remove(&ticket);
            events.push(build_close_event(&pos, h, now_ms));
        }
    }

    for next_pos in next {
        let Some(&prev_pos) = prev_map.get(&next_pos.ticket) else { continue };
        if next_pos.volume < prev_pos.volume - VOL_EPS {
            let net = next_pos.profit + next_pos.swap + next_pos.commission;
            events.push(Mt5TradeEventPayload {
                kind: TradingSoundEventKind::PartialClose,
                ticket: next_pos.ticket,
                symbol: next_pos.symbol.clone(),
                direction: next_pos.side.clone(),
                volume: ((prev_pos.volume - next_pos.volume) * 10_000.0).round() / 10_000.0,
                price: if next_pos.current_price > 0.0 { next_pos.current_price } else { next_pos.open_price },
                profit: Some((net * 100.0).round() / 100.0),
                sl: (next_pos.sl > 0.0).then_some(next_pos.sl),
                tp: (next_pos.tp > 0.0).then_some(next_pos.tp),
                sl_changed: None,
                tp_changed: None,
                timestamp: now_ms,
            });
        }
        let sl_changed = (next_pos.sl - prev_pos.sl).abs() > LEVEL_EPS;
        let tp_changed = (next_pos.tp - prev_pos.tp).abs() > LEVEL_EPS;
        if sl_changed || tp_changed {
            events.push(Mt5TradeEventPayload {
                kind: TradingSoundEventKind::SlTpModify,
                ticket: next_pos.ticket,
                symbol: next_pos.symbol.clone(),
                direction: next_pos.side.clone(),
                volume: next_pos.volume,
                price: if next_pos.current_price > 0.0 { next_pos.current_price } else { next_pos.open_price },
                profit: None,
                sl: (next_pos.sl > 0.0).then_some(next_pos.sl),
                tp: (next_pos.tp > 0.0).then_some(next_pos.tp),
                sl_changed: Some(sl_changed),
                tp_changed: Some(tp_changed),
                timestamp: now_ms,
            });
        }
    }
    events
}

pub struct Mt5TradeEventBus {
    boot_id: String,
    inner: Mutex<(u64, VecDeque<Mt5TradeEvent>)>,
    tx: broadcast::Sender<Mt5TradeEvent>,
}

impl Default for Mt5TradeEventBus {
    fn default() -> Self {
        Self::new()
    }
}

impl Mt5TradeEventBus {
    pub fn new() -> Self {
        let (tx, _) = broadcast::channel(256);
        let boot_id = format!("{:x}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis());
        Self { boot_id, inner: Mutex::new((0, VecDeque::with_capacity(100))), tx }
    }
    pub fn boot_id(&self) -> &str { &self.boot_id }
    pub fn latest_seq(&self) -> u64 { self.inner.lock().0 }
    pub fn events_since(&self, since: u64) -> Vec<Mt5TradeEvent> {
        self.inner.lock().1.iter().filter(|e| e.seq > since).cloned().collect()
    }
    pub fn subscribe(&self) -> broadcast::Receiver<Mt5TradeEvent> { self.tx.subscribe() }
    pub fn publish(&self, payloads: Vec<Mt5TradeEventPayload>) -> Vec<Mt5TradeEvent> {
        let mut guard = self.inner.lock();
        let mut out = Vec::with_capacity(payloads.len());
        for p in payloads {
            guard.0 += 1;
            let evt = Mt5TradeEvent { seq: guard.0, payload: p };
            if guard.1.len() >= 100 { guard.1.pop_front(); }
            guard.1.push_back(evt.clone());
            let _ = self.tx.send(evt.clone());
            out.push(evt);
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mk_pos(ticket: i64, tp: f64, sl: f64) -> Mt5Position {
        Mt5Position {
            ticket, symbol: "XAUUSD".into(), side: "BUY".into(), volume: 1.0,
            open_price: 3200.0, current_price: 3205.0, sl, tp,
            profit: 500.0, swap: 0.0, commission: 0.0, open_time: "2026-12-12T10:00:00Z".into(), comment: None,
        }
    }

    #[test]
    fn test_diff_suppresses_initial_handles_pending_ttl_and_classifies_tp() {
        let mut diff = TradeDiffState::default();
        let p1 = mk_pos(101, 3220.0, 3190.0);
        // Initial startup snapshot never emits events
        assert!(detect_mt5_trade_events(None, std::slice::from_ref(&p1), &[], &mut diff, 1_000).is_empty());

        // Transiently missing without history -> queued in pending_closed
        assert!(detect_mt5_trade_events(Some(std::slice::from_ref(&p1)), &[], &[], &mut diff, 2_000).is_empty());
        assert!(diff.pending_closed.contains_key(&101));

        // Next poll history arrives with [tp] comment -> emits TpHit
        let h = Mt5HistoryTrade {
            ticket: 101, symbol: "XAUUSD".into(), side: "BUY".into(), volume: 1.0,
            open_price: 3200.0, close_price: 3220.0, sl: None, tp: Some(3220.0),
            profit: 2000.0, swap: 0.0, commission: 0.0,
            open_time: Some("2026-12-12T10:00:00Z".into()), close_time: "2026-12-12T10:05:00Z".into(),
            comment: Some("[tp 3220]".into()),
        };
        let evts = detect_mt5_trade_events(Some(&[]), &[], &[h], &mut diff, 3_000);
        assert_eq!(evts.len(), 1);
        assert_eq!(evts[0].kind, TradingSoundEventKind::TpHit);

        let bus = Mt5TradeEventBus::new();
        bus.publish(evts);
        assert_eq!(bus.latest_seq(), 1);
        assert_eq!(bus.events_since(0).len(), 1);
        assert!(bus.events_since(1).is_empty());
    }
}
