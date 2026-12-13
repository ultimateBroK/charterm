use crate::db::candle_db::CandleBar;
use crate::mt5::counterfactual::parse_trade_date_ms;
use chrono::{Datelike, TimeZone, Timelike, Utc};
use flate2::write::ZlibEncoder;
use flate2::Compression;
use std::io::Write;

pub const CHART_WIDTH: usize = 1600;
pub const CHART_HEIGHT: usize = 900;

#[derive(Debug, Clone, Default, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PositionChartLevels {
    #[serde(rename = "type")]
    pub trade_type: String,
    pub open_price: f64,
    pub sl: f64,
    pub tp: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub current_price: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub volume: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ticket: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub profit: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub open_time: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub close_time: Option<String>,
    #[serde(default)]
    pub is_closed: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub comment: Option<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub positions: Vec<PositionChartLevels>,
}

#[derive(Debug, Clone)]
pub struct PositionChartSvgOptions<'a> {
    pub bars: &'a [CandleBar],
    pub symbol: String,
    pub position: PositionChartLevels,
    pub language: String,
    pub timeframe_label: Option<String>,
    pub source_note: Option<String>,
    pub max_bars: usize,
}

#[derive(Debug, Clone, Copy)]
struct Rgba {
    r: u8,
    g: u8,
    b: u8,
    a: u8,
}

impl Rgba {
    const BLACK: Self = Self { r: 0, g: 0, b: 0, a: 255 };
    const WHITE: Self = Self { r: 255, g: 255, b: 255, a: 255 };
    const UP: Self = Self { r: 0, g: 200, b: 150, a: 255 };
    const DOWN: Self = Self { r: 244, g: 63, b: 94, a: 255 };
    const ENTRY: Self = Self { r: 96, g: 165, b: 250, a: 255 };
    const NOW: Self = Self { r: 245, g: 158, b: 11, a: 255 };
    const AXIS: Self = Self { r: 113, g: 113, b: 122, a: 255 };
    const MUTED: Self = Self { r: 156, g: 163, b: 175, a: 255 };
    const FOOTER: Self = Self { r: 82, g: 82, b: 91, a: 255 };
    const CARD_BG: Self = Self { r: 9, g: 9, b: 11, a: 255 };
    const BORDER: Self = Self { r: 31, g: 41, b: 55, a: 255 };
    const GRID: Self = Self { r: 20, g: 20, b: 20, a: 255 };
    const GRID_ZERO: Self = Self { r: 75, g: 85, b: 99, a: 255 };
    const SKY: Self = Self { r: 56, g: 189, b: 248, a: 255 };

    fn with_alpha(self, a: u8) -> Self {
        Self { a, ..self }
    }
}

fn esc_xml(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

pub fn infer_price_digits(price: f64, fallback: usize) -> usize {
    if !price.is_finite() || price <= 0.0 {
        return fallback;
    }
    let s = format!("{price}");
    match s.find('.') {
        Some(dot) => {
            let digits = s.len().saturating_sub(dot + 1);
            if digits == 0 {
                fallback
            } else {
                digits.min(6)
            }
        }
        None => fallback,
    }
}

fn fmt_price(price: f64, digits: usize) -> String {
    if !price.is_finite() {
        return "0.00".to_string();
    }
    format!("{:.*}", digits, price)
}

fn fold_vietnamese_ascii(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        let mapped = match ch {
            'à' | 'á' | 'ả' | 'ã' | 'ạ' | 'ă' | 'ằ' | 'ắ' | 'ẳ' | 'ẵ' | 'ặ' | 'â' | 'ầ'
            | 'ấ' | 'ẩ' | 'ẫ' | 'ậ' => 'a',
            'À' | 'Á' | 'Ả' | 'Ã' | 'Ạ' | 'Ă' | 'Ằ' | 'Ắ' | 'Ẳ' | 'Ẵ' | 'Ặ' | 'Â' | 'Ầ'
            | 'Ấ' | 'Ẩ' | 'Ẫ' | 'Ậ' => 'A',
            'è' | 'é' | 'ẻ' | 'ẽ' | 'ẹ' | 'ê' | 'ề' | 'ế' | 'ể' | 'ễ' | 'ệ' => 'e',
            'È' | 'É' | 'Ẻ' | 'Ẽ' | 'Ẹ' | 'Ê' | 'Ề' | 'Ế' | 'Ể' | 'Ễ' | 'Ệ' => 'E',
            'ì' | 'í' | 'ỉ' | 'ĩ' | 'ị' => 'i',
            'Ì' | 'Í' | 'Ỉ' | 'Ĩ' | 'Ị' => 'I',
            'ò' | 'ó' | 'ỏ' | 'õ' | 'ọ' | 'ô' | 'ồ' | 'ố' | 'ổ' | 'ỗ' | 'ộ' | 'ơ' | 'ờ'
            | 'ớ' | 'ở' | 'ỡ' | 'ợ' => 'o',
            'Ò' | 'Ó' | 'Ỏ' | 'Õ' | 'Ọ' | 'Ô' | 'Ồ' | 'Ố' | 'Ổ' | 'Ỗ' | 'Ộ' | 'Ơ' | 'Ờ'
            | 'Ớ' | 'Ở' | 'Ỡ' | 'Ợ' => 'O',
            'ù' | 'ú' | 'ủ' | 'ũ' | 'ụ' | 'ư' | 'ừ' | 'ứ' | 'ử' | 'ữ' | 'ự' => 'u',
            'Ù' | 'Ú' | 'Ủ' | 'Ũ' | 'Ụ' | 'Ư' | 'Ừ' | 'Ứ' | 'Ử' | 'Ữ' | 'Ự' => 'U',
            'ỳ' | 'ý' | 'ỷ' | 'ỹ' | 'ỵ' => 'y',
            'Ỳ' | 'Ý' | 'Ỷ' | 'Ỹ' | 'Ỵ' => 'Y',
            'đ' => 'd',
            'Đ' => 'D',
            '·' | '•' => '.',
            '▲' => '^',
            '▼' => 'v',
            '✕' | '×' => 'X',
            c if c.is_ascii() => c,
            _ => ' ',
        };
        out.push(mapped);
    }
    out
}

