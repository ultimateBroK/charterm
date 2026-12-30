use super::memory_replay::{pending_outcome, Decision, Replay};
use crate::db::candle_db::CandleBar;
use crate::db::trade_memory_repo::{
    list_trade_memories, pending_memories, update_trade_memory_evaluation, TradeMemoryRecord,
};
use crate::market::instruments::resolve_symbol;
use crate::market::pa_config::get_symbol_spec;
use crate::state::AppState;
use serde::Serialize;
use std::sync::Arc;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KillzoneInfo {
    pub name: &'static str,
    pub time_utc7: &'static str,
    pub description: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetProfile {
    pub symbol: &'static str,
    pub name: &'static str,
    pub category: &'static str,
    pub volatility: &'static str,
    pub typical_atr_pips: u32,
    pub min_sl_buffer_pips: u32,
    pub best_killzones: Vec<KillzoneInfo>,
    pub macro_drivers: Vec<&'static str>,
    pub known_traps: Vec<&'static str>,
    pub personality_rules: &'static str,
}

pub fn get_asset_profile(raw_symbol: &str) -> Option<AssetProfile> {
    let clean: String = raw_symbol
        .to_ascii_uppercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect();
    if clean.is_empty() {
        return None;
    }
    let sym = if clean.contains("XAU") || clean.contains("GOLD") {
        "XAUUSD"
    } else if clean.contains("BTC") {
        "BTCUSD"
    } else if clean.contains("EURUSD") || clean == "EUR" {
        "EURUSD"
    } else if clean.contains("GBPUSD") || clean == "GBP" {
        "GBPUSD"
    } else if clean.contains("USDJPY") || clean == "JPY" {
        "USDJPY"
    } else {
        return None;
    };

    Some(match sym {
        "XAUUSD" => AssetProfile {
            symbol: "XAUUSD",
            name: "Gold / US Dollar",
            category: "metals",
            volatility: "extreme",
            typical_atr_pips: 180,
            min_sl_buffer_pips: 35,
            best_killzones: vec![
                KillzoneInfo { name: "London Open & Expansion", time_utc7: "14:00 - 16:30", description: "Đi theo cấu trúc kỹ thuật Price Action mượt mà nhất, ít bị râu hỗn loạn." },
                KillzoneInfo { name: "New York AM & News Window", time_utc7: "19:30 - 22:30", description: "Biên độ bùng nổ, thường xuyên phá vỡ giả hai đầu trước khi đẩy sóng chính." },
                KillzoneInfo { name: "New York Mid-Morning Window", time_utc7: "21:00 - 22:00", description: "Khung giờ ổn định hơn sau khi thị trường Mỹ hấp thụ tin tức ban đầu." },
            ],
            macro_drivers: vec![
                "Lợi suất trái phiếu Mỹ (US10Y / Real Yields) nghịch đảo mạnh với Vàng",
                "Chỉ số đồng USD (DXY)",
                "Tin tức lạm phát CPI/PPI và lãi suất FOMC",
                "Căng thẳng địa chính trị & lực mua gom của các Ngân hàng Trung ương",
            ],
            known_traps: vec![
                "Bẫy phá vỡ giả 19:30-20:15: Thường vượt đỉnh/đáy phiên Á trước khi đảo chiều thật.",
                "Tuyệt đối không đặt SL quá mỏng dưới 25 pips vì râu nến quét thanh khoản (Liquidity Wick) rất dài.",
                "Tránh mua đuổi Breakout tại đỉnh ngày nếu chưa có nến M15 đóng thân nến vượt cản.",
            ],
            personality_rules: "Vàng là cỗ máy săn thanh khoản. Ưu tiên chờ Quét biên (Liquidity Sweep) rồi mới vào lệnh theo ChoCH M5. Giữ SL an toàn tối thiểu 35-50 pips vào phiên Mỹ.",
        },
        "BTCUSD" => AssetProfile {
            symbol: "BTCUSD",
            name: "Bitcoin / US Dollar",
            category: "crypto",
            volatility: "extreme",
            typical_atr_pips: 1200,
            min_sl_buffer_pips: 250,
            best_killzones: vec![
                KillzoneInfo { name: "New York Open Overlap", time_utc7: "20:30 - 00:00", description: "Thời điểm dòng tiền ETF và quỹ Mỹ vào thị trường mạnh nhất." },
                KillzoneInfo { name: "Monday Asian Open", time_utc7: "07:00 - 09:30", description: "Quét thanh khoản cuối tuần (Weekend Range Sweep) và thiết lập High/Low của tuần mới." },
            ],
            macro_drivers: vec![
                "Dòng vốn ròng Spot ETF (Inflow/Outflow)",
                "Thanh khoản stablecoin & funding rates trên các sàn phái sinh",
                "Khẩu vị rủi ro thị trường chứng khoán Mỹ (Nasdaq correlation)",
            ],
            known_traps: vec![
                "Weekend Chop Zone (Thứ 7 & CN): Volume thấp, các đợt breakout cuối tuần 80% là Fakeout.",
                "Funding Rate quá cao (> 0.05%): Dễ có nhịp Long Squeeze quét râu sâu 1000-2000 giá.",
                "CME Gap vào rạng sáng thứ Hai: Giá có xu hướng quay lại lấp Gap trước khi chạy xu hướng.",
            ],
            personality_rules: "Không giao dịch phá vỡ vào cuối tuần. Chờ quét thanh khoản đỉnh/đáy của tuần trước (Prev Week High/Low) trên khung H4/D1.",
        },
        "EURUSD" => AssetProfile {
            symbol: "EURUSD",
            name: "Euro / US Dollar",
            category: "forex_majors",
            volatility: "medium",
            typical_atr_pips: 65,
            min_sl_buffer_pips: 12,
            best_killzones: vec![
                KillzoneInfo { name: "Frankfurt & London Open", time_utc7: "13:30 - 16:30", description: "Tạo cấu trúc chính trong ngày (High or Low of the Day hình thành ở 70% số phiên)." },
                KillzoneInfo { name: "New York AM Overlap", time_utc7: "19:30 - 22:00", description: "Tiếp diễn sóng London hoặc đảo chiều tin tức Mỹ." },
            ],
            macro_drivers: vec![
                "Chênh lệch chính sách lãi suất ECB vs FED",
                "Dữ liệu kinh tế Đức & Eurozone (PMI, CPI)",
                "Tâm lý thị trường Risk-on / Risk-off toàn cầu",
            ],
            known_traps: vec![
                "Phiên Á thường đi ngang tích luỹ (Asian Range 15-25 pips). Tuyệt đối không trade breakout phiên Á.",
                "Bẫy mở cửa London 14:00 thường quét đáy phiên Á trước khi tăng tốc đẩy sóng thật.",
            ],
            personality_rules: "Cặp tiền dễ đọc theo Price Action & S/R. Quan sát phá vỡ giả đỉnh/đáy phiên Á lúc 14:00-15:00 rồi đánh thuận xu hướng H4 về vùng cản đối diện.",
        },
        "GBPUSD" => AssetProfile {
            symbol: "GBPUSD",
            name: "British Pound / US Dollar",
            category: "forex_majors",
            volatility: "high",
            typical_atr_pips: 95,
            min_sl_buffer_pips: 18,
            best_killzones: vec![
                KillzoneInfo { name: "London Open Session", time_utc7: "14:00 - 17:00", description: "Thanh khoản bùng nổ mạnh mẽ nhất, nhịp di chuyển dứt khoát." },
                KillzoneInfo { name: "New York AM", time_utc7: "19:30 - 22:30", description: "Tác động kép từ dữ liệu Anh và Mỹ." },
            ],
            macro_drivers: vec![
                "Chính sách BoE & Lạm phát Anh",
                "Dữ liệu việc làm và bán lẻ Mỹ",
                "Tương quan chặt chẽ với EURUSD nhưng biên độ rộng hơn 1.3 - 1.5 lần",
            ],
            known_traps: vec![
                "Râu quét (Spikes) dài hơn EURUSD: Cần đặt SL sau điểm Swing Point thực tế cộng thêm buffer 5 pips.",
                "Bẫy tin tức kinh tế Anh lúc 13:00 - 14:00 UTC+7.",
            ],
            personality_rules: "Biên độ rộng và nhạy sóng. Luôn quản lý rủi ro chặt chẽ 1:2 R:R trở lên và chốt lời từng phần tại London Close.",
        },
        _ => AssetProfile {
            symbol: "USDJPY",
            name: "US Dollar / Japanese Yen",
            category: "forex_majors",
            volatility: "high",
            typical_atr_pips: 110,
            min_sl_buffer_pips: 20,
            best_killzones: vec![
                KillzoneInfo { name: "Tokyo Open (Phiên Á)", time_utc7: "07:30 - 10:30", description: "Thời điểm các ngân hàng Nhật fix tỷ giá (Gotobi Days)." },
                KillzoneInfo { name: "New York AM & PM", time_utc7: "19:30 - 00:00", description: "Chạy cực mạnh theo diễn biến lợi suất trái phiếu Mỹ (US10Y) và thị trường chứng khoán Mỹ." },
            ],
            macro_drivers: vec![
                "Chênh lệch lợi suất trái phiếu chính phủ Mỹ - Nhật (US10Y - JP10Y)",
                "Chính sách can thiệp tỷ giá (Intervention) của Bộ Tài chính Nhật Bản (MoF / BoJ)",
                "Khẩu vị rủi ro toàn cầu (Yen là đồng tiền trú ẩn)",
            ],
            known_traps: vec![
                "Trend cực dốc: Không bắt đỉnh/đáy ngược trend khi chưa có ChoCH H1/H4 rõ ràng.",
                "Hồi quy nông: USDJPY trong xu hướng mạnh chỉ hồi về FVG 0.382-0.5 chứ hiếm khi về sâu OTE 0.705.",
            ],
            personality_rules: "Tôn trọng xu hướng tuyệt đối. Chỉ đánh thuận xu hướng H4 và tham chiếu sát sao biến động của US10Y.",
        },
    })
}

pub fn get_asset_profile_brief(raw_symbol: &str) -> String {
    let Some(p) = get_asset_profile(raw_symbol) else {
        return String::new();
    };
    let kz: String = p
        .best_killzones
        .iter()
        .map(|k| format!("• {} ({}): {}", k.name, k.time_utc7, k.description))
        .collect::<Vec<_>>()
        .join("\n");
    let traps: String = p
        .known_traps
        .iter()
        .map(|t| format!("• {t}"))
        .collect::<Vec<_>>()
        .join("\n");
    let drivers = p.macro_drivers.join(", ");
    format!(
        "[HỒ SƠ ĐẶC TÍNH CẶP TIỀN - {} ({})]\n- Mức biến động: {} | ATR điển hình: ~{} pips | Đệm SL khuyến nghị: >= {} pips\n- Khung giờ vàng (Best Session Windows):\n{}\n- Yếu tố Vĩ mô dẫn dắt: {}\n- Cạm bẫy cần cảnh giác:\n{}\n- Quy tắc cá tính: {}",
        p.symbol, p.name, p.volatility.to_ascii_uppercase(), p.typical_atr_pips, p.min_sl_buffer_pips, kz, drivers, traps, p.personality_rules
    )
}

pub fn format_memory_brief(symbol: &str, memories: &[TradeMemoryRecord]) -> String {
    let sym = resolve_symbol(symbol).unwrap_or_else(|| symbol.to_ascii_uppercase());
    if memories.is_empty() {
        return format!(
            "[KÝ ỨC THỰC CHIẾN - {sym}] Chưa có dữ liệu lệnh cũ được ghi nhận. Bắt đầu ghi nhớ từ setup hôm nay."
        );
    }
    let evaluated: Vec<&TradeMemoryRecord> = memories
        .iter()
        .filter(|m| m.status == "TP_HIT" || m.status == "SL_HIT")
        .collect();
    let wins = evaluated.iter().filter(|m| m.status == "TP_HIT").count();
    let losses = evaluated.iter().filter(|m| m.status == "SL_HIT").count();
    let wr = if !evaluated.is_empty() {
        format!("{:.1}", (wins as f64 / evaluated.len() as f64) * 100.0)
    } else {
        "N/A".into()
    };
    let lessons: Vec<String> = memories
        .iter()
        .take(3)
        .map(|m| {
            let icon = match m.status.as_str() {
                "TP_HIT" => "[WIN]",
                "SL_HIT" => "[LOSS]",
                _ => "[PENDING]",
            };
            let pnl = m
                .pnl_pips
                .map(|p| format!(" ({}{:.1}p)", if p > 0.0 { "+" } else { "" }, p))
                .unwrap_or_default();
            let text = m
                .lesson
                .as_deref()
                .or(m.setup_reason.as_deref())
                .unwrap_or("Tuân thủ kế hoạch");
            format!("• {icon} {} {} {}{}: {text}", m.direction, m.symbol, m.timeframe.to_ascii_uppercase(), pnl)
        })
        .collect();
    format!(
        "[KÝ ỨC THỰC CHIẾN & BÀI HỌC ĐÚC KẾT - {sym}]\n- Thống kê lịch sử gần đây: {wins} Thắng / {losses} Thua (Tỷ lệ thắng: {wr}%)\n- Các bài học từ lệnh gần nhất:\n{}\n* Chỉ dẫn: Tham chiếu bài học trên để tránh các bẫy giá và sai lầm tương tự trong phân tích mới.",
        lessons.join("\n")
    )
}

pub fn get_symbol_memory_brief(state: &AppState, raw_symbol: &str) -> String {
    let sym = resolve_symbol(raw_symbol).unwrap_or_else(|| raw_symbol.to_ascii_uppercase());
    let memories = list_trade_memories(&state.main_db, Some(&sym), None, 5).unwrap_or_default();
    format_memory_brief(&sym, &memories)
}

pub fn evaluate_trade_against_bars(trade: &TradeMemoryRecord, bars: &[CandleBar]) -> Option<&'static str> {
    match Replay::new(trade, false)?.advance(bars, chrono::Utc::now().timestamp_millis()) {
        Decision::Final(status) => Some(status),
        _ => None,
    }
}

