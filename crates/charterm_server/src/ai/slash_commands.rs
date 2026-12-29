#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SlashCategory {
    Plan,
    Analysis,
    Market,
    Account,
    System,
}

#[derive(Debug, Clone, Copy)]
pub struct DeskSlashCommand {
    pub id: &'static str,
    pub command: &'static str,
    pub aliases: &'static [&'static str],
    pub label: &'static str,
    pub description: &'static str,
    pub example: &'static str,
    pub default_symbol: Option<&'static str>,
    pub default_timeframe: Option<&'static str>,
    pub category: SlashCategory,
    pub requires_args: bool,
    pub tool_hint: Option<&'static str>,
}

const DESK_SLASH_COMMANDS: [DeskSlashCommand; 12] = [
    DeskSlashCommand {
        id: "plan",
        command: "/plan",
        aliases: &["/p"],
        label: "Kế hoạch Giao dịch (1-Shot / +news 360°)",
        description: "Price Action & S/R đa khung H4→M5, Pivot Fib, phiên & lịch tin; thêm `news` để gộp tin Web & Telegram.",
        example: "/plan XAUUSD h1",
        default_symbol: Some("XAUUSD"),
        default_timeframe: Some("h1"),
        category: SlashCategory::Plan,
        requires_args: true,
        tool_hint: Some("`market_plan`(symbol, mode=\"full\"), chỉ gọi 1 lần; thêm `news` để chạy song song với `market_news`(symbol)"),
    },
    DeskSlashCommand {
        id: "pa",
        command: "/pa",
        aliases: &["/sr", "/score"],
        label: "Phân tích Price Action & S/R",
        description: "Cấu trúc Swing HH/HL/LH/LL, cản ngang S/R (touches/flip/wick), nến PA, Pivot Fib & điểm hợp lưu (0–100).",
        example: "/pa XAUUSD m15",
        default_symbol: Some("XAUUSD"),
        default_timeframe: Some("m15"),
        category: SlashCategory::Analysis,
        requires_args: true,
        tool_hint: Some("`market_plan`(symbol, mode=\"structure\" | \"score\")"),
    },
    DeskSlashCommand {
        id: "scan",
        command: "/scan",
        aliases: &["/radar"],
        label: "Quét đồng loạt đa cặp",
        description: "Quét song song Price Action & S/R trên nhiều cặp tiền, lọc các setup đạt ngưỡng hợp lưu.",
        example: "/scan XAUUSD EURUSD GBPUSD",
        default_symbol: None,
        default_timeframe: None,
        category: SlashCategory::Analysis,
        requires_args: false,
        tool_hint: Some("`market_scan`(targets)"),
    },
    DeskSlashCommand {
        id: "compare",
        command: "/compare",
        aliases: &["/comp"],
        label: "So sánh & Tương quan (2–6 cặp)",
        description: "Biểu đồ Base-100 và ma trận tương quan Pearson log-returns.",
        example: "/compare XAUUSD EURUSD GBPUSD",
        default_symbol: None,
        default_timeframe: None,
        category: SlashCategory::Analysis,
        requires_args: true,
        tool_hint: Some("`market_compare`(symbols, mode=\"performance\" | \"correlation\" | \"both\")"),
    },
    DeskSlashCommand {
        id: "price",
        command: "/price",
        aliases: &["/q"],
        label: "Giá Live, Cản & Check TP/SL",
        description: "Giá live, ATR/Pivot/S-R và kiểm tra lệnh đã cắn Entry/TP/SL chưa.",
        example: "/price XAUUSD",
        default_symbol: Some("XAUUSD"),
        default_timeframe: None,
        category: SlashCategory::Market,
        requires_args: true,
        tool_hint: Some("`market_analyze`(symbol, intent=\"overview\" | \"levels\" | \"position_eval\")"),
    },
    DeskSlashCommand {
        id: "session",
        command: "/session",
        aliases: &["/kz", "/sb"],
        label: "Đèn phiên, Killzone & Silver Bullet",
        description: "Trạng thái phiên Á/Âu/Mỹ, Killzone và cửa sổ Silver Bullet UTC+7.",
        example: "/session XAUUSD",
        default_symbol: None,
        default_timeframe: None,
        category: SlashCategory::Market,
        requires_args: false,
        tool_hint: Some("`market_session`(symbol)"),
    },
    DeskSlashCommand {
        id: "cal",
        command: "/cal",
        aliases: &[],
        label: "Lịch kinh tế & Tin tác động mạnh",
        description: "Tra cứu sự kiện kinh tế (today, next_24h, week) & mức tác động.",
        example: "/cal today high",
        default_symbol: None,
        default_timeframe: None,
        category: SlashCategory::Market,
        requires_args: false,
        tool_hint: Some("`market_calendar`(scope=\"today\")"),
    },
    DeskSlashCommand {
        id: "news",
        command: "/news",
        aliases: &[],
        label: "Tin tức Web & Telegram Macro",
        description: "Bóc tách tin nóng & nhận định từ 20 nguồn (Kitco, DailyForex, Telegram).",
        example: "/news XAUUSD",
        default_symbol: None,
        default_timeframe: None,
        category: SlashCategory::Market,
        requires_args: true,
        tool_hint: Some("`market_news`(keyword / symbol)"),
    },
    DeskSlashCommand {
        id: "lot",
        command: "/lot",
        aliases: &["/size", "/risk"],
        label: "Tính Khối lượng Lệnh (Lot Size)",
        description: "Tính Lot tối ưu theo % rủi ro / USD từ Equity MT5 hoặc Propr.",
        example: "/lot XAUUSD 2340 2335 1%",
        default_symbol: Some("XAUUSD"),
        default_timeframe: None,
        category: SlashCategory::Account,
        requires_args: true,
        tool_hint: Some("`account_size`(symbol, entryPrice, slPrice, riskPercent)"),
    },
    DeskSlashCommand {
        id: "propr",
        command: "/propr",
        aliases: &[],
        label: "Soi Tài khoản Quỹ Propr",
        description: "Challenge/Funded, Daily Loss, Max DD buffer, giá breach & đòn bẩy.",
        example: "/propr",
        default_symbol: None,
        default_timeframe: None,
        category: SlashCategory::Account,
        requires_args: false,
        tool_hint: Some("`propr_account`(action=\"overview\")"),
    },
    DeskSlashCommand {
        id: "account",
        command: "/account",
        aliases: &["/journal", "/mem"],
        label: "Rủi ro MT5, Nhật ký & Ký ức",
        description: "Soi rủi ro mở, xuất nhật ký giao dịch hoặc tra cứu Ký ức thực chiến.",
        example: "/account journal this_week",
        default_symbol: None,
        default_timeframe: None,
        category: SlashCategory::Account,
        requires_args: false,
        tool_hint: Some("`account_risk` / `account_journal` / `trade_memory`"),
    },
    DeskSlashCommand {
        id: "help",
        command: "/help",
        aliases: &["/?"],
        label: "Bảng hướng dẫn Slash Commands",
        description: "Hiển thị nhanh toàn bộ lệnh slash (0ms, không tốn token).",
        example: "/help",
        default_symbol: None,
        default_timeframe: None,
        category: SlashCategory::System,
        requires_args: false,
        tool_hint: None,
    },
];

