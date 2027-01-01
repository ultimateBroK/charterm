use chrono::{DateTime, Datelike, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
pub type Book = HashMap<String, (Spec, Option<Quote>)>;
fn tradable<'a>(book: &'a Book, symbol: &str, now: i64) -> Option<(&'a Spec, &'a Quote)> {
    let (spec, quote) = book.get(symbol)?;
    Some((
        spec,
        quote
            .as_ref()
            .filter(|q| q.live(now) && q.symbol == symbol)?,
    ))
}

pub const BASELINE: [&str; 4] = ["XAUUSD", "EURUSD", "GBPUSD", "AUDUSD"];
pub const BASELINE_FUTURES: [&str; 5] = [
    "XAU_USDT",
    "BTC_USDT",
    "ETH_USDT",
    "EURUSD_USDT",
    "NAS100_USDT",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum DemoMarket {
    #[default]
    Cfd,
    Futures,
}

impl DemoMarket {
    pub fn parse(raw: Option<&str>) -> Self {
        match raw.map(|s| s.trim().to_ascii_lowercase()).as_deref() {
            Some("futures") | Some("perp") | Some("perps") => Self::Futures,
            _ => Self::Cfd,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Cfd => "cfd",
            Self::Futures => "futures",
        }
    }

    pub fn valid_symbol(self, s: &str) -> bool {
        match self {
            Self::Cfd => valid_symbol(s),
            Self::Futures => valid_futures_symbol(s),
        }
    }

    pub fn is_baseline(self, s: &str) -> bool {
        match self {
            Self::Cfd => BASELINE.contains(&s),
            Self::Futures => BASELINE_FUTURES.contains(&s),
        }
    }
}

const DAY: i64 = 86_400_000;
const SCALE: i64 = 1_000_000;

// Prices are ticks, volumes hundredths of a lot, fees and P&L USD cents.
// Rates use six decimal places, including two more for the USD conversion.
const FX: i64 = 100_000_000;
fn div_nearest(n: i128, d: i128) -> i64 {
    ((n + n.signum() * (d / 2)) / d) as i64
}
pub fn valid_symbol(s: &str) -> bool {
    (1..=24).contains(&s.len())
        && s.bytes()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit())
}
pub fn valid_futures_symbol(s: &str) -> bool {
    (6..=32).contains(&s.len())
        && s.ends_with("_USDT")
        && s.bytes()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == b'_')
}
fn fixed(v: &Value, precision: usize) -> Option<i64> {
    let raw = v
        .as_str()
        .map(str::to_owned)
        .unwrap_or_else(|| v.to_string());
    let unsigned = raw.strip_prefix('-').unwrap_or(&raw);
    let (whole, frac) = unsigned.split_once('.').unwrap_or((unsigned, ""));
    let frac = frac.trim_end_matches('0');
    if whole.is_empty()
        || !unsigned.bytes().all(|b| b.is_ascii_digit() || b == b'.')
        || frac.len() > precision
    {
        return None;
    }
    let value = format!("{whole}{frac:0<precision$}").parse::<i64>().ok()?;
    Some(if raw.starts_with('-') { -value } else { value })
}
fn round(value: i64) -> i64 {
    (value + value.signum() * SCALE / 2) / SCALE
}
fn precision(s: &str) -> usize {
    if s == "XAUUSD" {
        2
    } else {
        5
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Spec {
    pub symbol: String,
    pub fee: i64,
    pub minimum_fee: i64,
    pub digits: u32,
    pub contract: i64,
    pub currency: String,
    pub fx: i64,
    pub percentage: bool,
    pub long: i64,
    pub short: i64,
    pub triple: u32,
    pub offset: i64,
    pub min: i64,
    pub max: i64,
    pub step: i64,
    pub distance: i64,
    pub leverage: f64,
    pub leverages: Vec<f64>,
    pub hedge: i64,
    pub fetched: i64,
    #[serde(default)]
    pub fee_pct: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub funding_rate: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub funding_interval_sec: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub market: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quanto_multiplier: Option<String>,
}
fn align_lot_down(value: i64, min: i64, step: i64) -> i64 {
    if value < min || step <= 0 {
        return min;
    }
    min + ((value - min) / step) * step
}

impl Spec {
    /// Per-symbol maximum order volume (in hundredths of a lot) for demo accounts.
    /// Keeps Gate's cap when higher, otherwise scales up by asset class/contract size
    /// so larger demo balances can size realistic positions without overflowing math.
    pub fn demo_max(&self) -> i64 {
        let sym = self.symbol.as_str();
        let target = if sym.starts_with("XAU")
            || sym.starts_with("XAG")
            || sym.starts_with("XPT")
            || sym.starts_with("XPD")
            || sym.starts_with("BTC")
        {
            10_000 // 100.00 lots
        } else if self.contract >= 50_000 {
            20_000 // 200.00 lots (standard FX)
        } else if self.contract >= 1_000
            || sym.starts_with("ETH")
            || sym.starts_with("SOL")
            || self.contract > 100
        {
            50_000 // 500.00 lots (energy/commodities/major crypto CFDs)
        } else {
            100_000 // 1000.00 lots (indices/equities/small contracts)
        };
        align_lot_down(self.max.max(target), self.min, self.step)
    }

    pub fn is_futures(&self) -> bool {
        self.market.as_deref() == Some("futures")
    }

    pub fn order_fee(&self, entry: i64, size: i64) -> i64 {
        if self.fee_pct {
            let notional = self.cents(entry as i128 * size as i128, 1);
            div_nearest(notional as i128 * self.fee as i128, SCALE as i128).max(self.minimum_fee)
        } else {
            round(self.fee * size).max(self.minimum_fee)
        }
    }

    pub fn baseline_futures(s: &str) -> Self {
        let (digits, contract, max_lev) = match s {
            "XAU_USDT" => (2, 1, 200.0),
            "BTC_USDT" => (1, 1, 200.0),
            "ETH_USDT" => (2, 1, 150.0),
            "EURUSD_USDT" => (4, 10_000, 100.0),
            "NAS100_USDT" => (2, 1, 100.0),
            _ => (2, 1, 50.0),
        };
        let leverages: Vec<f64> = [1.0, 2.0, 5.0, 10.0, 20.0, 50.0, 100.0, 150.0, 200.0]
            .into_iter()
            .filter(|&l| l <= max_lev)
            .collect();
        Self {
            symbol: s.into(),
            fee: 750, // 0.075% taker fee
            minimum_fee: 0,
            digits,
            contract,
            currency: "USDT".into(),
            fx: FX,
            percentage: false,
            long: 0,
            short: 0,
            triple: 0,
            offset: 0,
            min: 1,
            max: 100_000,
            step: 1,
            distance: 1,
            leverage: 10.0_f64.min(max_lev),
            leverages,
            hedge: 0,
            fetched: 0,
            fee_pct: true,
            funding_rate: Some(0.0),
            funding_interval_sec: Some(if s.starts_with("XAU") || s.starts_with("XAG") {
                14_400
            } else {
                28_800
            }),
            market: Some("futures".into()),
            quanto_multiplier: None,
        }
    }

    pub fn parse_futures(v: &Value, now: i64) -> Option<Self> {
        let s = v["name"].as_str()?;
        if !valid_futures_symbol(s) {
            return None;
        }
        let digits = crate::market::catalog::decimals_from_tick_size(
            v["order_price_round"].as_str(),
        );
        let last = crate::market::gate_client::parse_json_f64(&v["last_price"])
            .or_else(|| crate::market::gate_client::parse_json_f64(&v["mark_price"]))
            .unwrap_or(100.0);
        let ctype = v["contract_type"].as_str().unwrap_or("");
        let contract = if ctype.eq_ignore_ascii_case("forex") {
            10_000
        } else if last >= 10.0 {
            1
        } else if last >= 1.0 {
            100
        } else if last >= 0.05 {
            1_000
        } else if last >= 0.001 {
            10_000
        } else {
            100_000
        };
        let lev_min = crate::market::gate_client::parse_json_f64(&v["leverage_min"])
            .unwrap_or(1.0)
            .max(1.0);
        let lev_max = crate::market::gate_client::parse_json_f64(&v["leverage_max"])
            .unwrap_or(20.0)
            .floor()
            .clamp(lev_min, 200.0);
        let mut leverages: Vec<f64> =
            [1.0, 2.0, 3.0, 5.0, 10.0, 20.0, 25.0, 50.0, 75.0, 100.0, 125.0, 150.0, 200.0]
                .into_iter()
                .filter(|&l| l >= lev_min && l <= lev_max)
                .collect();
        if leverages.is_empty() {
            leverages.push(lev_max);
        } else if !leverages.contains(&lev_max) {
            leverages.push(lev_max);
        }
        let default_lev = if leverages.contains(&10.0) {
            10.0
        } else {
            *leverages.last().unwrap_or(&lev_max)
        };
        let taker_rate = crate::market::gate_client::parse_json_f64(&v["taker_fee_rate"])
            .unwrap_or(0.00075)
            .clamp(0.0, 0.05);
        let fee = (taker_rate * SCALE as f64).round() as i64;
        let funding_rate = crate::market::gate_client::parse_json_f64(&v["funding_rate"]);
        let funding_interval_sec = v["funding_interval"].as_i64().filter(|&n| n > 0);
        let quanto_multiplier = v["quanto_multiplier"]
            .as_str()
            .map(str::trim)
            .filter(|q| !q.is_empty())
            .map(str::to_owned);
        Some(Self {
            symbol: s.into(),
            digits,
            contract,
            currency: "USDT".into(),
            fx: FX,
            percentage: false,
            minimum_fee: 0,
            fee,
            long: 0,
            short: 0,
            triple: 0,
            offset: 0,
            min: 1,
            max: 100_000,
            step: 1,
            distance: 1,
            leverage: default_lev,
            leverages,
            hedge: 0,
            fetched: now,
            fee_pct: true,
            funding_rate,
            funding_interval_sec,
            market: Some("futures".into()),
            quanto_multiplier,
        })
    }

    // Gate /tradfi/symbols/detail snapshot 2026-12-27. Clearly flagged in the UI.
    pub fn baseline(s: &str) -> Self {
        let (long, short, leverages) = match s {
            "XAUUSD" => (
                -61510000,
                27120000,
                vec![5, 10, 20, 50, 100, 200, 500, 1000],
            ),
            "EURUSD" => (-6540000, 1560000, vec![20, 50, 100, 200, 500]),
            "GBPUSD" => (-4700000, -3060000, vec![500]),
            "AUDUSD" => (-30000, -2280000, vec![500]),
            _ => unreachable!(),
        };
        Self {
            symbol: s.into(),
            fee: 6 * SCALE,
            minimum_fee: 0,
            digits: precision(s) as u32,
            contract: 10i64.pow(precision(s) as u32),
            currency: "USD".into(),
            fx: FX,
            percentage: false,
            long,
            short,
            triple: 3,
            offset: 2,
            min: 1,
            max: 1000,
            step: 1,
            distance: 50,
            leverage: 500.0,
            leverages: leverages.into_iter().map(f64::from).collect(),
            hedge: if s == "XAUUSD" { 2500 } else { 0 },
            fetched: 0,
            fee_pct: false,
            funding_rate: None,
            funding_interval_sec: None,
            market: None,
            quanto_multiplier: None,
        }
    }
    pub fn parse(v: &Value, now: i64) -> Option<Self> {
        let s = v["symbol"].as_str()?;
        if !valid_symbol(s) {
            return None;
        }
        let currency = v["settlement_currency"].as_str()?;
        let digits = u32::try_from(v["price_precision"].as_u64()?).ok()?;
        let contract = fixed(&v["contract_volume"], 0)?;
        let fx = if currency == "USD" {
            FX
        } else {
            fixed(&v["exchange_rate"], 8)?
        };
        if digits > 8 || !(1..=100000).contains(&contract) || !(1..=5 * FX).contains(&fx) {
            return None;
        }
        let spec = Self {
            symbol: s.into(),
            digits,
            contract,
            currency: currency.into(),
            fx,
            percentage: match v["swap_cost_type"].as_str()? {
                "1" => false,
                "2" => true,
                _ => return None,
            },
            minimum_fee: if v["category_code"] == "stock" { 20 } else { 0 },
            fee: fixed(&v["commission"], 6)?,
            long: fixed(&v["buy_swap_cost_rate"], 6)?,
            short: fixed(&v["sell_swap_cost_rate"], 6)?,
            triple: match v["swap_cost_3day"].as_str()? {
                "" => 0,
                x => x.parse().ok()?,
            },
            offset: v["trade_timezone"]
                .as_str()?
                .strip_prefix("GMT")?
                .parse()
                .ok()?,
            min: fixed(&v["min_order_volume"], 2)?,
            max: fixed(&v["max_order_volume"], 2)?,
            step: fixed(&v["step_order_volume"], 2)?,
            distance: fixed(&v["price_sl_level"], 6)?.div_euclid(SCALE),
            leverage: fixed(&v["leverage"], 2)? as f64 / 100.0,
            leverages: v["leverages"]
                .as_array()?
                .iter()
                .filter_map(|n| fixed(n, 2))
                .filter(|n| (100..=200000).contains(n))
                .map(|n| n as f64 / 100.0)
                .collect(),
            hedge: fixed(&v["hedged_margin"], 2)?,
            fetched: now,
            fee_pct: false,
            funding_rate: None,
            funding_interval_sec: None,
            market: None,
            quanto_multiplier: None,
        };
        if !(0..=5).contains(&spec.triple)
            || !(-12..=14).contains(&spec.offset)
            || !(1..=100000).contains(&spec.max)
            || spec.step < 1
            || spec.min < 1
            || spec.min > spec.max
            || !(0..=10000).contains(&spec.hedge)
            || !(0..=1000000).contains(&spec.distance)
            || !spec.leverages.contains(&spec.leverage)
            || !(0..=1000 * SCALE).contains(&spec.fee)
            || [spec.long, spec.short]
                .iter()
                .any(|r| r.unsigned_abs() > 10_000_000_000)
        {
            return None;
        }
        Some(spec)
    }
    // The 100 lot subdivisions cancel the 100 cents per dollar.
    // Keep the full rational value until the final settlement.
    fn cents(&self, ticks_lots: i128, divisor: i128) -> i64 {
        div_nearest(
            ticks_lots * self.contract as i128 * self.fx as i128,
            divisor * 10i128.pow(self.digits) * FX as i128,
        )
    }
}
#[derive(Debug, Clone, Serialize)]
pub struct Quote {
    pub symbol: String,
    pub bid: i64,
    pub ask: i64,
    pub at: i64,
    #[serde(default, rename = "serverAt", skip_serializing_if = "Option::is_none")]
    pub server_at: Option<i64>,
    pub open: bool,
    pub mode: String,
    pub until: Option<i64>,
    pub reopens: Option<i64>,
    pub high: Option<i64>,
    pub low: Option<i64>,
    pub change: Option<f64>,
    pub fx: Option<i64>,
    #[serde(rename = "openPrice", skip_serializing_if = "Option::is_none")]
    pub open_price: Option<i64>,
    #[serde(rename = "prevClose", skip_serializing_if = "Option::is_none")]
    pub prev_close: Option<i64>,
    #[serde(rename = "last", skip_serializing_if = "Option::is_none")]
    pub last: Option<i64>,
    #[serde(rename = "changeAmount", skip_serializing_if = "Option::is_none")]
    pub change_amount: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mark: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub index: Option<i64>,
    #[serde(default, rename = "fundingRate", skip_serializing_if = "Option::is_none")]
    pub funding_rate: Option<f64>,
}
impl Quote {
    pub fn parse_futures(s: &str, v: &Value, digits: usize) -> Option<Self> {
        let q = super::super::routes::gate_market::quote_futures(s, v)?;
        let raw_bid = v["highest_bid"]
            .as_str()
            .filter(|t| !t.is_empty() && *t != "0")
            .unwrap_or_else(|| v["last"].as_str().unwrap_or(""));
        let bid = fixed(&Value::String(raw_bid.to_string()), digits)?;
        let raw_ask = v["lowest_ask"]
            .as_str()
            .filter(|t| !t.is_empty() && *t != "0")
            .unwrap_or(raw_bid);
        let parsed_ask = fixed(&Value::String(raw_ask.to_string()), digits).unwrap_or(bid);
        let ask = parsed_ask.max(bid);
        if bid <= 0 || ask > 100_000_000 {
            return None;
        }
        Some(Self {
            symbol: s.into(),
            bid,
            ask,
            at: q["at"].as_i64()?,
            server_at: None,
            open: true,
            mode: "4".into(),
            until: None,
            reopens: None,
            high: fixed(&v["high_24h"], digits).filter(|n| *n > 0),
            low: fixed(&v["low_24h"], digits).filter(|n| *n > 0),
            change: q["change"].as_f64(),
            fx: Some(FX),
            open_price: None,
            prev_close: None,
            last: fixed(&v["last"], digits).filter(|n| *n > 0),
            change_amount: fixed(&v["change_price"], digits),
            category: Some("Perpetual".into()),
            mark: fixed(&v["mark_price"], digits).filter(|n| *n > 0),
            index: fixed(&v["index_price"], digits).filter(|n| *n > 0),
            funding_rate: crate::market::gate_client::parse_json_f64(&v["funding_rate"]),
        })
    }

    pub fn parse(s: &str, v: &Value, digits: usize) -> Option<Self> {
        let q = super::super::routes::gate_market::quote(s, v)?;
        let bid = fixed(&v["data"]["bid_price"], digits)?;
        let ask = fixed(&v["data"]["ask_price"], digits)?;
        if bid <= 0 || ask < bid || ask > 100_000_000 {
            return None;
        }
        Some(Self {
            symbol: s.into(),
            bid,
            ask,
            at: q["at"].as_i64()?,
            server_at: v["timestamp"]
                .as_i64()
                .filter(|t| *t > 0)
                .map(crate::market::schedule::to_unix_millis),
            open: q["open"].as_bool()?,
            mode: q["mode"].as_str()?.into(),
            until: q["closesAt"].as_i64(),
            reopens: v["data"]["next_open_time"]
                .as_i64()
                .filter(|t| *t > 0)
                .map(crate::market::schedule::to_unix_millis),
            change: q["change"].as_f64(),
            high: fixed(&v["data"]["highest_price"], digits).filter(|n| *n > 0),
            low: fixed(&v["data"]["lowest_price"], digits).filter(|n| *n > 0),
            fx: fixed(&v["data"]["exchange_rate"], 8).filter(|n| (1..=5 * FX).contains(n)),
            open_price: fixed(&v["data"]["today_open_price"], digits).filter(|n| *n > 0),
            prev_close: fixed(&v["data"]["last_today_close_price"], digits).filter(|n| *n > 0),
            last: fixed(&v["data"]["last_price"], digits).filter(|n| *n > 0),
            change_amount: fixed(&v["data"]["price_change_amount"], digits),
            category: v["data"]["category_name"]
                .as_str()
                .map(str::trim)
                .filter(|c| !c.is_empty())
                .map(str::to_owned),
            mark: None,
            index: None,
            funding_rate: None,
        })
    }
    pub fn live(&self, now: i64) -> bool {
        // Gate TradFi's `last_update_ts` tracks `last_price`, which can lag 5-20s
        // on open crypto CFDs while `bid_price`/`ask_price` remain live.
        let fresh_at = self.server_at.unwrap_or(self.at);
        self.open
            && matches!(self.mode.as_str(), "1" | "2" | "3" | "4")
            && (-2000..5000).contains(&(now - fresh_at))
            && self.until.is_none_or(|t| t > now)
    }
    fn allows(&self, buy: bool) -> bool {
        self.mode == "4" || self.mode == if buy { "1" } else { "2" }
    }
    pub fn entry(&self, buy: bool) -> i64 {
        if buy {
            self.ask
        } else {
            self.bid
        }
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Side {
    Buy,
    Sell,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Ticket {
    pub symbol: String,
    pub side: Side,
    pub size: i64,
    pub sl: Option<i64>,
    pub tp: Option<i64>,
    pub limit: Option<i64>,
    #[serde(default)]
    pub stop: bool,
}
impl Ticket {
    pub fn buy(&self) -> bool {
        matches!(self.side, Side::Buy)
    }
    fn check(&self, s: &Spec, q: &Quote) -> Result<(), &'static str> {
        if self.symbol != q.symbol || self.symbol != s.symbol || !q.allows(self.buy()) {
            return Err("unavailable");
        }
        if self.size < s.min || self.size > s.max || (self.size - s.min) % s.step != 0 {
            return Err("size");
        }
        if [self.sl, self.tp, self.limit]
            .into_iter()
            .flatten()
            .any(|x| !(1..=100_000_000).contains(&x))
        {
            return Err("levels");
        }
        let sign = if self.buy() { 1 } else { -1 };
        let distance = s.distance.max(1);
        if self.stop && self.limit.is_none()
            || self.limit.is_some_and(|l| {
                (q.entry(self.buy()) - l) * sign * if self.stop { -1 } else { 1 } < distance
            })
        {
            return Err("limit");
        }
        let base = self.limit.unwrap_or(q.entry(!self.buy()));
        if self.sl.is_some_and(|l| (base - l) * sign < distance)
            || self.tp.is_some_and(|l| (l - base) * sign < distance)
        {
            return Err("levels");
        }
        Ok(())
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Order {
    pub id: i64,
    #[serde(flatten)]
    pub t: Ticket,
    pub placed: i64,
    #[serde(default)]
    pub digits: Option<u32>,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Position {
    #[serde(flatten)]
    pub order: Order,
    pub opened: i64,
    pub entry: i64,
    pub fee: i64,
    pub swap: i64,
    /// Signed swap already covered by the last confirmed break-even stop.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    be_swap: Option<i64>,
    rollover: i64,
}
impl Position {
    fn break_even(&self, s: &Spec) -> Option<i64> {
        let value = self.order.t.size as i128 * s.contract as i128 * s.fx as i128;
        if value <= 0 || s.digits > 8 {
            return None;
        }
        let cost = (self.fee as i128 - self.swap as i128) * 10i128.pow(s.digits) * FX as i128;
        let offset = -(-cost).div_euclid(value);
        let target = self.entry as i128 + if self.order.t.buy() { offset } else { -offset };
        (1..=100_000_000).contains(&target).then_some(target as i64)
    }

    fn update_break_even(&mut self, s: &Spec, q: Option<&Quote>, now: i64) -> bool {
        let Some(covered) = self.be_swap else {
            return false;
        };
        if covered == self.swap {
            return false;
        }
        let (Some(sl), Some(target)) = (self.order.t.sl, self.break_even(s)) else {
            return false;
        };
        let dir = if self.order.t.buy() { 1 } else { -1 };
        if (target - sl) * dir > 0 {
            // Keep the original protection and retry on later ticks if the new
            // level would cross the exit price or the broker's stop distance.
            let Some(q) = q.filter(|q| q.live(now) && q.at >= self.opened) else {
                return false;
            };
            if (q.entry(!self.order.t.buy()) - target) * dir < s.distance.max(1) {
                return false;
            }
            self.order.t.sl = Some(target);
        }
        self.be_swap = Some(self.swap);
        true
    }

    pub fn gross(&self, q: &Quote, s: &Spec) -> i64 {
        let t = &self.order.t;
        s.cents(
            ((q.entry(!t.buy()) - self.entry) * t.size * if t.buy() { 1 } else { -1 }) as i128,
            1,
        )
    }
    fn accrue(&mut self, s: &Spec, now: i64, q: Option<&Quote>) {
        // Perpetual futures use periodic funding rather than daily CFD swap rollover.
        // Leave `self.rollover` untouched so background ticks do not bump `account.revision`.
        if s.is_futures() {
            return;
        }
        // Previous trading day settles at server midnight. Mark each cutoff
        // consumed even on weekends so restarts cannot charge it twice.
        let shift = s.offset * 3600000;
        let mut day = (self.rollover + shift).div_euclid(DAY);
        while day < (now + shift).div_euclid(DAY) {
            let weekday = DateTime::<Utc>::from_timestamp_millis(day * DAY)
                .unwrap()
                .weekday()
                .number_from_monday();
            if weekday <= 5 || s.triple == 0 {
                let rate = if self.order.t.buy() { s.long } else { s.short };
                let units = rate as i128
                    * self.order.t.size as i128
                    * if weekday == s.triple { 3 } else { 1 };
                self.swap += if s.percentage {
                    let Some(q) = q.filter(|q| q.symbol == s.symbol && q.at >= self.opened) else {
                        return;
                    };
                    s.cents(
                        units * q.entry(!self.order.t.buy()) as i128,
                        36000 * SCALE as i128,
                    )
                } else {
                    s.cents(units, SCALE as i128)
                };
            }
            day += 1;
            self.rollover = day * DAY - shift;
        }
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Closed {
    #[serde(flatten)]
    pub p: Position,
    pub exit: i64,
    pub closed: i64,
    pub gross: i64,
    pub reason: String,
}
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Account {
    pub revision: u64,
    pub initial: i64,
    pub leverage: f64,
    #[serde(default)]
    pub settings: HashMap<String, f64>,
    pub next: i64,
    pub positions: Vec<Position>,
    pub pending: Vec<Order>,
    pub history: Vec<Closed>,
}
#[derive(Debug, Serialize)]
pub struct Totals {
    pub balance: i64,
    pub equity: i64,
    pub used: i64,
    pub floating: i64,
    pub free: i64,
    pub realized: i64,
}
impl Account {
    pub fn new() -> Self {
        Self {
            initial: 1_000_000,
            next: 1,
            ..Default::default()
        }
    }
    pub fn symbols(&self) -> HashSet<String> {
        self.positions
            .iter()
            .map(|p| &p.order)
            .chain(&self.pending)
            .map(|o| o.t.symbol.clone())
            .collect()
    }
    pub fn lev(&self, s: &Spec) -> f64 {
        self.settings.get(&s.symbol).copied().unwrap_or_else(|| {
            if s.leverages.contains(&self.leverage) {
                self.leverage
            } else {
                s.leverage
            }
        })
    }
    pub fn portfolio(&self, book: &Book) -> Option<Totals> {
        let realized = self
            .history
            .iter()
            .map(|h| h.gross + h.p.swap - h.p.fee)
            .sum::<i64>();
        let mut balance = self.initial + realized;
        let mut floating = 0;
        let mut groups = HashMap::new();
        for p in &self.positions {
            let (s, q) = book.get(&p.order.t.symbol)?;
            let q = q.as_ref()?;
            let legs = groups.entry(&s.symbol).or_insert([(0i64, 0i64); 2]);
            balance -= p.fee;
            floating += p.gross(q, s) + p.swap;
            let leg = &mut legs[usize::from(p.order.t.buy())];
            leg.0 += p.order.t.size;
            leg.1 += p.entry * p.order.t.size;
        }
        // Net lots at average entry plus the hedged fraction of matched lots.
        let mut used = 0;
        for (symbol, mut legs) in groups {
            let s = &book.get(symbol)?.0;
            legs.sort_by_key(|l| l.0);
            let [(matched, _), (lots, value)] = legs;
            used += if lots == 0 {
                0
            } else {
                let weighted = (lots - matched) * 10000 + matched * s.hedge;
                let lev100 = (self.lev(s) * 100.0).round() as i128;
                if lev100 <= 0 {
                    return None;
                }
                s.cents(
                    value as i128 * weighted as i128,
                    lots as i128 * 100 * lev100,
                )
            };
        }
        let equity = balance + floating;
        Some(Totals {
            balance,
            realized,
            used,
            equity,
            floating,
            free: equity - used,
        })
    }
    fn fill(&mut self, o: Order, s: &Spec, q: &Quote, book: &Book) -> Result<(), &'static str> {
        let entry = q.entry(o.t.buy());
        let fee = s.order_fee(entry, o.t.size);
        self.positions.push(Position {
            order: o,
            opened: q.at,
            entry,
            fee,
            swap: 0,
            be_swap: None,
            rollover: q.at,
        });
        match self.portfolio(book) {
            Some(t) if t.free >= 0 => Ok(()),
            Some(_) => {
                self.positions.pop();
                Err("margin")
            }
            None => {
                self.positions.pop();
                Err("unavailable")
            }
        }
    }
    pub fn submit(&mut self, t: Ticket, book: &Book, now: i64) -> Result<(), &'static str> {
        let (s, q) = tradable(book, &t.symbol, now).ok_or("unavailable")?;
        t.check(s, q)?;
        if self.positions.len() + self.pending.len() >= 300 {
            return Err("capacity");
        }
        let o = Order {
            id: self.next,
            t,
            placed: q.at,
            digits: Some(s.digits),
        };
        if o.t.limit.is_some() {
            self.pending.push(o)
        } else {
            self.fill(o, s, q, book)?
        }
        self.next += 1;
        Ok(())
    }
    fn settle(&mut self, index: usize, q: &Quote, s: &Spec, reason: &str) {
        let p = self.positions.remove(index);
        self.history.insert(
            0,
            Closed {
                exit: q.entry(!p.order.t.buy()),
                closed: q.at,
                gross: p.gross(q, s),
                p,
                reason: reason.into(),
            },
        );
    }
    pub fn close(&mut self, id: i64, q: &Quote, s: &Spec, now: i64) -> Result<(), &'static str> {
        let i = self
            .positions
            .iter()
            .position(|p| p.order.id == id && p.order.t.symbol == q.symbol && p.opened <= q.at)
            .ok_or("unavailable")?;
        if !q.live(now) {
            return Err("unavailable");
        }
        self.settle(i, q, s, "manual");
        Ok(())
    }

    pub fn partial_close(
        &mut self,
        id: i64,
        close_size: i64,
        q: &Quote,
        s: &Spec,
        now: i64,
    ) -> Result<(), &'static str> {
        let i = self
            .positions
            .iter()
            .position(|p| p.order.id == id && p.order.t.symbol == q.symbol && p.opened <= q.at)
            .ok_or("unavailable")?;
        if !q.live(now) {
            return Err("unavailable");
        }
        let orig_size = self.positions[i].order.t.size;
        if close_size <= 0
            || close_size >= orig_size
            || close_size < s.min
            || (close_size - s.min) % s.step != 0
        {
            return Err("size");
        }
        let remain_size = orig_size - close_size;
        if remain_size < s.min || (remain_size - s.min) % s.step != 0 {
            return Err("size");
        }
        let orig = &mut self.positions[i];
        let closed_fee = ((orig.fee as i128 * close_size as i128) / orig_size as i128) as i64;
        let closed_swap = ((orig.swap as i128 * close_size as i128) / orig_size as i128) as i64;
        orig.order.t.size = remain_size;
        orig.fee -= closed_fee;
        if orig.be_swap == Some(orig.swap) {
            orig.be_swap = Some(orig.swap - closed_swap);
        }
        orig.swap -= closed_swap;

        let mut closed_order = orig.order.clone();
        closed_order.t.size = close_size;
        let closed_pos = Position {
            order: closed_order,
            opened: orig.opened,
            entry: orig.entry,
            fee: closed_fee,
            swap: closed_swap,
            be_swap: None,
            rollover: orig.rollover,
        };
        let exit = q.entry(!closed_pos.order.t.buy());
        let gross = closed_pos.gross(q, s);
        self.history.insert(
            0,
            Closed {
                exit,
                closed: q.at,
                gross,
                p: closed_pos,
                reason: "partial".into(),
            },
        );
        Ok(())
    }

    pub fn close_all(&mut self, book: &Book, now: i64) -> Result<usize, &'static str> {
        let mut closed_count = 0usize;
        let mut i = self.positions.len();
        while i > 0 {
            i -= 1;
            let sym = self.positions[i].order.t.symbol.clone();
            let opened = self.positions[i].opened;
            if let Some((s, Some(q))) = book.get(&sym) {
                if q.live(now) && opened <= q.at {
                    self.settle(i, q, s, "manual");
                    closed_count += 1;
                }
            }
        }
        if closed_count == 0 {
            return Err("unavailable");
        }
        Ok(closed_count)
    }

    pub fn cancel_all(&mut self) -> usize {
        let count = self.pending.len();
        self.pending.clear();
        count
    }

    pub fn set_balance(&mut self, target_balance: i64, book: &Book) -> Result<(), &'static str> {
        if !(1..=100_000_000_000).contains(&target_balance) {
            return Err("invalid");
        }
        let realized: i64 = self
            .history
            .iter()
            .map(|h| h.gross + h.p.swap - h.p.fee)
            .sum();
        let open_fees: i64 = self.positions.iter().map(|p| p.fee).sum();
        let next_initial = target_balance
            .checked_sub(realized)
            .and_then(|v| v.checked_add(open_fees))
            .ok_or("invalid")?;
        let prev_initial = self.initial;
        self.initial = next_initial;
        if !self.positions.is_empty() {
            match self.portfolio(book) {
                Some(t) if t.free >= 0 => {}
                Some(_) => {
                    self.initial = prev_initial;
                    return Err("margin");
                }
                None => {
                    self.initial = prev_initial;
                    return Err("unavailable");
                }
            }
        }
        Ok(())
    }

    pub fn clear_history(&mut self, keep_balance: bool, book: &Book) -> Result<(), &'static str> {
        if self.history.is_empty() {
            return Ok(());
        }
        let realized: i64 = self
            .history
            .iter()
            .map(|h| h.gross + h.p.swap - h.p.fee)
            .sum();
        let prev_initial = self.initial;
        if keep_balance {
            let next_initial = self.initial.checked_add(realized).ok_or("invalid")?;
            if !(1..=100_000_000_000).contains(&next_initial) {
                return Err("invalid");
            }
            self.initial = next_initial;
        } else {
            if !(1..=100_000_000_000).contains(&self.initial) {
                return Err("invalid");
            }
            if !self.positions.is_empty() {
                let prev_history = std::mem::take(&mut self.history);
                match self.portfolio(book) {
                    Some(t) if t.free >= 0 => return Ok(()),
                    Some(_) => {
                        self.history = prev_history;
                        self.initial = prev_initial;
                        return Err("margin");
                    }
                    None => {
                        self.history = prev_history;
                        self.initial = prev_initial;
                        return Err("unavailable");
                    }
                }
            }
        }
        self.history.clear();
        Ok(())
    }

    pub fn modify(
        &mut self,
        id: i64,
        sl: Option<i64>,
        tp: Option<i64>,
        limit: Option<i64>,
        book: &Book,
        now: i64,
    ) -> Result<(), &'static str> {
        let (order, pending) = if let Some(o) = self.pending.iter_mut().find(|o| o.id == id) {
            (o, true)
        } else {
            (
                &mut self
                    .positions
                    .iter_mut()
                    .find(|p| p.order.id == id)
                    .ok_or("changed")?
                    .order,
                false,
            )
        };
        let (s, q) = tradable(book, &order.t.symbol, now).ok_or("unavailable")?;
        if pending != limit.is_some() {
            return Err("limit");
        }
        let ticket = Ticket {
            sl,
            tp,
            limit,
            stop: pending && order.t.stop,
            ..order.t.clone()
        };
        if pending {
            ticket.check(s, q)?;
        } else {
            // Existing open positions may still tighten/manage SL/TP in CloseOnly (mode=3)
            // or opposite-side restricted modes (mode=1/2), as long as the quote is live.
            if ticket.symbol != q.symbol || ticket.symbol != s.symbol {
                return Err("unavailable");
            }
            if [ticket.sl, ticket.tp]
                .into_iter()
                .flatten()
                .any(|x| !(1..=100_000_000).contains(&x))
            {
                return Err("levels");
            }
            let sign = if ticket.buy() { 1 } else { -1 };
            let distance = s.distance.max(1);
            let base = q.entry(!ticket.buy());
            if ticket.sl.is_some_and(|l| (base - l) * sign < distance)
                || ticket.tp.is_some_and(|l| (l - base) * sign < distance)
            {
                return Err("levels");
            }
        }
        let old_sl = order.t.sl;
        order.t = ticket;
        if pending {
            order.placed = q.at;
        } else if let Some(p) = self.positions.iter_mut().find(|p| p.order.id == id) {
            let dir = if p.order.t.buy() { 1 } else { -1 };
            if sl.is_some() && sl == p.break_even(s) {
                p.be_swap = Some(p.swap);
            } else if sl.is_none()
                || sl
                    .zip(old_sl)
                    .is_some_and(|(next, old)| (next - old) * dir < 0)
            {
                p.be_swap = None;
            }
        }
        Ok(())
    }
    fn liquidate(&mut self, book: &Book, now: i64) {
        while let Some(t) = self.portfolio(book) {
            if t.used == 0 || t.equity * 2 > t.used {
                break;
            }
            self.pending.clear();
            let Some((i, s, q, _)) = self
                .positions
                .iter()
                .enumerate()
                .filter_map(|(i, p)| {
                    let (s, q) = tradable(book, &p.order.t.symbol, now)?;
                    (p.opened <= q.at).then(|| (i, s, q, p.gross(q, s) + p.swap))
                })
                .min_by_key(|x| x.3)
            else {
                break;
            };
            self.settle(i, q, s, "liquidation");
        }
    }
    fn protect(&mut self, book: &Book, now: i64) {
        for i in (0..self.positions.len()).rev() {
            let p = &self.positions[i];
            let t = &p.order.t;
            let Some((s, q)) = tradable(book, &t.symbol, now) else {
                continue;
            };
            if q.at < p.opened {
                continue;
            }
            let exit = q.entry(!t.buy());
            let dir = if t.buy() { 1 } else { -1 };
            if t.sl.is_some_and(|x| (exit - x) * dir <= 0) {
                self.settle(i, q, s, "SL")
            } else if t.tp.is_some_and(|x| (exit - x) * dir >= 0) {
                self.settle(i, q, s, "TP")
            }
        }
    }
    pub fn match_book(&mut self, book: &Book, now: i64) -> bool {
        let before = (self.positions.len(), self.pending.len(), self.history.len());
        let mut changed = false;
        for p in &mut self.positions {
            if let Some((s, q)) = book.get(&p.order.t.symbol) {
                let last = p.rollover;
                // Older ledgers predate the tracking field. Recognize an exact
                // net BE before accruing the new debit, never an arbitrary SL.
                if p.be_swap.is_none() && p.order.t.sl.is_some() && p.order.t.sl == p.break_even(s)
                {
                    p.be_swap = Some(p.swap);
                    changed = true;
                }
                p.accrue(s, now, q.as_ref());
                changed |= p.rollover != last;
                changed |= p.update_break_even(s, q.as_ref(), now);
            }
        }
        self.liquidate(book, now);
        self.protect(book, now);
        self.liquidate(book, now);
        let mut i = 0;
        while i < self.pending.len() {
            let o = &self.pending[i];
            let Some((s, q)) = tradable(book, &o.t.symbol, now) else {
                i += 1;
                continue;
            };
            let buy = o.t.buy();
            let dir = if buy { 1 } else { -1 };
            let reached =
                o.t.limit
                    .is_some_and(|l| (q.entry(buy) - l) * dir * if o.t.stop { 1 } else { -1 } >= 0);
            if o.placed <= q.at && q.allows(buy) && reached {
                let o = self.pending.remove(i);
                if self.fill(o.clone(), s, q, book).is_err() {
                    self.pending.insert(i, o);
                    i += 1;
                    continue;
                }
                self.protect(book, now);
                self.liquidate(book, now);
            } else {
                i += 1
            }
        }
        changed || before != (self.positions.len(), self.pending.len(), self.history.len())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    fn book(s: &Spec, q: Option<&Quote>) -> Book {
        HashMap::from([(s.symbol.clone(), (s.clone(), q.cloned()))])
    }
    impl Account {
        fn place(&mut self, t: Ticket, s: &Spec, q: &Quote, now: i64) -> Result<(), &'static str> {
            self.submit(t, &book(s, Some(q)), now)
        }
        fn advance(&mut self, s: &Spec, q: Option<&Quote>, now: i64) -> bool {
            self.match_book(&book(s, q), now)
        }
        fn totals(&self, s: &Spec, q: Option<&Quote>) -> Option<Totals> {
            self.portfolio(&book(s, q))
        }
    }
    #[test]
    fn concurrent_markets_and_stop_edit() {
        let mut a = Account::new();
        let mut b = book(&spec(), Some(&quote(300000)));
        let mut fx = quote(110000);
        fx.symbol = "EURUSD".into();
        b.insert(
            fx.symbol.clone(),
            (Spec::baseline("EURUSD"), Some(fx.clone())),
        );
        a.submit(ticket(), &b, now()).unwrap();
        a.submit(
            Ticket {
                symbol: fx.symbol.clone(),
                side: Side::Sell,
                stop: true,
                limit: Some(109900),
                ..ticket()
            },
            &b,
            now(),
        )
        .unwrap();
        assert!(!a.match_book(&b, now()));
        a.modify(2, Some(110000), Some(109600), Some(109800), &b, now())
            .unwrap();
        fx.bid = 109790;
        fx.ask = 109800;
        b.get_mut("EURUSD").unwrap().1 = Some(fx.clone());
        assert!(a.match_book(&b, now()));
        assert_eq!(a.positions.len(), 2);
        let t = a.portfolio(&b).unwrap();
        assert_eq!((t.used, t.floating), (81960, -2000));
        assert!(a.modify(2, None, Some(110000), None, &b, now()).is_err());
        a.modify(2, None, Some(109700), None, &b, now()).unwrap();
        fx.bid = 109680;
        fx.ask = 109690;
        b.get_mut("EURUSD").unwrap().1 = Some(fx);
        assert!(a.match_book(&b, now()));
        assert_eq!((a.positions.len(), a.history[0].gross), (1, 10000));
        assert_eq!(a.positions[0].order.t.symbol, "XAUUSD");
    }
    fn now() -> i64 {
        DateTime::parse_from_rfc3339("2026-12-23T21:59:58Z")
            .unwrap()
            .timestamp_millis()
    }
    fn quote(bid: i64) -> Quote {
        Quote {
            symbol: "XAUUSD".into(),
            bid,
            ask: bid + 10,
            at: now(),
            server_at: None,
            open: true,
            mode: "4".into(),
            until: None,
            reopens: None,
            high: None,
            low: None,
            change: None,
            fx: None,
            open_price: None,
            prev_close: None,
            last: None,
            change_amount: None,
            category: None,
            mark: None,
            index: None,
            funding_rate: None,
        }
    }
    fn ticket() -> Ticket {
        Ticket {
            symbol: "XAUUSD".into(),
            side: Side::Buy,
            size: 100,
            sl: None,
            tp: None,
            limit: None,
            stop: false,
        }
    }
    fn spec() -> Spec {
        Spec::baseline("XAUUSD")
    }
    #[test]
    fn ticker_preserves_exchange_precision_and_session() {
        let payload = json!({"timestamp":now(),"data":{"status":"open","trade_mode":"4","bid_price":"161.915","ask_price":"161.959","last_price":"161.930","today_open_price":"162.500","last_today_close_price":"163.900","price_change_amount":"-1.970","category_name":"Forex","exchange_rate":"0.00617429","highest_price":"162.111","lowest_price":"160.000","price_change":"-1.20","close_time":1798408740}});
        let q = Quote::parse("USDJPY", &payload, 3).unwrap();
        assert_eq!(
            (q.fx, q.bid, q.high, q.low, q.change, q.until, q.open_price, q.prev_close, q.last, q.change_amount, q.category.as_deref()),
            (
                Some(617429),
                161915,
                Some(162111),
                Some(160000),
                Some(-1.2),
                Some(1798408740000),
                Some(162500),
                Some(163900),
                Some(161930),
                Some(-1970),
                Some("Forex"),
            )
        );
        assert!(Quote::parse("USDJPY", &payload, 2).is_none());
    }
    #[test]
    fn gate_contract_and_exact_rate() {
        let v = json!({"symbol":"XAUUSD","commission":"6","contract_volume":"100","settlement_currency":"USD","min_order_volume":"0.01","max_order_volume":"10","step_order_volume":"0.01","price_precision":2,"price_sl_level":"50.000000","hedged_margin":"25.000000","buy_swap_cost_rate":"-61.51","sell_swap_cost_rate":"27.12","swap_cost_type":"1","swap_cost_3day":"3","trade_timezone":"GMT+2","leverage":"500","leverages":["100","500"]});
        let s = Spec::parse(&v, now()).unwrap();
        assert_eq!(
            (s.long, s.short, s.triple, s.offset, s.distance, s.max, s.fee),
            (-61510000, 27120000, 3, 2, 50, 1000, 6000000)
        );
        assert_eq!(fixed(&json!("1.00009"), 5), Some(100009));
        assert_eq!(fixed(&json!("1.001"), 2), None);
    }
    #[test]
    fn commission_and_spread_once_per_fill() {
        let mut a = Account::new();
        let q = quote(300000);
        a.place(ticket(), &spec(), &q, now()).unwrap();
        let t = a.totals(&spec(), Some(&q)).unwrap();
        assert_eq!(
            (t.balance, t.equity, t.used, t.free),
            (999400, 998400, 60002, 938398)
        );
        a.close(1, &quote(300100), &spec(), now()).unwrap();
        let t = a.totals(&spec(), None).unwrap();
        assert_eq!((t.realized, t.balance, t.used), (8400, 1008400, 0));
        assert!(a.close(1, &q, &spec(), now()).is_err());
    }
    #[test]
    fn break_even_retries_rollover_and_preserves_manual_protection() {
        for buy in [true, false] {
            let mut a = Account::new();
            let mut s = spec();
            s.short = s.long;
            let dir = if buy { 1 } else { -1 };
            let q = quote(300000);
            let mut t = ticket();
            if !buy {
                t.side = Side::Sell;
            }
            a.place(t, &s, &q, now()).unwrap();
            let before = a.positions[0].entry + dir * 6;
            let tp = before + dir * 2000;
            let far = quote(before + dir * 1000);
            a.modify(
                1,
                Some(before),
                Some(tp),
                None,
                &book(&s, Some(&far)),
                now(),
            )
            .unwrap();
            assert_eq!(a.positions[0].be_swap, Some(0));
            a.advance(&s, None, now() + 2000);
            let mut a: Account = serde_json::from_str(&serde_json::to_string(&a).unwrap()).unwrap();
            a.advance(&s, Some(&quote(before + dir * 100)), now() + 2000);
            assert_eq!(a.positions[0].order.t.sl, Some(before));
            assert!(a.advance(&s, Some(&far), now() + 2000));
            let after = before + dir * 185;
            assert_eq!(a.positions[0].order.t.sl, Some(after));
            assert_eq!(a.positions[0].order.t.tp, Some(tp));
            assert!(!a.advance(&s, Some(&far), now() + 2000));
            let stronger = before + dir * 500;
            a.modify(
                1,
                Some(stronger),
                Some(tp),
                None,
                &book(&s, Some(&far)),
                now() + 2000,
            )
            .unwrap();
            a.positions[0].swap -= 100;
            a.advance(&s, Some(&far), now() + 2000);
            assert_eq!(a.positions[0].order.t.sl, Some(stronger));
            a.positions[0].swap += 30000;
            a.advance(&s, Some(&far), now() + 2000);
            assert_eq!(a.positions[0].order.t.sl, Some(stronger));
            a.modify(1, None, Some(tp), None, &book(&s, Some(&far)), now() + 2000)
                .unwrap();
            assert_eq!(a.positions[0].be_swap, None);
        }
    }
    #[test]
    fn wednesday_rollover_once_with_weekend_and_restart() {
        let mut a = Account::new();
        let q = quote(300000);
        a.place(ticket(), &spec(), &q, now()).unwrap();
        a.place(
            Ticket {
                side: Side::Sell,
                ..ticket()
            },
            &spec(),
            &q,
            now(),
        )
        .unwrap();
        assert!(a.advance(&spec(), None, now() + 2000));
        assert_eq!((a.positions[0].swap, a.positions[1].swap), (-18453, 8136));
        let mut a: Account = serde_json::from_str(&serde_json::to_string(&a).unwrap()).unwrap();
        assert!(!a.advance(&spec(), None, now() + 2001));
        a.advance(&spec(), None, now() + 5 * DAY);
        assert_eq!(a.positions[0].swap, -30755);
        assert_eq!(a.positions[1].swap, 13560);
    }
    #[test]
    fn liquidation_at_exact_half_cancels_and_stops_after_largest_loss() {
        let mut a = Account {
            initial: 100000,
            leverage: 100.0,
            ..Account::new()
        };
        let q = quote(29990);
        a.place(ticket(), &spec(), &q, now()).unwrap();
        a.place(ticket(), &spec(), &quote(29790), now()).unwrap();
        a.place(
            Ticket {
                limit: Some(27000),
                ..ticket()
            },
            &spec(),
            &q,
            now(),
        )
        .unwrap();
        // balance 98800, used 59800; bid 29555 => equity 29800 (below half).
        let mut low = quote(29555);
        a.initial += 100;
        let t = a.totals(&spec(), Some(&low)).unwrap();
        assert_eq!(t.equity * 2, t.used);
        low.bid += 1;
        assert!(!a.advance(&spec(), Some(&low), now()));
        low.bid -= 1;
        assert!(a.advance(&spec(), Some(&low), now()));
        assert!(a.pending.is_empty());
        assert_eq!(a.history[0].reason, "liquidation");
        assert_eq!(a.history[0].p.order.id, 1);
        assert_eq!(a.positions.len(), 1);
    }
    #[test]
    fn blocked_quotes_sizes_stops_and_gaps() {
        let mut a = Account::new();
        let q = quote(300000);
        for t in [
            Ticket {
                size: 1001,
                ..ticket()
            },
            Ticket {
                tp: Some(300049),
                ..ticket()
            },
            Ticket {
                sl: Some(299951),
                ..ticket()
            },
            Ticket {
                limit: Some(300000),
                ..ticket()
            },
        ] {
            assert!(a.place(t, &spec(), &q, now()).is_err());
        }
        assert!(a.place(ticket(), &spec(), &q, now() + 5000).is_err());
        a.place(
            Ticket {
                limit: Some(299900),
                sl: Some(299800),
                ..ticket()
            },
            &spec(),
            &q,
            now(),
        )
        .unwrap();
        assert_eq!(a.totals(&spec(), None).unwrap().balance, 1000000);
        let mut gap = quote(299750);
        gap.open = false;
        assert!(!a.advance(&spec(), Some(&gap), now()));
        gap.open = true;
        a.advance(&spec(), Some(&gap), now());
        assert_eq!(a.history[0].reason, "SL");
        assert_eq!(a.history[0].exit, 299750);
        assert_eq!(a.history[0].p.entry, 299760);
    }

    #[test]
    fn equity_minimum_fee_fractional_leverage_and_percentage_swap() {
        let mut s = spec();
        s.contract = 1;
        s.percentage = true;
        s.long = -6000000;
        s.minimum_fee = 20;
        s.fee = 20000;
        s.leverages = vec![3.33];
        s.leverage = 3.33;
        s.triple = 5;
        let q = quote(35144);
        let mut a = Account::new();
        a.place(
            Ticket {
                size: 10,
                ..ticket()
            },
            &s,
            &q,
            now(),
        )
        .unwrap();
        assert_eq!(a.positions[0].fee, 20);
        assert_eq!(a.totals(&s, Some(&q)).unwrap().used, 1056);
        let mut b = Account::new();
        b.place(
            Ticket {
                size: 1000,
                ..ticket()
            },
            &s,
            &q,
            now(),
        )
        .unwrap();
        b.advance(&s, None, now() + 2000);
        assert_eq!(b.positions[0].swap, 0);
        b.advance(&s, Some(&q), now() + 2000);
        assert_eq!(b.positions[0].swap, -59); // Gate AAPL example
    }
    #[test]
    fn fx_and_different_contract_sizes_convert_to_cents() {
        let mut s = spec();
        s.digits = 3;
        s.contract = 100000;
        s.fx = 617429;
        s.currency = "JPY".into();
        let mut a = Account::new();
        a.place(ticket(), &s, &quote(161990), now()).unwrap();
        let t = a.totals(&s, Some(&quote(162100))).unwrap();
        assert_eq!((t.used, t.floating), (20005, 6174));
        a.close(1, &quote(162100), &s, now()).unwrap();
        assert_eq!(a.history[0].gross, 6174);
        s.contract = 5000;
        s.fx = FX;
        assert_eq!(s.cents(100, 1), 500);
    }

    #[test]
    fn mode_restrictions_allow_closing_and_sltp_edit_on_open_position() {
        let mut a = Account::new();
        let s = spec();
        let q = quote(300000);
        a.place(ticket(), &s, &q, now()).unwrap();

        // Mode 3 (CloseOnly): block new open, allow modifying SL/TP on existing buy, allow close.
        let mut close_only = q.clone();
        close_only.mode = "3".into();
        assert_eq!(a.place(ticket(), &s, &close_only, now()), Err("unavailable"));
        a.modify(
            1,
            Some(299900),
            Some(300200),
            None,
            &book(&s, Some(&close_only)),
            now(),
        )
        .unwrap();
        assert_eq!(a.positions[0].order.t.sl, Some(299900));

        // Mode 2 (ShortOnly): block new buy, still allow managing existing buy SL/TP and closing.
        let mut short_only = q.clone();
        short_only.mode = "2".into();
        assert_eq!(a.place(ticket(), &s, &short_only, now()), Err("unavailable"));
        a.modify(
            1,
            Some(299850),
            Some(300250),
            None,
            &book(&s, Some(&short_only)),
            now(),
        )
        .unwrap();
        a.close(1, &close_only, &s, now()).unwrap();
        assert!(a.positions.is_empty());

        // Mode 0 (Disabled): live() is false, blocks open, modify, and close.
        let mut disabled = q.clone();
        disabled.mode = "0".into();
        assert!(!disabled.live(now()));
        assert_eq!(a.place(ticket(), &s, &disabled, now()), Err("unavailable"));
    }

    #[test]
    fn hedged_margin_and_xau_1000x_caps_and_stale_boundaries() {
        let s = spec(); // XAUUSD hedge = 2500 (25%)
        let q = quote(300000);
        let mut a = Account {
            leverage: 500.0,
            ..Account::new()
        };
        a.place(ticket(), &s, &q, now()).unwrap(); // 1 lot buy @ 3000.10 -> margin 60002 cents
        a.place(
            Ticket {
                side: Side::Sell,
                ..ticket()
            },
            &s,
            &q,
            now(),
        )
        .unwrap(); // 1 lot sell @ 3000.00 -> matched 1 lot, 25% of avg entry
        let t = a.totals(&s, Some(&q)).unwrap();
        assert_eq!(t.used, 15001);

        // XAUUSD at 1:1000 uses the elevated per-symbol demo max (100 lots) instead of the 0.10/0.50 cap.
        let mut demo_xau = s.clone();
        demo_xau.max = demo_xau.demo_max();
        assert_eq!(demo_xau.max, 10_000);
        let mut hi = Account {
            initial: 100_000_000, // $1,000,000
            leverage: 1000.0,
            ..Account::new()
        };
        hi.place(Ticket { size: 100, ..ticket() }, &demo_xau, &q, now())
            .unwrap();
        hi.place(Ticket { size: 1_000, ..ticket() }, &demo_xau, &q, now())
            .unwrap();
        hi.place(Ticket { size: 10_000, ..ticket() }, &demo_xau, &q, now())
            .unwrap();
        assert_eq!(
            hi.place(Ticket { size: 10_001, ..ticket() }, &demo_xau, &q, now()),
            Err("size")
        );

        // Stale boundary: age == 5000ms or future skew == -2001ms must fail live().
        assert!(q.live(now() + 4999));
        assert!(!q.live(now() + 5000));
        assert!(q.live(now() - 2000));
        assert!(!q.live(now() - 2001));
    }

    #[test]
    fn cfd_crypto_quote_stays_live_when_last_update_ts_lags_server_timestamp() {
        let ts = now();
        let payload = json!({
            "timestamp": ts,
            "data": {
                "status": "open",
                "trade_mode": "4",
                "bid_price": "49036.0",
                "ask_price": "49045.9",
                "last_price": "49030.4",
                "last_update_ts": ts - 16_923,
                "category_name": "Crypto",
                "close_time": (ts / 1000) + 3600
            }
        });
        let q = Quote::parse("BTCUSD", &payload, 1).unwrap();
        assert_eq!(q.at, ts - 16_923);
        assert_eq!(q.server_at, Some(ts));
        assert!(q.live(ts));
        assert!(q.live(ts + 4999));
        assert!(!q.live(ts + 5000));

        let mut suspended = payload.clone();
        suspended["data"]["trade_mode"] = json!("0");
        assert!(!Quote::parse("BTCUSD", &suspended, 1).unwrap().live(ts));

        let mut closed = payload.clone();
        closed["data"]["status"] = json!("closed");
        assert!(!Quote::parse("BTCUSD", &closed, 1).unwrap().live(ts));
    }

    #[test]
    fn demo_max_scales_across_symbol_classes_and_aligns_to_step() {
        let mut xau = spec();
        assert_eq!(xau.demo_max(), 10_000); // 100 lots
        xau.max = 25_000;
        assert_eq!(xau.demo_max(), 25_000); // never lowers a higher raw cap

        let eur = Spec::baseline("EURUSD");
        assert_eq!(eur.demo_max(), 20_000); // 200 lots

        let xag = Spec {
            symbol: "XAGUSD".into(),
            contract: 5_000,
            ..spec()
        };
        assert_eq!(xag.demo_max(), 10_000); // 100 lots

        let btc = Spec {
            symbol: "BTCUSD".into(),
            contract: 1,
            ..spec()
        };
        assert_eq!(btc.demo_max(), 10_000); // 100 lots

        let eth = Spec {
            symbol: "ETHUSD".into(),
            contract: 1,
            ..spec()
        };
        assert_eq!(eth.demo_max(), 50_000); // 500 lots

        let oil = Spec {
            symbol: "USOIL".into(),
            contract: 1_000,
            ..spec()
        };
        assert_eq!(oil.demo_max(), 50_000); // 500 lots

        let idx = Spec {
            symbol: "NAS100".into(),
            contract: 1,
            ..spec()
        };
        assert_eq!(idx.demo_max(), 100_000); // 1000 lots

        let stepped = Spec {
            symbol: "XAUUSD".into(),
            min: 10,
            step: 30,
            max: 1_000,
            ..spec()
        };
        assert_eq!(stepped.demo_max(), 10_000); // 10 + 333 * 30 = 10_000
        let odd_step = Spec {
            symbol: "XAUUSD".into(),
            min: 10,
            step: 25,
            max: 1_000,
            ..spec()
        };
        assert_eq!(odd_step.demo_max(), 9_985); // 10 + 399 * 25 = 9_985
        assert_eq!((odd_step.demo_max() - odd_step.min) % odd_step.step, 0);
    }

    #[test]
    fn negative_balance_gap_loss_and_missing_other_quote_and_zero_leverage() {
        let s = spec();
        let mut b = book(&s, Some(&quote(300000)));
        let mut fx = quote(110000);
        fx.symbol = "EURUSD".into();
        b.insert(fx.symbol.clone(), (Spec::baseline("EURUSD"), Some(fx)));

        let mut a = Account {
            initial: 100000,
            leverage: 500.0,
            ..Account::new()
        };
        a.submit(ticket(), &b, now()).unwrap();
        // Drop EURUSD quote; opening XAUUSD must return "unavailable", not "margin".
        b.get_mut("EURUSD").unwrap().1 = None;
        a.submit(
            Ticket {
                symbol: "EURUSD".into(),
                ..ticket()
            },
            &book(&Spec::baseline("EURUSD"), Some(&quote(110000))),
            now(),
        )
        .ok();
        let mut missing_book = book(&s, Some(&quote(300000)));
        let mut eur_only = Account::new();
        eur_only
            .place(
                Ticket {
                    symbol: "EURUSD".into(),
                    ..ticket()
                },
                &Spec::baseline("EURUSD"),
                &Quote {
                    symbol: "EURUSD".into(),
                    ..quote(110000)
                },
                now(),
            )
            .unwrap();
        missing_book.insert("EURUSD".into(), (Spec::baseline("EURUSD"), None));
        assert_eq!(eur_only.submit(ticket(), &missing_book, now()), Err("unavailable"));

        // Corrupt 0.0 leverage in settings must return None instead of panicking.
        let mut corrupt = Account::new();
        corrupt.place(ticket(), &s, &quote(300000), now()).unwrap();
        corrupt.settings.insert("XAUUSD".into(), 0.0);
        assert!(corrupt.portfolio(&book(&s, Some(&quote(300000)))).is_none());

        // Huge gap loss pushes balance negative; manual close still succeeds.
        let mut gapped = Account {
            initial: 100000,
            leverage: 500.0,
            ..Account::new()
        };
        gapped.place(ticket(), &s, &quote(300000), now()).unwrap();
        let crash = quote(280000);
        let t = gapped.totals(&s, Some(&crash)).unwrap();
        assert!(t.equity < 0);
        gapped.close(1, &crash, &s, now()).unwrap();
        assert!(gapped.totals(&s, None).unwrap().balance < 0);
    }

    #[test]
    fn set_balance_and_clear_history_preserve_accounting() {
        let s = spec();
        let q_open = quote(300000);
        let q_win = quote(301000);
        let b_open = book(&s, Some(&q_open));
        let b_win = book(&s, Some(&q_win));
        let mut a = Account::new();
        assert_eq!(a.initial, 1_000_000);

        // Set balance directly on empty account
        a.set_balance(500_000, &b_open).unwrap();
        assert_eq!(a.totals(&s, None).unwrap().balance, 500_000);

        // Open and close a profitable trade (realized = gross - fee)
        a.place(ticket(), &s, &q_open, now()).unwrap();
        let fee = a.positions[0].fee;
        a.close(1, &q_win, &s, now()).unwrap();
        let before = a.totals(&s, None).unwrap();
        let realized = before.realized;
        assert!(realized > 0);
        assert_eq!(before.balance, 500_000 + realized);

        // Clear history while keeping balance folds realized PnL into initial
        a.clear_history(true, &b_win).unwrap();
        assert!(a.history.is_empty());
        let after_keep = a.totals(&s, None).unwrap();
        assert_eq!(after_keep.realized, 0);
        assert_eq!(after_keep.balance, before.balance);
        assert_eq!(a.initial, 500_000 + realized);

        // Open a position, realize another trade, then set exact balance accounting for open fee
        a.place(ticket(), &s, &q_open, now()).unwrap();
        a.close(2, &q_win, &s, now()).unwrap();
        a.place(ticket(), &s, &q_open, now()).unwrap();
        a.set_balance(250_000, &b_open).unwrap();
        assert_eq!(a.totals(&s, Some(&q_open)).unwrap().balance, 250_000);

        // Cannot lower balance so far that free margin turns negative on open position
        assert_eq!(a.set_balance(1, &b_open), Err("margin"));
        assert_eq!(a.totals(&s, Some(&q_open)).unwrap().balance, 250_000);

        // Clear history without keeping balance reverts to initial (minus open fee)
        let mut b = Account::new();
        b.place(ticket(), &s, &q_open, now()).unwrap();
        b.close(1, &q_win, &s, now()).unwrap();
        let prev_initial = b.initial;
        b.clear_history(false, &b_win).unwrap();
        assert!(b.history.is_empty());
        assert_eq!(b.totals(&s, None).unwrap().balance, prev_initial);
        assert!(fee >= 0);
    }

    #[test]
    fn partial_close_prorates_fee_and_swap_and_bulk_actions_work() {
        let s = spec();
        let q_open = quote(300000);
        let q_tp = quote(301000);
        let mut a = Account::new();
        let big_ticket = Ticket {
            size: 10,
            ..ticket()
        };
        a.place(big_ticket, &s, &q_open, now()).unwrap();
        a.positions[0].swap = -30;
        let orig_fee = a.positions[0].fee;
        let orig_swap = a.positions[0].swap;

        // Invalid partial sizes rejected cleanly
        assert_eq!(a.partial_close(1, 0, &q_tp, &s, now()), Err("size"));
        assert_eq!(a.partial_close(1, 10, &q_tp, &s, now()), Err("size"));
        assert_eq!(a.partial_close(1, 11, &q_tp, &s, now()), Err("size"));

        // Close 3 of 10 hundredths of a lot
        a.partial_close(1, 3, &q_tp, &s, now()).unwrap();
        assert_eq!(a.positions.len(), 1);
        assert_eq!(a.positions[0].order.t.size, 7);
        assert_eq!(a.history.len(), 1);
        assert_eq!(a.history[0].reason, "partial");
        assert_eq!(a.history[0].p.order.t.size, 3);
        assert_eq!(a.history[0].p.fee + a.positions[0].fee, orig_fee);
        assert_eq!(a.history[0].p.swap + a.positions[0].swap, orig_swap);

        // Place another position and a pending order, test cancel_all + close_all
        a.place(ticket(), &s, &q_open, now()).unwrap();
        a.place(
            Ticket {
                limit: Some(295000),
                ..ticket()
            },
            &s,
            &q_open,
            now(),
        )
        .unwrap();
        assert_eq!(a.pending.len(), 1);
        assert_eq!(a.cancel_all(), 1);
        assert!(a.pending.is_empty());

        let b = book(&s, Some(&q_tp));
        assert_eq!(a.close_all(&b, now()).unwrap(), 2);
        assert!(a.positions.is_empty());
        assert_eq!(a.close_all(&b, now()), Err("unavailable"));
    }
}