pub fn parse_mt5_open_time_for_chart(
    raw: &str,
    bars: Option<&[CandleBar]>,
    open_price: Option<f64>,
) -> Option<i64> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }

    if let Some((date_part, rest)) = trimmed.split_once([' ', 'T', ',']) {
        let dmy_sep: Vec<&str> = date_part.split(['/', '.', '-']).collect();
        if dmy_sep.len() == 3 && dmy_sep[2].len() == 4 {
            if let (Ok(d), Ok(m), Ok(y)) = (
                dmy_sep[0].parse::<u32>(),
                dmy_sep[1].parse::<u32>(),
                dmy_sep[2].parse::<i32>(),
            ) {
                let time_token = rest.trim_start_matches([' ', ',', 'T']).split(' ').next().unwrap_or("");
                let hms: Vec<&str> = time_token.split(':').collect();
                if hms.len() >= 3 {
                    if let (Ok(hh), Ok(mm), Ok(ss)) = (
                        hms[0].parse::<u32>(),
                        hms[1].parse::<u32>(),
                        hms[2].chars().take_while(|c| c.is_ascii_digit()).collect::<String>().parse::<u32>(),
                    ) {
                        if let Some(ndt) = chrono::NaiveDate::from_ymd_opt(y, m, d)
                            .and_then(|dt| dt.and_hms_opt(hh, mm, ss))
                        {
                            let mut off_hours = 7_i64;
                            if let Some(idx) = trimmed.to_ascii_uppercase().find("UTC") {
                                let after = &trimmed[idx + 3..];
                                let signed: String = after
                                    .chars()
                                    .take_while(|c| *c == '+' || *c == '-' || c.is_ascii_digit())
                                    .collect();
                                if let Ok(v) = signed.parse::<i64>() {
                                    off_hours = v;
                                }
                            }
                            return Some(Utc.from_utc_datetime(&ndt).timestamp_millis() - off_hours * 3_600_000);
                        }
                    }
                }
            }
        }
    }

    let direct = parse_trade_date_ms(trimmed, None);
    if direct <= 0 {
        return None;
    }

    if let Some(candles) = bars.filter(|b| !b.is_empty()) {
        if !trimmed.contains('Z') && !trimmed.contains('+') && trimmed.len() >= 19 {
            let norm = trimmed.replace('.', "-").replace('T', " ");
            if let Ok(ndt) = chrono::NaiveDateTime::parse_from_str(norm.get(..19).unwrap_or(&norm), "%Y-%m-%d %H:%M:%S") {
                let naive_utc = Utc.from_utc_datetime(&ndt).timestamp_millis();
                let min_ts = candles.first().map(|b| b.timestamp).unwrap_or(0);
                let max_ts = candles.last().map(|b| b.timestamp).unwrap_or(0) + 3_600_000;
                let step = if candles.len() > 1 {
                    (candles[1].timestamp - candles[0].timestamp).max(60_000)
                } else {
                    1_800_000
                };
                if let Some(op) = open_price.filter(|p| p.is_finite() && *p > 0.0) {
                    let tol = (op * 0.002).max(0.5);
                    for off_h in [2_i64, 3, 0, 7, 1, -5] {
                        let cand = naive_utc - off_h * 3_600_000;
                        if cand >= min_ts - step && cand <= max_ts {
                            if let Some(hit) = candles.iter().enumerate().find(|(idx, b)| {
                                let next_ts = candles.get(idx + 1).map(|nb| nb.timestamp).unwrap_or(b.timestamp + step);
                                cand >= b.timestamp && cand < next_ts
                            }) {
                                if op >= hit.1.low - tol && op <= hit.1.high + tol {
                                    return Some(cand);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    Some(direct)
}

pub fn find_entry_bar_index(bars: &[CandleBar], pos: &PositionChartLevels) -> usize {
    let n = bars.len();
    if n == 0 {
        return 0;
    }
    if let Some(ref open_time) = pos.open_time {
        if let Some(entry_ts) = parse_mt5_open_time_for_chart(open_time, Some(bars), Some(pos.open_price)) {
            if entry_ts <= bars[0].timestamp {
                return 0;
            }
            if entry_ts >= bars[n - 1].timestamp {
                return n - 1;
            }
            for i in 0..(n - 1) {
                if entry_ts >= bars[i].timestamp && entry_ts < bars[i + 1].timestamp {
                    return i;
                }
            }
            let mut best = 0;
            let mut min_diff = (bars[0].timestamp - entry_ts).abs();
            for (i, b) in bars.iter().enumerate().skip(1) {
                let d = (b.timestamp - entry_ts).abs();
                if d < min_diff {
                    min_diff = d;
                    best = i;
                }
            }
            return best;
        }
    }
    if pos.open_price > 0.0 {
        for (i, b) in bars.iter().enumerate().rev() {
            if pos.open_price >= b.low && pos.open_price <= b.high {
                return i;
            }
        }
        let mut best = n.saturating_sub(25);
        let mut min_diff = f64::INFINITY;
        for (i, b) in bars.iter().enumerate() {
            let d = (b.close - pos.open_price).abs();
            if d < min_diff {
                min_diff = d;
                best = i;
            }
        }
        return best;
    }
    n.saturating_sub(25)
}

pub fn compute_chart_range(
    bars: &[CandleBar],
    pos: &PositionChartLevels,
    padding_ratio: f64,
) -> (f64, f64) {
    let mut min = f64::INFINITY;
    let mut max = f64::NEG_INFINITY;
    for b in bars {
        if b.low.is_finite() && b.low < min {
            min = b.low;
        }
        if b.high.is_finite() && b.high > max {
            max = b.high;
        }
    }
    let has_bars = min.is_finite() && max.is_finite() && min <= max;
    let bars_min = min;
    let bars_max = max;

    let mut raw_levels = vec![
        Some(pos.open_price),
        Some(pos.sl),
        Some(pos.tp),
        pos.current_price,
    ];
    for p in &pos.positions {
        raw_levels.push(Some(p.open_price));
        raw_levels.push(Some(p.sl));
        raw_levels.push(Some(p.tp));
        raw_levels.push(p.current_price);
    }

    for v in raw_levels.into_iter().flatten() {
        if !v.is_finite() || v <= 0.0 {
            continue;
        }
        if has_bars && (v < bars_min * 0.2 || v > bars_max * 5.0) {
            continue;
        }
        if v < min {
            min = v;
        }
        if v > max {
            max = v;
        }
    }

    if !min.is_finite() || !max.is_finite() {
        return (0.0, 1.0);
    }
    if (max - min) < 1e-9 {
        let pad = (max.abs() * 0.001).max(1.0);
        min -= pad;
        max += pad;
    }
    let pad = (max - min) * padding_ratio;
    (min - pad, max + pad)
}

struct PreparedLevel {
    color_hex: &'static str,
    color_rgba: Rgba,
    dashed: bool,
    start_x: f64,
    label_str: String,
    raw_y: f64,
    label_y: f64,
}

struct PreparedPlot<'a> {
    bars: &'a [CandleBar],
    sub_positions: Vec<PositionChartLevels>,
    is_multi: bool,
    is_hedge: bool,
    is_buy: bool,
    is_closed: bool,
    digits: usize,
    display_entry: f64,
    total_volume: f64,
    effective_pnl: f64,
    range_min: f64,
    range_max: f64,
    pad_l: f64,
    plot_x0: f64,
    plot_x1: f64,
    plot_y0: f64,
    plot_y1: f64,
    plot_w: f64,
    plot_h: f64,
    label_col_x: f64,
    line_end_x: f64,
    levels: Vec<PreparedLevel>,
}

impl<'a> PreparedPlot<'a> {
    fn from_options(opts: &'a PositionChartSvgOptions<'a>) -> Self {
        let max_bars = if opts.max_bars == 0 { 110 } else { opts.max_bars };
        let bars = if opts.bars.len() > max_bars {
            &opts.bars[opts.bars.len() - max_bars..]
        } else {
            opts.bars
        };
        let n = bars.len();
        let sub_positions = if !opts.position.positions.is_empty() {
            opts.position.positions.clone()
        } else {
            vec![opts.position.clone()]
        };
        let is_multi = sub_positions.len() > 1;
        let buy_cnt = sub_positions.iter().filter(|p| p.trade_type.eq_ignore_ascii_case("BUY")).count();
        let sell_cnt = sub_positions.iter().filter(|p| p.trade_type.eq_ignore_ascii_case("SELL")).count();
        let is_hedge = buy_cnt > 0 && sell_cnt > 0;
        let is_buy = !is_hedge && buy_cnt > 0;
        let src_note = opts.source_note.as_deref().unwrap_or("");
        let is_closed = opts.position.is_closed || src_note.contains("Closed") || src_note.contains("chốt");

        let pad_l = 160.0_f64;
        let pad_r = 48.0_f64;
        let label_zone = 340.0_f64;
        let pad_top = 148.0_f64;
        let pad_bottom = 64.0_f64;
        let plot_x0 = pad_l;
        let plot_x1 = CHART_WIDTH as f64 - pad_r;
        let candle_x1 = plot_x1 - label_zone;
        let plot_y0 = pad_top;
        let plot_y1 = CHART_HEIGHT as f64 - pad_bottom;
        let plot_w = candle_x1 - plot_x0;
        let plot_h = plot_y1 - plot_y0;

        let (range_min, range_max) = compute_chart_range(bars, &opts.position, 0.04);
        let fallback_price = if opts.position.open_price > 0.0 {
            opts.position.open_price
        } else {
            bars.last().map(|b| b.close).unwrap_or(1.0)
        };
        let digits = infer_price_digits(fallback_price, 2);

        let x_at = |i: usize| -> f64 {
            if n <= 1 {
                plot_x0 + plot_w / 2.0
            } else {
                plot_x0 + (i as f64 / (n - 1) as f64) * plot_w
            }
        };
        let y_at = |price: f64| -> f64 {
            let span = (range_max - range_min).max(1e-9);
            let t = (price - range_min) / span;
            plot_y1 - t * plot_h
        };

        let total_volume: f64 = sub_positions.iter().map(|p| p.volume.unwrap_or(0.0)).sum();
        let total_profit: f64 = sub_positions.iter().map(|p| p.profit.unwrap_or(0.0)).sum();
        let vol_for_avg: f64 = sub_positions
            .iter()
            .filter(|p| p.open_price > 0.0)
            .map(|p| p.volume.unwrap_or(0.0))
            .sum();
        let display_entry = if vol_for_avg > 0.0 {
            sub_positions
                .iter()
                .filter(|p| p.open_price > 0.0)
                .map(|p| p.open_price * p.volume.unwrap_or(0.0))
                .sum::<f64>()
                / vol_for_avg
        } else {
            opts.position.open_price
        };
        let effective_pnl = if !is_multi {
            opts.position.profit.unwrap_or(0.0)
        } else {
            total_profit
        };

        let mut earliest_entry_x = candle_x1;
        if n > 0 {
            for sp in &sub_positions {
                if sp.open_price > 0.0 && sp.open_price >= range_min && sp.open_price <= range_max {
                    let sx = x_at(find_entry_bar_index(bars, sp));
                    if sx < earliest_entry_x {
                        earliest_entry_x = sx;
                    }
                }
            }
        }
        if earliest_entry_x >= plot_x1 {
            earliest_entry_x = candle_x1 - 50.0;
        }
        let last_bar_x = if n > 0 { x_at(n - 1) } else { candle_x1 };

        type RawLevelTuple = (&'static str, f64, &'static str, Rgba, bool, Option<String>, f64);
        let mut raw_levels: Vec<RawLevelTuple> = Vec::new();
        if is_multi {
            raw_levels.push((
                "ENTRY",
                display_entry,
                "#60a5fa",
                Rgba::ENTRY,
                true,
                Some(format!("AVG ({})", sub_positions.len())),
                earliest_entry_x,
            ));
        } else if opts.position.open_price > 0.0
            && opts.position.open_price >= range_min
            && opts.position.open_price <= range_max
        {
            let sx = if n > 0 { x_at(find_entry_bar_index(bars, &opts.position)) } else { earliest_entry_x };
            raw_levels.push(("ENTRY", opts.position.open_price, "#60a5fa", Rgba::ENTRY, true, None, sx));
        }

        let valid_tps: Vec<f64> = sub_positions
            .iter()
            .map(|p| p.tp)
            .filter(|v| *v > 0.0 && *v >= range_min && *v <= range_max)
            .collect();
        if !valid_tps.is_empty() {
            let avg_tp = valid_tps.iter().sum::<f64>() / valid_tps.len() as f64;
            raw_levels.push(("TP", avg_tp, "#00c896", Rgba::UP, true, None, earliest_entry_x));
        }

        let eff_cur = opts
            .position
            .current_price
            .or_else(|| sub_positions.iter().find_map(|p| p.current_price.filter(|v| *v > 0.0)));
        if let Some(cp) = eff_cur.filter(|v| *v > 0.0 && *v >= range_min && *v <= range_max) {
            let k = if is_closed { "CLOSE" } else { "NOW" };
            let mut sx = last_bar_x;
            if is_closed {
                if let Some(ct) = opts.position.close_time.as_ref().or_else(|| sub_positions.first().and_then(|p| p.close_time.as_ref())) {
                    let mut tmp = opts.position.clone();
                    tmp.open_time = Some(ct.clone());
                    tmp.open_price = cp;
                    if n > 0 {
                        sx = x_at(find_entry_bar_index(bars, &tmp));
                    }
                }
            }
            raw_levels.push((k, cp, "#f59e0b", Rgba::NOW, false, None, sx));
        }

        let valid_sls: Vec<f64> = sub_positions
            .iter()
            .map(|p| p.sl)
            .filter(|v| *v > 0.0 && *v >= range_min && *v <= range_max)
            .collect();
        if !valid_sls.is_empty() {
            let avg_sl = valid_sls.iter().sum::<f64>() / valid_sls.len() as f64;
            raw_levels.push(("SL", avg_sl, "#f43f5e", Rgba::DOWN, true, None, earliest_entry_x));
        }

        let mut levels: Vec<PreparedLevel> = raw_levels
            .into_iter()
            .map(|(key, price, color_hex, color_rgba, dashed, tag, start_x)| {
                let raw_y = y_at(price);
                let tag_part = tag.as_ref().map(|t| format!(" {t}")).unwrap_or_default();
                let label_str = format!("{key}{tag_part} {}", fmt_price(price, digits));
                PreparedLevel {
                    color_hex,
                    color_rgba,
                    dashed,
                    start_x,
                    label_str,
                    raw_y,
                    label_y: raw_y,
                }
            })
            .collect();

        levels.sort_by(|a, b| a.raw_y.partial_cmp(&b.raw_y).unwrap_or(std::cmp::Ordering::Equal));
        for i in 1..levels.len() {
            if levels[i].label_y < levels[i - 1].label_y + 28.0 {
                levels[i].label_y = levels[i - 1].label_y + 28.0;
            }
        }
        let max_len = levels.iter().map(|l| l.label_str.len()).max().unwrap_or(12).max(12);
        let est_w = max_len as f64 * 13.5 + 16.0;
        let label_col_x = (plot_x1 - est_w).min(1370.0);
        let line_end_x = label_col_x - 20.0;
        for l in &mut levels {
            l.label_y = l.label_y.clamp(plot_y0 + 10.0, plot_y1 - 10.0);
        }

        Self {
            bars,
            sub_positions,
            is_multi,
            is_hedge,
            is_buy,
            is_closed,
            digits,
            display_entry,
            total_volume,
            effective_pnl,
            range_min,
            range_max,
            pad_l,
            plot_x0,
            plot_x1,
            plot_y0,
            plot_y1,
            plot_w,
            plot_h,
            label_col_x,
            line_end_x,
            levels,
        }
    }

    fn x_at(&self, i: usize) -> f64 {
        let n = self.bars.len();
        if n <= 1 {
            self.plot_x0 + self.plot_w / 2.0
        } else {
            self.plot_x0 + (i as f64 / (n - 1) as f64) * self.plot_w
        }
    }

    fn y_at(&self, price: f64) -> f64 {
        let span = (self.range_max - self.range_min).max(1e-9);
        let t = (price - self.range_min) / span;
        self.plot_y1 - t * self.plot_h
    }
}

pub fn build_position_chart_svg(opts: &PositionChartSvgOptions<'_>) -> String {
    let p = PreparedPlot::from_options(opts);
    let is_vi = opts.language.eq_ignore_ascii_case("vi");
    let font = "'JetBrains Mono', ui-monospace, 'DejaVu Sans Mono', monospace";
    let mut parts: Vec<String> = Vec::with_capacity(256);
    parts.push(format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{CHART_WIDTH}\" height=\"{CHART_HEIGHT}\" viewBox=\"0 0 {CHART_WIDTH} {CHART_HEIGHT}\" style=\"width: 100%; height: 100%; display: block;\" preserveAspectRatio=\"xMidYMid meet\">"
    ));
    parts.push(format!("<rect x=\"0\" y=\"0\" width=\"{CHART_WIDTH}\" height=\"{CHART_HEIGHT}\" fill=\"#000000\"/>"));

    let badge_color = if p.is_hedge {
        "#f59e0b"
    } else if p.is_buy {
        "#00c896"
    } else {
        "#f43f5e"
    };
    let badge_text = if p.is_hedge {
        "HEDGE"
    } else if p.is_buy {
        "LONG"
    } else {
        "SHORT"
    };
    let badge_fg = if p.is_hedge || p.is_buy { "#000000" } else { "#ffffff" };
    let title = if p.is_closed {
        if is_vi { "VỊ THẾ ĐÃ ĐÓNG" } else { "CLOSED POSITION" }
    } else if is_vi {
        "VỊ THẾ MỞ"
    } else if p.is_multi {
        "OPEN POSITIONS"
    } else {
        "OPEN POSITION"
    };
    let tf = opts
        .timeframe_label
        .as_deref()
        .filter(|s| !s.is_empty())
        .map(|s| format!(" · {s}"))
        .unwrap_or_default();

    let esc_sym = esc_xml(&opts.symbol);
    parts.push(format!(
        "<text x=\"{}\" y=\"66\" font-family=\"{font}\" font-size=\"44\" font-weight=\"bold\" fill=\"#ffffff\">{esc_sym}</text>",
        p.pad_l
    ));
    let badge_x = p.pad_l + (esc_sym.len() as f64 * 26.0) + 20.0;
    let badge_w = (badge_text.len() as f64 * 13.0) + 30.0;
    parts.push(format!(
        "<rect x=\"{badge_x}\" y=\"36\" width=\"{badge_w}\" height=\"35\" rx=\"6\" fill=\"{badge_color}\"/>"
    ));
    parts.push(format!(
        "<text x=\"{:.1}\" y=\"60\" text-anchor=\"middle\" font-family=\"{font}\" font-size=\"20\" font-weight=\"bold\" fill=\"{badge_fg}\">{badge_text}</text>",
        badge_x + badge_w / 2.0
    ));

    let mut meta_bits = Vec::new();
    if !p.is_multi {
        if let Some(vol) = opts.position.volume {
            meta_bits.push(format!("{vol} LOT"));
        }
    } else if p.total_volume > 0.0 {
        meta_bits.push(format!("{:.2} LOT", p.total_volume));
    }
    if !p.is_multi {
        if let Some(t) = opts.position.ticket {
            meta_bits.push(format!("#{t}"));
        }
    } else {
        meta_bits.push(format!("{} {}", p.sub_positions.len(), if is_vi { "LỆNH" } else { "ORDERS" }));
    }
    meta_bits.push(format!("{title}{tf}"));
    parts.push(format!(
        "<text x=\"{}\" y=\"106\" font-family=\"{font}\" font-size=\"22\" fill=\"#9ca3af\">{}</text>",
        p.pad_l,
        esc_xml(&meta_bits.join("   ·   "))
    ));

    let entry_label = if p.is_multi {
        if is_vi { "GIÁ VÀO LỆNH TB" } else { "AVG ENTRY PRICE" }
    } else if is_vi {
        "GIÁ VÀO LỆNH"
    } else {
        "ENTRY PRICE"
    };
    parts.push(format!(
        "<text text-anchor=\"end\" x=\"{}\" y=\"56\" font-family=\"{font}\" font-size=\"20\" fill=\"#9ca3af\">{entry_label}</text>",
        p.plot_x1
    ));
    parts.push(format!(
        "<text text-anchor=\"end\" x=\"{}\" y=\"100\" font-family=\"{font}\" font-size=\"42\" font-weight=\"bold\" fill=\"#ffffff\">{}</text>",
        p.plot_x1,
        esc_xml(&fmt_price(p.display_entry, p.digits))
    ));
    if p.effective_pnl != 0.0 && p.effective_pnl.is_finite() {
        let pnl_color = if p.effective_pnl >= 0.0 { "#00c896" } else { "#f43f5e" };
        let sign = if p.effective_pnl >= 0.0 { "+" } else { "" };
        parts.push(format!(
            "<text text-anchor=\"end\" x=\"{}\" y=\"132\" font-family=\"{font}\" font-size=\"22\" font-weight=\"bold\" fill=\"{pnl_color}\">P/L {sign}{:.2}</text>",
            p.plot_x1, p.effective_pnl
        ));
    }

    for g in 0..=8 {
        let t = g as f64 / 8.0;
        let y = p.plot_y0 + t * p.plot_h;
        let price = p.range_max - t * (p.range_max - p.range_min);
        parts.push(format!(
            "<text x=\"{}\" y=\"{:.1}\" text-anchor=\"end\" font-family=\"{font}\" font-size=\"20\" fill=\"#71717a\">{}</text>",
            p.plot_x0 - 24.0,
            y + 7.0,
            esc_xml(&fmt_price(price, p.digits))
        ));
    }

    let slot = p.plot_w / p.bars.len().max(1) as f64;
    let body_w = (slot * 0.62).clamp(2.0, 14.0);
    for (i, b) in p.bars.iter().enumerate() {
        let cx = p.x_at(i);
        let color = if b.close >= b.open { "#00c896" } else { "#f43f5e" };
        let y_h = p.y_at(b.high);
        let y_l = p.y_at(b.low);
        let y_o = p.y_at(b.open);
        let y_c = p.y_at(b.close);
        parts.push(format!(
            "<line x1=\"{cx:.1}\" y1=\"{y_h:.1}\" x2=\"{cx:.1}\" y2=\"{y_l:.1}\" stroke=\"{color}\" stroke-width=\"2\"/>"
        ));
        let top = y_o.min(y_c);
        let h = (y_c - y_o).abs().max(1.5);
        parts.push(format!(
            "<rect x=\"{:.1}\" y=\"{top:.1}\" width=\"{body_w:.1}\" height=\"{h:.1}\" fill=\"{color}\"/>",
            cx - body_w / 2.0
        ));
    }

    if !p.bars.is_empty() {
        for sp in &p.sub_positions {
            if sp.open_price > 0.0 && sp.open_price >= p.range_min && sp.open_price <= p.range_max {
                let e_idx = find_entry_bar_index(p.bars, sp);
                let ex = p.x_at(e_idx);
                let ey = p.y_at(sp.open_price);
                let ebar = &p.bars[e_idx];
                let sp_buy = sp.trade_type.eq_ignore_ascii_case("BUY");
                parts.push(format!(
                    "<circle cx=\"{ex:.1}\" cy=\"{ey:.1}\" r=\"7\" fill=\"#60a5fa\" opacity=\"0.25\"/>"
                ));
                parts.push(format!(
                    "<circle cx=\"{ex:.1}\" cy=\"{ey:.1}\" r=\"4\" fill=\"#60a5fa\" stroke=\"#ffffff\" stroke-width=\"1.5\"/>"
                ));
                let arrow_y = if sp_buy {
                    (p.plot_y1 - 8.0).min(p.y_at(ebar.low) + 24.0)
                } else {
                    (p.plot_y0 + 20.0).max(p.y_at(ebar.high) - 10.0)
                };
                let arrow_sym = if sp_buy { "▲" } else { "▼" };
                let arrow_col = if sp_buy { "#00c896" } else { "#f43f5e" };
                parts.push(format!(
                    "<text x=\"{ex:.1}\" y=\"{arrow_y:.1}\" text-anchor=\"middle\" font-family=\"{font}\" font-size=\"24\" font-weight=\"bold\" fill=\"{arrow_col}\">{arrow_sym}</text>"
                ));
                if (sp.is_closed || opts.position.is_closed)
                    && sp.current_price.or(opts.position.current_price).unwrap_or(0.0) > 0.0
                {
                    let exit_px = sp.current_price.or(opts.position.current_price).unwrap_or(0.0);
                    let mut tmp = sp.clone();
                    if let Some(ct) = sp.close_time.as_ref().or(opts.position.close_time.as_ref()) {
                        tmp.open_time = Some(ct.clone());
                    }
                    tmp.open_price = exit_px;
                    let x_idx = if sp.close_time.is_some() || opts.position.close_time.is_some() {
                        find_entry_bar_index(p.bars, &tmp)
                    } else {
                        p.bars.len() - 1
                    };
                    let xx = p.x_at(x_idx);
                    let xy = p.y_at(exit_px);
                    let trail_col = if sp.profit.or(opts.position.profit).unwrap_or(0.0) >= 0.0 {
                        "#00c896"
                    } else {
                        "#f43f5e"
                    };
                    parts.push(format!(
                        "<line x1=\"{ex:.1}\" y1=\"{ey:.1}\" x2=\"{xx:.1}\" y2=\"{xy:.1}\" stroke=\"{trail_col}\" stroke-width=\"2.5\" stroke-dasharray=\"6 4\" opacity=\"0.85\"/>"
                    ));
                    parts.push(format!(
                        "<circle cx=\"{xx:.1}\" cy=\"{xy:.1}\" r=\"4\" fill=\"{trail_col}\" stroke=\"#ffffff\" stroke-width=\"1.5\"/>"
                    ));
                }
            }
        }
    }

    for lvl in &p.levels {
        let dash = if lvl.dashed { " stroke-dasharray=\"14 10\"" } else { "" };
        parts.push(format!(
            "<line x1=\"{:.1}\" y1=\"{:.1}\" x2=\"{:.1}\" y2=\"{:.1}\" stroke=\"{}\" stroke-width=\"2.5\"{dash} opacity=\"0.95\"/>",
            lvl.start_x, lvl.raw_y, p.line_end_x, lvl.raw_y, lvl.color_hex
        ));
        if (lvl.raw_y - lvl.label_y).abs() >= 2.0 {
            parts.push(format!(
                "<line x1=\"{:.1}\" y1=\"{:.1}\" x2=\"{:.1}\" y2=\"{:.1}\" stroke=\"{}\" stroke-width=\"1.5\" stroke-dasharray=\"3 3\" opacity=\"0.6\"/>",
                p.line_end_x, lvl.raw_y, p.label_col_x - 6.0, lvl.label_y + 2.0, lvl.color_hex
            ));
        }
        parts.push(format!(
            "<text x=\"{:.1}\" y=\"{:.1}\" text-anchor=\"start\" font-family=\"{font}\" font-size=\"22\" font-weight=\"bold\" fill=\"{}\">{}</text>",
            p.label_col_x,
            lvl.label_y + 7.0,
            lvl.color_hex,
            esc_xml(&lvl.label_str)
        ));
    }

    if p.bars.len() > 1 {
        let n = p.bars.len();
        for (i, t) in [0.0, 0.25, 0.5, 0.75, 1.0].into_iter().enumerate() {
            let idx = ((t * (n - 1) as f64).round() as usize).min(n - 1);
            let ts = p.bars[idx].timestamp + 7 * 3_600_000;
            let anchor = if i == 0 { "start" } else if i == 4 { "end" } else { "middle" };
            let txt = chrono::DateTime::from_timestamp_millis(ts)
                .map(|dt| format!("{}/{} {:02}:{:02}", dt.day(), dt.month(), dt.hour(), dt.minute()))
                .unwrap_or_default();
            parts.push(format!(
                "<text x=\"{:.1}\" y=\"{}\" text-anchor=\"{anchor}\" font-family=\"{font}\" font-size=\"18\" fill=\"#71717a\">{}</text>",
                p.x_at(idx),
                CHART_HEIGHT - 38,
                esc_xml(&txt)
            ));
        }
    }

    if let Some(sn) = opts.source_note.as_deref().filter(|s| !s.is_empty()) {
        parts.push(format!(
            "<text x=\"{}\" y=\"{}\" font-family=\"{font}\" font-size=\"16\" fill=\"#52525b\">{}</text>",
            p.pad_l,
            CHART_HEIGHT - 14,
            esc_xml(sn)
        ));
    }
    let tz_note = if is_vi { "Giờ Việt Nam (UTC+7)" } else { "Vietnam time (UTC+7)" };
    parts.push(format!(
        "<text x=\"{}\" y=\"{}\" text-anchor=\"end\" font-family=\"{font}\" font-size=\"16\" fill=\"#52525b\">{tz_note}</text>",
        p.plot_x1,
        CHART_HEIGHT - 14
    ));
    parts.push("</svg>".to_string());
    parts.join("\n")
}

struct Canvas {
    w: usize,
    h: usize,
    pixels: Vec<u8>,
}

impl Canvas {
    fn new(w: usize, h: usize, bg: Rgba) -> Self {
        let mut pixels = Vec::with_capacity(w * h * 4);
        for _ in 0..(w * h) {
            pixels.extend_from_slice(&[bg.r, bg.g, bg.b, bg.a]);
        }
        Self { w, h, pixels }
    }

    #[inline]
    fn blend_px(&mut self, x: i32, y: i32, c: Rgba) {
        if x < 0 || y < 0 || x as usize >= self.w || y as usize >= self.h {
            return;
        }
        let idx = ((y as usize) * self.w + (x as usize)) * 4;
        if c.a == 255 {
            self.pixels[idx] = c.r;
            self.pixels[idx + 1] = c.g;
            self.pixels[idx + 2] = c.b;
            self.pixels[idx + 3] = 255;
        } else if c.a > 0 {
            let a = c.a as u16;
            let inv = 255 - a;
            self.pixels[idx] = ((c.r as u16 * a + self.pixels[idx] as u16 * inv) / 255) as u8;
            self.pixels[idx + 1] = ((c.g as u16 * a + self.pixels[idx + 1] as u16 * inv) / 255) as u8;
            self.pixels[idx + 2] = ((c.b as u16 * a + self.pixels[idx + 2] as u16 * inv) / 255) as u8;
            self.pixels[idx + 3] = 255;
        }
    }

    fn fill_rect(&mut self, x: f64, y: f64, w: f64, h: f64, c: Rgba) {
        let x0 = (x.floor() as i32).max(0);
        let y0 = (y.floor() as i32).max(0);
        let x1 = ((x + w).ceil() as i32).min(self.w as i32);
        let y1 = ((y + h).ceil() as i32).min(self.h as i32);
        for py in y0..y1 {
            for px in x0..x1 {
                self.blend_px(px, py, c);
            }
        }
    }

    fn draw_circle(&mut self, cx: f64, cy: f64, r: f64, c: Rgba) {
        let r_i = r.ceil() as i32;
        let r2 = r * r;
        let cxi = cx.round() as i32;
        let cyi = cy.round() as i32;
        for dy in -r_i..=r_i {
            for dx in -r_i..=r_i {
                if (dx * dx + dy * dy) as f64 <= r2 {
                    self.blend_px(cxi + dx, cyi + dy, c);
                }
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn draw_line(&mut self, x0: f64, y0: f64, x1: f64, y1: f64, thickness: f64, c: Rgba, dashed: Option<(f64, f64)>) {
        let dx = x1 - x0;
        let dy = y1 - y0;
        let dist = (dx * dx + dy * dy).sqrt();
        if dist < 0.5 || !dist.is_finite() {
            return;
        }
        let steps = (dist * 1.5).ceil() as usize;
        let half_t = (thickness / 2.0).max(0.5);
        for s in 0..=steps {
            let t = s as f64 / steps as f64;
            if let Some((on, off)) = dashed {
                let cycle = (t * dist) % (on + off).max(1.0);
                if cycle > on {
                    continue;
                }
            }
            let px = x0 + dx * t;
            let py = y0 + dy * t;
            if half_t <= 1.0 {
                self.blend_px(px.round() as i32, py.round() as i32, c);
            } else {
                self.fill_rect(px - half_t, py - half_t, thickness, thickness, c);
            }
        }
    }

    fn draw_text(&mut self, x: f64, y: f64, text: &str, scale: usize, color: Rgba, right_align: bool) {
        let clean = fold_vietnamese_ascii(text);
        let char_w = 6 * scale;
        let total_w = clean.len() * char_w;
        let mut cursor_x = if right_align {
            (x.round() as i32) - total_w as i32
        } else {
            x.round() as i32
        };
        let top_y = (y.round() as i32) - (7 * scale as i32);
        for ch in clean.chars() {
            let glyph = glyph_5x7(ch);
            for (row, bits) in glyph.iter().enumerate() {
                for col in 0..5 {
                    if (bits >> (4 - col)) & 1 == 1 {
                        for sy in 0..scale {
                            for sx in 0..scale {
                                self.blend_px(
                                    cursor_x + (col * scale + sx) as i32,
                                    top_y + (row * scale + sy) as i32,
                                    color,
                                );
                            }
                        }
                    }
                }
            }
            cursor_x += char_w as i32;
        }
    }

    fn encode_png(&self) -> Result<Vec<u8>, String> {
        let mut out = Vec::with_capacity(self.w * self.h / 4);
        out.extend_from_slice(b"\x89PNG\r\n\x1a\n");
        let mut ihdr = Vec::with_capacity(13);
        ihdr.extend_from_slice(&(self.w as u32).to_be_bytes());
        ihdr.extend_from_slice(&(self.h as u32).to_be_bytes());
        ihdr.push(8);
        ihdr.push(6);
        ihdr.push(0);
        ihdr.push(0);
        ihdr.push(0);
        write_png_chunk(&mut out, b"IHDR", &ihdr);

        let stride = self.w * 4;
        let mut enc = ZlibEncoder::new(Vec::with_capacity(self.w * self.h / 2), Compression::fast());
        let mut scanline = vec![0u8; stride + 1];
        for row in 0..self.h {
            let src = &self.pixels[row * stride..(row + 1) * stride];
            scanline[0] = 1;
            for i in 0..stride {
                let left = if i >= 4 { src[i - 4] } else { 0 };
                scanline[i + 1] = src[i].wrapping_sub(left);
            }
            enc.write_all(&scanline).map_err(|e| e.to_string())?;
        }
        let compressed = enc.finish().map_err(|e| e.to_string())?;
        write_png_chunk(&mut out, b"IDAT", &compressed);
        write_png_chunk(&mut out, b"IEND", &[]);
        Ok(out)
    }
}

fn crc32_ieee(tag: &[u8; 4], data: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFF_u32;
    for &b in tag.iter().chain(data.iter()) {
        crc ^= b as u32;
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mask);
        }
    }
    !crc
}

fn write_png_chunk(out: &mut Vec<u8>, tag: &[u8; 4], data: &[u8]) {
    out.extend_from_slice(&(data.len() as u32).to_be_bytes());
    out.extend_from_slice(tag);
    out.extend_from_slice(data);
    out.extend_from_slice(&crc32_ieee(tag, data).to_be_bytes());
}

fn glyph_5x7(ch: char) -> [u8; 7] {
    match ch.to_ascii_uppercase() {
        'A' => [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
        'B' => [0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110],
        'C' => [0b01111, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b01111],
        'D' => [0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110],
        'E' => [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
        'F' => [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000],
        'G' => [0b01111, 0b10000, 0b10000, 0b10111, 0b10001, 0b10001, 0b01110],
        'H' => [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
        'I' => [0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
        'J' => [0b00111, 0b00010, 0b00010, 0b00010, 0b10010, 0b10010, 0b01100],
        'K' => [0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001],
        'L' => [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
        'M' => [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
        'N' => [0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001, 0b10001],
        'O' => [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
        'P' => [0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000],
        'Q' => [0b01110, 0b10001, 0b10001, 0b10001, 0b10101, 0b10010, 0b01101],
        'R' => [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
        'S' => [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
        'T' => [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
        'U' => [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
        'V' => [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
        'W' => [0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b11011, 0b10001],
        'X' => [0b10001, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b10001],
        'Y' => [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
        'Z' => [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111],
        '0' => [0b01110, 0b10011, 0b10101, 0b10101, 0b11001, 0b10001, 0b01110],
        '1' => [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
        '2' => [0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111],
        '3' => [0b11110, 0b00001, 0b00001, 0b01110, 0b00001, 0b00001, 0b11110],
        '4' => [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
        '5' => [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
        '6' => [0b01110, 0b10000, 0b11110, 0b10001, 0b10001, 0b10001, 0b01110],
        '7' => [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
        '8' => [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
        '9' => [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00001, 0b01110],
        '.' => [0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b00110, 0b00110],
        ',' => [0b00000, 0b00000, 0b00000, 0b00000, 0b00110, 0b00100, 0b01000],
        ':' => [0b00000, 0b00110, 0b00110, 0b00000, 0b00110, 0b00110, 0b00000],
        '-' => [0b00000, 0b00000, 0b00000, 0b11111, 0b00000, 0b00000, 0b00000],
        '+' => [0b00000, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0b00000],
        '/' => [0b00001, 0b00010, 0b00010, 0b00100, 0b01000, 0b01000, 0b10000],
        '#' => [0b01010, 0b11111, 0b01010, 0b01010, 0b11111, 0b01010, 0b00000],
        '$' => [0b00100, 0b01111, 0b10100, 0b01110, 0b00101, 0b11110, 0b00100],
        '%' => [0b11001, 0b11010, 0b00010, 0b00100, 0b01000, 0b01011, 0b10011],
        '(' => [0b00010, 0b00100, 0b01000, 0b01000, 0b01000, 0b00100, 0b00010],
        ')' => [0b01000, 0b00100, 0b00010, 0b00010, 0b00010, 0b00100, 0b01000],
        '^' => [0b00100, 0b01110, 0b11111, 0b00000, 0b00000, 0b00000, 0b00000],
        '_' => [0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b11111],
        _ => [0; 7],
    }
}

pub fn render_position_chart_png(opts: &PositionChartSvgOptions<'_>) -> Result<Vec<u8>, String> {
    let p = PreparedPlot::from_options(opts);
    let mut canvas = Canvas::new(CHART_WIDTH, CHART_HEIGHT, Rgba::BLACK);
    let badge_color = if p.is_hedge {
        Rgba::NOW
    } else if p.is_buy {
        Rgba::UP
    } else {
        Rgba::DOWN
    };
    let badge_text = if p.is_hedge {
        "HEDGE"
    } else if p.is_buy {
        "LONG"
    } else {
        "SHORT"
    };
    let badge_fg = if p.is_hedge || p.is_buy { Rgba::BLACK } else { Rgba::WHITE };
    canvas.draw_text(p.pad_l, 62.0, &opts.symbol, 4, Rgba::WHITE, false);
    let badge_x = p.pad_l + (opts.symbol.len() as f64 * 26.0) + 20.0;
    let badge_w = (badge_text.len() as f64 * 13.0) + 30.0;
    canvas.fill_rect(badge_x, 36.0, badge_w, 34.0, badge_color);
    canvas.draw_text(badge_x + 12.0, 60.0, badge_text, 2, badge_fg, false);

    let tf_str = opts
        .timeframe_label
        .as_deref()
        .filter(|s| !s.is_empty())
        .unwrap_or("M30");
    let header_meta = if p.is_multi {
        format!("{:.2} LOT . {} ORDERS . {}", p.total_volume, p.sub_positions.len(), tf_str)
    } else {
        format!(
            "{:.2} LOT . #{} . {}",
            opts.position.volume.unwrap_or(0.1),
            opts.position.ticket.unwrap_or(0),
            tf_str
        )
    };
    canvas.draw_text(p.pad_l, 102.0, &header_meta, 2, Rgba::MUTED, false);

    canvas.draw_text(p.plot_x1, 56.0, "ENTRY PRICE", 2, Rgba::MUTED, true);
    canvas.draw_text(p.plot_x1, 96.0, &fmt_price(p.display_entry, p.digits), 4, Rgba::WHITE, true);
    if p.effective_pnl != 0.0 && p.effective_pnl.is_finite() {
        let col = if p.effective_pnl >= 0.0 { Rgba::UP } else { Rgba::DOWN };
        let sign = if p.effective_pnl >= 0.0 { "+" } else { "" };
        canvas.draw_text(p.plot_x1, 130.0, &format!("P/L {sign}{:.2}", p.effective_pnl), 2, col, true);
    }

    for g in 0..=8 {
        let t = g as f64 / 8.0;
        let y = p.plot_y0 + t * p.plot_h;
        let price = p.range_max - t * (p.range_max - p.range_min);
        canvas.draw_text(p.plot_x0 - 20.0, y + 6.0, &fmt_price(price, p.digits), 2, Rgba::AXIS, true);
    }

    let slot = p.plot_w / p.bars.len().max(1) as f64;
    let body_w = (slot * 0.62).clamp(2.0, 14.0);
    for (i, b) in p.bars.iter().enumerate() {
        let cx = p.x_at(i);
        let col = if b.close >= b.open { Rgba::UP } else { Rgba::DOWN };
        canvas.draw_line(cx, p.y_at(b.high), cx, p.y_at(b.low), 2.0, col, None);
        let yo = p.y_at(b.open);
        let yc = p.y_at(b.close);
        canvas.fill_rect(cx - body_w / 2.0, yo.min(yc), body_w, (yc - yo).abs().max(2.0), col);
    }

    if !p.bars.is_empty() {
        for sp in &p.sub_positions {
            if sp.open_price > 0.0 && sp.open_price >= p.range_min && sp.open_price <= p.range_max {
                let ex = p.x_at(find_entry_bar_index(p.bars, sp));
                let ey = p.y_at(sp.open_price);
                canvas.draw_circle(ex, ey, 7.0, Rgba::ENTRY.with_alpha(90));
                canvas.draw_circle(ex, ey, 4.0, Rgba::ENTRY);
                if (sp.is_closed || opts.position.is_closed)
                    && sp.current_price.or(opts.position.current_price).unwrap_or(0.0) > 0.0
                {
                    let exit_px = sp.current_price.or(opts.position.current_price).unwrap_or(0.0);
                    let xx = p.x_at(p.bars.len() - 1);
                    let xy = p.y_at(exit_px);
                    let tc = if sp.profit.or(opts.position.profit).unwrap_or(0.0) >= 0.0 {
                        Rgba::UP
                    } else {
                        Rgba::DOWN
                    };
                    canvas.draw_line(ex, ey, xx, xy, 2.5, tc, Some((6.0, 4.0)));
                    canvas.draw_circle(xx, xy, 4.0, tc);
                }
            }
        }
    }

    for lvl in &p.levels {
        let dash = if lvl.dashed { Some((14.0, 10.0)) } else { None };
        canvas.draw_line(lvl.start_x, lvl.raw_y, p.line_end_x, lvl.raw_y, 2.5, lvl.color_rgba, dash);
        if (lvl.raw_y - lvl.label_y).abs() >= 2.0 {
            canvas.draw_line(p.line_end_x, lvl.raw_y, p.label_col_x - 6.0, lvl.label_y, 1.5, lvl.color_rgba.with_alpha(160), Some((3.0, 3.0)));
        }
        canvas.draw_text(p.label_col_x, lvl.label_y + 7.0, &lvl.label_str, 2, lvl.color_rgba, false);
    }

    if let Some(sn) = opts.source_note.as_deref().filter(|s| !s.is_empty()) {
        canvas.draw_text(p.pad_l, CHART_HEIGHT as f64 - 14.0, sn, 2, Rgba::FOOTER, false);
    }
    canvas.draw_text(p.plot_x1, CHART_HEIGHT as f64 - 14.0, "UTC+7", 2, Rgba::FOOTER, true);
    canvas.encode_png()
}

pub fn compute_nice_y_scale(min_val: f64, max_val: f64, target_ticks: usize) -> (f64, f64, Vec<f64>) {
    let mut min = if min_val.is_finite() { min_val.min(0.0) } else { 0.0 };
    let mut max = if max_val.is_finite() { max_val.max(0.0) } else { 0.0 };
    if (max - min).abs() < 1e-9 {
        min -= 100.0;
        max += 100.0;
    }
    let raw_range = (max - min).max(1.0);
    let pad = raw_range * 0.15;
    let p_min = min - pad;
    let p_max = max + pad;
    let range = (p_max - p_min).max(1.0);
    let raw_step = (range / target_ticks.saturating_sub(1).max(1) as f64).max(0.01);
    let mag = 10f64.powf(raw_step.max(0.01).log10().floor());
    let residual = raw_step / mag.max(1e-9);
    let mut nice_step = if residual <= 1.5 {
        1.0 * mag
    } else if residual <= 3.0 {
        2.0 * mag
    } else if residual <= 7.0 {
        5.0 * mag
    } else {
        10.0 * mag
    };
    nice_step = nice_step.round().max(1.0);
    let mut tick_min = (p_min / nice_step).floor() * nice_step;
    let mut tick_max = (p_max / nice_step).ceil() * nice_step;
    if min <= 0.0 && max >= 0.0 {
        tick_min = tick_min.min(0.0);
        tick_max = tick_max.max(0.0);
    }
    let mut ticks = Vec::new();
    let mut cur = tick_max;
    while cur >= tick_min - 1e-9 && ticks.len() < 32 {
        ticks.push((cur * 100.0).round() / 100.0);
        cur -= nice_step;
    }
    if ticks.is_empty() {
        ticks.extend([tick_max, 0.0, tick_min]);
    }
    (tick_min, tick_max, ticks)
}

pub fn ensure_position_candle_coverage(
    bars: &mut Vec<CandleBar>,
    position: &PositionChartLevels,
    timeframe: &str,
) {
    if bars.is_empty() {
        return;
    }
    let tf_ms = crate::market::schedule::timeframe_ms(timeframe).max(60_000);
    let sub_positions: Vec<&PositionChartLevels> = if position.positions.is_empty() {
        vec![position]
    } else {
        position.positions.iter().collect()
    };

    let mut cover = |raw_time: Option<&str>, price: Option<f64>| {
        let Some(rt) = raw_time.filter(|s| !s.trim().is_empty()) else {
            return;
        };
        let Some(px) = price.filter(|p| p.is_finite() && *p > 0.0) else {
            return;
        };
        let Some(utc_ms) = parse_mt5_open_time_for_chart(rt, Some(bars.as_slice()), Some(px)) else {
            return;
        };
        let bucket_ms = utc_ms.div_euclid(tf_ms) * tf_ms;
        let last_ts = bars.last().map(|b| b.timestamp).unwrap_or(0);
        if bucket_ms > last_ts && bucket_ms - last_ts <= tf_ms * 4 {
            let gap = ((bucket_ms - last_ts) as f64 / tf_ms as f64).round() as i64;
            let mut prev_close = bars.last().map(|b| b.close).unwrap_or(px);
            for step in 1..=gap.max(1) {
                let ts = last_ts + step * tf_ms;
                let bar_open = prev_close;
                let bar_close = if step == gap { px } else { prev_close };
                bars.push(CandleBar {
                    timestamp: ts,
                    open: bar_open,
                    high: bar_open.max(bar_close),
                    low: bar_open.min(bar_close),
                    close: bar_close,
                    volume: 0.0,
                });
                prev_close = bar_close;
            }
        }
        let last_bucket_now = bars.last().map(|b| b.timestamp);
        if let Some(target) = bars.iter_mut().find(|b| b.timestamp == bucket_ms) {
            target.high = target.high.max(px);
            target.low = target.low.min(px);
            if last_bucket_now == Some(bucket_ms) {
                target.close = px;
            }
        }
    };

    for sub in sub_positions {
        cover(sub.open_time.as_deref(), Some(sub.open_price));
        if sub.is_closed {
            cover(sub.close_time.as_deref(), sub.current_price);
        }
    }
}

#[allow(clippy::too_many_arguments)]
pub fn build_growth_chart_svg(
    login: &str,
    broker: &str,
    balance: f64,
    equity: f64,
    net_pnl: f64,
    win_rate: f64,
    profit_factor: f64,
    equity_points: &[f64],
    language: &str,
) -> String {
    let is_vi = language.eq_ignore_ascii_case("vi");
    let font = "'JetBrains Mono', ui-monospace, monospace";
    let pts: Vec<f64> = if equity_points.is_empty() { vec![0.0] } else { equity_points.to_vec() };
    let min_v = pts.iter().copied().fold(f64::INFINITY, f64::min);
    let max_v = pts.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    let (y_min, y_max, ticks) = compute_nice_y_scale(min_v, max_v, 6);
    let pad_l = 120.0;
    let plot_x1 = 1520.0;
    let plot_y0 = 260.0;
    let plot_y1 = 800.0;
    let plot_w = plot_x1 - pad_l;
    let plot_h = plot_y1 - plot_y0;
    let span = (y_max - y_min).max(1.0);
    let y_at = |v: f64| plot_y1 - ((v - y_min) / span) * plot_h;
    let x_at = |i: usize| if pts.len() <= 1 { pad_l + plot_w / 2.0 } else { pad_l + (i as f64 / (pts.len() - 1) as f64) * plot_w };

    let mut svg = format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{CHART_WIDTH}\" height=\"{CHART_HEIGHT}\" viewBox=\"0 0 {CHART_WIDTH} {CHART_HEIGHT}\">\n<rect width=\"100%\" height=\"100%\" fill=\"#000000\"/>\n"
    );
    let title = if is_vi { "TĂNG TRƯỞNG TÀI KHOẢN" } else { "ACCOUNT GROWTH" };
    svg.push_str(&format!(
        "<text x=\"64\" y=\"64\" font-family=\"{font}\" font-size=\"34\" font-weight=\"bold\" fill=\"#f3f4f6\">{title} · #{}</text>\n",
        esc_xml(login)
    ));
    svg.push_str(&format!(
        "<text x=\"64\" y=\"100\" font-family=\"{font}\" font-size=\"20\" fill=\"#9ca3af\">{} · Equity ${:.2} · Balance ${:.2} · Net {}{:.2} · WR {:.1}% · PF {:.2}</text>\n",
        esc_xml(broker), equity, balance, if net_pnl >= 0.0 { "+" } else { "" }, net_pnl, win_rate, profit_factor
    ));
    for t in &ticks {
        let y = y_at(*t);
        let col = if t.abs() < 1e-6 { "#4b5563" } else { "#141414" };
        svg.push_str(&format!("<line x1=\"{pad_l}\" y1=\"{y:.1}\" x2=\"{plot_x1}\" y2=\"{y:.1}\" stroke=\"{col}\" stroke-width=\"1.5\"/>\n"));
        svg.push_str(&format!("<text x=\"{}\" y=\"{:.1}\" text-anchor=\"end\" font-family=\"{font}\" font-size=\"18\" fill=\"#6b7280\">${:.0}</text>\n", pad_l - 12.0, y + 6.0, t));
    }
    let coords: String = pts
        .iter()
        .enumerate()
        .map(|(i, v)| format!("{:.1},{:.1}", x_at(i), y_at(*v)))
        .collect::<Vec<_>>()
        .join(" ");
    svg.push_str(&format!("<polyline fill=\"none\" stroke=\"#38bdf8\" stroke-width=\"3\" points=\"{coords}\"/>\n</svg>"));
    svg
}

#[allow(clippy::too_many_arguments)]
pub fn render_growth_chart_png(
    login: &str,
    broker: &str,
    balance: f64,
    equity: f64,
    net_pnl: f64,
    win_rate: f64,
    profit_factor: f64,
    equity_points: &[f64],
    language: &str,
) -> Result<Vec<u8>, String> {
    let mut canvas = Canvas::new(CHART_WIDTH, CHART_HEIGHT, Rgba::BLACK);
    let pts: Vec<f64> = if equity_points.is_empty() { vec![0.0] } else { equity_points.to_vec() };
    let min_v = pts.iter().copied().fold(f64::INFINITY, f64::min);
    let max_v = pts.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    let (y_min, y_max, ticks) = compute_nice_y_scale(min_v, max_v, 6);

    let title = if language.eq_ignore_ascii_case("vi") { "TANG TRUONG TAI KHOAN" } else { "ACCOUNT GROWTH" };
    canvas.draw_text(64.0, 64.0, &format!("{title} . #{login}"), 3, Rgba::WHITE, false);
    canvas.draw_text(64.0, 96.0, broker, 2, Rgba::MUTED, false);

    let cards = [
        ("EQUITY", format!("${equity:.2}"), Rgba::SKY),
        ("BALANCE", format!("${balance:.2}"), Rgba::WHITE),
        ("NET PNL", format!("{}${:.2}", if net_pnl >= 0.0 { "+" } else { "-" }, net_pnl.abs()), if net_pnl >= 0.0 { Rgba::UP } else { Rgba::DOWN }),
        ("WIN / PF", format!("{win_rate:.1}% / {profit_factor:.2}"), Rgba::NOW),
    ];
    for (idx, (lbl, val, col)) in cards.iter().enumerate() {
        let cx = 64.0 + idx as f64 * 372.0;
        canvas.fill_rect(cx, 128.0, 352.0, 96.0, Rgba::CARD_BG);
        canvas.draw_line(cx, 128.0, cx + 352.0, 128.0, 1.5, Rgba::BORDER, None);
        canvas.draw_line(cx, 224.0, cx + 352.0, 224.0, 1.5, Rgba::BORDER, None);
        canvas.draw_text(cx + 18.0, 160.0, lbl, 2, Rgba::MUTED, false);
        canvas.draw_text(cx + 18.0, 202.0, val, 3, *col, false);
    }

    let pad_l = 120.0;
    let plot_x1 = 1520.0;
    let plot_y0 = 270.0;
    let plot_y1 = 810.0;
    let plot_w = plot_x1 - pad_l;
    let plot_h = plot_y1 - plot_y0;
    let span = (y_max - y_min).max(1.0);
    let y_at = |v: f64| plot_y1 - ((v - y_min) / span) * plot_h;
    let x_at = |i: usize| if pts.len() <= 1 { pad_l + plot_w / 2.0 } else { pad_l + (i as f64 / (pts.len() - 1) as f64) * plot_w };

    for t in &ticks {
        let y = y_at(*t);
        let col = if t.abs() < 1e-6 { Rgba::GRID_ZERO } else { Rgba::GRID };
        canvas.draw_line(pad_l, y, plot_x1, y, 1.5, col, None);
        canvas.draw_text(pad_l - 12.0, y + 6.0, &format!("${t:.0}"), 2, Rgba::AXIS, true);
    }

    for i in 1..pts.len() {
        canvas.draw_line(x_at(i - 1), y_at(pts[i - 1]), x_at(i), y_at(pts[i]), 3.0, Rgba::SKY, None);
    }
    for (i, v) in pts.iter().enumerate() {
        canvas.draw_circle(x_at(i), y_at(*v), 4.0, Rgba::SKY);
    }
    canvas.draw_text(plot_x1, CHART_HEIGHT as f64 - 16.0, "CHARTERM QUANT ENGINE", 2, Rgba::FOOTER, true);
    canvas.encode_png()
}

#[allow(clippy::too_many_arguments)]
pub fn build_demo_position(
    symbol: &str,
    anchor_price: f64,
    trade_type: &str,
    volume: Option<f64>,
    open_price: Option<f64>,
    sl: Option<f64>,
    tp: Option<f64>,
    ticket: i64,
) -> PositionChartLevels {
    let is_sell = trade_type.eq_ignore_ascii_case("SELL");
    let dir = if is_sell { -1.0 } else { 1.0 };
    let sym_u = symbol.to_ascii_uppercase();
    let sl_dist = if sym_u.contains("XAU") || sym_u.contains("GOLD") {
        anchor_price * 0.004
    } else if sym_u.contains("BTC") || sym_u.contains("ETH") {
        anchor_price * 0.015
    } else {
        anchor_price * 0.003
    };
    let op = open_price.filter(|v| v.is_finite() && *v > 0.0).unwrap_or(anchor_price);
    let calc_sl = sl.filter(|v| v.is_finite() && *v > 0.0).unwrap_or(op - dir * sl_dist);
    let calc_tp = tp.filter(|v| v.is_finite() && *v > 0.0).unwrap_or(op + dir * sl_dist * 2.0);
    PositionChartLevels {
        trade_type: if is_sell { "SELL" } else { "BUY" }.to_string(),
        open_price: op,
        sl: calc_sl,
        tp: calc_tp,
        current_price: Some(anchor_price),
        volume: Some(volume.unwrap_or(0.10)),
        ticket: Some(ticket),
        profit: Some(0.0),
        open_time: None,
        close_time: None,
        is_closed: false,
        comment: Some("DEMO".into()),
        positions: Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn decode_png_ihdr(bytes: &[u8]) -> (u32, u32, u8, u8) {
        assert_eq!(&bytes[0..8], b"\x89PNG\r\n\x1a\n");
        assert_eq!(&bytes[12..16], b"IHDR");
        let w = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
        let h = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
        (w, h, bytes[24], bytes[25])
    }

    #[test]
    fn test_position_chart_png_empty_flat_and_outliers_valid() {
        let pos = PositionChartLevels {
            trade_type: "BUY".into(),
            open_price: 2650.25,
            sl: 0.0,
            tp: 999_999.0,
            current_price: Some(2652.50),
            volume: Some(0.1),
            ticket: Some(12345),
            profit: Some(22.5),
            open_time: Some("2026-12-11T12:00:00Z".into()),
            close_time: None,
            is_closed: false,
            comment: Some("<script>x&y</script>".into()),
            positions: vec![],
        };
        let empty_svg = build_position_chart_svg(&PositionChartSvgOptions {
            bars: &[],
            symbol: "XAU<USD>".into(),
            position: pos.clone(),
            language: "vi".into(),
            timeframe_label: Some("M30".into()),
            source_note: Some("Test".into()),
            max_bars: 110,
        });
        assert!(empty_svg.contains("viewBox=\"0 0 1600 900\""));
        assert!(!empty_svg.contains("<script>"));
        assert!(!empty_svg.contains("NaN"));

        let flat_bars = vec![
            CandleBar { timestamp: 1_796_990_400_000, open: 2650.0, high: 2650.0, low: 2650.0, close: 2650.0, volume: 1.0 },
            CandleBar { timestamp: 1_796_992_200_000, open: 2650.0, high: 2650.0, low: 2650.0, close: 2650.0, volume: 1.0 },
        ];
        let png = render_position_chart_png(&PositionChartSvgOptions {
            bars: &flat_bars,
            symbol: "XAUUSD".into(),
            position: pos,
            language: "en".into(),
            timeframe_label: Some("M30".into()),
            source_note: Some("Gate TradFi".into()),
            max_bars: 110,
        })
        .expect("png render");
        assert_eq!(decode_png_ihdr(&png), (1600, 900, 8, 6));
        assert!(png.windows(4).any(|w| w == b"IEND"));
    }

    #[test]
    fn test_nice_y_scale_always_includes_zero_and_growth_png_valid() {
        let (_, _, ticks) = compute_nice_y_scale(50.0, 240.0, 6);
        assert!(ticks.iter().any(|v| v.abs() < 1e-9));
        let png = render_growth_chart_png(
            "888888",
            "Demo",
            10_000.0,
            10_250.0,
            250.0,
            66.7,
            1.85,
            &[0.0, 120.0, 250.0],
            "vi",
        )
        .expect("growth png");
        assert_eq!(decode_png_ihdr(&png), (1600, 900, 8, 6));
    }
}