pub fn desk_slash_commands() -> &'static [DeskSlashCommand] {
    &DESK_SLASH_COMMANDS
}

fn slash_command_syntax(cmd: &DeskSlashCommand) -> String {
    let mut parts = vec![format!("`{}`", cmd.command)];
    for alias in cmd.aliases {
        parts.push(format!("`{alias}`"));
    }
    parts.join(", ")
}

pub fn slash_command_routing_lines() -> String {
    let primary: String = DESK_SLASH_COMMANDS
        .iter()
        .map(|c| format!("`{}`", c.command))
        .collect::<Vec<_>>()
        .join(", ");
    let arg_cmds: String = DESK_SLASH_COMMANDS
        .iter()
        .filter(|c| c.requires_args)
        .map(|c| format!("`{}`", c.command))
        .collect::<Vec<_>>()
        .join(", ");

    let mut lines = vec![
        format!("- Slash commands ({primary}):"),
        format!(
            "  - Rỗng không tham số ({arg_cmds}, `/help`): Trả về cú pháp mẫu ngay (không gọi tool)."
        ),
    ];
    for cmd in &DESK_SLASH_COMMANDS {
        if let Some(hint) = cmd.tool_hint {
            lines.push(format!("  - {}: {hint}.", slash_command_syntax(cmd)));
        }
    }
    lines.join("\n")
}