pub fn apply_outcome(trade: &mut TradeMemoryRecord, outcome: &str) {
    let sym = &trade.symbol;
    let pip = get_symbol_spec(sym).2.max(1e-6);
    let risk_pips = (trade.entry_price - trade.stop_loss).abs() / pip;
    let reward_pips = (trade.take_profit - trade.entry_price).abs() / pip;
    let rr = if risk_pips > 0.0 {
        ((reward_pips / risk_pips) * 100.0).round() / 100.0
    } else {
        1.0
    };
    let (pnl_pips, pnl_rr, outcome_reason, lesson) = if outcome == "EXPIRED" {
        (
            0.0,
            0.0,
            "Hết hạn chờ khớp (72 giờ) mà giá chưa chạm Entry.".to_string(),
            format!(
                "Setup {} {} không khớp Entry trong 72h, đã tự động đóng trạng thái EXPIRED.",
                trade.direction, trade.symbol
            ),
        )
    } else if outcome == "SL_HIT" {
        (
            -risk_pips,
            -1.0,
            format!(
                "Dính Stop Loss tại {:.2} (Rủi ro -{:.1} pips).",
                trade.stop_loss, risk_pips
            ),
            if trade.direction.eq_ignore_ascii_case("BUY") {
                format!("Lệnh Buy {} bị quét SL: Cần chờ tín hiệu ChoCH M5 rõ ràng và kiểm tra cản đối diện H4 trước khi kích hoạt.", trade.symbol)
            } else {
                format!("Lệnh Sell {} bị quét SL: Lưu ý nới SL tối thiểu khi giao dịch vào các khung giờ biến động mạnh phiên Mỹ.", trade.symbol)
            },
        )
    } else {
        (
            reward_pips,
            rr,
            format!(
                "Chạm Take Profit tại {:.2} (+{:.1} pips, R:R 1:{:.2}).",
                trade.take_profit, reward_pips, rr
            ),
            if trade.direction.eq_ignore_ascii_case("BUY") {
                format!("Lệnh Buy {} đạt trọn mục tiêu: Setup thuận sóng H4 và quét thanh khoản phiên diễn biến rất chính xác.", trade.symbol)
            } else {
                format!(
                    "Lệnh Sell {} đạt mục tiêu TP theo cấu trúc Price Action.",
                    trade.symbol
                )
            },
        )
    };
    let evaluated_at = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    trade.status = outcome.into();
    trade.pnl_pips = Some(pnl_pips);
    trade.pnl_rr = Some(pnl_rr);
    trade.outcome_reason = Some(outcome_reason);
    trade.lesson = Some(lesson);
    trade.evaluated_at = Some(evaluated_at);
}

