use crate::mt5::counterfactual::parse_trade_date_ms;
use crate::mt5::types::{Mt5AccountSummary, Mt5HistoryTrade, Mt5Position};
use crate::telegram::TelegramNotificationConfig;
use charterm_core::overview_analytics::{calculate_overview_packed, TradeOverviewRaw, OVERVIEW_TRADE_STRIDE};
use chrono::{Datelike, Timelike};
use std::collections::HashMap;

pub fn escape_html(raw: &str) -> String {
    raw.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

pub fn strip_html_for_plain(html: &str) -> String {
    let mut out = String::with_capacity(html.len());
    let mut in_tag = false;
    for ch in html.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
}

pub fn clamp_utf16(text: &str, max_units: usize) -> String {
    if text.encode_utf16().count() <= max_units {
        return text.to_string();
    }
    let suffix = "...";
    let mut stack: Vec<String> = Vec::new();
    let mut best_byte = 0_usize;
    let mut best_closing = String::new();
    let mut units = 0_usize;

    let bytes = text.as_bytes();
    let mut idx = 0_usize;
    while idx < bytes.len() {
        if bytes[idx] == b'<' {
            let Some(rel_end) = text[idx..].find('>') else {
                break;
            };
            let tag_end = idx + rel_end + 1;
            let raw_tag = &text[idx..tag_end];
            let tag_units = raw_tag.encode_utf16().count();
            let mut next_stack = stack.clone();
            let inner = raw_tag[1..raw_tag.len() - 1].trim();
            if let Some(close_name) = inner.strip_prefix('/') {
                let cname = close_name
                    .split_whitespace()
                    .next()
                    .unwrap_or("")
                    .to_ascii_lowercase();
                if let Some(pos) = next_stack.iter().rposition(|t| t == &cname) {
                    next_stack.truncate(pos);
                }
            } else if !inner.ends_with('/') {
                let oname = inner
                    .split(|c: char| c.is_whitespace() || c == '/')
                    .next()
                    .unwrap_or("")
                    .to_ascii_lowercase();
                if matches!(
                    oname.as_str(),
                    "b" | "strong"
                        | "i"
                        | "em"
                        | "u"
                        | "ins"
                        | "s"
                        | "strike"
                        | "del"
                        | "code"
                        | "pre"
                        | "a"
                        | "blockquote"
                        | "tg-emoji"
                        | "tg-spoiler"
                ) {
                    next_stack.push(oname);
                }
            }
            let close_str: String = next_stack
                .iter()
                .rev()
                .map(|t| format!("</{t}>"))
                .collect();
            let need = units + tag_units + suffix.len() + close_str.encode_utf16().count();
            if need > max_units {
                break;
            }
            units += tag_units;
            stack = next_stack;
            idx = tag_end;
            best_byte = idx;
            best_closing = close_str;
            continue;
        }

        if bytes[idx] == b'&' {
            if let Some(rel_semi) = text[idx..].find(';') {
                if rel_semi <= 10 {
                    let ent_end = idx + rel_semi + 1;
                    let ent_units = text[idx..ent_end].encode_utf16().count();
                    let close_str: String = stack
                        .iter()
                        .rev()
                        .map(|t| format!("</{t}>"))
                        .collect();
                    if units + ent_units + suffix.len() + close_str.encode_utf16().count() > max_units {
                        break;
                    }
                    units += ent_units;
                    idx = ent_end;
                    best_byte = idx;
                    best_closing = close_str;
                    continue;
                }
            }
        }

        let Some(ch) = text[idx..].chars().next() else {
            break;
        };
        let ch_units = ch.len_utf16();
        let close_str: String = stack
            .iter()
            .rev()
            .map(|t| format!("</{t}>"))
            .collect();
        if units + ch_units + suffix.len() + close_str.encode_utf16().count() > max_units {
            break;
        }
        units += ch_units;
        idx += ch.len_utf8();
        best_byte = idx;
        best_closing = close_str;
    }

    let mut out = text[..best_byte].to_string();
    out.push_str(suffix);
    out.push_str(&best_closing);
    out
}

pub fn tg_emoji(fallback: &str, emoji_id: Option<&str>) -> String {
    match emoji_id.filter(|s| !s.trim().is_empty()) {
        Some(id) => format!("<tg-emoji emoji-id=\"{}\">{fallback}</tg-emoji>", escape_html(id)),
        None => fallback.to_string(),
    }
}

fn fmt_local_datetime(raw: &str, use_local_tz: bool) -> String {
    if raw.trim().is_empty() {
        return String::new();
    }
    if !use_local_tz {
        return raw.to_string();
    }
    let ms = parse_trade_date_ms(raw, None);
    if ms <= 0 {
        return raw.to_string();
    }
    let local_ms = ms + 7 * 3_600_000;
    chrono::DateTime::from_timestamp_millis(local_ms)
        .map(|d| {
            format!(
                "{:02}/{:02}/{} {:02}:{:02}:{:02} (UTC+7)",
                d.day(),
                d.month(),
                d.year(),
                d.hour(),
                d.minute(),
                d.second()
            )
        })
        .unwrap_or_else(|| raw.to_string())
}

pub fn format_test_message(config: &TelegramNotificationConfig) -> String {
    let is_vi = config.language.as_deref().unwrap_or("vi") == "vi";
    if is_vi {
        "<b>✅ CHARTERM TELEGRAM ĐÃ KẾT NỐI</b>\n<i>Hệ thống thông báo MT5 & biểu đồ sẵn sàng hoạt động.</i>".to_string()
    } else {
        "<b>✅ CHARTERM TELEGRAM CONNECTED</b>\n<i>MT5 & chart notification engine is online.</i>".to_string()
    }
}

pub fn format_trade_opened_message(
    config: &TelegramNotificationConfig,
    pos: &Mt5Position,
) -> String {
    let is_vi = config.language.as_deref().unwrap_or("vi") == "vi";
    let is_buy = pos.side.eq_ignore_ascii_case("BUY");
    let type_circle = if is_buy { "🟢" } else { "🔴" };
    let type_label = if is_buy { "BUY (LONG)" } else { "SELL (SHORT)" };
    let header = if is_vi { "🔔 LỆNH MỚI ĐƯỢC MỞ" } else { "🔔 NEW TRADE OPENED" };

    let mut lines = vec![
        format!("<b>{}</b>", escape_html(header)),
        "━━━━━━━━━━━━━━━━━━━━━".to_string(),
        format!("• <b>Symbol:</b> <code>{}</code>", escape_html(&pos.symbol)),
        format!("• <b>Type:</b> {type_circle} <b>{type_label}</b>"),
    ];
    if config.show_volume {
        lines.push(format!("• <b>Volume:</b> <code>{} Lot</code>", pos.volume));
    }
    lines.push(format!("• <b>Entry:</b> <code>{}</code>", pos.open_price));
    if config.show_stop_loss {
        let sl_s = if pos.sl > 0.0 {
            format!("<code>{}</code>", pos.sl)
        } else {
            format!("<i>{}</i>", if is_vi { "Chưa đặt" } else { "None" })
        };
        lines.push(format!("• <b>SL:</b> {sl_s}"));
    }
    if config.show_take_profit {
        let tp_s = if pos.tp > 0.0 {
            format!("<code>{}</code>", pos.tp)
        } else {
            format!("<i>{}</i>", if is_vi { "Chưa đặt" } else { "None" })
        };
        lines.push(format!("• <b>TP:</b> {tp_s}"));
    }
    if config.show_trade_id {
        lines.push(format!("• <b>Ticket:</b> <code>#{}</code>", pos.ticket));
    }
    if config.show_comment {
        if let Some(cmt) = pos.comment.as_deref().filter(|s| !s.is_empty()) {
            lines.push(format!("• <b>Comment:</b> <i>{}</i>", escape_html(cmt)));
        }
    }
    let dt = fmt_local_datetime(&pos.open_time, config.use_local_timezone);
    if !dt.is_empty() {
        lines.push(format!("• <b>Time:</b> <i>{}</i>", escape_html(&dt)));
    }
    lines.join("\n")
}

pub fn format_open_positions_summary_message(
    config: &TelegramNotificationConfig,
    account: &Mt5AccountSummary,
    positions: &[Mt5Position],
) -> String {
    let is_vi = config.language.as_deref().unwrap_or("vi") == "vi";
    let mut lines = vec![
        format!(
            "<b>📊 {}</b>",
            escape_html(if is_vi {
                "DANH SÁCH VỊ THẾ ĐANG MỞ"
            } else {
                "CURRENT OPEN POSITIONS SUMMARY"
            })
        ),
        format!("• <b>{}:</b> <code>#{}</code>", if is_vi { "Tài khoản" } else { "Account" }, account.login),
        format!("• <b>Equity:</b> <code>${:.2} USD</code>", account.equity),
        format!(
            "• <b>{}:</b> <code>{}</code>",
            if is_vi { "Tổng vị thế" } else { "Total Positions" },
            positions.len()
        ),
        "━━━━━━━━━━━━━━━━━━━━━".to_string(),
    ];

    if positions.is_empty() {
        lines.push(format!(
            "<i>{}</i>",
            escape_html(if is_vi {
                "Hiện tại không có vị thế nào đang mở."
            } else {
                "No open positions currently active."
            })
        ));
    } else {
        for (idx, p) in positions.iter().enumerate() {
            let emoji = if p.side.eq_ignore_ascii_case("BUY") { "🟢" } else { "🔴" };
            let net = p.profit;
            let sign = if net >= 0.0 { "+" } else { "-" };
            let pnl_emoji = if net >= 0.0 { "🟩" } else { "🟥" };
            let sl_s = if p.sl > 0.0 { format!("{}", p.sl) } else if is_vi { "Chưa đặt".into() } else { "None".into() };
            let tp_s = if p.tp > 0.0 { format!("{}", p.tp) } else if is_vi { "Chưa đặt".into() } else { "None".into() };
            lines.push(format!(
                "{}. {emoji} <b>{}</b> (<b>{}</b> <code>{} Lot</code> @ <code>{}</code>)",
                idx + 1,
                escape_html(&p.symbol),
                escape_html(&p.side),
                p.volume,
                p.open_price
            ));
            lines.push(format!(
                "   ├ <b>{}:</b> {pnl_emoji} <b>{sign}${:.2} USD</b>",
                if is_vi { "P/L hiện tại" } else { "Current P/L" },
                net.abs()
            ));
            lines.push(format!("   ├ <b>SL:</b> <code>{sl_s}</code> | <b>TP:</b> <code>{tp_s}</code>"));
            lines.push(format!("   └ <b>Ticket:</b> <code>#{}</code>", p.ticket));
        }
    }
    lines.join("\n")
}

pub fn format_position_status_chart_message(
    config: &TelegramNotificationConfig,
    pos: &Mt5Position,
    index: Option<usize>,
    total: Option<usize>,
    account: Option<&Mt5AccountSummary>,
    symbol_positions: Option<&[Mt5Position]>,
    all_positions: Option<&[Mt5Position]>,
) -> String {
    let is_vi = config.language.as_deref().unwrap_or("vi") == "vi";
    let is_buy = pos.side.eq_ignore_ascii_case("BUY");
    let type_text = if is_buy { "BUY (LONG)" } else { "SELL (SHORT)" };
    let type_circle = if is_buy { "🟢" } else { "🔴" };

    let mut header = if is_vi {
        "📊 BÁO CÁO TRẠNG THÁI VỊ THẾ".to_string()
    } else {
        "📊 POSITION STATUS REPORT".to_string()
    };
    if let (Some(i), Some(tot)) = (index, total) {
        if tot > 1 {
            header.push_str(&format!(" [{i}/{tot}]"));
        }
    }

    let mut lines = vec![
        format!("<b>{}</b>", escape_html(&header)),
        "━━━━━━━━━━━━━━━━━━━━━".to_string(),
        format!("• <b>{}:</b> <code>{}</code>", if is_vi { "Cặp tiền" } else { "Symbol" }, escape_html(&pos.symbol)),
        format!("• <b>{}:</b> {type_circle} <b>{}</b>", if is_vi { "Loại lệnh" } else { "Type" }, escape_html(type_text)),
    ];
    if config.show_volume {
        lines.push(format!("• <b>{}:</b> <code>{} Lot</code>", if is_vi { "Khối lượng" } else { "Volume" }, pos.volume));
    }
    lines.push(format!("• <b>{}:</b> <code>{}</code>", if is_vi { "Giá mở (Entry)" } else { "Entry Price" }, pos.open_price));
    if pos.current_price > 0.0 {
        lines.push(format!("• <b>{}:</b> <code>{}</code>", if is_vi { "Giá hiện tại" } else { "Current Price" }, pos.current_price));
    }
    if config.show_stop_loss {
        let s = if pos.sl > 0.0 { format!("<code>{}</code>", pos.sl) } else { format!("<i>{}</i>", if is_vi { "Chưa đặt" } else { "None" }) };
        lines.push(format!("• <b>SL:</b> {s}"));
    }
    if config.show_take_profit {
        let s = if pos.tp > 0.0 { format!("<code>{}</code>", pos.tp) } else { format!("<i>{}</i>", if is_vi { "Chưa đặt" } else { "None" }) };
        lines.push(format!("• <b>TP:</b> {s}"));
    }
    let net_pnl = pos.profit + pos.swap + pos.commission;
    let sign = if net_pnl >= 0.0 { "+" } else { "-" };
    let pnl_emoji = if net_pnl >= 0.0 { "🟩" } else { "🟥" };
    lines.push(format!(
        "• <b>{}:</b> {pnl_emoji} <b>{sign}${:.2} USD</b>",
        if is_vi { "Lợi nhuận (P/L)" } else { "Current P/L" },
        net_pnl.abs()
    ));
    if config.show_trade_id {
        lines.push(format!("• <b>Ticket:</b> <code>#{}</code>", pos.ticket));
    }
    if config.show_comment {
        if let Some(c) = pos.comment.as_deref().filter(|s| !s.is_empty()) {
            lines.push(format!("• <b>Note:</b> <i>{}</i>", escape_html(c)));
        }
    }
    let dt = fmt_local_datetime(&pos.open_time, config.use_local_timezone);
    if !dt.is_empty() {
        lines.push(format!("• <b>Open Time:</b> <i>{}</i>", escape_html(&dt)));
    }
    if let Some(sp) = symbol_positions.filter(|s| s.len() > 1) {
        let sv: f64 = sp.iter().map(|p| p.volume).sum();
        let spnl: f64 = sp.iter().map(|p| p.profit + p.swap + p.commission).sum();
        let ss = if spnl >= 0.0 { "+" } else { "-" };
        lines.push(format!(
            "• <b>Same-Symbol ({}):</b> <code>{sv:.2} Lot</code> | <b>{ss}${:.2} USD</b>",
            sp.len(),
            spnl.abs()
        ));
    }
    if let Some(acc) = account {
        let cnt = all_positions.map(|a| a.len()).unwrap_or(1);
        let tf = acc.floating_profit;
        let tfs = if tf >= 0.0 { "+" } else { "-" };
        lines.push(format!(
            "\n<b>💼 {}</b>\n• <b>Floating P/L:</b> <b>{tfs}${:.2} USD</b> (<code>{cnt} orders</code>)\n• <b>Balance:</b> <code>${:.2}</code> | <b>Equity:</b> <code>${:.2}</code>",
            if is_vi { "TỔNG QUAN TÀI KHOẢN" } else { "ACCOUNT OVERVIEW" },
            tf.abs(),
            acc.balance,
            acc.equity
        ));
    }
    clamp_utf16(&lines.join("\n"), 1024)
}

pub fn format_grouped_position_status_chart_message(
    config: &TelegramNotificationConfig,
    symbol: &str,
    positions: &[Mt5Position],
    group_idx: Option<usize>,
    group_total: Option<usize>,
    account: Option<&Mt5AccountSummary>,
    all_positions: Option<&[Mt5Position]>,
) -> String {
    let is_vi = config.language.as_deref().unwrap_or("vi") == "vi";
    if positions.is_empty() {
        return format!("<b>📊 {}</b>\n<i>No open positions</i>", escape_html(symbol));
    }
    if positions.len() == 1 {
        return format_position_status_chart_message(
            config,
            &positions[0],
            group_idx,
            group_total,
            account,
            Some(positions),
            all_positions,
        );
    }

    let total_vol: f64 = positions.iter().map(|p| p.volume).sum();
    let total_net: f64 = positions.iter().map(|p| p.profit + p.swap + p.commission).sum();
    let buy_cnt = positions.iter().filter(|p| p.side.eq_ignore_ascii_case("BUY")).count();
    let sell_cnt = positions.iter().filter(|p| p.side.eq_ignore_ascii_case("SELL")).count();
    let dir_txt = if buy_cnt > 0 && sell_cnt > 0 {
        "HEDGE"
    } else if buy_cnt > 0 {
        "BUY (LONG)"
    } else {
        "SELL (SHORT)"
    };
    let dir_emoji = if buy_cnt > 0 && sell_cnt > 0 {
        "⚖️"
    } else if buy_cnt > 0 {
        "🟢"
    } else {
        "🔴"
    };
    let vol_avg: f64 = positions.iter().filter(|p| p.open_price > 0.0).map(|p| p.volume).sum();
    let avg_entry = if vol_avg > 0.0 {
        positions.iter().filter(|p| p.open_price > 0.0).map(|p| p.open_price * p.volume).sum::<f64>() / vol_avg
    } else {
        positions[0].open_price
    };
    let cur_px = positions.iter().find_map(|p| (p.current_price > 0.0).then_some(p.current_price));
    let pnl_sign = if total_net >= 0.0 { "+" } else { "-" };
    let pnl_emoji = if total_net >= 0.0 { "🟩" } else { "🟥" };
    let idx_badge = match (group_idx, group_total) {
        (Some(i), Some(tot)) if tot > 1 => format!(" [{i}/{tot}]"),
        _ => String::new(),
    };

    let header = if is_vi {
        format!("📊 BÁO CÁO VỊ THẾ: {symbol} ({} LỆNH){idx_badge}", positions.len())
    } else {
        format!("📊 POSITION STATUS REPORT: {symbol} ({} ORDERS){idx_badge}", positions.len())
    };
    let mut lines = vec![
        format!("<b>{}</b>", escape_html(&header)),
        "━━━━━━━━━━━━━━━━━━━━━".to_string(),
        format!(
            "• <b>{}:</b> <code>{}</code> ({dir_emoji} <b>{}</b>) | <b>Vol:</b> <code>{total_vol:.2} Lot</code>",
            if is_vi { "Cặp" } else { "Symbol" },
            escape_html(symbol),
            escape_html(dir_txt)
        ),
        format!(
            "• <b>{}:</b> <code>{avg_entry:.2}</code>{} | {pnl_emoji} <b>{pnl_sign}${:.2} USD</b>",
            if is_vi { "Vào TB" } else { "Avg Entry" },
            cur_px.map(|px| format!(" → <code>{px:.2}</code>")).unwrap_or_default(),
            total_net.abs()
        ),
    ];

    let max_rows = positions.len().min(5);
    for (idx, p) in positions.iter().take(max_rows).enumerate() {
        let pnet = p.profit + p.swap + p.commission;
        let psign = if pnet >= 0.0 { "+" } else { "-" };
        let pem = if p.side.eq_ignore_ascii_case("BUY") { "🟢" } else { "🔴" };
        lines.push(format!(
            "{}. {pem} <code>#{}</code> {}L @ <code>{}</code> (<b>{psign}${:.2}</b>)",
            idx + 1,
            p.ticket,
            p.volume,
            p.open_price,
            pnet.abs()
        ));
    }
    if positions.len() > max_rows {
        lines.push(format!("<i>+{} more order(s)...</i>", positions.len() - max_rows));
    }
    if let Some(acc) = account {
        let total_cnt = all_positions.map(|a| a.len()).unwrap_or(positions.len());
        let tf = acc.floating_profit;
        let tfs = if tf >= 0.0 { "+" } else { "-" };
        lines.push(format!(
            "💼 <b>Floating:</b> <b>{tfs}${:.2}</b> ({total_cnt}) | <b>Eq:</b> <code>${:.2}</code>",
            tf.abs(),
            acc.equity
        ));
    }
    clamp_utf16(&lines.join("\n"), 1024)
}

pub fn pack_mt5_history_to_overview_raw(
    history: &[Mt5HistoryTrade],
    account: &Mt5AccountSummary,
    positions: &[Mt5Position],
) -> Option<TradeOverviewRaw> {
    if history.is_empty() {
        return None;
    }
    let mut flat = Vec::with_capacity(history.len() * OVERVIEW_TRADE_STRIDE);
    let mut sym_map: HashMap<String, usize> = HashMap::new();
    let mut next_sym_idx = 0_usize;
    for (orig_idx, t) in history.iter().enumerate() {
        let sym_u = t.symbol.trim().to_ascii_uppercase();
        let sym_idx = *sym_map.entry(sym_u).or_insert_with(|| {
            let idx = next_sym_idx;
            next_sym_idx += 1;
            idx
        });
        let close_ms = parse_trade_date_ms(&t.close_time, None) as f64;
        let open_ms = t
            .open_time
            .as_deref()
            .map(|s| parse_trade_date_ms(s, None) as f64)
            .filter(|v| *v > 0.0)
            .unwrap_or(close_ms - 600_000.0);
        let is_buy = if t.side.eq_ignore_ascii_case("BUY") { 1.0 } else { 0.0 };
        flat.extend_from_slice(&[
            t.ticket as f64,
            open_ms,
            close_ms,
            t.profit,
            t.swap,
            t.commission,
            t.volume,
            t.open_price,
            t.close_price,
            t.sl.unwrap_or(0.0),
            t.tp.unwrap_or(0.0),
            is_buy,
            sym_idx as f64,
            orig_idx as f64,
        ]);
    }
    let now_ms = chrono::Utc::now().timestamp_millis() as f64;
    let base_bal = account.initial_balance.unwrap_or(account.balance);
    let open_comm: f64 = positions.iter().map(|p| p.commission).sum();
    let open_swap: f64 = positions.iter().map(|p| p.swap).sum();
    calculate_overview_packed(&flat, base_bal, 2.0, now_ms, open_comm, open_swap).ok()
}

pub fn format_account_snapshot_growth_message(
    config: &TelegramNotificationConfig,
    account: &Mt5AccountSummary,
    overview: Option<&TradeOverviewRaw>,
    positions: &[Mt5Position],
    history: &[Mt5HistoryTrade],
) -> String {
    let is_vi = config.language.as_deref().unwrap_or("vi") == "vi";
    let now_dt = fmt_local_datetime(&account.lastUpdated_fallback(), config.use_local_timezone);
    let float_sign = if account.floating_profit >= 0.0 { "+" } else { "-" };
    let float_em = if account.floating_profit >= 0.0 { "🟩" } else { "🟥" };
    let (net_pnl, net_pct, wr, pf, peak, trough) = match overview {
        Some(ov) => (
            ov.net_pnl,
            ov.net_pnl_change_percent,
            ov.win_rate_percent,
            ov.profit_factor,
            ov.peak_pnl,
            ov.trough_pnl,
        ),
        None => (0.0, 0.0, 0.0, 1.0, 0.0, 0.0),
    };
    let pnl_sign = if net_pnl >= 0.0 { "+" } else { "-" };
    let mut lines = vec![
        format!(
            "<b>📈 {}</b>",
            escape_html(if is_vi {
                "BÁO CÁO TOÀN DIỆN & TĂNG TRƯỞNG"
            } else {
                "ACCOUNT SNAPSHOT & GROWTH REPORT"
            })
        ),
        format!(
            "🕒 <i>{}</i> • <code>#{}</code>",
            escape_html(&now_dt),
            account.login
        ),
        format!(
            "• <b>Balance:</b> <code>${:.2}</code> | <b>Equity:</b> <code>${:.2}</code>",
            account.balance, account.equity
        ),
        format!(
            "• <b>Floating:</b> {float_em} <b>{float_sign}${:.2}</b> | <b>Free Margin:</b> <code>${:.2}</code>",
            account.floating_profit.abs(),
            account.free_margin
        ),
        format!(
            "• <b>Net P/L:</b> <b>{pnl_sign}${:.2}</b> ({net_pct:+.1}%) | <b>WR:</b> <code>{wr:.1}%</code> | <b>PF:</b> <code>{pf:.2}</code>",
            net_pnl.abs()
        ),
        format!(
            "• <b>Peak/Trough:</b> <code>+${peak:.2}</code> / <code>${trough:.2}</code> | <b>Open:</b> {} | <b>Closed:</b> {}",
            positions.len(),
            history.len()
        ),
    ];
    if !positions.is_empty() {
        lines.push(format!("<b>{} ({}):</b>", if is_vi { "Vị thế mở" } else { "Open Positions" }, positions.len()));
        for p in positions.iter().take(4) {
            let ps = if p.profit >= 0.0 { "+" } else { "-" };
            lines.push(format!(
                "• <b>{}</b> {} {}L (<b>{ps}${:.2}</b>)",
                escape_html(&p.symbol),
                escape_html(&p.side),
                p.volume,
                p.profit.abs()
            ));
        }
    }
    clamp_utf16(&lines.join("\n"), 1024)
}

trait LastUpdatedFallback {
    #[allow(non_snake_case)]
    fn lastUpdated_fallback(&self) -> String;
}

impl LastUpdatedFallback for Mt5AccountSummary {
    fn lastUpdated_fallback(&self) -> String {
        if self.last_updated.trim().is_empty() {
            chrono::Utc::now().to_rfc3339()
        } else {
            self.last_updated.clone()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clamp_utf16_preserves_balanced_telegram_html_tags() {
        let long_comment = "A".repeat(1100);
        let msg = format!("<b>Header</b>\n<code>{long_comment}</code>\n<i>tail</i>");
        let clamped = clamp_utf16(&msg, 1024);
        assert!(clamped.encode_utf16().count() <= 1024);
        assert!(clamped.ends_with("</code>") || clamped.ends_with("...</code>"), "expected auto-closed tag, got tail: {:?}", &clamped[clamped.len().saturating_sub(24)..]);
        assert!(!clamped.contains('<') || clamped.matches("<code>").count() == clamped.matches("</code>").count());
        assert_eq!(clamped.matches("<b>").count(), clamped.matches("</b>").count());
    }
}