pub fn match_slash_command(input: &str) -> Option<&'static DeskSlashCommand> {
    let trimmed = input.trim().to_ascii_lowercase();
    if !trimmed.starts_with('/') {
        return None;
    }
    let first = trimmed.split_whitespace().next()?;
    DESK_SLASH_COMMANDS.iter().find(|cmd| {
        cmd.command.eq_ignore_ascii_case(first)
            || cmd.aliases.iter().any(|a| a.eq_ignore_ascii_case(first))
    })
}

pub fn is_standalone_slash_command(input: &str) -> bool {
    let trimmed = input.trim().to_ascii_lowercase();
    if !trimmed.starts_with('/') {
        return false;
    }
    let parts: Vec<&str> = trimmed.split_whitespace().collect();
    let matched = match_slash_command(&trimmed);
    if parts.len() == 1 {
        return match matched {
            Some(cmd) => cmd.requires_args || cmd.id == "help",
            None => true,
        };
    }
    if matched.is_none() {
        return false;
    }
    parts.len() == 2 && matches!(parts[1], "help" | "?" | "h")
}

pub fn resolve_instant_slash_reply(input: &str, locale: &str) -> Option<String> {
    let trimmed = input.trim();
    if !trimmed.starts_with('/') {
        return None;
    }
    let matched = match_slash_command(trimmed)?;
    let is_vi = !locale.eq_ignore_ascii_case("en");

    if matched.id == "help" {
        let header = if is_vi {
            "### Danh Sách 12 Slash Commands Thống Nhất (0-Token)\n\n| Lệnh | Bí danh | Mô tả | Ví dụ |\n|---|---|---|---|"
        } else {
            "### 12 Unified Slash Commands Reference (0-Token)\n\n| Command | Aliases | Description | Example |\n|---|---|---|---|"
        };
        let mut lines = vec![header.to_string()];
        for c in DESK_SLASH_COMMANDS.iter().filter(|c| c.id != "help") {
            let alias_col = if c.aliases.is_empty() {
                "—".to_string()
            } else {
                c.aliases
                    .iter()
                    .map(|a| format!("`{a}`"))
                    .collect::<Vec<_>>()
                    .join(", ")
            };
            lines.push(format!(
                "| `{}` | {} | {} | `{}` |",
                c.command, alias_col, c.label, c.example
            ));
        }
        return Some(lines.join("\n"));
    }

    if !is_standalone_slash_command(trimmed) {
        return None;
    }

    let alias_part = if matched.aliases.is_empty() {
        String::new()
    } else {
        let joined = matched
            .aliases
            .iter()
            .map(|a| format!("`{a}`"))
            .collect::<Vec<_>>()
            .join(", ");
        format!(" ({joined})")
    };

    Some(if is_vi {
        format!(
            "**{}**{}: {}\n- {}\n- **Ví dụ**: `{}`",
            matched.command, alias_part, matched.label, matched.description, matched.example
        )
    } else {
        format!(
            "**{}**{}: {}\n- {}\n- **Example**: `{}`",
            matched.command, alias_part, matched.label, matched.description, matched.example
        )
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn help_and_bare_plan_return_instant_replies_while_plan_with_args_defers_to_ai() {
        assert_eq!(desk_slash_commands().len(), 12);
        let help = resolve_instant_slash_reply("/help", "vi").expect("/help reply");
        assert!(help.contains("/plan"));
        assert!(help.contains("/propr"));

        let bare_plan = resolve_instant_slash_reply("/plan", "en").expect("bare /plan reply");
        assert!(bare_plan.contains("/plan XAUUSD h1"));

        assert!(resolve_instant_slash_reply("/plan XAUUSD h1", "vi").is_none());
        assert!(match_slash_command("/kz").is_some_and(|c| c.id == "session"));
        assert!(is_standalone_slash_command("/price help"));
    }
}