pub async fn evaluate_pending_memories(state: &Arc<AppState>) -> Vec<TradeMemoryRecord> {
    let db_st = Arc::clone(state);
    let pending =
        tokio::task::spawn_blocking(move || pending_memories(&db_st.main_db).unwrap_or_default())
            .await
            .unwrap_or_default();
    if pending.is_empty() {
        return Vec::new();
    }
    let mut updated = Vec::new();
    for mut trade in pending {
        let Some(outcome) =
            pending_outcome(state, &trade, chrono::Utc::now().timestamp_millis()).await
        else {
            continue;
        };
        apply_outcome(&mut trade, outcome);
        let db_u = Arc::clone(state);
        let res = tokio::task::spawn_blocking(move || {
            update_trade_memory_evaluation(
                &db_u.main_db,
                &trade.id,
                outcome,
                trade.pnl_pips.unwrap(),
                trade.pnl_rr.unwrap(),
                trade.outcome_reason.as_deref().unwrap(),
                trade.lesson.as_deref().unwrap(),
                trade.evaluated_at.as_deref().unwrap(),
            )?;
            Ok::<_, String>(trade)
        })
        .await;
        if let Ok(Ok(trade)) = res {
            updated.push(trade);
        }
    }
    updated
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn memory_brief_and_replay_behave_cleanly() {
        let empty = format_memory_brief("XAUUSD", &[]);
        assert!(empty.contains("Chưa có dữ liệu"));

        let trade = TradeMemoryRecord {
            id: "tm_1".into(),
            symbol: "XAUUSD".into(),
            timeframe: "m15".into(),
            direction: "BUY".into(),
            entry_price: 2650.0,
            stop_loss: 2642.0,
            take_profit: 2666.0,
            status: "PENDING".into(),
            pnl_pips: None,
            pnl_rr: None,
            session: None,
            pattern: None,
            setup_reason: None,
            outcome_reason: None,
            lesson: None,
            created_at: "2026-12-14T00:00:00Z".into(),
            evaluated_at: None,
        };
        let start = chrono::DateTime::parse_from_rfc3339(&trade.created_at)
            .unwrap()
            .timestamp_millis();
        let bars = vec![CandleBar {
            timestamp: start,
            open: 2650.0,
            high: 2668.0,
            low: 2648.0,
            close: 2665.0,
            volume: 100.0,
        }];
        let evaluate =
            |bars: &[CandleBar], now| Replay::new(&trade, false).unwrap().advance(bars, now);
        let step = 900_000;
        assert_eq!(evaluate(&bars, start + step), Decision::Final("TP_HIT"));

        // Unfilled BUY entry (price never touched 2650) must NOT mark TP_HIT
        let unfilled_bars = vec![CandleBar {
            timestamp: start,
            open: 2660.0,
            high: 2670.0,
            low: 2658.0,
            close: 2668.0,
            volume: 50.0,
        }];
        assert_eq!(evaluate(&unfilled_bars, start + step), Decision::Pending);
        let mut history: Vec<_> = (0..301)
            .map(|i| CandleBar {
                timestamp: start + i * step,
                ..unfilled_bars[0].clone()
            })
            .collect();
        let deadline = start + 288 * step;
        let now = start + 301 * step;
        history[300].low = 2648.0;
        assert_eq!(evaluate(&history, deadline - 1), Decision::Pending);
        assert_eq!(evaluate(&history, deadline), Decision::Final("EXPIRED"));
        assert_eq!(evaluate(&history, now), Decision::Final("EXPIRED"));
        history[0].low = 2648.0;
        for b in &mut history[..300] {
            b.high = 2665.0;
            b.close = 2660.0;
        }
        assert_eq!(evaluate(&history[101..], now), Decision::Missing(start));
        assert_eq!(evaluate(&history, deadline), Decision::Pending);
        assert_eq!(evaluate(&history, now), Decision::Final("TP_HIT"));
        let mut replay = Replay::new(&trade, false).unwrap();
        assert_eq!(
            replay.advance(&history[..50], now),
            Decision::Missing(start + 50 * step)
        );
        assert_eq!(
            replay.advance(&history[50..], now),
            Decision::Final("TP_HIT")
        );
    }
}
