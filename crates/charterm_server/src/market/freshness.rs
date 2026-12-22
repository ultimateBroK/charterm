use serde::{Deserialize, Serialize};

pub const LIVE_MAX_AGE_MS: i64 = 2_000;
pub const DELAYED_MAX_AGE_MS: i64 = 10_000;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum FeedStatus {
    Live,
    Delayed,
    Stale,
    Fallback,
    Disconnected,
    MarketClosed,
    Replay,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct FeedFreshnessInput {
    pub now_ms: i64,
    pub vendor_ts_ms: Option<i64>,
    pub server_rx_ms: Option<i64>,
    pub is_market_closed: bool,
    pub is_fallback: bool,
    pub is_connected: bool,
    pub is_replay: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FeedFreshness {
    pub status: FeedStatus,
    pub vendor_ts_ms: Option<i64>,
    pub server_rx_ms: Option<i64>,
    pub age_ms: Option<i64>,
    /// Explicitly reports which clock produced `age_ms`: `"vendor_ts"`, `"server_rx"`, or `"none"`.
    pub age_basis: &'static str,
}

pub fn compute_feed_freshness(input: FeedFreshnessInput) -> FeedFreshness {
    let (age_ms, age_basis) = if let Some(vt) = input.vendor_ts_ms {
        (Some((input.now_ms - vt).max(0)), "vendor_ts")
    } else if let Some(rt) = input.server_rx_ms {
        (Some((input.now_ms - rt).max(0)), "server_rx")
    } else {
        (None, "none")
    };

    let status = if input.is_replay {
        FeedStatus::Replay
    } else if input.is_market_closed {
        FeedStatus::MarketClosed
    } else if !input.is_connected {
        FeedStatus::Disconnected
    } else if let Some(age) = age_ms {
        if input.is_fallback {
            FeedStatus::Fallback
        } else if age <= LIVE_MAX_AGE_MS {
            FeedStatus::Live
        } else if age <= DELAYED_MAX_AGE_MS {
            FeedStatus::Delayed
        } else {
            FeedStatus::Stale
        }
    } else {
        FeedStatus::Disconnected
    };

    FeedFreshness {
        status,
        vendor_ts_ms: input.vendor_ts_ms,
        server_rx_ms: input.server_rx_ms,
        age_ms,
        age_basis,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOW: i64 = 1_797_249_600_000;

    #[test]
    fn replay_and_market_closed_and_disconnected_take_precedence() {
        let replay = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            vendor_ts_ms: Some(NOW - 50_000),
            is_replay: true,
            is_connected: false,
            is_market_closed: true,
            ..Default::default()
        });
        assert_eq!(replay.status, FeedStatus::Replay);

        let closed = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            vendor_ts_ms: Some(NOW - 100),
            is_market_closed: true,
            is_connected: true,
            ..Default::default()
        });
        assert_eq!(closed.status, FeedStatus::MarketClosed);

        let disc = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            vendor_ts_ms: Some(NOW - 100),
            is_connected: false,
            ..Default::default()
        });
        assert_eq!(disc.status, FeedStatus::Disconnected);
    }

    #[test]
    fn distinguishes_vendor_ts_from_server_rx_and_never_spoofs_vendor_ts() {
        let live = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            vendor_ts_ms: Some(NOW - 250),
            server_rx_ms: Some(NOW - 100),
            is_connected: true,
            ..Default::default()
        });
        assert_eq!(live.status, FeedStatus::Live);
        assert_eq!(live.age_ms, Some(250));
        assert_eq!(live.age_basis, "vendor_ts");
        assert_eq!(live.vendor_ts_ms, Some(NOW - 250));

        let delayed = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            vendor_ts_ms: None,
            server_rx_ms: Some(NOW - 4_000),
            is_connected: true,
            ..Default::default()
        });
        assert_eq!(delayed.status, FeedStatus::Delayed);
        assert_eq!(delayed.age_ms, Some(4_000));
        assert_eq!(delayed.age_basis, "server_rx");
        assert_eq!(delayed.vendor_ts_ms, None);

        let stale = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            vendor_ts_ms: Some(NOW - 20_000),
            is_connected: true,
            ..Default::default()
        });
        assert_eq!(stale.status, FeedStatus::Stale);
        assert_eq!(stale.age_ms, Some(20_000));
    }

    #[test]
    fn fallback_and_future_timestamp_clamp_and_missing_timestamps() {
        let fb = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            server_rx_ms: Some(NOW - 200),
            is_fallback: true,
            is_connected: true,
            ..Default::default()
        });
        assert_eq!(fb.status, FeedStatus::Fallback);
        assert_eq!(fb.age_basis, "server_rx");

        let future = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            vendor_ts_ms: Some(NOW + 500),
            is_connected: true,
            ..Default::default()
        });
        assert_eq!(future.status, FeedStatus::Live);
        assert_eq!(future.age_ms, Some(0));

        let empty = compute_feed_freshness(FeedFreshnessInput {
            now_ms: NOW,
            is_connected: true,
            ..Default::default()
        });
        assert_eq!(empty.status, FeedStatus::Disconnected);
        assert_eq!(empty.age_ms, None);
        assert_eq!(empty.age_basis, "none");
    }
}
